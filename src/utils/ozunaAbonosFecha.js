/**
 * Fecha de los abonos de Ozuna (la que se muestra en el menú de cuentas).
 * Mismo campo y formato que Catarro: `fechaAbono` (YYYY-MM-DD, día de México) y
 * texto "lunes 08/dic/26". Los abonos viejos sin `fechaAbono` usan el día en que
 * se capturaron (`fechaRegistro`), si lo tienen.
 */
import { fechaISOEnMexico, formatearFechaAbonoCatarro } from './fechaAbonoCatarro';
import { esAbonoAutomaticoOzuna } from './ozunaCuentaNota';

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

export const fechaHoyAbonoOzuna = (ahora = new Date()) => fechaISOEnMexico(ahora);

/** Fecha (YYYY-MM-DD) del abono, o null si no se sabe. */
export function fechaDeAbonoOzuna(abono) {
  if (!abono || typeof abono !== 'object') return null;
  const fechaAbono = String(abono.fechaAbono || '').slice(0, 10);
  if (FECHA_ISO.test(fechaAbono)) return fechaAbono;
  if (abono.fechaRegistro) {
    const registro = new Date(abono.fechaRegistro);
    if (!Number.isNaN(registro.getTime())) return fechaISOEnMexico(registro);
  }
  return null;
}

export const textoFechaAbonoOzuna = (fecha) => (fecha ? formatearFechaAbonoCatarro(fecha) : '');

/**
 * Abonos capturados a mano (sin los automáticos por taras vendidas), con su fecha
 * para el menú, del más viejo al más reciente; los que no tienen fecha van al final.
 */
export function abonosConFechaOzuna(abonos) {
  return (abonos || [])
    .filter((abono) => abono && !esAbonoAutomaticoOzuna(abono))
    .map((abono, indice) => {
      const fecha = fechaDeAbonoOzuna(abono);
      const monto = Number(abono.monto);
      return {
        indice,
        monto: Number.isFinite(monto) ? monto : 0,
        fecha,
        fechaTexto: textoFechaAbonoOzuna(fecha),
        descripcion: String(abono.descripcion || '').trim()
      };
    })
    .sort((a, b) => {
      if (a.fecha && b.fecha && a.fecha !== b.fecha) return a.fecha < b.fecha ? -1 : 1;
      if (Boolean(a.fecha) !== Boolean(b.fecha)) return a.fecha ? -1 : 1;
      return a.indice - b.indice;
    });
}

/** Abono nuevo desde el menú: guarda el día elegido y cuándo se capturó. */
export function crearAbonoOzuna({ monto, descripcion, fecha }, ahora = new Date()) {
  const fechaTexto = String(fecha || '').slice(0, 10);
  return {
    descripcion: String(descripcion || '').trim() || 'Abono',
    monto: Number(monto),
    fechaAbono: FECHA_ISO.test(fechaTexto) ? fechaTexto : fechaISOEnMexico(ahora),
    fechaRegistro: ahora.toISOString()
  };
}
