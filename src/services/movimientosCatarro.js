import { collection, doc, getDocs, orderBy, query, runTransaction } from 'firebase/firestore';
import { aperturaCatarro, camposSaldoCatarro, documentoCatarro, encadenarSaldosCatarro } from '../utils/saldosCatarro';

export async function leerCuentasCatarro(db) {
  const snap = await getDocs(query(collection(db, 'cuentasCatarro'), orderBy('fecha', 'asc')));
  if (snap.metadata?.fromCache) throw new Error('No hay conexión para verificar las cuentas de Catarro.');
  return snap.docs.map(documentoCatarro);
}

// Comparar datos editables, no campos calculados que otra nota puede actualizar.
// Firestore no garantiza el orden de las claves de un mapa.
export function firmaCuentaCatarro(cuenta) {
  const { fecha, items, itemsVenta, totalGeneralVenta, cobros, correcciones, abonos,
    observacion, tieneObservacion } = cuenta;
  return JSON.stringify({ apertura: aperturaCatarro(cuenta), fecha, items, itemsVenta, totalGeneralVenta, cobros, correcciones, abonos,
    observacion, tieneObservacion }, (_, valor) => {
    if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return valor;
    return Object.fromEntries(Object.keys(valor).sort().map(k => [k, valor[k]]));
  });
}

const conflicto = () => Object.assign(new Error(
  'La cuenta cambió en otro dispositivo. Revisa la versión actual antes de guardar.'
), { code: 'cuenta-modificada' });

// Los movimientos, el retiro del stash y el historial se confirman juntos.
// Las demás notas solo reciben los campos de saldo, nunca sus abonos ni partidas.
export async function confirmarCambiosCatarro(db, originales, cambios, opciones = {}) {
  const porId = new Map(originales.map(c => [c.id, c]));
  const nuevas = new Map(porId);
  const iniciales = encadenarSaldosCatarro(originales);
  const primera = iniciales[0];
  for (const [id, datos] of cambios) {
    if (opciones.crear === id) {
      if (porId.has(id) || originales.some(c => c.fecha === datos.fecha)) throw opciones.duplicada();
    } else if (!porId.has(id)) throw conflicto();
    if (datos === null) {
      if (!opciones.respaldar) throw new Error('Falta el respaldo de la cuenta.');
      nuevas.delete(id);
    } else {
      const apertura = id === primera?.id ? aperturaCatarro(primera) : 0;
      nuevas.set(id, { ...porId.get(id), ...datos, id, ...(apertura ? { saldoInicialCatarro: apertura } : {}) });
    }
  }
  const cadena = encadenarSaldosCatarro([...nuevas.values()]);
  const saldos = new Map(cadena.map(c => [c.id, camposSaldoCatarro(c)]));
  const antes = new Map(iniciales.map(c => [c.id, c]));
  const desde = [...cambios.keys()].flatMap(id => [porId.get(id)?.fecha, nuevas.get(id)?.fecha]).filter(Boolean).sort()[0];
  const derivados = cadena.filter(c => !cambios.has(c.id) &&
    (c.fecha >= desde || antes.get(c.id).estadoPagado !== c.estadoPagado) &&
    Object.entries(saldos.get(c.id)).some(([k, valor]) => porId.get(c.id)[k] !== valor));
  const ref = id => doc(db, 'cuentasCatarro', id);

  // Verificar dentro de la transacción las notas que se van a escribir.
  // El último cierre también cambia cuando alguien abona en una nota anterior.
  const ultimoId = iniciales[iniciales.length - 1]?.id;
  const ids = new Set([...cambios.keys(), ...derivados.map(c => c.id)]);
  if (ultimoId) ids.add(ultimoId);
  await runTransaction(db, async tx => {
    const actuales = new Map(await Promise.all([...ids].map(async id => [id, await tx.get(ref(id))])));
    for (const [id, actual] of actuales) {
      if (opciones.crear === id) {
        if (actual.exists()) throw opciones.duplicada();
        continue;
      }
      if (!actual.exists()) throw conflicto();
      const guardada = documentoCatarro(actual);
      const vista = porId.get(id);
      if (firmaCuentaCatarro(guardada) !== firmaCuentaCatarro(vista) ||
          (id === ultimoId && guardada.nuevoSaldoAcumulado !== vista.nuevoSaldoAcumulado)) {
        throw conflicto();
      }
    }
    if (opciones.adjuntar) await opciones.adjuntar(tx, cadena);
    for (const [id, datos] of cambios) {
      if (datos === null) {
        opciones.respaldar(tx, actuales.get(id).data());
        tx.delete(ref(id));
      } else {
        const actualizada = { ...datos, ...saldos.get(id) };
        if (nuevas.get(id).saldoInicialCatarro != null) actualizada.saldoInicialCatarro = nuevas.get(id).saldoInicialCatarro;
        if (opciones.crear === id) tx.set(ref(id), actualizada);
        else tx.update(ref(id), actualizada);
      }
    }
    for (const c of derivados) tx.update(ref(c.id), saldos.get(c.id));
  });
  return cadena;
}
