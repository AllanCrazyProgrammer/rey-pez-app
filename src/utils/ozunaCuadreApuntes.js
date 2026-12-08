/**
 * Marca "Cuadrado con apuntes" de las cuentas de Ozuna: el día hasta el que se
 * cuadraron las cuentas de la app con los apuntes en papel.
 *
 * Es UNA sola marca ("hasta aquí"), guardada aparte en
 * `configuracion/ozunaCuadreApuntes`, nunca en los documentos de `cuentasOzuna`:
 * así marcar o desmarcar no puede tocar saldos, abonos ni cobros, y la marca
 * sobrevive si la cuenta del día se borra y se vuelve a crear.
 */

export const DOC_CUADRE_APUNTES_OZUNA = Object.freeze(['configuracion', 'ozunaCuadreApuntes']);

const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

function fechaValida(fecha) {
  const texto = typeof fecha === 'string' ? fecha.slice(0, 10) : '';
  return FECHA_ISO.test(texto) ? texto : null;
}

/** Fecha marcada (YYYY-MM-DD) del documento de configuración, o null si no hay marca. */
export function fechaMarcaCuadre(data) {
  if (!data) return null;
  return fechaValida(data.fecha);
}

/** ¿Esta tarjeta es el día marcado? Las tarjetas "Sin nota registrada" nunca se marcan. */
export function esCuentaMarcada(cuenta, fechaMarca) {
  if (!cuenta || cuenta.missingNota || !fechaMarca) return false;
  return fechaValida(cuenta.fecha) === fechaMarca;
}

/**
 * Qué guardar al pulsar el botón de una tarjeta.
 * - Si la tarjeta ya es la marcada: quitar la marca (`fecha: null`).
 * - Si no: marcarla; reemplaza a la marca anterior (solo hay una).
 */
export function datosAlternarMarca(cuenta, fechaMarcaActual, ahora = new Date()) {
  if (esCuentaMarcada(cuenta, fechaMarcaActual)) {
    return {
      accion: 'quitar',
      datos: { fecha: null, cuentaId: null, actualizadoEn: ahora.toISOString() }
    };
  }
  const fecha = fechaValida(cuenta && cuenta.fecha);
  if (!fecha || (cuenta && cuenta.missingNota)) return null;
  return {
    accion: 'marcar',
    datos: { fecha, cuentaId: cuenta.id || null, actualizadoEn: ahora.toISOString() }
  };
}

/** Página (1..n) en la que aparece la fecha marcada en la lista ya ordenada, o null. */
export function paginaDeFechaMarcada(cuentas, fechaMarca, porPagina = 10) {
  if (!fechaMarca || !Array.isArray(cuentas) || porPagina <= 0) return null;
  const indice = cuentas.findIndex((c) => esCuentaMarcada(c, fechaMarca));
  return indice >= 0 ? Math.floor(indice / porPagina) + 1 : null;
}

/** Cuántos días con nota hay después de la marca (los que faltan por cuadrar). */
export function diasDespuesDeMarca(cuentas, fechaMarca) {
  if (!fechaMarca || !Array.isArray(cuentas)) return 0;
  return cuentas.filter((c) => {
    if (!c || c.missingNota) return false;
    const fecha = fechaValida(c.fecha);
    return Boolean(fecha) && fecha > fechaMarca;
  }).length;
}
