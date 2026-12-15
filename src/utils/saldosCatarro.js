import { redondearCentavos } from './dinero';

export const centavosCatarro = valor => Math.round(redondearCentavos(valor) * 100);
const sumar = filas => (filas || []).reduce((s, fila) => s + centavosCatarro(fila?.monto), 0);

export function fechaCuentaCatarro(fecha) {
  if (typeof fecha?.toDate === 'function') fecha = fecha.toDate();
  return (fecha instanceof Date ? fecha.toISOString() : String(fecha || '')).slice(0, 10);
}

// El identificador de Firestore tiene prioridad sobre un id antiguo dentro del documento.
export function documentoCatarro(doc) {
  const datos = doc.data();
  return { ...datos, id: doc.id, fecha: fechaCuentaCatarro(datos.fecha) };
}

// Redondear una sola vez el total de venta, conservando kilos y precios por partida.
export function redondearTotalVentaCatarro(total) {
  return Math.round(redondearCentavos(total));
}

export function importePartidaCatarro(item) {
  const kilos = item.kilosVenta ?? item.kilos;
  if (kilos == null || item.precioVenta == null) return Number(item.totalVenta) || 0;
  return (Number(kilos) || 0) * (Number(item.precioVenta) || 0);
}

// Algunas cuentas antiguas solo tienen partidas de costo y una venta global.
export function partidasVentaCatarro(cuenta) {
  if (cuenta.itemsVenta) return cuenta.itemsVenta;
  return cuenta.items?.some(i => i.precioVenta != null || i.totalVenta != null) ? cuenta.items : [];
}

export function ventaCatarro(cuenta) {
  const partidas = partidasVentaCatarro(cuenta);
  // Hay notas anteriores a las partidas desglosadas, con venta en centavos.
  if (!partidas?.length) return redondearCentavos(cuenta.totalGeneralVenta);
  return redondearTotalVentaCatarro(partidas.reduce((s, item) => s + importePartidaCatarro(item), 0));
}

export function saldoDiaCatarro(cuenta) {
  return (centavosCatarro(ventaCatarro(cuenta)) - sumar(cuenta.cobros)
    - sumar(cuenta.correcciones) - sumar(cuenta.abonos)) / 100;
}

// Centavos enteros: un residuo menor a medio centavo (0.004, o 8292.20 − 8292.1999)
// no deja la cuenta como "No pagado".
export function estaPagadoCatarro(saldo) {
  const centavos = Math.round(Number(saldo) * 100);
  return Number.isFinite(centavos) && centavos <= 0;
}

// Un corte de apertura sin partidas ni movimientos puede traer únicamente el
// importe de arranque. Conservarlo por separado al registrar su primer abono.
export function aperturaCatarro(cuenta) {
  if (!cuenta) return 0;
  if (cuenta.saldoInicialCatarro != null) return redondearCentavos(cuenta.saldoInicialCatarro);
  if (cuenta.totalGeneralVenta == null && !cuenta.itemsVenta && !cuenta.items &&
      !cuenta.cobros && !cuenta.correcciones && !cuenta.abonos) {
    return redondearCentavos(cuenta.nuevoSaldoAcumulado);
  }
  return 0;
}

// El cierre es histórico. El pendiente de cada nota sí puede bajar con pagos
// posteriores. Cada abono cubre primero su nota y solo su excedente cubre
// las más antiguas. El resto queda a favor sin mover ni duplicar abonos.
export function encadenarSaldosCatarro(cuentas, saldoInicial = 0) {
  const cadena = cuentas.map(c => ({ ...c, fecha: fechaCuentaCatarro(c.fecha) }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || String(a.id).localeCompare(String(b.id)));
  let saldo = centavosCatarro(saldoInicial);
  let inicialPendiente = Math.max(0, saldo);
  let primera = 0;
  for (const cuenta of cadena) {
    const apertura = cuenta === cadena[0] ? centavosCatarro(aperturaCatarro(cuenta)) : 0;
    const neto = apertura + centavosCatarro(saldoDiaCatarro(cuenta));
    cuenta.saldoAcumuladoAnterior = (saldo + apertura) / 100;
    cuenta.pendienteNota = Math.max(0, neto + Math.min(0, saldo)) / 100;
    saldo += neto;
    cuenta.nuevoSaldoAcumulado = saldo / 100;
    let disponible = Math.max(0, -neto);
    const aplicado = Math.min(inicialPendiente, disponible);
    inicialPendiente -= aplicado;
    disponible -= aplicado;
    while (disponible && cadena[primera] !== cuenta) {
      const anterior = cadena[primera];
      const pendiente = centavosCatarro(anterior.pendienteNota);
      const pago = Math.min(disponible, pendiente);
      anterior.pendienteNota = (pendiente - pago) / 100;
      disponible -= pago;
      if (!anterior.pendienteNota) primera++;
    }
  }
  for (const cuenta of cadena) cuenta.estadoPagado = cuenta.pendienteNota === 0;
  return cadena;
}

export function saldoAnteriorCatarro(cuentas, fecha, id) {
  const anteriores = cuentas.filter(c => (!id || c.id !== id) && (c.fecha < fecha ||
    (c.fecha === fecha && id && String(c.id).localeCompare(id) < 0)));
  const cadena = encadenarSaldosCatarro(anteriores);
  return cadena.length ? cadena[cadena.length - 1].nuevoSaldoAcumulado : aperturaCatarro(cuentas.find(c => c.id === id));
}

export function camposSaldoCatarro({ saldoAcumuladoAnterior, nuevoSaldoAcumulado, estadoPagado }) {
  return { saldoAcumuladoAnterior, nuevoSaldoAcumulado, estadoPagado };
}

// La cuenta que se está guardando entra una sola vez, con los datos del formulario,
// y la cadena arranca en el saldo anterior a ese día (no en el saldo que ya lo incluye).
export function aplicarCadenaCatarro({ saldoAnterior = 0, cuentaActual, cuentas = [] }) {
  const fechaActual = cuentaActual.fecha;
  const porId = new Map();
  for (const cuenta of cuentas) {
    if (!cuenta || cuenta.fecha < fechaActual || cuenta.id === cuentaActual.id) continue;
    porId.set(cuenta.id, cuenta);
  }
  porId.set(cuentaActual.id, { ...cuentaActual, fecha: fechaActual });
  return encadenarSaldosCatarro([...porId.values()], saldoAnterior);
}

export function resumenExcedenteCatarro(saldo, posteriores = []) {
  const excedente = Math.max(0, redondearCentavos(-saldo));
  let aFavor = excedente;
  const aplicaciones = [];
  for (const cuenta of [...posteriores].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const monto = redondearCentavos(Math.min(aFavor, Math.max(0, saldoDiaCatarro(cuenta))));
    if (monto > 0) aplicaciones.push({ id: cuenta.id, fecha: cuenta.fecha, monto });
    aFavor = redondearCentavos(aFavor - monto);
    if (aFavor === 0) break;
  }
  return { excedente, aplicaciones, aFavor };
}
