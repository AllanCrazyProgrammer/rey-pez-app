/**
 * Cuenta del día de Ozuna generada al imprimir su nota PDF desde embarques.
 *
 * La cuenta vive en `cuentasOzuna` (mismo documento que el módulo Cuentas Ozuna).
 * Los datos los arma `prepararDatosCuentaOzuna` (EmbarqueCuentasService); aquí solo
 * se decide si crear, reusar o actualizar y se arma la página del PDF.
 */
import { textoClientePDF } from '../constants/coloresClientes';
import { formatNumber } from './formatters';
import { idsDeCuenta, puedeAgregarEmbarque } from './cuentasPorEmbarque';

export const OZUNA_CLIENTE_ID = '4';
const ABONO_AUTOMATICO = /^Venta de (limpio|crudo): /;

/** Abono que el embarque calcula solo por las taras vendidas ("Venta de limpio/crudo: N taras × $100"). */
export const esAbonoAutomaticoOzuna = (abono) => ABONO_AUTOMATICO.test((abono && abono.descripcion) || '');

/**
 * Nota creada por un abono del asistente, todavía sin productos del embarque.
 * El embarque la completa; una nota con renglones capturados a mano no entra aquí.
 */
export function esNotaOzunaPendienteDeEmbarque(data) {
  if (!data || data.pendienteEmbarque !== true || data.firmaEmbarque) return false;
  return !(Array.isArray(data.items) && data.items.length);
}

/** Renglones de la cuenta de Ozuna sin precio (costo vacío, 0 o negativo). */
export function itemsOzunaSinPrecio(cuenta) {
  return ((cuenta && cuenta.items) || []).filter((item) => {
    const costo = Number(item && item.costo);
    return !Number.isFinite(costo) || costo <= 0;
  });
}

/**
 * La cuenta de Ozuna no se crea ni se reescribe si algún renglón no tiene precio:
 * quedaría con total $0 en esa medida y el saldo saldría mal.
 */
export function validarPreciosCuentaOzuna(cuenta) {
  const sinPrecio = itemsOzunaSinPrecio(cuenta);
  if (!sinPrecio.length) return;
  const detalle = sinPrecio
    .map((item) => `• ${item.medida || 'Sin medida'} (${formatNumber(item.kilos)} kg) - ${item.esVenta ? 'venta' : 'maquila'}`)
    .join('\n');
  const error = new Error(
    'NO SE PUEDE CREAR LA CUENTA DE OZUNA\n\n' +
    `${sinPrecio.length === 1 ? 'Esta medida no tiene' : 'Estas medidas no tienen'} precio:\n\n${detalle}\n\n` +
    'Ponle precio en el embarque y vuelve a intentarlo.'
  );
  error.code = 'cuenta-sin-precio';
  error.medidasSinPrecio = sinPrecio.map((item) => item.medida || '');
  throw error;
}

/** Items del embarque + abonos automáticos de venta, conservando los abonos manuales. */
export function fusionarNotaOzunaConEmbarque(guardada, nueva, origen) {
  const abonosManuales = (guardada.abonos || []).filter((a) => !ABONO_AUTOMATICO.test(a.descripcion || ''));
  const datos = {
    ...guardada,
    items: nueva.items,
    abonos: [...(nueva.abonos || []), ...abonosManuales],
    cobros: guardada.cobros || [],
    saldoAcumuladoAnterior: nueva.saldoAcumuladoAnterior,
    ultimaActualizacion: nueva.ultimaActualizacion,
  };
  if (origen) Object.assign(datos, origen);
  if (guardada.pendienteEmbarque) datos.pendienteEmbarque = false;
  const fusion = { ...datos, ...totales(datos) };
  Object.keys(fusion).forEach((clave) => {
    if (fusion[clave] === undefined) delete fusion[clave];
  });
  return fusion;
}

const num = (v) => Math.round((Number(v) || 0) * 100) / 100;

/** Parte de la cuenta que sale del embarque: items y abonos automáticos de venta. */
export function parteDelEmbarque(cuenta = {}) {
  return {
    items: (cuenta.items || []).map((i) => ({
      kilos: num(i.kilos),
      medida: String(i.medidaOriginal ?? i.medida ?? ''),
      costo: num(i.costo),
      esVenta: !!i.esVenta,
    })),
    abonos: (cuenta.abonos || [])
      .filter((a) => ABONO_AUTOMATICO.test(a.descripcion || ''))
      .map((a) => ({ descripcion: a.descripcion, monto: num(a.monto) })),
  };
}

/** Firma estable (djb2) de la parte que sale del embarque. */
export function firmaCuentaOzuna(cuenta) {
  const texto = JSON.stringify(parteDelEmbarque(cuenta));
  let h = 5381;
  for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) >>> 0;
  return h.toString(16);
}

const totales = (cuenta) => {
  const totalGeneral = (cuenta.items || []).reduce((s, i) => s + (Number(i.total) || 0), 0);
  const cobros = (cuenta.cobros || []).reduce((s, c) => s + (Number(c.monto) || 0), 0);
  const abonos = (cuenta.abonos || []).reduce((s, a) => s + (Number(a.monto) || 0), 0);
  const saldo = (Number(cuenta.saldoAcumuladoAnterior) || 0) + totalGeneral + cobros - abonos;
  return { totalGeneral, totalSaldo: saldo, nuevoSaldoAcumulado: saldo };
};

// Cada impresión puede cambiar solo el embarque que la originó. Los abonos
// manuales no pertenecen a ningún embarque y se conservan en la nota diaria.
export function integrarEmbarqueOzuna(guardada, nueva, embarqueId, ids) {
  const marcar = fila => ({ ...fila, embarqueId });
  const origenAnterior = fila => fila.embarqueId || (!guardada.origenIncompleto && ids.length === 1 ? ids[0] : null);
  const conservar = filas => (filas || [])
    .filter(fila => origenAnterior(fila) !== embarqueId)
    .map(fila => ({ ...fila, embarqueId: origenAnterior(fila) }));
  const datos = {
    ...guardada,
    embarqueId: null, // No atribuir toda la nota a una sola carga en versiones anteriores.
    embarqueIds: [...new Set([...ids, embarqueId])],
    items: [...conservar(guardada.items), ...nueva.items.map(marcar)],
    abonos: [
      ...conservar((guardada.abonos || []).filter(esAbonoAutomaticoOzuna)),
      ...(nueva.abonos || []).map(marcar),
      ...(guardada.abonos || []).filter(a => !esAbonoAutomaticoOzuna(a)),
    ],
    saldoAcumuladoAnterior: nueva.saldoAcumuladoAnterior,
    ultimaActualizacion: nueva.ultimaActualizacion,
  };
  // Una edición manual previa sigue protegida al sumar una segunda carga.
  if (guardada.firmaEmbarque === firmaCuentaOzuna(guardada)) datos.firmaEmbarque = firmaCuentaOzuna(datos);
  return { ...datos, ...totales(datos) };
}

/**
 * Decide qué hacer con la cuenta del día.
 * @param {Array<{id:string,data:object}>} existentes cuentas de esa fecha
 * @param {object} nueva datos de prepararDatosCuentaOzuna
 * @param {string} embarqueId
 * @returns {{accion:'crear'|'reusar'|'actualizar'|'manual', id?:string, datos:object, aviso?:string}}
 */
export function decidirCuentaOzunaNota(existentes, nueva, embarqueId) {
  const firma = firmaCuentaOzuna(nueva);
  const origen = { embarqueId: String(embarqueId || ''), firmaEmbarque: firma };
  if (embarqueId && embarqueId !== 'nuevo') origen.embarqueIds = [origen.embarqueId];
  if (!existentes.length) return { accion: 'crear', datos: { ...nueva, ...origen } };

  const { id, data: guardada } = existentes[0];
  const aviso = existentes.length > 1 ? `Hay ${existentes.length} cuentas de Ozuna para ${nueva.fecha}; se usó ${id}.` : undefined;
  // El saldo anterior guardado puede estar desfasado (se editaron días previos);
  // se usa siempre el recalculado, igual que la pantalla Cuentas Ozuna.
  const saldoCambio = num(guardada.saldoAcumuladoAnterior) !== num(nueva.saldoAcumuladoAnterior);
  const data = { ...guardada, saldoAcumuladoAnterior: nueva.saldoAcumuladoAnterior };
  const conSaldo = { ...data, ...totales(data) };
  // Abono dictado antes de que exista el embarque: se completa esta misma nota.
  if (esNotaOzunaPendienteDeEmbarque(guardada)) {
    return {
      accion: 'actualizar', id,
      datos: fusionarNotaOzunaConEmbarque(guardada, nueva, origen),
      aviso,
    };
  }
  const ids = idsDeCuenta(data);
  const agregar = existentes.length === 1 && puedeAgregarEmbarque(data, origen.embarqueId);
  if (agregar && !ids.length) {
    return { accion: 'actualizar', id, datos: fusionarNotaOzunaConEmbarque(data, nueva, origen) };
  }
  if (agregar && nueva.items.length) {
    return { accion: 'actualizar', id, datos: integrarEmbarqueOzuna(data, nueva, origen.embarqueId, ids) };
  }
  const ligada = data.firmaEmbarque && ids.includes(origen.embarqueId);
  // Sin firma o editada a mano en Cuentas Ozuna: no se pisan sus renglones.
  if (!ligada || firmaCuentaOzuna(data) !== data.firmaEmbarque) {
    return {
      accion: 'manual', id, datos: conSaldo,
      aviso: [aviso, `La cuenta de Ozuna del ${nueva.fecha} fue creada o editada a mano; se imprimió tal cual y no se modificó.`].filter(Boolean).join(' '),
    };
  }
  const esMultiple = ids.length > 1;
  const firmaAnterior = esMultiple ? firmaCuentaOzuna({
    items: data.items.filter(i => i.embarqueId === origen.embarqueId),
    abonos: data.abonos.filter(a => a.embarqueId === origen.embarqueId),
  }) : data.firmaEmbarque;
  if (firmaAnterior === firma) {
    return saldoCambio
      ? { accion: 'actualizar', id, datos: conSaldo, aviso }
      : { accion: 'reusar', id, datos: guardada, aviso };
  }

  // Cambió el embarque: se reemplazan items y abonos automáticos; se conservan cobros y abonos manuales.
  return {
    accion: 'actualizar', id,
    datos: esMultiple ? integrarEmbarqueOzuna(data, nueva, origen.embarqueId, ids)
      : fusionarNotaOzunaConEmbarque(data, nueva, origen),
    aviso,
  };
}

/**
 * Crea, actualiza o reusa la cuenta. `repo` hace la E/S:
 *  buscarPorFecha(fecha) -> [{id,data}], crear(fecha, datos) -> id, actualizar(id, datos)
 */
export async function sincronizarCuentaOzunaNota({ embarqueId, nueva, repo }) {
  const existentes = await repo.buscarPorFecha(nueva.fecha);
  const r = decidirCuentaOzunaNota(existentes, nueva, embarqueId);
  if (r.accion === 'crear') r.id = await repo.crear(nueva.fecha, r.datos);
  if (r.accion === 'actualizar') await repo.actualizar(r.id, r.datos);
  return r;
}

const fechaLarga = (fecha) =>
  new Date(`${String(fecha).slice(0, 10)}T00:00:00`).toLocaleDateString('es-ES', { year: 'numeric', month: 'long', day: 'numeric' });

/** Página pdfmake con las mismas tablas que "Imprimir" en Cuentas Ozuna. */
export function paginaCuentaOzunaPdf(cuenta) {
  const t = totales(cuenta);
  const $ = (v) => `$${formatNumber(v)}`;
  const fila = (a, b, bold) => [{ text: a, bold }, { text: b, bold }];
  return [
    { text: `Cuentas Ozuna - ${fechaLarga(cuenta.fecha)}`, ...textoClientePDF('ozuna'), fontSize: 26, bold: true, alignment: 'center', margin: [0, 0, 0, 12] },
    { text: 'Detalles de la cuenta', fontSize: 22, bold: true, margin: [0, 6, 0, 6] },
    {
      table: {
        headerRows: 1, widths: ['*', '*', '*', '*'],
        body: [
          ['Kilos', 'Medida', 'Costo', 'Total'].map((h) => ({ text: h, bold: true })),
          ...(cuenta.items || []).map((i) => [formatNumber(i.kilos), String(i.medidaOriginal ?? i.medida ?? ''), $(i.costo), $(i.total)]),
          [{ text: 'Total', bold: true, colSpan: 3, alignment: 'right' }, {}, {}, { text: $(t.totalGeneral), bold: true }],
        ],
      },
      fontSize: 16, margin: [0, 0, 0, 16],
    },
    { text: 'Resumen de saldo', fontSize: 22, bold: true, margin: [0, 6, 0, 6] },
    {
      table: {
        widths: ['*', 'auto'],
        body: [
          fila('Saldo Anterior', $(cuenta.saldoAcumuladoAnterior)),
          fila('Saldo Hoy', $(t.totalGeneral)),
          ...(cuenta.cobros || []).map((c) => fila(c.descripcion || '', $(c.monto))),
          ...(cuenta.abonos || []).map((a) => fila(`${a.descripcion || ''} (Abono)`, `-${$(a.monto)}`)),
          fila('Total', $(t.totalSaldo), true),
        ],
      },
      fontSize: 16,
    },
  ];
}
