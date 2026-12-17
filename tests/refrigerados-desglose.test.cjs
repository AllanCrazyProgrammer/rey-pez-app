// Desglose de los kilos refrigerados: API del asistente (con Firestore en memoria),
// modal y vista del pedido. Con emulador: scripts/test-asistente-refrigerados.cjs.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const compiler = require('vue-template-compiler');
const { transformSync } = require('@babel/core');
const { crearHandlersRefrigerados, normalizarClaveMedida } = require('../functions/lib/pedidosLimpioRefrigerados');

const root = path.join(__dirname, '..');
const linea = (concepto, kilos) => ({ concepto, kilos });

function crearApi(extra = {}) {
  const pedido = { tipo: 'limpio', fecha: '2026-10-21', otilio: [{ medida: '51/60' }, { medida: '41/50', etiqueta: 'Selecta' }], ...extra };
  const docs = new Map([['pedidos/p1', pedido]]);
  const logs = [];
  let consecutivo = 0;
  const snap = ref => ({ id: ref.id, ref, exists: docs.has(ref.ruta), data: () => docs.get(ref.ruta) });
  const db = {
    collection: nombre => ({
      doc: (id = 'auto' + (consecutivo += 1)) => {
        const ref = { id, ruta: nombre + '/' + id, nombre };
        ref.get = async () => snap(ref);
        return ref;
      },
      // Consulta por fecha: sin resultados (día sin pedido).
      where() { return this; },
      get: async () => ({ docs: [] })
    }),
    runTransaction: fn => fn({
      get: ref => ref.get(),
      set: (ref, data) => { docs.set(ref.ruta, data); if (ref.nombre === 'asistenteLog') logs.push(data); },
      update: (ref, data) => docs.set(ref.ruta, { ...docs.get(ref.ruta), ...data })
    })
  };
  const errorResponse = (res, status, code, message) => res.status(status).json({ error: { code, message } });
  const handlers = crearHandlersRefrigerados({ db, errorResponse, FieldValue: { serverTimestamp: () => 'ahora' }, generarAsistenteId: () => 'a1' });
  const llamar = async (handler, req) => {
    const res = { statusCode: 200, status(s) { this.statusCode = s; return this; }, json(b) { this.body = b; return this; } };
    await handler(req, res);
    return { status: res.statusCode, body: res.body };
  };
  return {
    docs, logs,
    doc: () => docs.get('pedidos/p1'),
    get: query => llamar(handlers.handleGetPedidosLimpioRefrigerados, { query: query || { pedidoId: 'p1' } }),
    post: body => llamar(handlers.handlePostPedidosLimpioRefrigerados, { body: { pedidoId: 'p1', ...body } })
  };
}

test('API: guarda el desglose con la clave del pedido, en doc, respuesta, log y GET', async () => {
  const api = crearApi();
  const r = await api.post({
    medidas: { '41/50 (selecta)': 30, '51/60 refri': 5 },
    desglose: { '41/50  SELECTA': [{ concepto: ' Salidas / 1.20 ', kilos: 32, otro: 1 }, linea('Ajuste', -2)], '51/60 Refri': [linea('Refri anterior', 5)] }
  });
  const esperado = { '41/50 Selecta': [linea('Salidas / 1.20', 32), linea('Ajuste', -2)], '51/60 refri': [linea('Refri anterior', 5)] };
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.kilosRefrigeradosDesglose, esperado);
  assert.deepEqual(api.doc().kilosRefrigeradosDesglose, esperado);
  assert.deepEqual(Object.keys(api.doc().kilosRefrigerados), Object.keys(esperado));
  assert.deepEqual(api.logs[0].kilosRefrigeradosDesglose, esperado);
  assert.deepEqual((await api.get()).body.kilosRefrigeradosDesglose, esperado);
});

test('API: reemplaza el de la medida enviada y conserva los demás', async () => {
  const api = crearApi({
    kilosRefrigerados: { '51/60': 10, '41/50 Selecta': 20, '21/25': 3 },
    kilosRefrigeradosDesglose: { '51/60': [linea('Viejo', 10)], '41/50 Selecta': [linea('Otro', 20)], '21/25': [linea('Quitar', 3)] }
  });
  const r = await api.post({ medidas: { '51/60': 12, '41/50 Selecta': 25 }, desglose: { '51/60': [linea('Nuevo', 12)], '21/25': [] } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(api.doc().kilosRefrigeradosDesglose, { '41/50 Selecta': [linea('Otro', 20)], '51/60': [linea('Nuevo', 12)] });
});

test('API: borrar la medida borra su desglose, aunque el POST traiga uno', async () => {
  for (const kilos of [0, null]) {
    const api = crearApi({ kilosRefrigerados: { '51/60': 10 }, kilosRefrigeradosDesglose: { '51/60': [linea('Viejo', 10)] } });
    const r = await api.post({ medidas: { ' 51/60 ': kilos }, desglose: { '51/60': [linea('Nuevo', 1)] } });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(api.doc().kilosRefrigerados, {});
    assert.deepEqual(api.doc().kilosRefrigeradosDesglose, {});
  }
});

test('API: dryRun devuelve el desglose sin escribir', async () => {
  const api = crearApi();
  const r = await api.post({ medidas: { '51/60': 1 }, desglose: { '51/60': [linea('Rezaga', 1)] }, dryRun: true });
  assert.deepEqual(r.body.kilosRefrigeradosDesglose, { '51/60': [linea('Rezaga', 1)] });
  assert.equal(api.doc().kilosRefrigerados, undefined);
  assert.equal(api.logs.length, 0);
});

test('API: un día sin pedido se crea con su desglose; el GET sin pedido da mapa vacío', async () => {
  const api = crearApi();
  assert.deepEqual((await api.get({ fecha: '2026-11-05' })).body.kilosRefrigeradosDesglose, {});
  const r = await api.post({ pedidoId: undefined, fecha: '2026-11-05', medidas: { '51/60': 1 }, desglose: { '51/60': [linea('Rezaga', 1)] } });
  assert.equal(r.body.pedidoCreado, true);
  assert.deepEqual(api.docs.get('pedidos/' + r.body.pedidoId).kilosRefrigeradosDesglose, { '51/60': [linea('Rezaga', 1)] });
});

test('API: sin desglose no agrega el campo al documento', async () => {
  const api = crearApi();
  await api.post({ medidas: { '51/60': 4 } });
  assert.deepEqual(api.doc().kilosRefrigerados, { '51/60': 4 });
  assert.ok(!('kilosRefrigeradosDesglose' in api.doc()));
  assert.deepEqual((await api.get()).body.kilosRefrigeradosDesglose, {});
});

test('API: desglose mal formado o de una medida sin kilos responde 400 y no escribe', async () => {
  const api = crearApi();
  const malos = [
    null, 'x', [], { '51/60': null }, { '51/60': linea('a', 1) }, { '51/60': [null] }, { ' ': [linea('a', 1)] },
    ...['', '  ', 5, undefined, 'x'.repeat(161)].map(concepto => ({ '51/60': [linea(concepto, 1)] })),
    ...['1', null, undefined, NaN, Infinity].map(kilos => ({ '51/60': [linea('a', kilos)] })),
    { '99/99': [linea('a', 1)] }
  ];
  for (const desglose of malos) {
    const r = await api.post({ medidas: { '51/60': 1 }, desglose });
    assert.equal(r.status, 400, JSON.stringify(desglose));
    assert.equal(r.body.error.code, 'VALIDACION_ERROR');
  }
  assert.equal(api.doc().kilosRefrigerados, undefined);
  assert.equal((await api.post({ medidas: { '51/60': 1 }, desglose: { '51/60': [linea('x'.repeat(160), 1)] } })).status, 200);
});

function cargarVue(archivo, mocks = {}) {
  const sfc = compiler.parseComponent(fs.readFileSync(path.join(root, archivo), 'utf8'));
  assert.deepEqual(compiler.compile(sfc.template.content).errors, []);
  const modulo = { exports: {} };
  const { code } = transformSync(sfc.script.content, { configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs'] });
  new Function('require', 'module', 'exports', code)(nombre => mocks[nombre] || {}, modulo, modulo.exports);
  return modulo.exports.default;
}

test('modal: agrega "Diferencia" solo si la suma no cuadra por más de 0.05', () => {
  const { lineasDesglose } = cargarVue('src/components/Existencias/KilosRefrigeradosModal.vue').computed;
  const lineas = (desglose, kilosRefrigeradosIniciales) => lineasDesglose.call({ desglose, kilosRefrigeradosIniciales });
  assert.deepEqual(lineas([], 50), []);
  assert.equal(lineas([linea('a', 0.1), linea('b', 0.2)], 0.3).length, 2);
  assert.equal(lineas([linea('a', 10)], 10.05).length, 1);
  assert.deepEqual(lineas([linea('a', 10)], 12.5)[1], linea('Diferencia', 2.5));
  assert.deepEqual(lineas([linea('a', 10)], 8)[1], linea('Diferencia', -2));
});

test('vista: el ajuste manual limpia el desglose de la medida; guardar lo mismo lo conserva', async () => {
  const escrituras = [];
  const { methods } = cargarVue('src/views/Procesos/PedidoLimpioImpresion.vue', {
    '@/utils/kilosRefrigerados': { normalizarClaveMedida },
    'firebase/firestore': { doc: () => ({}), updateDoc: async (ref, data) => { escrituras.push(structuredClone(data)); } }
  });
  const crear = () => ({
    ...methods,
    editando: true,
    pedidoId: 'p1',
    kilosRefrigerados: { '51/60': 10.25, '21/25': 3 },
    kilosRefrigeradosDesglose: { '51/60': [linea('a', 10.25)], '21/25': [linea('b', 3)] },
    $set: (mapa, clave, valor) => { mapa[clave] = valor; },
    $delete: (mapa, clave) => { delete mapa[clave]; },
    $emit(evento, valor) { if (evento === 'actualizar-desglose-refrigerados') this.kilosRefrigeradosDesglose = valor; }
  });
  const vista = crear();
  assert.deepEqual(vista.obtenerDesgloseRefrigerados(' (51/60) '), [linea('a', 10.25)]);
  assert.deepEqual(vista.obtenerDesgloseRefrigerados(''), []);

  vista.guardarKilosRefrigerados({ medida: '51/60', kilosRefrigerados: 10.25 });
  assert.ok(!('kilosRefrigeradosDesglose' in escrituras.at(-1)));
  assert.equal(vista.obtenerDesgloseRefrigerados('51/60').length, 1);

  for (const kilos of [12, 0]) {
    const otra = crear();
    otra.guardarKilosRefrigerados({ medida: '51/60', kilosRefrigerados: kilos });
    assert.deepEqual(escrituras.at(-1).kilosRefrigeradosDesglose, { '21/25': [linea('b', 3)] });
    assert.equal(escrituras.at(-1).kilosRefrigerados['51/60'], kilos || undefined);
    assert.deepEqual(otra.obtenerDesgloseRefrigerados('51/60'), []);
  }
});
