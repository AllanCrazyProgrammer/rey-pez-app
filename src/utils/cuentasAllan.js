// Los documentos antiguos conservan sus precios por kilo en pesos.
// Redondear en cada movimiento permite liquidar exactamente el importe mostrado.
export const numero = valor => Number.isFinite(Number(valor)) ? Number(valor) : 0;
const centavos = n => Math.round(numero(n) * 100);
export const pesos = n => centavos(n) / 100;
export const importe = (kilos, precio) => Math.round(centavos(kilos) * centavos(precio) / 100) / 100;
const suma = (filas, campo) => filas.reduce((n, fila) => n + centavos(fila[campo]), 0) / 100;
const porFecha = (a, b) => String(a.fecha || '').localeCompare(String(b.fecha || '')) || String(a.id).localeCompare(String(b.id));
const recientes = (a, b) => porFecha(b, a);
const producto = valor => String(valor || '').trim() || 'General';
const nombre = valor => producto(valor).toLocaleLowerCase('es');
const movimientos = lista => (lista || []).map(m => ({ ...m, monto: pesos(m.monto) })).sort(recientes);

function prepararVenta(v, compra) {
  const cobros = movimientos(v.cobros);
  const cobrado = suma(cobros, 'monto');
  const total = importe(v.kilos, v.totalVenta);
  return {
    ...v, folio: compra ? compra.folio : '', producto: compra ? compra.producto : producto(v.producto),
    cliente: String(v.cliente || '').trim() || 'Cliente sin nombre',
    kilosCrudo: numero(v.kilosCrudo ?? v.kilos), kilos: numero(v.kilos), totalVenta: numero(v.totalVenta),
    importe: total, cobros, cobrado, saldo: pesos(total - cobrado),
    cobranzaConfirmada: v.cobranzaConfirmada === true || cobros.length > 0 || total === 0
  };
}

function prepararLote(e) {
  return {
    ...e, fecha: e.fecha || '', folio: e.id.slice(-6).toUpperCase(), proveedor: String(e.proveedor || e.vendedor || '').trim() || 'Proveedor sin especificar',
    sinPrecio: !String(e.precio ?? '').trim() || !Number.isFinite(Number(e.precio)) || Number(e.precio) < 0,
    producto: producto(e.producto), kilos: numero(e.kilos), precio: numero(e.precio),
    pagadoInicial: pesos(e.pagadoInicial), totalCompra: importe(e.kilos, e.precio),
    notas: e.notas || '', ventas: [], abonos: [], gastos: movimientos(e.gastos), kilosCrudoUtilizados: 0
  };
}

// Costear la diferencia acumulada evita que el redondeo de varias salidas
// deje centavos en el inventario de un lote agotado.
function asignar(lote, venta) {
  const anterior = lote.kilosCrudoUtilizados;
  lote.kilosCrudoUtilizados = pesos(anterior + venta.kilosCrudo);
  const costo = lote.sinPrecio ? null : pesos(importe(lote.kilosCrudoUtilizados, lote.precio) - importe(anterior, lote.precio));
  lote.ventas.push({ ...venta, costo });
}

function distribuirVentas(lotes, ventas, porId) {
  const sinLote = [];
  const antiguas = [];
  for (const v of ventas) {
    const lote = porId.get(v.entradaId);
    if (lote) asignar(lote, v);
    else if (!v.entradaId) antiguas.push(v);
    else sinLote.push(v);
  }
  // Las ventas previas a la introducción de entradaId se repartían por producto.
  // Nunca consumir compras posteriores ni reasignar un vínculo explícito roto.
  for (const v of antiguas) {
    let crudo = v.kilosCrudo;
    let kilos = v.kilos;
    let ingreso = v.importe;
    for (const lote of lotes) {
      if (crudo <= 0) break;
      if (!v.fecha || !lote.fecha || lote.fecha > v.fecha || nombre(lote.producto) !== nombre(v.producto)) continue;
      const tomar = Math.min(crudo, pesos(lote.kilos - lote.kilosCrudoUtilizados));
      if (tomar <= 0) continue;
      const kg = pesos(kilos * tomar / crudo);
      const parte = pesos(ingreso * tomar / crudo);
      asignar(lote, { ...v, kilosCrudo: tomar, kilos: kg, importe: parte,
        segmentoId: v.id + '-' + lote.id, asignacionHistorica: true });
      crudo = pesos(crudo - tomar);
      kilos = pesos(kilos - kg);
      ingreso = pesos(ingreso - parte);
    }
    if (crudo > 0 || ingreso > 0) sinLote.push({ ...v, kilosCrudo: crudo, kilos, importe: ingreso });
  }
  return sinLote;
}

function cerrarLote(lote) {
  const ingresos = suma(lote.ventas, 'importe');
  const costoVendido = suma(lote.ventas, 'costo');
  const totalGastos = suma(lote.gastos, 'monto');
  const totalAbonos = pesos(lote.pagadoInicial + suma(lote.abonos, 'monto'));
  const kilosInventario = pesos(lote.kilos - lote.kilosCrudoUtilizados);
  return {
    ...lote, ventas: lote.ventas.sort(recientes), kilosVendidos: suma(lote.ventas, 'kilos'),
    kilosInventario, agotado: kilosInventario <= 0,
    porcentajeExistencia: lote.kilos > 0 ? Math.max(0, Math.min(100, kilosInventario * 100 / lote.kilos)) : 0,
    ingresos, costoVendido, totalGastos, totalAbonos,
    utilidad: lote.sinPrecio ? 0 : pesos(ingresos - costoVendido),
    neta: pesos((lote.sinPrecio ? 0 : ingresos - costoVendido) - totalGastos),
    deuda: Math.max(0, pesos(lote.totalCompra - totalAbonos)),
    valorInventario: pesos(lote.totalCompra - costoVendido)
  };
}

function libroCaja(lotes, ventas, abonos, caja) {
  const filas = caja.map(m => ({ ...m, concepto: m.tipo === 'aporte' ? 'Aportación' : 'Retiro', manual: true }));
  for (const lote of lotes) {
    const referencia = lote.proveedor + ' · #' + lote.folio;
    if (lote.pagadoInicial) filas.push({ tipo: 'pago', id: lote.id, fecha: lote.fecha, monto: lote.pagadoInicial,
      concepto: 'Pago inicial · ' + referencia });
    for (const gasto of lote.gastos) filas.push({ ...gasto, tipo: 'gasto', concepto: gasto.concepto + ' · ' + referencia });
  }
  const porId = new Map(lotes.map(l => [l.id, l]));
  for (const a of abonos) {
    const l = porId.get(a.entradaId);
    filas.push({ ...a, tipo: 'abono', concepto: l ? 'Abono a ' + l.proveedor + ' · #' + l.folio : 'Abono sin lote' });
  }
  for (const v of ventas) {
    for (const c of v.cobros) filas.push({ ...c, tipo: 'cobro', concepto: 'Cobro a ' + v.cliente + (v.folio ? ' · #' + v.folio : '') });
  }
  return filas.sort(recientes);
}

export function analizarCuentasAllan({ entradas = [], ventas = [], abonos = [], caja = [], local = false }) {
  const compras = entradas.map(prepararLote).sort(porFecha);
  const porId = new Map(compras.map(l => [l.id, l]));
  const avisos = [];
  const pagos = movimientos(abonos);
  for (const p of pagos) {
    const lote = porId.get(p.entradaId);
    if (lote) lote.abonos.push(p);
    else avisos.push('Hay un abono sin lote. Revisa los pagos a proveedores.');
  }
  const originales = ventas.map(v => prepararVenta(v, porId.get(v.entradaId))).sort(porFecha);
  const ventasSinLote = distribuirVentas(compras, originales, porId);
  const lotes = compras.map(cerrarLote).sort(recientes);
  const libros = libroCaja(lotes, originales, pagos, movimientos(caja));
  const porConfirmar = originales.filter(v => !v.cobranzaConfirmada);
  const porCobrar = suma(originales.filter(v => v.cobranzaConfirmada && v.saldo > 0), 'saldo');
  const cobrado = suma(originales, 'cobrado');
  const pagado = pesos(suma(pagos, 'monto') + suma(lotes, 'pagadoInicial'));
  const aportes = suma(caja.filter(m => m.tipo === 'aporte'), 'monto');
  const retiros = suma(caja.filter(m => m.tipo === 'retiro'), 'monto');
  const deuda = suma(lotes, 'deuda');
  const gastos = suma(lotes, 'totalGastos');
  const utilidad = suma(lotes, 'utilidad');
  const neta = pesos(utilidad - gastos);
  const saldoCaja = pesos(aportes + cobrado - pagado - gastos - retiros);
  const libre = pesos(saldoCaja - deuda);
  for (const l of lotes) {
    if (l.sinPrecio) avisos.push('Falta el precio de la compra #' + l.folio + '. Corrígelo para incluir sus ventas en la utilidad.');
    if (l.ventas.some(v => v.fecha && v.fecha < l.fecha)) avisos.push('El lote #' + l.folio + ' tiene ventas anteriores a su compra.');
    if (l.kilosInventario < 0) avisos.push('El lote #' + l.folio + ' tiene más salidas que kilos comprados.');
    if (l.totalAbonos > l.totalCompra) avisos.push('Los pagos del lote #' + l.folio + ' superan la compra.');
  }
  if (originales.some(v => v.saldo < 0)) avisos.push('Hay cobros mayores que el importe de su venta.');
  const parcial = local || porConfirmar.length > 0 || ventasSinLote.length > 0 || avisos.length > 0;
  // La aportación puede financiar inventario, pero no convertir una venta a crédito en utilidad cobrada.
  const utilidadCobrada = pesos(neta - retiros - porCobrar);
  const resumen = {
    kilosInventario: suma(lotes, 'kilosInventario'), valorInventario: suma(lotes, 'valorInventario'),
    lotesActivos: lotes.filter(l => !l.agotado).length, totalVentas: suma(originales, 'importe'),
    kilosVendidos: suma(originales, 'kilos'), sinCostear: suma(ventasSinLote, 'importe'),
    costoVendido: suma(lotes, 'costoVendido'), utilidad, gastos, neta,
    deuda, deudaAgotados: suma(lotes.filter(l => l.agotado), 'deuda'), totalCompras: suma(lotes, 'totalCompra'),
    cobrado, porCobrar, porConfirmar: suma(porConfirmar, 'importe'),
    sinConfirmar: porConfirmar.length, pagado, aportes, retiros, saldoCaja, libre, parcial,
    utilidadCobrada, retirable: parcial ? null : Math.max(0, Math.min(libre, utilidadCobrada))
  };
  return { lotes, ventas: originales.reverse(), ventasSinLote, resumen, movimientos: libros, avisos };
}

// Deuda con su papá: libro aparte, no toca caja, utilidad ni proveedores.
// Saldo = cargos − abonos.
export function analizarDeudaPapa(movimientosPapa = []) {
  const filas = movimientos(movimientosPapa);
  const cargos = suma(filas.filter(m => m.tipo === 'cargo'), 'monto');
  const abonado = suma(filas.filter(m => m.tipo === 'abono'), 'monto');
  return { movimientos: filas, cargos, abonado, saldo: pesos(cargos - abonado) };
}

export function agruparProveedoresAllan(lotes, todos = false) {
  const grupos = new Map();
  for (const lote of lotes) {
    if (!todos && lote.deuda <= 0) continue;
    const nombre = lote.proveedor.trim().replace(/\s+/g, ' ');
    const clave = nombre.toLocaleLowerCase('es');
    if (!grupos.has(clave)) grupos.set(clave, { clave, nombre, lotes: [] });
    grupos.get(clave).lotes.push(lote);
  }
  return Array.from(grupos.values(), ({ clave, nombre, lotes }) => ({
    clave,
    nombre,
    lotes: lotes.sort((a, b) => Number(!a.deuda) - Number(!b.deuda) || a.fecha.localeCompare(b.fecha)),
    compras: suma(lotes, 'totalCompra'),
    pagado: suma(lotes, 'totalAbonos'),
    deuda: suma(lotes, 'deuda')
  })).sort((a, b) => b.deuda - a.deuda || a.nombre.localeCompare(b.nombre, 'es'));
}
