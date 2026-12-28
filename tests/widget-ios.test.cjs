// Widget del iPhone: el cálculo en Swift debe dar lo mismo que el panel de inicio.
// Las pruebas de Swift se omiten si no hay swiftc; en CI corren en macOS (ios.yml).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');
const { pedidosHoy } = loadSource('src/utils/inicio.js');

const raiz = path.resolve(__dirname, '..');
const leer = ruta => fs.readFileSync(path.join(raiz, ruta), 'utf8');
const swift = spawnSync('swiftc', ['--version']).status === 0;
const skip = swift ? false : 'swiftc no está instalado';
const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'widget-ios-'));
const cli = path.join(carpeta, 'pedido');
const hoy = '2026-12-28';

function ejecutar(argumentos, input) {
  const r = spawnSync(cli, argumentos, { input, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}

// Valores como los entrega la API REST de Firestore.
function valor(v) {
  if (v === null) return { nullValue: null };
  if (Array.isArray(v)) return { arrayValue: v.length ? { values: v.map(valor) } : {} };
  if (typeof v === 'object') return { mapValue: Object.keys(v).length ? { fields: campos(v) } : {} };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  return { stringValue: v };
}
const campos = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, valor(v)]));
const respuesta = docs => JSON.stringify(docs.length
  ? docs.map(({ id, ...d }) => ({ document: { name: `projects/p/databases/(default)/documents/pedidos/${id}`, fields: campos(d) }, readTime: 'x' }))
  : [{ readTime: 'x' }]);
const calcular = docs => JSON.parse(ejecutar(['pedido', hoy], respuesta(docs)));

const columnas = ['Med', 'Med-Esp', 'Med-gde', 'Gde', 'Extra', 'Jumbo', 'Cam s/c'];
const crudo = {
  id: 'abc123', tipo: 'crudo', columnas: [...columnas, 'Lag 10-15'],
  pedidos: {
    Ozuna: { med: 12, 'med-gde': 20, gde: 0, 'cam s/c': 4, 'lag 10-15': 1 },
    Catarro: { med: '7', extra: 2.5, jumbo: '' },
    Otilio: { med: 0, gde: null },
    Veronica: {}
  }
};
const limpio = { id: 'l1', tipo: 'limpio', columnas: [], pedidos: { Ozuna: { med: 99 } } };

before(() => {
  if (!swift) return;
  const r = spawnSync('swiftc', ['-swift-version', '5', '-parse-as-library', '-o', cli,
    path.join(raiz, 'ios/App/Widget/PedidoCrudos.swift'), path.join(raiz, 'scripts/ios/pedido-crudos-cli.swift')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});
after(() => fs.rmSync(carpeta, { recursive: true, force: true }));

function igualAlInicio(docs) {
  const widget = calcular(docs);
  const inicio = pedidosHoy(docs).find(p => p.tipo === 'crudo');
  const ordenar = filas => filas.map(({ nombre, taras, kilos }) => ({ nombre, taras, kilos }))
    .sort((a, b) => (a.nombre < b.nombre ? -1 : 1));
  assert.equal(widget.taras, inicio.taras);
  assert.equal(widget.kilos, inicio.kilos);
  assert.deepEqual(ordenar(widget.medidas), ordenar(inicio.medidas));
  assert.deepEqual(ordenar(widget.clientes), ordenar(inicio.clientes));
  return widget;
}

test('mismos totales que el panel de inicio, sin contar el pedido limpio', { skip }, () => {
  const w = igualAlInicio([limpio, crudo]);
  assert.equal(w.taras, 46.5);
  assert.deepEqual(w.medidas.map(m => m.nombre), ['Med c/c', 'Med-gde c/c', 'Extra c/c', 'Cam s/c', 'Lag 10-15 c/c']);
  assert.deepEqual(w.clientes.map(c => c.nombre), ['Ozuna', 'Catarro']);
  assert.equal(w.enlace, 'reypez://pedido-crudos?id=abc123');
});

test('dos pedidos del mismo día se suman y el toque lleva a la lista', { skip }, () => {
  const w = igualAlInicio([crudo, { id: 'z', tipo: 'crudo', columnas, pedidos: { ozuna: { MED: 3 }, '8a': { med: 1 } } }]);
  assert.equal(w.taras, 50.5);
  assert.equal(w.enlace, 'reypez://pedido-crudos');
});

test('día sin pedido, y error de Firestore', { skip }, () => {
  assert.equal(calcular([]).vacio, true);
  assert.equal(igualAlInicio([limpio]).vacio, true);
  const r = spawnSync(cli, ['pedido', hoy], { input: '[{"error":{"code":403}}]' });
  assert.notEqual(r.status, 0);
});

test('la consulta pide solo los pedidos del día', { skip }, () => {
  const { structuredQuery: q } = JSON.parse(ejecutar(['consulta', hoy]));
  assert.deepEqual(q.from, [{ collectionId: 'pedidos' }]);
  assert.deepEqual(q.where.fieldFilter, { field: { fieldPath: 'fecha' }, op: 'EQUAL', value: { stringValue: hoy } });
});

test('el día cambia a la medianoche del teléfono, no a la de UTC', { skip }, () => {
  assert.equal(ejecutar(['dia', '2026-12-29T03:00:00Z', 'America/Mexico_City']).trim(), '2026-12-28 2026-12-29T06:00:00Z');
});

function servicio({ usuario, sesion }) {
  const llamadas = [];
  const escuchas = {};
  const mod = loadSource('src/services/widgetIos.js', {
    '@capacitor/core': { registerPlugin: () => ({
      guardarSesion: async d => llamadas.push(['guardar', d]), borrarSesion: async () => llamadas.push(['borrar'])
    }) },
    '@capacitor/app': { App: { addListener: (e, f) => { escuchas[e] = f; }, getLaunchUrl: async () => undefined } },
    '@/firebase': { auth: {
      authStateReady: async () => {}, currentUser: usuario, app: { options: { apiKey: 'k', projectId: 'p', appId: 'x' } }
    } }
  });
  global.localStorage = { getItem: () => sesion };
  return { ...mod, llamadas, escuchas };
}

test('la app entrega la sesión al widget y la retira al salir', async () => {
  const activa = servicio({ usuario: { refreshToken: 'r' }, sesion: '{}' });
  await activa.sincronizarWidget();
  assert.deepEqual(activa.llamadas, [['guardar', { apiKey: 'k', proyecto: 'p', refreshToken: 'r' }]]);
  // Firebase puede conservar la sesión para subir pendientes; el widget no.
  const cerrada = servicio({ usuario: { refreshToken: 'r' }, sesion: null });
  await cerrada.sincronizarWidget();
  assert.deepEqual(cerrada.llamadas, [['borrar']]);
});

test('tocar el widget abre el pedido sin sacar al usuario de una captura', async () => {
  const { escucharWidget, rutaDesdeWidget, escuchas } = servicio({});
  const rutas = [];
  const router = { currentRoute: { path: '/' }, onReady: f => f(), push: async r => rutas.push(r) };
  await escucharWidget(router);
  escuchas.appUrlOpen({ url: 'reypez://pedido-crudos?id=abc123' });
  router.currentRoute.path = '/procesos/pedidos/limpio';
  escuchas.appUrlOpen({ url: 'reypez://pedido-crudos?id=abc123' });
  assert.deepEqual(rutas, [{ path: '/procesos/pedidos/crudo', query: { edit: 'true', id: 'abc123' } }]);
  assert.deepEqual(rutaDesdeWidget('reypez://pedido-crudos'), { path: '/procesos/pedidos' });
  assert.equal(rutaDesdeWidget('reypez://otra?id=1'), null);
  assert.equal(rutaDesdeWidget('https://ejemplo.com/pedido-crudos'), null);
});

test('la app y el widget usan el mismo grupo y la misma versión', () => {
  const grupo = /static let grupo = "([^"]+)"/.exec(leer('ios/App/Widget/SesionWidget.swift'))[1];
  for (const ruta of ['ios/App/App/App.entitlements', 'ios/App/Widget/Widget.entitlements']) {
    assert.ok(leer(ruta).includes(`<string>${grupo}</string>`), ruta);
  }
  const proyecto = leer('ios/App/App.xcodeproj/project.pbxproj');
  for (const campo of ['MARKETING_VERSION', 'CURRENT_PROJECT_VERSION']) {
    const valores = [...proyecto.matchAll(new RegExp(`${campo} = ([^;]+);`, 'g'))].map(m => m[1]);
    assert.equal(valores.length, 4);
    assert.equal(new Set(valores).size, 1, campo);
  }
});
