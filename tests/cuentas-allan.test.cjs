const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');

const { analizarCuentasAllan: analizar, importe } = loadSource('src/utils/cuentasAllan.js');

const compra = (cambios = {}) => ({
  id: 'lote-a', proveedor: 'Mar', fecha: '2026-01-01', producto: 'Mediano',
  kilos: 10, precio: 10, pagadoInicial: 0, ...cambios
});
const venta = (cambios = {}) => ({
  id: 'venta-a', entradaId: 'lote-a', fecha: '2026-01-05', producto: 'Mediano', cliente: 'Sol',
  kilosCrudo: 10, kilos: 10, totalVenta: 15, ...cambios
});
const pago = (monto, id = 'pago-a') => ({ id, monto, fecha: '2026-01-06' });

test('sin actividad, la caja, la deuda y el retiro disponible son cero', () => {
  const { resumen, movimientos, avisos } = analizar({});
  assert.equal(resumen.saldoCaja, 0);
  assert.equal(resumen.deuda, 0);
  assert.equal(resumen.retirable, 0);
  assert.equal(resumen.parcial, false);
  assert.deepEqual(movimientos, []);
  assert.deepEqual(avisos, []);
});

test('documentos antiguos con números en texto y sin cobros quedan por confirmar', () => {
  const entradas = [{ id: 'lote-a', vendedor: ' Mar ', fecha: '2026-01-01', kilos: '10', precio: '10' }];
  const ventas = [{ id: 'v', entradaId: 'lote-a', fecha: '2026-01-02', kilos: '4', totalVenta: '15' }];
  const { lotes: [lote], ventas: [original], resumen } = analizar({ entradas, ventas });
  assert.equal(lote.proveedor, 'Mar');
  assert.equal(lote.pagadoInicial, 0);
  assert.equal(lote.kilosCrudoUtilizados, 4);
  assert.equal(lote.kilosInventario, 6);
  assert.equal(lote.valorInventario, 60);
  assert.equal(original.cobranzaConfirmada, false);
  assert.equal(resumen.totalVentas, 60);
  assert.equal(resumen.utilidad, 20);
  assert.equal(resumen.porConfirmar, 60);
  assert.equal(resumen.sinConfirmar, 1);
  assert.equal(resumen.porCobrar, 0);
  assert.equal(resumen.cobrado, 0);
  assert.equal(resumen.saldoCaja, 0);
  assert.equal(resumen.parcial, true);
  assert.equal(resumen.retirable, null);
  assert.equal('cobros' in ventas[0], false);
  assert.equal('pagadoInicial' in entradas[0], false);
});

test('confirmar crédito, cobrar por partes y liquidar actualiza la caja sin duplicar ventas', () => {
  const analizarVenta = cambios => analizar({ entradas: [compra()], ventas: [venta(cambios)] });
  const credito = analizarVenta({ cobranzaConfirmada: true }).resumen;
  assert.equal(credito.porConfirmar, 0);
  assert.equal(credito.porCobrar, 150);
  assert.equal(credito.saldoCaja, 0);
  assert.equal(credito.libre, -100);
  assert.equal(credito.retirable, 0);
  const primero = pago('55.10');
  const parcial = analizarVenta({ cobros: [primero] });
  assert.equal(parcial.ventas[0].cobranzaConfirmada, true);
  assert.equal(parcial.ventas[0].saldo, 94.9);
  assert.equal(parcial.resumen.porCobrar, 94.9);
  assert.equal(parcial.resumen.saldoCaja, 55.1);
  const final = analizarVenta({ cobros: [primero, { ...pago(94.9, 'pago-b'), fecha: '2026-01-08' }] });
  assert.equal(final.resumen.totalVentas, 150);
  assert.equal(final.resumen.cobrado, 150);
  assert.equal(final.resumen.porCobrar, 0);
  assert.equal(final.resumen.parcial, false);
  assert.equal(final.resumen.retirable, 50);
  assert.deepEqual(final.movimientos.map(m => m.monto), [94.9, 55.1]);
});

test('ventas al proveedor no compensan automáticamente la deuda y cada cobro conserva su estado', () => {
  const { resumen } = analizar({
    entradas: [compra()],
    ventas: [
      venta({ cliente: 'Mar', kilosCrudo: 4, kilos: 4, cobros: [pago(25)] }),
      venta({ cliente: 'Mar', id: 'v2', kilosCrudo: 3, kilos: 3, cobranzaConfirmada: true }),
      venta({ id: 'v3', kilosCrudo: 2, kilos: 2 }),
      venta({ id: 'v4', kilosCrudo: 1, kilos: 1, totalVenta: 0 })
    ]
  });
  assert.equal(resumen.deuda, 100);
  assert.equal(resumen.pagado, 0);
  assert.equal(resumen.porConfirmar, 30);
  assert.equal(resumen.sinConfirmar, 1);
  assert.equal(resumen.cobrado, 25);
  assert.equal(resumen.porCobrar, 80);
  assert.equal(resumen.totalVentas, resumen.cobrado + resumen.porCobrar + resumen.porConfirmar);
  assert.equal(resumen.retirable, null);
});

test('los kilos crudos determinan el costo y el agotamiento, los vendidos determinan el ingreso', () => {
  const { lotes, resumen } = analizar({
    entradas: [compra({ pagadoInicial: 10 }), compra({ id: 'lote-b', kilos: 5 })],
    ventas: [venta({ kilos: 8 })],
    abonos: [{ ...pago(30), entradaId: 'lote-a' }]
  });
  const lote = lotes.find(l => l.id === 'lote-a');
  assert.equal(lote.agotado, true);
  assert.equal(lote.kilosVendidos, 8);
  assert.equal(lote.ingresos, 120);
  assert.equal(lote.costoVendido, 100);
  assert.equal(lote.utilidad, 20);
  assert.equal(resumen.lotesActivos, 1);
  assert.equal(resumen.kilosInventario, 5);
  assert.equal(resumen.deudaAgotados, 60);
  assert.equal(resumen.deuda, 110);
  assert.equal(resumen.pagado, 40);
  assert.equal(resumen.saldoCaja, -40);
});

test('el costo acumulado de las salidas liquida los centavos del lote agotado', () => {
  assert.equal(importe(1.25, 100.03), 125.04);
  const { lotes: [lote], resumen, avisos } = analizar({
    entradas: [compra({ kilos: 1.25, precio: 100.03, pagadoInicial: 125.04 })],
    ventas: [0.5, 0.5, 0.25].map((kilos, i) => venta({
      id: 'v' + i, fecha: '2026-01-0' + (i + 2), kilos, kilosCrudo: kilos, totalVenta: 150.01
    }))
  });
  assert.equal(lote.totalCompra, 125.04);
  assert.equal(lote.costoVendido, 125.04);
  assert.equal(lote.valorInventario, 0);
  assert.equal(lote.deuda, 0);
  assert.equal(resumen.totalVentas, 187.52);
  assert.equal(resumen.utilidad, 62.48);
  assert.deepEqual(avisos, []);
});

test('la deuda se reserva una sola vez y los gastos salen de caja y de utilidad', () => {
  const entradas = [compra({ pagadoInicial: 20, gastos: [{ ...pago(5), concepto: 'Hielo' }] })];
  const ventas = [venta({ cobros: [pago(125)] })];
  const antes = analizar({ entradas, ventas });
  assert.equal(antes.resumen.utilidad, 50);
  assert.equal(antes.resumen.gastos, 5);
  assert.equal(antes.resumen.neta, 45);
  assert.equal(antes.lotes[0].neta, 45);
  assert.equal(antes.resumen.saldoCaja, 100);
  assert.equal(antes.resumen.deuda, 80);
  assert.equal(antes.resumen.libre, 20);
  assert.equal(antes.resumen.retirable, 20);
  const despues = analizar({ entradas, ventas, abonos: [{ ...pago(80), entradaId: 'lote-a' }] });
  assert.equal(despues.resumen.saldoCaja, 20);
  assert.equal(despues.resumen.deuda, 0);
  assert.equal(despues.resumen.retirable, 20);
  assert.equal(despues.resumen.neta, 45);
  assert.deepEqual(despues.movimientos.map(m => m.tipo).sort(), ['abono', 'cobro', 'gasto', 'pago']);
});

test('las aportaciones no generan utilidad y los retiros consumen el tope disponible', () => {
  const aporte = { ...pago(200), tipo: 'aporte' };
  const retiro = monto => ({ ...pago(monto, 'retiro'), tipo: 'retiro' });
  assert.equal(analizar({ caja: [aporte] }).resumen.retirable, 0);
  const caso = monto => analizar({
    entradas: [compra()], ventas: [venta({ cobros: [pago(150)] })], caja: [aporte, retiro(monto)]
  });
  const { resumen, movimientos } = caso(15);
  assert.equal(resumen.aportes, 200);
  assert.equal(resumen.retiros, 15);
  assert.equal(resumen.neta, 50);
  assert.equal(resumen.saldoCaja, 335);
  assert.equal(resumen.libre, 235);
  assert.equal(resumen.retirable, 35);
  assert.equal(movimientos.filter(m => m.manual).length, 2);
  assert.equal(caso(55).resumen.retirable, 0);
});

test('venta antigua repartida entre compras conserva kilos, ingreso y un único cobro', () => {
  const { lotes, ventas, ventasSinLote, resumen, movimientos } = analizar({
    entradas: [compra({ id: 'lote-b', fecha: '2026-01-02', kilos: 4, precio: 30 }), compra({ kilos: 3, precio: 20 })],
    ventas: [
      venta({ id: 'anterior', entradaId: '', producto: ' MEDIANO ', kilosCrudo: 6, kilos: 5, totalVenta: 21.05, cobros: [pago(100)] }),
      venta({ fecha: '2026-01-06', kilosCrudo: 1, kilos: 1, totalVenta: 25, cobranzaConfirmada: true })
    ]
  });
  const partes = lotes.flatMap(l => l.ventas).filter(v => v.asignacionHistorica);
  assert.equal(ventas.length, 2);
  assert.deepEqual(ventasSinLote, []);
  assert.deepEqual(partes.map(v => [v.kilosCrudo, v.kilos, v.importe, v.costo]), [[4, 3.33, 70.17, 120], [2, 1.67, 35.08, 40]]);
  assert.equal(resumen.kilosVendidos, 6);
  assert.equal(resumen.totalVentas, 130.25);
  assert.equal(resumen.costoVendido, 180);
  assert.equal(resumen.utilidad, -49.75);
  assert.equal(resumen.cobrado, 100);
  assert.equal(resumen.porCobrar, 30.25);
  assert.equal(resumen.retirable, 0);
  assert.equal(movimientos.length, 1);
});

test('una venta sin costo completo solo aporta a utilidad el tramo respaldado y no usa compras futuras', () => {
  const { resumen, ventasSinLote } = analizar({
    entradas: [compra({ kilos: 6 }), compra({ id: 'lote-b', fecha: '2026-01-09' }), compra({ id: 'lote-c', producto: 'Grande' })],
    ventas: [venta({ entradaId: '', cobros: [pago(150)] })]
  });
  assert.equal(ventasSinLote[0].kilosCrudo, 4);
  assert.equal(ventasSinLote[0].kilos, 4);
  assert.equal(resumen.totalVentas, 150);
  assert.equal(resumen.sinCostear, 60);
  assert.equal(resumen.costoVendido, 60);
  assert.equal(resumen.utilidad, 30);
  assert.equal(resumen.cobrado, 150);
  assert.equal(resumen.parcial, true);
  assert.equal(resumen.retirable, null);
});

test('una referencia de compra rota no consume otro lote del mismo producto', () => {
  const { resumen } = analizar({ entradas: [compra()], ventas: [venta({ entradaId: 'ausente', cobranzaConfirmada: true })] });
  assert.equal(resumen.kilosInventario, 10);
  assert.equal(resumen.sinCostear, 150);
  assert.equal(resumen.utilidad, 0);
  assert.equal(resumen.porCobrar, 150);
  assert.equal(resumen.retirable, null);
});

test('los excesos y los pagos huérfanos se advierten y suspenden el cálculo de retiros', () => {
  for (const cambios of [
    { ventas: [venta({ kilosCrudo: 11, cobranzaConfirmada: true })] },
    { ventas: [venta({ cobros: [pago(151)] })] },
    { abonos: [{ ...pago(101), entradaId: 'lote-a' }] },
    { abonos: [{ ...pago(30), entradaId: 'ausente' }] }
  ]) {
    const { resumen, avisos } = analizar({ entradas: [compra()], ...cambios });
    assert.ok(avisos.length > 0);
    assert.equal(resumen.parcial, true);
    assert.equal(resumen.retirable, null);
  }
});

test('el crédito pendiente no se puede retirar a costa de una aportación', () => {
  const consulta = cobros => analizar({
    entradas: [compra()], caja: [{ ...pago(200), tipo: 'aporte' }],
    ventas: [venta({ cobranzaConfirmada: true, cobros })]
  }).resumen;
  assert.equal(consulta([]).retirable, 0);
  assert.equal(consulta([pago(120)]).retirable, 20);
  assert.equal(consulta([pago(150)]).retirable, 50);
});

test('el exceso de un cliente no cancela la deuda de otro ni habilita retiros con datos locales', () => {
  const caso = { entradas: [compra({ kilos: 20 })], ventas: [
    venta({ cobros: [pago(160)] }),
    venta({ id: 'v-b', cliente: 'Luna', cobranzaConfirmada: true })
  ] };
  assert.equal(analizar(caso).resumen.porCobrar, 150);
  assert.equal(analizar({ local: true }).resumen.retirable, null);
});

test('el precio omitido queda por corregir y se respeta el cero explícito', () => {
  const caso = precio => analizar({
    entradas: [compra({ precio, producto: 'Corregido' })],
    ventas: [venta({ cobros: [pago(150)] })]
  });
  const incompleto = caso(undefined);
  assert.equal(incompleto.resumen.utilidad, 0);
  assert.equal(incompleto.resumen.retirable, null);
  assert.equal(incompleto.ventas[0].producto, 'Corregido');
  assert.equal(caso(0).resumen.retirable, 150);
});
