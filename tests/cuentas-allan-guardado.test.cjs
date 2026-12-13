const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadSource, vueOptions } = require('../scripts/helpers/embarques-source.cjs');

const calculos = loadSource('src/utils/cuentasAllan.js');
const compra = { id: 'lote', fecha: '2026-07-01', kilos: 40, precio: 100, producto: 'Grande', proveedor: 'Granja' };
const anterior = { id: 'venta', entradaId: compra.id, fecha: '2026-07-07', cliente: 'Mar', kilos: 30, totalVenta: 150 };
const registros = { entradas: [compra], ventas: [anterior] };

function pantalla() {
  const opciones = vueOptions('src/views/CuentasClientes/CuentasAllanCamaron.vue', ['computed', 'methods'], {
    ...calculos, nanoid: () => 'nuevo', formatearMoneda: String, formatearNumeroMx: String, formatearFechaCorta: String,
    alert: mensaje => { throw new Error(mensaje); }
  });
  const modelo = { registros };
  for (const [nombre, calcular] of Object.entries(opciones.computed)) {
    Object.defineProperty(modelo, nombre, { get: calcular.bind(modelo) });
  }
  Object.assign(modelo, opciones.methods);
  modelo.guardar = cambio => cambio;
  modelo.loteSeleccionado = modelo.lotes[0];
  return modelo;
}

test('revisar venta histórica permite confirmar crédito sin crear un ingreso y luego cobrar parcialmente', () => {
  const vista = pantalla();
  vista.ventaSeleccionada = vista.analisis.ventas[0];
  vista.modalActivo = 'cobro';
  vista.movimiento = { estado: 'credito' };
  const pendiente = vista.guardarMovimiento();
  assert.deepEqual(pendiente.datos, { cobranzaConfirmada: true, cobros: [] });
  assert.equal(pendiente.registro.id, anterior.id);
  vista.movimiento = { estado: 'parcial', fecha: '2026-07-10', monto: '1050.20', metodo: 'Depósito', notas: 'folio' };
  const parcial = vista.guardarMovimiento();
  assert.equal(parcial.lote.id, compra.id);
  assert.equal(parcial.datos.cobros[0].monto, 1050.2);
  vista.movimiento.monto = 4500.01;
  assert.throws(() => vista.guardarMovimiento(), /superar el saldo/);
  vista.movimiento.estado = 'total';
  assert.equal(vista.guardarMovimiento().datos.cobros[0].monto, 4500);
  assert.equal(anterior.cobros, undefined);
});

test('una venta nueva guarda estado y cobro inicial junto con el movimiento de inventario', () => {
  const vista = pantalla();
  vista.modalActivo = 'venta';
  const f = vista.ventaForm = { kilos: 8, kilosCrudo: 10, cliente: 'Ola', totalVenta: 160, fecha: '2026-08-02', metodo: 'Efectivo' };
  assert.throws(() => vista.guardarVenta(), /estado del cobro/);
  f.estado = 'credito';
  assert.deepEqual(vista.guardarVenta().datos.cobros, []);
  f.estado = 'total';
  assert.equal(vista.guardarVenta().datos.cobros[0].monto, 1280);
  f.estado = 'parcial';
  f.cobro = 500;
  const cambio = vista.guardarVenta();
  assert.equal(cambio.datos.cobranzaConfirmada, true);
  assert.equal(cambio.datos.cobros[0].monto, 500);
  assert.equal(cambio.datos.entradaId, compra.id);
  f.kilosCrudo = 11;
  assert.throws(() => vista.guardarVenta(), /excede la existencia/);
});

test('editar una venta no sustituye los cobros ni admite un importe o fecha incompatible', () => {
  const vista = pantalla();
  vista.modalActivo = 'venta';
  vista.ventaSeleccionada = { ...vista.analisis.ventas[0], cobros: [{ monto: 500, fecha: '2026-07-10' }], cobrado: 500 };
  const f = vista.ventaForm = { ...vista.ventaSeleccionada };
  assert.equal('cobros' in vista.guardarVenta().datos, false);
  f.totalVenta = 1;
  assert.throws(() => vista.guardarVenta(), /menor que lo cobrado/);
  f.totalVenta = 150;
  f.fecha = '2026-07-11';
  assert.throws(() => vista.guardarVenta(), /cobros anteriores/);
});

test('el gasto se vincula al lote y el abono se limita al saldo del proveedor', () => {
  const vista = pantalla();
  vista.modalActivo = 'gasto';
  vista.movimiento = { fecha: '2026-08-02', monto: '240', metodo: 'Efectivo', estado: 'monto', concepto: 'Hielo' };
  const gasto = vista.guardarMovimiento();
  assert.equal(gasto.tipo, 'entradas');
  assert.equal(gasto.registro.id, compra.id);
  assert.equal(gasto.datos.gastos[0].concepto, 'Hielo');
  vista.modalActivo = 'abono';
  assert.equal(vista.guardarMovimiento().datos.entradaId, compra.id);
  vista.movimiento.monto = 4000.01;
  assert.throws(() => vista.guardarMovimiento(), /superar el saldo/);
});

test('un cambio de revisión del lote impide confirmar salidas o cobros obsoletos', async () => {
  const escrituras = [];
  const estado = { lote: { ...compra, revisionAllan: 2 }, venta: anterior };
  const tx = {
    get: async id => ({ exists: () => !!estado[id], data: () => estado[id] }),
    update: (id, campos) => escrituras.push({ id, campos })
  };
  const { escribirAllan } = loadSource('src/services/cuentasAllan.js', {
    '@/firebase': { db: {} },
    'firebase/firestore': { doc: (db, coleccion, id) => id, runTransaction: (db, accion) => accion(tx) }
  });
  const cambio = { tipo: 'ventas', registro: anterior, lote: compra, datos: { cobranzaConfirmada: true, cobros: [] } };
  await assert.rejects(escribirAllan(cambio), { codigo: 'conflicto' });
  assert.deepEqual(escrituras, []);
  await escribirAllan({ ...cambio, lote: estado.lote });
  assert.equal(escrituras[0].campos.cobranzaConfirmada, true);
  assert.equal(escrituras[0].campos.revisionAllan, 1);
  assert.deepEqual(escrituras[1], { id: 'lote', campos: { revisionAllan: 3 } });
});
