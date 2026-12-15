import { collection, doc } from 'firebase/firestore';
import { centavosCatarro, encadenarSaldosCatarro } from '../utils/saldosCatarro';
import { montoValidoCatarro } from '../utils/fechaAbonoCatarro';
import { confirmarCambiosCatarro } from './movimientosCatarro';

const metodos = { Transferencia: 'transferencia', Deposito: 'deposito', Efectivo: 'efectivo' };

// La vista previa y la escritura usan el mismo reparto en centavos. En cascada
// el dinero sin destino sigue en Stash. Con destino explícito se abona completo.
export function distribuirStashCatarro(cuentas, items, destinos = null) {
  const pendientes = cuentas.filter(c => c.pendienteNota > 0).map(cuenta => ({
    cuenta, saldoAntes: cuenta.pendienteNota, partes: [], restante: centavosCatarro(cuenta.pendienteNota),
  }));
  const retiros = [];
  let primera = 0;
  for (const item of items) {
    let disponible = centavosCatarro(item.monto);
    while (disponible > 0) {
      const nota = destinos ? pendientes.find(p => p.cuenta.id === destinos[item.id]) : pendientes[primera];
      if (!nota) {
        if (destinos) throw new Error('Revisa la nota seleccionada para cada abono.');
        break;
      }
      const parte = destinos ? disponible : Math.min(disponible, nota.restante);
      nota.partes.push({ item, monto: parte / 100 });
      nota.restante -= parte;
      disponible -= parte;
      if (!destinos && !nota.restante) primera++;
    }
    retiros.push({ item, restante: disponible / 100 });
  }
  const distribucion = pendientes.filter(p => p.partes.length).map(p => ({
    ...p, montoAAplicar: (centavosCatarro(p.saldoAntes) - p.restante) / 100,
    saldoDespues: Math.max(0, p.restante) / 100,
  }));
  return {
    distribucion, retiros,
    totalAplicado: distribucion.reduce((s, p) => s + centavosCatarro(p.montoAAplicar), 0) / 100,
    sobrante: retiros.reduce((s, p) => s + centavosCatarro(p.restante), 0) / 100,
  };
}

const historial = db => doc(collection(db, 'historial_aplicaciones_catarro'));

export async function aplicarStashCatarro(db, originales, items, destinos) {
  if (items.some(i => !montoValidoCatarro(i.monto)) || new Set(items.map(i => i.id)).size !== items.length) {
    throw new Error('Revisa los importes del Stash.');
  }
  const plan = distribuirStashCatarro(encadenarSaldosCatarro(originales), items, destinos);
  if (!plan.totalAplicado) throw new Error('No hay saldo para aplicar estos abonos.');
  const cambios = new Map();
  const ahora = new Date().toISOString();
  const registro = historial(db);
  const abonosAplicados = plan.distribucion.map(({ cuenta, partes, montoAAplicar }) => {
    const abonos = partes.map(({ item, monto }) => ({
      id: registro.id + '_' + item.id + '_' + cuenta.id,
      stashItemId: item.id, monto, descripcion: item.descripcion || '',
      esEfectivo: !!item.esEfectivo || item.metodo === 'Efectivo',
      ...(metodos[item.metodo] ? { metodoPago: metodos[item.metodo] } : {}),
      fecha: ahora, fechaAplicacion: ahora, fechaOriginalStash: item.fecha,
      fechaAbono: String(item.fecha).slice(0, 10), esAplicacionIndividual: !!destinos,
    }));
    cambios.set(cuenta.id, { abonos: [...(cuenta.abonos || []), ...abonos], ultimaActualizacion: ahora });
    return { cuentaId: cuenta.id, fechaCuenta: cuenta.fecha, abonos, totalAplicado: montoAAplicar };
  });
  const retiros = plan.retiros.filter(r => r.restante !== Number(r.item.monto));
  const ref = item => doc(db, 'stash_catarro', item.id);
  const cadena = await confirmarCambiosCatarro(db, originales, cambios, {
    async adjuntar(tx) {
      const documentos = await Promise.all(retiros.map(r => tx.get(ref(r.item))));
      retiros.forEach(({ item, restante }, i) => {
        const actual = documentos[i].data();
        if (!actual || Number(actual.monto) !== Number(item.monto) || actual.fecha !== item.fecha ||
          actual.descripcion !== item.descripcion || actual.metodo !== item.metodo || !!actual.esEfectivo !== !!item.esEfectivo) {
          throw new Error('El Stash cambió. Vuelve a abrirlo para revisar los abonos.');
        }
        if (restante) tx.update(ref(item), { monto: restante });
        else tx.delete(ref(item));
      });
      tx.set(registro, { tipo: destinos ? 'individual' : 'cascada', fecha: ahora, abonosAplicados,
        totalAplicado: plan.totalAplicado, cuentasAfectadas: cambios.size });
    },
  });
  return { total: plan.totalAplicado, sobrante: plan.sobrante, saldo: cadena[cadena.length - 1].nuevoSaldoAcumulado };
}

// Los índices pertenecen a la instantánea que alimentó el historial. La
// transacción compara esa versión antes de modificar o quitar una sola parte.
export async function modificarAbonosCatarro(db, originales, aplicaciones, edicion = null) {
  const porId = new Map(originales.map(c => [c.id, c]));
  const cambios = new Map();
  const ahora = new Date().toISOString();
  const total = aplicaciones.reduce((s, a) => s + centavosCatarro(a.monto), 0);
  if (!aplicaciones.length || (edicion?.monto != null && (!montoValidoCatarro(edicion.monto) || total <= 0))) {
    throw new Error('Revisa el importe del depósito.');
  }
  let acumulado = 0;
  let repartido = 0;
  for (const parte of aplicaciones) {
    const { cuentaId, abonoIndex } = parte;
    const abonos = cambios.get(cuentaId)?.abonos || [...(porId.get(cuentaId)?.abonos || [])];
    const anterior = abonos[abonoIndex];
    if (!anterior || anterior.id !== parte.abonoId || centavosCatarro(anterior.monto) !== centavosCatarro(parte.monto)) {
      throw new Error('El historial cambió. Vuelve a abrirlo para revisar el depósito.');
    }
    let nuevo = null;
    if (edicion) {
      nuevo = { ...anterior, fechaAbono: edicion.dia, fecha: edicion.fecha,
        fechaAplicacion: edicion.fecha, fechaOriginalStash: edicion.fecha };
      if (edicion.monto != null) {
        acumulado += centavosCatarro(anterior.monto);
        const hasta = Math.round(centavosCatarro(edicion.monto) * acumulado / total);
        nuevo.descripcion = edicion.descripcion;
        nuevo.monto = (hasta - repartido) / 100;
        repartido = hasta;
        if (nuevo.monto === 0) nuevo = null;
      }
    }
    abonos[abonoIndex] = nuevo;
    cambios.set(cuentaId, { abonos, ultimaActualizacion: ahora });
  }
  for (const datos of cambios.values()) datos.abonos = datos.abonos.filter(Boolean);
  const registro = historial(db);
  return confirmarCambiosCatarro(db, originales, cambios, {
    adjuntar(tx) {
      tx.set(registro, { fecha: ahora, tipo: edicion ? 'edicion' : 'eliminacion',
        montoAnterior: total / 100, montoNuevo: edicion ? edicion.monto ?? total / 100 : 0,
        abonos: aplicaciones.map(a => ({ cuentaId: a.cuentaId, abono: porId.get(a.cuentaId).abonos[a.abonoIndex] })) });
    },
  });
}
