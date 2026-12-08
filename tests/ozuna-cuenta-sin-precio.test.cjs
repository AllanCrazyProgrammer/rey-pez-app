const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const babel = require('@babel/core');

// Servicio real de cuentas con Firestore simulado: sin días anteriores y,
// opcionalmente, con notas ya guardadas para la fecha y renglones del catálogo `precios`.
function cargarServicio(existentes = [], precios = []) {
  const escrituras = [];
  const porId = new Map(existentes.map((n) => [n.id, n.data]));
  const firestore = {
    getFirestore: () => ({}),
    collection: (_, nombre) => nombre,
    doc: (_, nombre, id) => ({ nombre, id }),
    query: (ref, ...filtros) => ({ ref, filtros }),
    where: (...args) => args,
    orderBy: (...args) => args,
    limit: (valor) => valor,
    async getDocs(consulta) {
      const porFecha = consulta && consulta.filtros && consulta.filtros.some((f) => Array.isArray(f) && f[1] === '==');
      let docs = [];
      if (porFecha) docs = existentes.map((n) => ({ id: n.id, data: () => n.data }));
      else if (consulta && consulta.ref === 'precios') docs = precios.map((p, i) => ({ id: `p${i}`, data: () => p }));
      return { docs, empty: !docs.length, forEach: (fn) => docs.forEach(fn) };
    },
    async runTransaction(_, callback) {
      return callback({
        get: async (ref) => {
          const data = porId.get(ref.id);
          return { id: ref.id, exists: () => data !== undefined, data: () => data };
        },
        set: (ref, data) => escrituras.push(['set', ref.id, data]),
        update: (ref, data) => escrituras.push(['update', ref.id, data])
      });
    }
  };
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
      module, exports: module.exports, console: { log() {}, error() {}, warn() {} },
      require(id) {
        if (id === 'firebase/firestore') return firestore;
        if (id.startsWith('.')) return load(path.resolve(path.dirname(filename), id + '.js'));
        return require(id);
      }
    }, { filename });
    cache.set(filename, module.exports);
    return module.exports;
  }
  return {
    servicio: load(path.resolve(__dirname, '../src/services/EmbarqueCuentasService.js')),
    nota: load(path.resolve(__dirname, '../src/utils/ozunaCuentaNota.js')),
    escrituras
  };
}

const FECHA = '2026-12-08';
const embarque = (productos = [], crudos = []) => ({
  fecha: FECHA, productos, clienteCrudos: { '4': [{ items: crudos }] }
});
const conPrecio = { medida: '36/40', kilos: [50], taras: [], precio: 195, esVenta: true };
const sinPrecioCodigo = (error) => error.code === 'cuenta-sin-precio';

test('Cuenta Ozuna: validarPreciosCuentaOzuna lista las medidas sin precio', () => {
  const { nota } = cargarServicio();
  assert.doesNotThrow(() => nota.validarPreciosCuentaOzuna({ items: [{ medida: '36/40', kilos: 50, costo: 195 }] }));
  assert.doesNotThrow(() => nota.validarPreciosCuentaOzuna({ items: [] }));
  assert.throws(() => nota.validarPreciosCuentaOzuna({
    items: [
      { medida: '31/35', kilos: 147, costo: 0, esVenta: true },
      { medida: '36/40', kilos: 50, costo: 195, esVenta: true },
      { medida: '51/60', kilos: 200, costo: NaN }
    ]
  }), (error) => {
    assert.equal(error.code, 'cuenta-sin-precio');
    assert.deepEqual([...error.medidasSinPrecio], ['31/35', '51/60']);
    assert.match(error.message, /31\/35 \(147\.00 kg\) - venta/);
    assert.match(error.message, /51\/60 \(200\.00 kg\) - maquila/);
    assert.doesNotMatch(error.message, /36\/40/);
    return true;
  });
});

test('Botón crear cuenta: no crea la nota si una venta no tiene precio', async () => {
  const ctx = cargarServicio();
  await assert.rejects(ctx.servicio.crearCuentaOzuna(embarque([
    conPrecio,
    { medida: '31/35', kilos: [147], taras: [], esVenta: true }
  ]), null), sinPrecioCodigo);
  assert.deepEqual(ctx.escrituras, []);
});

test('Botón crear cuenta: no crea la nota con maquila en $0 ni con crudo de venta sin precio', async () => {
  const maquila = cargarServicio();
  await assert.rejects(maquila.servicio.crearCuentaOzuna(embarque([
    { medida: '51/60', kilos: [200], taras: [], precio: 0, esVenta: false }
  ]), null), sinPrecioCodigo);
  assert.deepEqual(maquila.escrituras, []);

  // Antes el crudo de venta sin precio se cobraba a $20 sin avisar.
  const crudo = cargarServicio();
  await assert.rejects(crudo.servicio.crearCuentaOzuna(embarque([], [
    { talla: 'Med c/c', taras: '2-19', esVenta: true }
  ]), null), sinPrecioCodigo);
  assert.deepEqual(crudo.escrituras, []);
});

test('Botón crear cuenta: con todos los precios se crea igual que antes', async () => {
  const ctx = cargarServicio();
  const id = await ctx.servicio.crearCuentaOzuna(embarque([
    conPrecio,
    { medida: '61/70', kilos: [50], taras: [], esVenta: false }, // maquila sin precio en la línea
  ], [{ talla: 'Maquila', taras: '1-19' }]), null);
  assert.equal(id, FECHA);
  assert.equal(ctx.escrituras.length, 1);
  const [accion, , datos] = ctx.escrituras[0];
  assert.equal(accion, 'set');
  // Sin "Precio maquila Ozuna" en el catálogo, la maquila va a $21.
  assert.deepEqual([...datos.items.map((i) => i.costo)], [195, 21, 21]);
});

test('Cuenta Ozuna: la maquila usa el "Precio maquila Ozuna" del catálogo a la fecha del embarque', async () => {
  const ctx = cargarServicio([], [
    { producto: 'Precio maquila Ozuna', precio: 23, fecha: '2026-12-20', timestamp: 3 }, // posterior: no cuenta
    { producto: 'Precio maquila Ozuna', precio: 22, fecha: '2026-12-01', timestamp: 2 },
    { producto: 'Precio maquila Ozuna', precio: 21, fecha: '2026-11-01', timestamp: 1 }
  ]);
  await ctx.servicio.crearCuentaOzuna(embarque([
    { medida: '61/70', kilos: [50], taras: [], esVenta: false },
    { medida: '71/90', kilos: [30], taras: [], precio: 21.5, esVenta: false } // precio de la línea manda
  ], [{ talla: 'Maquila', taras: '1-19' }]), null);
  const [, , datos] = ctx.escrituras[0];
  assert.deepEqual([...datos.items.map((i) => i.costo)], [22, 21.5, 22]);
});

test('Imprimir nota: sin precio no crea ni reescribe la cuenta del día', async () => {
  const nueva = cargarServicio();
  await assert.rejects(
    nueva.servicio.sincronizarCuentaOzunaParaNota(embarque([{ medida: '31/35', kilos: [147], esVenta: true }]), 'emb1'),
    sinPrecioCodigo
  );
  assert.deepEqual(nueva.escrituras, []);

  // Cuenta ligada al embarque: cambió el embarque y ahora una medida quedó sin precio.
  const { nota } = cargarServicio();
  const previa = { fecha: FECHA, items: [{ medida: '36/40', kilos: 50, costo: 195, esVenta: true }], abonos: [], cobros: [], totalGeneral: 9750 };
  const ligada = { ...previa, embarqueId: 'emb1', firmaEmbarque: nota.firmaCuentaOzuna(previa) };
  const ctx = cargarServicio([{ id: FECHA, data: ligada }]);
  await assert.rejects(
    ctx.servicio.sincronizarCuentaOzunaParaNota(embarque([conPrecio, { medida: '31/35', kilos: [147], esVenta: true }]), 'emb1'),
    sinPrecioCodigo
  );
  assert.deepEqual(ctx.escrituras, []);
});

test('Imprimir nota: una cuenta editada a mano se imprime tal cual aunque falte precio en el embarque', async () => {
  const manual = { fecha: FECHA, items: [{ medida: '31/35', kilos: 147, costo: 180, esVenta: true }], abonos: [], cobros: [], totalGeneral: 26460 };
  const ctx = cargarServicio([{ id: FECHA, data: manual }]);
  const r = await ctx.servicio.sincronizarCuentaOzunaParaNota(embarque([{ medida: '31/35', kilos: [147], esVenta: true }]), 'emb1');
  assert.equal(r.accion, 'manual');
  assert.equal(r.datos.items[0].costo, 180);
});

test('Imprimir nota: el aviso dice qué medidas no tienen precio', () => {
  const mixin = fs.readFileSync(path.resolve(__dirname, '../src/views/Embarques/mixins/pdfGenerationMixin.js'), 'utf8');
  assert.match(mixin, /error\.code === 'cuenta-sin-precio'/);
  assert.match(mixin, /falta precio en \$\{error\.medidasSinPrecio\.join\(', '\)\}/);
});
