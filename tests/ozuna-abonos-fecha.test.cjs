const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const babel = require('@babel/core');

const cache = new Map();
function load(filename) {
  if (cache.has(filename)) return cache.get(filename);
  const module = { exports: {} };
  cache.set(filename, module.exports);
  const code = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
    configFile: false, babelrc: false,
    plugins: ['@babel/plugin-transform-modules-commonjs']
  }).code;
  vm.runInNewContext(code, {
    module, exports: module.exports, console, Intl, Date,
    require(id) {
      if (id.startsWith('.')) return load(path.resolve(path.dirname(filename), id + '.js'));
      return require(id);
    }
  }, { filename });
  cache.set(filename, module.exports);
  return module.exports;
}

const {
  fechaDeAbonoOzuna,
  abonosConFechaOzuna,
  crearAbonoOzuna,
  fechaHoyAbonoOzuna
} = load(path.resolve(__dirname, '../src/utils/ozunaAbonosFecha.js'));
const plano = valor => JSON.parse(JSON.stringify(valor));

test('Abono Ozuna: usa fechaAbono y, si falta, el día de México en que se capturó', () => {
  assert.equal(fechaDeAbonoOzuna({ fechaAbono: '2026-12-08', monto: 1 }), '2026-12-08');
  // 05:30 UTC del 9 todavía es el 8 en México.
  assert.equal(fechaDeAbonoOzuna({ fechaRegistro: '2026-12-09T05:30:00.000Z' }), '2026-12-08');
  assert.equal(fechaDeAbonoOzuna({ descripcion: 'Abono', monto: 5 }), null);
  assert.equal(fechaDeAbonoOzuna({ fechaAbono: '', fechaRegistro: 'no' }), null);
  assert.equal(fechaHoyAbonoOzuna(new Date('2026-12-09T03:00:00.000Z')), '2026-12-08');
});

test('Abono Ozuna: el menú lista los abonos a mano con su fecha, sin los automáticos', () => {
  const lista = abonosConFechaOzuna([
    { descripcion: 'Venta de limpio: 8 taras × $100', monto: 800 },
    { descripcion: 'Sin fecha', monto: 300 },
    { descripcion: 'Transferencia', monto: 70000, fechaAbono: '2026-12-08' },
    { descripcion: 'Efectivo', monto: 5000, fechaRegistro: '2026-12-06T18:00:00.000Z' }
  ]);
  assert.deepEqual(plano(lista.map(a => [a.monto, a.fecha, a.fechaTexto])), [
    [5000, '2026-12-06', 'domingo 06/dic/26'],
    [70000, '2026-12-08', 'martes 08/dic/26'],
    [300, null, '']
  ]);
  assert.deepEqual(plano(abonosConFechaOzuna(undefined)), []);
});

test('Abono Ozuna: el abono nuevo guarda la fecha elegida y cuándo se capturó', () => {
  const ahora = new Date('2026-12-08T18:00:00.000Z');
  assert.deepEqual(plano(crearAbonoOzuna({ monto: '70000', descripcion: ' ', fecha: '2026-12-05' }, ahora)), {
    descripcion: 'Abono', monto: 70000, fechaAbono: '2026-12-05', fechaRegistro: '2026-12-08T18:00:00.000Z'
  });
  assert.equal(crearAbonoOzuna({ monto: 1, fecha: '' }, ahora).fechaAbono, '2026-12-08');
});

test('Menú y editor de Ozuna piden y muestran la fecha del abono', () => {
  const menu = fs.readFileSync(path.resolve(__dirname, '../src/views/CuentasClientes/OzunaCuentasMenu.vue'), 'utf8');
  assert.match(menu, /Fecha del abono/);
  assert.match(menu, /v-model="nuevoAbono\.fecha"/);
  assert.match(menu, /const abonoNuevo = crearAbonoOzuna\(this\.nuevoAbono\)/);
  assert.match(menu, /abono\.fechaTexto/);
  assert.match(menu, /textoAbonoUnico\(cuenta\)/);
  const editor = fs.readFileSync(path.resolve(__dirname, '../src/views/CuentasClientes/CuentasOzuna.vue'), 'utf8');
  assert.match(editor, /v-model="abono\.fechaAbono" type="date"/);
});
