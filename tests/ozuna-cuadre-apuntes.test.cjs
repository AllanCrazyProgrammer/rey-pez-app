const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const babel = require('@babel/core');

function cargarModulo(relativo) {
  const filename = path.resolve(__dirname, '..', relativo);
  const module = { exports: {} };
  const code = babel.transformSync(fs.readFileSync(filename, 'utf8'), {
    configFile: false, babelrc: false,
    plugins: ['@babel/plugin-transform-modules-commonjs']
  }).code;
  vm.runInNewContext(code, { module, exports: module.exports, Date }, { filename });
  return module.exports;
}

const cuadre = cargarModulo('src/utils/ozunaCuadreApuntes.js');
const AHORA = new Date('2026-12-08T18:00:00.000Z');

const CUENTAS = [
  { id: 'c8', fecha: '2026-12-08' },
  { id: 'c7', fecha: '2026-12-07' },
  { id: 'missing-2026-12-06', fecha: '2026-12-06', missingNota: true },
  { id: 'c5', fecha: '2026-12-05' },
  { id: 'c4', fecha: '2026-12-04' }
];

test('Cuadre Ozuna: la marca vive en configuracion, no en cuentasOzuna', () => {
  assert.deepEqual([...cuadre.DOC_CUADRE_APUNTES_OZUNA], ['configuracion', 'ozunaCuadreApuntes']);
  assert.ok(Object.isFrozen(cuadre.DOC_CUADRE_APUNTES_OZUNA));
});

test('Cuadre Ozuna: lee la fecha marcada del documento', () => {
  assert.equal(cuadre.fechaMarcaCuadre({ fecha: '2026-12-05', cuentaId: 'c5' }), '2026-12-05');
  assert.equal(cuadre.fechaMarcaCuadre({ fecha: '2026-12-05T00:00:00.000Z' }), '2026-12-05');
  assert.equal(cuadre.fechaMarcaCuadre({ fecha: null }), null);
  assert.equal(cuadre.fechaMarcaCuadre({ fecha: 'ayer' }), null);
  assert.equal(cuadre.fechaMarcaCuadre(undefined), null);
});

test('Cuadre Ozuna: solo la tarjeta del día marcado se distingue', () => {
  const marcadas = CUENTAS.filter(c => cuadre.esCuentaMarcada(c, '2026-12-05')).map(c => c.id);
  assert.deepEqual(marcadas, ['c5']);
  assert.equal(cuadre.esCuentaMarcada(CUENTAS[0], null), false);
  // Un día "Sin nota registrada" no se marca aunque coincida la fecha.
  assert.equal(cuadre.esCuentaMarcada(CUENTAS[2], '2026-12-06'), false);
});

test('Cuadre Ozuna: marcar otro día reemplaza la marca (solo hay una)', () => {
  const cambio = cuadre.datosAlternarMarca(CUENTAS[0], '2026-12-05', AHORA);
  assert.equal(cambio.accion, 'marcar');
  assert.deepEqual({ ...cambio.datos }, {
    fecha: '2026-12-08', cuentaId: 'c8', actualizadoEn: '2026-12-08T18:00:00.000Z'
  });
});

test('Cuadre Ozuna: pulsar el día marcado quita la marca', () => {
  const cambio = cuadre.datosAlternarMarca(CUENTAS[3], '2026-12-05', AHORA);
  assert.equal(cambio.accion, 'quitar');
  assert.equal(cambio.datos.fecha, null);
  assert.equal(cambio.datos.cuentaId, null);
});

test('Cuadre Ozuna: los datos guardados no traen campos de saldo ni abonos', () => {
  for (const marcaActual of [null, '2026-12-08']) {
    const { datos } = cuadre.datosAlternarMarca(CUENTAS[0], marcaActual, AHORA);
    assert.deepEqual(Object.keys(datos).sort(), ['actualizadoEn', 'cuentaId', 'fecha']);
  }
  assert.equal(cuadre.datosAlternarMarca(CUENTAS[2], null, AHORA), null);
  assert.equal(cuadre.datosAlternarMarca({ id: 'x', fecha: '' }, null, AHORA), null);
});

test('Cuadre Ozuna: página de la marca y días por cuadrar después de ella', () => {
  assert.equal(cuadre.paginaDeFechaMarcada(CUENTAS, '2026-12-05', 10), 1);
  assert.equal(cuadre.paginaDeFechaMarcada(CUENTAS, '2026-12-05', 2), 2);
  assert.equal(cuadre.paginaDeFechaMarcada(CUENTAS, '2026-11-01', 10), null);
  assert.equal(cuadre.paginaDeFechaMarcada(CUENTAS, null, 10), null);
  // Solo cuentan días con nota (el 6 sin nota no suma).
  assert.equal(cuadre.diasDespuesDeMarca(CUENTAS, '2026-12-05'), 2);
  assert.equal(cuadre.diasDespuesDeMarca(CUENTAS, '2026-12-08'), 0);
  assert.equal(cuadre.diasDespuesDeMarca(CUENTAS, null), 0);
});

test('Menú Ozuna: el botón de marca solo escribe el documento de configuración', () => {
  const vue = fs.readFileSync(
    path.resolve(__dirname, '../src/views/CuentasClientes/OzunaCuentasMenu.vue'), 'utf8'
  );
  assert.match(vue, /@click="alternarMarcaCuadre\(cuenta\)"/);
  assert.match(vue, /Cuadrado con apuntes/);
  const inicio = vue.indexOf('async alternarMarcaCuadre(');
  const fin = vue.indexOf('irAMarcaCuadre()', inicio);
  assert.ok(inicio > 0 && fin > inicio);
  const metodo = vue.slice(inicio, fin);
  assert.match(metodo, /setDoc\(doc\(db, \.\.\.DOC_CUADRE_APUNTES_OZUNA\), cambio\.datos, \{ merge: true \}\)/);
  assert.doesNotMatch(metodo, /cuentasOzuna|runTransaction|updateDoc|loadCuentas/);
});
