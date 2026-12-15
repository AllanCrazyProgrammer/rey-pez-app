// El script de solo lectura scripts/admin/abonos-movidos-catarro.js se prueba
// con lo que de verdad deja la redistribución vieja: se corre
// redistribuirAbonosDespuesDeEliminarEnNota (sigue en CuentaCliente.vue para
// otros clientes) sobre notas de ejemplo con Firestore simulado.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const babel = require('@babel/core');
const compiler = require('vue-template-compiler');
const script = require('../scripts/admin/abonos-movidos-catarro.js');

const root = path.resolve(__dirname, '..');
const compile = source => babel.transformSync(source, { configFile: false, babelrc: false,
  plugins: ['@babel/plugin-transform-modules-commonjs'] }).code;
const leer = archivo => fs.readFileSync(path.join(root, archivo), 'utf8');
const sources = {
  '@/utils/dinero': compile(leer('src/utils/dinero.js')),
  '@/utils/saldosCatarro': compile(leer('src/utils/saldosCatarro.js')),
  '@/utils/fechaAbonoCatarro': compile(leer('src/utils/fechaAbonoCatarro.js')),
  component: compile(compiler.parseComponent(leer('src/views/CuentasClientes/CuentaCliente.vue')).script.content),
};
const plain = value => JSON.parse(JSON.stringify(value));

function load(id, mocks) {
  if (id in mocks) return mocks[id];
  if (id === './dinero') id = '@/utils/dinero';
  if (!(id in sources)) return {};
  const module = { exports: {} };
  vm.runInNewContext(sources[id], { module, exports: module.exports, require: dep => load(dep, mocks),
    console, setTimeout: () => 0, clearTimeout() {}, confirm: () => true });
  return module.exports;
}

const nota = (fecha, total, abonos) => ({ id: fecha, fecha, totalGeneralVenta: total, cobros: [], correcciones: [],
  abonos: abonos.map(([descripcion, monto]) => ({ id: `${fecha}-${descripcion}`, descripcion, monto, fecha })) });

// Corre la eliminación vieja y regresa cómo quedó la base.
async function eliminarConRedistribucionVieja(notas, fechaNota, indiceAbono) {
  const base = { cuentasCatarro: new Map(notas.map(n => [n.id, plain(n)])), historial: [], stash: [] };
  let autoId = 0;
  const firestore = {
    query: (...args) => args,
    orderBy: () => null,
    collection: (_db, nombre) => ({ nombre }),
    doc: (ref, id) => ({ nombre: ref.nombre, id: id || `auto${++autoId}` }),
    getDocs: async () => ({ docs: [...base.cuentasCatarro.values()]
      .sort((a, b) => a.fecha.localeCompare(b.fecha)).map(c => ({ id: c.id, data: () => plain(c) })) }),
    writeBatch: () => {
      const ops = [];
      return {
        update: (ref, data) => ops.push(() => base.cuentasCatarro.set(ref.id, { ...base.cuentasCatarro.get(ref.id), ...plain(data) })),
        set: (ref, data) => ops.push(() => {
          const fila = { id: ref.id, ...plain(data) };
          if (ref.nombre === 'stash_catarro') base.stash.push(fila);
          else if (ref.nombre === 'historial_aplicaciones_catarro') base.historial.push(fila);
          else throw new Error(`colección inesperada ${ref.nombre}`);
        }),
        commit: async () => ops.forEach(op => op()),
      };
    },
  };
  const component = load('component', {
    'firebase/firestore': firestore,
    '@/firebase': { db: {} },
    '@/constants/clientesConfig': { CLIENTES_CONFIG: { catarro: { clienteId: 'catarro', features: {}, backPath: '/' } } },
    '@/services/cuentas.service': { catarrosCuentas: { _ref: () => ({ nombre: 'cuentasCatarro' }) } },
    '@/utils/formatters': { formatNumber: String },
  }).default;
  const ctx = { clienteId: 'catarro', $route: { params: { id: fechaNota }, query: { edit: 'true' } } };
  for (const [key, fn] of Object.entries(component.methods)) ctx[key] = fn.bind(ctx);
  Object.assign(ctx, component.data.call(ctx));
  for (const [key, fn] of Object.entries(component.computed)) Object.defineProperty(ctx, key, { get: () => fn.call(ctx) });
  ctx.fechaSeleccionada = fechaNota;
  const abono = base.cuentasCatarro.get(fechaNota).abonos[indiceAbono];
  assert.ok(await ctx.redistribuirAbonosDespuesDeEliminarEnNota(abono, indiceAbono));
  const cuentas = [...base.cuentasCatarro.values()].sort((a, b) => a.fecha.localeCompare(b.fecha));
  return { ...base, cuentas };
}

function analizar(base) {
  const eventos = script.eventosRedistribucion(base.historial, '2000-01-01');
  assert.equal(eventos.length, 1);
  return script.analizarEvento(eventos[0], base.cuentas, base.stash);
}

test('detecta los abonos que se pasaron a notas anteriores y cómo regresarlos', async () => {
  const base = await eliminarConRedistribucionVieja([
    nota('2026-12-01', 10000, [['A', 4000], ['B', 3000]]),
    nota('2026-12-02', 8000, [['C', 8000]]),
    nota('2026-12-03', 6000, [['D', 2000], ['E', 1000]]),
  ], '2026-12-01', 0);
  // Así quedó con el código viejo: la nota del 3 se quedó sin abonos.
  assert.equal(base.cuentas[2].abonos.length, 0);

  const ev = analizar(base);
  assert.equal(ev.tipo, 'Eliminación de abono');
  assert.equal(ev.abonoEliminado.descripcion, 'A');
  assert.equal(ev.sigueIgual, true);
  const movidos = ev.movidosHistorial.filter(m => m.origen !== m.destino).map(m => [m.descripcion, m.monto, m.origen, m.destino]);
  assert.deepEqual(movidos, [
    ['C', 7000, '2026-12-02', '2026-12-01'],
    ['D', 2000, '2026-12-03', '2026-12-02'],
    ['E', 1000, '2026-12-03', '2026-12-02'],
  ]);
  const plan = ev.regresar.map(g => [g.notaOrigen, g.descripcion, g.montoTotal, g.montoHoyEnSuNota,
    g.quitarDe.map(q => [q.nota, q.monto])]);
  assert.deepEqual(plan, [
    ['2026-12-02', 'C', 8000, 1000, [['2026-12-01', 7000]]],
    ['2026-12-03', 'D', 2000, 0, [['2026-12-02', 2000]]],
    ['2026-12-03', 'E', 1000, 0, [['2026-12-02', 1000]]],
  ], 'B se quedó en su nota y no aparece');

  const texto = script.textoReporte([ev], '2026-12-01');
  assert.match(texto, /"C" \$7,000\.00 {3}nota 2026-12-02 → nota 2026-12-01/);
  assert.match(texto, /Nota 2026-12-03: "D" debe quedar en \$2,000\.00/);
  assert.match(texto, /✓ las notas siguen como las dejó/);
});

test('incluye lo que se fue al stash, aun si el abono se fue completo', async () => {
  const parcial = analizar(await eliminarConRedistribucionVieja([
    nota('2026-12-01', 1000, [['A', 500], ['B', 5000]]),
  ], '2026-12-01', 0));
  assert.deepEqual(parcial.regresar.map(g => [g.descripcion, g.montoTotal, g.montoHoyEnSuNota, g.quitarDelStash.map(q => q.monto)]),
    [['B', 5000, 1000, [4000]]]);

  const completo = analizar(await eliminarConRedistribucionVieja([
    nota('2026-12-01', 0, [['A', 100]]),
    nota('2026-12-02', 0, [['B', 300]]),
  ], '2026-12-01', 0));
  assert.deepEqual(completo.regresar.map(g => [g.notaOrigen, g.descripcion, g.montoTotal, g.quitarDelStash.map(q => q.monto)]),
    [['2026-12-02', 'B', 300, [300]]]);
});

test('avisa cuando las notas se editaron después del movimiento', async () => {
  const base = await eliminarConRedistribucionVieja([
    nota('2026-12-01', 10000, [['A', 4000]]),
    nota('2026-12-02', 8000, [['C', 8000]]),
  ], '2026-12-01', 0);
  base.cuentas[0].abonos = [];
  const ev = analizar(base);
  assert.equal(ev.sigueIgual, false);
  assert.match(script.textoReporte([ev], '2026-12-01'), /⚠ ya no coincide/);
});

test('fechas en hora de México y argumentos', () => {
  assert.equal(script.fechaHoraMexico('2026-12-05T02:30:00.000Z'), '2026-12-04 20:30');
  assert.equal(script.inicioDiaMexicoISO('2026-12-04'), '2026-12-04T06:00:00.000Z');
  assert.deepEqual(script.leerArgumentos(['2026-12-04', '--json']), { desde: '2026-12-04', json: true });
  assert.deepEqual(script.leerArgumentos([], new Date('2026-12-07T18:00:00Z')), { desde: '2026-11-23', json: false });
  assert.equal(script.idOriginal('abc_redistribuido_3'), 'abc');
  assert.match(script.textoReporte([], '2026-12-04'), /No hay eliminaciones/);
});
