const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const babel = require('@babel/core');
const compiler = require('vue-template-compiler');
const vue = require('vue');
const raiz = path.resolve(__dirname, '../src');
const compilados = new Map();

function escenario() {
  const datos = {
    cuentasCatarro: {
      vieja: { fecha: '2026-07-01', totalGeneralVenta: 20, abonos: [{ monto: 19.99 }], estadoPagado: true },
      nueva: { fecha: '2026-07-02', totalGeneralVenta: 40, nuevoSaldoAcumulado: 900,
        cobros: [{ monto: 8 }], correcciones: [{ monto: 2 }] },
    },
    stash_catarro: {
      pago: { fecha: '2026-07-03', metodo: 'Transferencia', monto: 40.55, descripcion: 'Banco' },
      otro: { fecha: '2026-07-02', metodo: 'Efectivo', monto: 5, descripcion: 'Caja' },
    },
    historial_aplicaciones_catarro: {},
    papelera: {},
  };
  const mensajes = [];
  let secuencia = 0;
  const snapshot = (coleccion, id) => ({
    id, exists: () => !!datos[coleccion][id], data: () => structuredClone(datos[coleccion][id]),
  });
  const firestore = {
    collection: (_, nombre) => nombre,
    doc: (ref, coleccion, id) => ({ coleccion: coleccion || ref, id: id || 'id' + ++secuencia }),
    query: ref => ref, orderBy() {}, serverTimestamp: () => 1,
    getDocs: async coleccion => ({ docs: Object.keys(datos[coleccion]).map(id => snapshot(coleccion, id)) }),
    async runTransaction(_, fn) {
      const copia = structuredClone(datos);
      let escribiendo = false;
      await fn({
        async get({ coleccion, id }) {
          assert.equal(escribiendo, false, 'las lecturas deben preceder a las escrituras');
          return snapshot(coleccion, id);
        },
        update({ coleccion, id }, cambios) {
          escribiendo = true;
          Object.assign(copia[coleccion][id], structuredClone(cambios));
        },
        set({ coleccion, id }, data) {
          escribiendo = true;
          copia[coleccion][id] = structuredClone(data);
        },
        delete({ coleccion, id }) {
          escribiendo = true;
          delete copia[coleccion][id];
        },
      });
      if (firestore.fallar) throw new Error('Sin conexión');
      Object.assign(datos, copia);
    },
  };
  const mocks = {
    vue: { ...vue, onMounted: fn => fn() }, 'firebase/firestore': firestore,
    '@/firebase': { db: {} }, '@/utils/formatters': { formatearFecha: String, formatNumber: String },
    '@/utils/ozunaCuentaNota': {}, '@/utils/fechasInventario': {},
  };
  function cargar(nombre, base = raiz) {
    if (mocks[nombre]) return mocks[nombre];
    const archivo = path.resolve(base, nombre.replace(/^@\//, raiz + '/') + (nombre.endsWith('.vue') ? '' : '.js'));
    if (!compilados.has(archivo)) {
      const fuente = fs.readFileSync(archivo, 'utf8');
      const codigo = archivo.endsWith('.vue') ? compiler.parseComponent(fuente).script.content : fuente;
      compilados.set(archivo, babel.transformSync(codigo, {
        babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
      }).code);
    }
    const modulo = { exports: {} };
    new Function('require', 'module', 'exports', 'alert', 'confirm', compilados.get(archivo))(
      dep => cargar(dep, path.dirname(archivo)), modulo, modulo.exports, msg => mensajes.push(msg), () => true);
    return modulo.exports;
  }
  const modal = cargar('components/Pedidos/StashModalV2.vue').default.setup({ cliente: 'catarro' });
  return { modal, datos, firestore, mensajes, cargar };
}

test('cascada de Catarro reparte incluso un centavo y conserva el sobrante y los depósitos sin aplicar', async () => {
  const { modal, datos, mensajes } = escenario();
  await modal.abrirModal();
  assert.equal(modal.saldoActual.value, 30.01);
  assert.equal(modal.distribucionAbonos.value.totalAplicado, 30.01);
  await modal.aplicarACuentaMasAntigua();
  assert.equal(modal.saldoActual.value, 0);
  assert.equal(modal.cuentasDisponibles.value.length, 0);
  assert.equal(modal.totalStash.value, 15.54);
  assert.equal(datos.stash_catarro.pago.monto, 10.54);
  assert.equal(datos.stash_catarro.otro.monto, 5);
  assert.equal(datos.cuentasCatarro.vieja.abonos[1].monto, 0.01);
  assert.equal(datos.cuentasCatarro.nueva.abonos[0].metodoPago, 'transferencia');
  assert.equal(datos.cuentasCatarro.nueva.nuevoSaldoAcumulado, 0);
  assert.equal(Object.values(datos.historial_aplicaciones_catarro)[0].totalAplicado, 30.01);
  assert.match(mensajes.at(-1), /30.01/);
});

test('aplicación individual conserva el crédito y el historial se actualiza al quitar solo una parte', async () => {
  const { modal, datos } = escenario();
  await modal.abrirModal();
  modal.fechasAplicacion.value = { pago: 'nueva', otro: 'vieja' };
  await modal.aplicarAbonosIndividuales();
  assert.equal(modal.saldoActual.value, -15.54);
  assert.deepEqual(datos.stash_catarro, {});
  const abono = modal.todosLosAbonos.value.find(a => a.stashItemId === 'pago');
  await modal.eliminarAbonoIndividual(abono);
  assert.equal(modal.saldoActual.value, 25.01);
  assert.equal(datos.cuentasCatarro.vieja.abonos.length, 2);
  assert.equal(datos.cuentasCatarro.vieja.abonos[1].monto, 5);
  assert.equal(datos.cuentasCatarro.nueva.abonos.length, 0);
});

test('editar un depósito dividido conserva los centavos sin crear importes negativos', async () => {
  const { modal, datos } = escenario();
  await modal.abrirModal();
  await modal.aplicarACuentaMasAntigua();
  const deposito = modal.historialPorFecha.value.flatMap(g => g.depositos).find(d => d.totalMonto === 30.01);
  assert.equal(deposito.aplicaciones.length, 2);
  await modal.guardarDepositoHistorial({ ...deposito, montoEditable: 0.01, descripcionEditable: 'Pago',
    fechaEditable: '2026-07-05T16:00' });
  assert.equal(modal.saldoActual.value, 30);
  const partes = Object.values(datos.cuentasCatarro).flatMap(c => c.abonos).filter(a => a.stashItemId);
  assert.equal(partes.length, 1);
  assert.equal(partes[0].monto, 0.01);
  assert.equal(partes[0].fechaAbono, '2026-07-05');
});

test('si falla la escritura o cambia un depósito antes de confirmar, no se descuenta dinero', async () => {
  for (const fallo of ['red', 'stash', 'nota']) {
    const { modal, datos, firestore, mensajes } = escenario();
    await modal.abrirModal();
    if (fallo === 'red') firestore.fallar = true;
    if (fallo === 'stash') datos.stash_catarro.pago.monto = 3;
    if (fallo === 'nota') datos.cuentasCatarro.nueva.abonos = [{ monto: 25 }];
    const antes = structuredClone(datos);
    await modal.aplicarACuentaMasAntigua();
    assert.deepEqual(datos, antes);
    assert.match(mensajes.at(-1), /No se guardó/);
  }
});

test('la papelera y los saldos posteriores se confirman o se revierten juntos', async () => {
  const { datos, firestore, cargar } = escenario();
  const { borrarConRespaldo } = cargar('services/PapeleraService');
  firestore.fallar = true;
  const antes = structuredClone(datos);
  await assert.rejects(borrarConRespaldo('cuentasCatarro', 'vieja'), /Sin conexión/);
  assert.deepEqual(datos, antes);
  firestore.fallar = false;
  const id = await borrarConRespaldo('cuentasCatarro', 'vieja');
  assert.deepEqual(datos.papelera[id].datos, antes.cuentasCatarro.vieja);
  assert.equal(datos.cuentasCatarro.vieja, undefined);
  assert.equal(datos.cuentasCatarro.nueva.nuevoSaldoAcumulado, 30);
});

test('el primer abono conserva el importe de una apertura antigua y la venta sin desglose', async () => {
  const { modal, datos } = escenario();
  datos.cuentasCatarro.vieja = { fecha: '2026-07-01', nuevoSaldoAcumulado: 70 };
  datos.cuentasCatarro.nueva.items = [{ kilos: 1, costo: 10 }];
  await modal.abrirModal();
  assert.equal(modal.saldoActual.value, 100);
  await modal.aplicarACuentaMasAntigua();
  assert.equal(modal.saldoActual.value, 54.45);
  assert.equal(datos.cuentasCatarro.vieja.saldoAcumuladoAnterior, 70);
  assert.equal(datos.cuentasCatarro.nueva.saldoAcumuladoAnterior, 24.45);
  assert.equal(datos.cuentasCatarro.nueva.nuevoSaldoAcumulado, 54.45);
});
