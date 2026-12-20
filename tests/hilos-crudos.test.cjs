const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');

const fecha = '2026-12-19';
const pedido = {
  fecha, tipo: 'crudo',
  pedidos: { Otilio: { 'med-esp': 2, gde: 0 }, '8a': { 'med-esp': 1 }, Veronica: { gde: 1 }, Mar: { 'cam s/c': 2 } },
  hilosPorPedido: {
    Otilio: { 'med-esp': ' Azul marino ', gde: 'Quitar' }, '8a': { 'med-esp': 'Rojo' },
    Veronica: { gde: 'Naranja' }, Mar: { 'cam s/c': 'Verde' }
  }
};
const grupos = () => [{ items: [
  { talla: 'Med Esp c/c', taras: '2-19', precio: 135, barco: 'Norte' },
  { talla: 'Gde c/c', taras: '1-19', precio: 150, barco: 'Sur' }
] }];

function editorHilos(datos) {
  const eliminar = Symbol('quitar hilo');
  const escrituras = [];
  const firestore = {
    getFirestore: () => ({}),
    doc: (_, coleccion, id) => { assert.equal(coleccion, 'pedidos'); return id; },
    FieldPath: class { constructor(...partes) { this.partes = partes; } },
    deleteField: () => eliminar,
    runTransaction: (_, ejecutar) => ejecutar({
      get: async id => ({ id, ref: id, data: () => datos[id] }),
      update(id, ...campos) {
        escrituras.push(id);
        for (let i = 0; i < campos.length; i += 2) {
          const [campo, nombre, medida] = campos[i].partes;
          assert.equal(campo, 'hilosPorPedido');
          const hilos = datos[id][campo] ||= {};
          const colores = hilos[nombre] ||= {};
          if (campos[i + 1] === eliminar) delete colores[medida];
          else colores[medida] = campos[i + 1];
        }
      }
    })
  };
  const { embarquePedidoMixin: mixin } = loadSource('src/views/Embarques/mixins/embarquePedidoMixin.js',
    { 'firebase/firestore': firestore });
  const editor = {
    ...mixin.data(), ...mixin.methods, embarque: { fecha, clienteCrudos: { 3: grupos() } },
    clientesPersonalizados: [{ id: 'local', nombre: 'Mar' }],
    escucharPedidosFecha(_, recibir) {
      this.actualizar = () => recibir({ metadata: {}, docs: Object.entries(datos).map(([id, valor]) =>
        ({ id, data: () => structuredClone(valor) })) });
      this.actualizar();
    }
  };
  editor.cargarPedidoReferenciaDelDia();
  return { editor, escrituras, origenes: () => mixin.computed.origenesHilosCrudos.call(editor) };
}

test('Llenar crudos edita solo los hilos elegidos y la nota recibe los colores actualizados', async () => {
  const datos = {
    uno: structuredClone(pedido),
    dos: { fecha, tipo: 'crudo', pedidos: { Otilio: { 'Med Esp c/c': 1, 'Especial 1.5': 3 } } },
    anterior: { ...pedido, fecha: '2026-12-18' }
  };
  const { editor, escrituras, origenes } = editorHilos(datos);
  editor.embarque.columnasCrudos = { '"extra c/c"': { talla: 'Extra c/c', origen: 'med-esp c/c' } };
  const porCliente = origenes();
  assert.equal(porCliente.get('1').get('extra c/c')[0].hilo, 'Rojo');
  assert.equal(porCliente.get('local').get('cam s/c')[0].hilo, 'Verde');
  const porTalla = porCliente.get('3');
  assert.equal(porTalla.size, 2);
  const [primero, segundo] = porTalla.get('extra c/c');
  assert.equal(primero.hilo, 'Azul marino');
  await editor.guardarHilosCrudos({ fecha, clienteId: '3', medidas: [
    { clave: 'extra c/c', origen: primero, hilo: ' ' },
    { clave: 'extra c/c', origen: segundo, hilo: ' Morado ' },
    { clave: 'especial 1.5', origen: porTalla.get('especial 1.5')[0], hilo: 'Gris' }
  ] });
  assert.deepEqual(escrituras, ['uno', 'dos']);
  assert.deepEqual(datos.uno.pedidos, pedido.pedidos);
  assert.deepEqual(datos.uno.hilosPorPedido, { ...pedido.hilosPorPedido, Otilio: { gde: 'Quitar' } });
  assert.deepEqual(datos.dos.hilosPorPedido, { Otilio: { 'Med Esp c/c': 'Morado', 'Especial 1.5': 'Gris' } });
  editor.actualizar();
  const { hilosCrudosParaNota } = loadSource('src/utils/pdf/hilosCrudos.js', { 'firebase/firestore': {} });
  const hilos = await hilosCrudosParaNota(editor.embarque, [], editor.pedidosConHilos);
  assert.deepEqual(hilos.get('3').get('extra c/c'), new Set(['Morado']));
});

test('un hilo cambiado por otro usuario, un embarque protegido o un cambio de fecha impiden sobrescribir', async () => {
  const datos = { uno: structuredClone(pedido) };
  const { editor, escrituras, origenes } = editorHilos(datos);
  const clave = 'med-esp c/c';
  const origen = origenes().get('3').get(clave)[0];
  const guardar = () => editor.guardarHilosCrudos({ fecha, clienteId: '3', medidas: [{ clave, origen, hilo: 'Gris' }] });
  editor.embarqueBloqueado = true;
  await assert.rejects(guardar);
  editor.embarqueBloqueado = false;
  datos.uno.hilosPorPedido.Otilio['med-esp'] = 'Azul nuevo';
  await assert.rejects(guardar, /cambió/);
  editor.embarque.fecha = '2026-12-20';
  editor.cargarPedidoReferenciaDelDia();
  assert.equal(origenes().size, 0);
  await assert.rejects(guardar, /disponible/);
  assert.deepEqual(escrituras, []);
});

test('historial consulta sólo la fecha del embarque y respeta cliente, alias y cambios de talla', async () => {
  const consultas = [];
  const firestore = {
    getFirestore: () => ({}), collection: (_, nombre) => nombre,
    where: (...args) => args, query: (...args) => args,
    getDocs: async consulta => {
      consultas.push(consulta);
      return { docs: [{ data: () => pedido }] };
    }
  };
  const { hilosCrudosParaNota } = loadSource('src/utils/pdf/hilosCrudos.js', { 'firebase/firestore': firestore });
  const embarque = {
    fecha, clienteCrudos: { 1: grupos(), 3: grupos(), 5: grupos(), local: grupos() },
    columnasCrudos: { '"extra c/c"': { talla: 'Extra c/c', origen: 'gde c/c' } }
  };
  const hilos = await hilosCrudosParaNota(embarque, [{ id: 'local', nombre: 'Mar' }]);
  assert.deepEqual(consultas, [['pedidos', ['fecha', '==', fecha]]]);
  assert.deepEqual(hilos.get('1').get('med-esp c/c'), new Set(['Rojo']));
  assert.deepEqual(hilos.get('3'), new Map([['med-esp c/c', new Set(['Azul marino'])]]));
  assert.deepEqual(hilos.get('5').get('extra c/c'), new Set(['Naranja']));
  assert.deepEqual(hilos.get('local').get('cam s/c'), new Set(['Verde']));

  const otro = { ...pedido, hilosPorPedido: { Otilio: { 'med-esp': 'Morado' } } };
  const juntos = await hilosCrudosParaNota(embarque, [], [pedido, otro, otro]);
  assert.deepEqual(juntos.get('3').get('med-esp c/c'), new Set(['Azul marino', 'Morado']));
  assert.equal(consultas.length, 1, 'la escucha del día evita volver a consultar el pedido');
});

test('el hilo del embarque sobrevive a la sincronización y se consulta en el historial sin modificar el pedido', async () => {
  const { fusionarDocEditor } = loadSource('src/utils/embarqueFusion.js');
  const { estadoDesdeDoc } = loadSource('src/utils/embarqueColaboracion.js');
  const { resumenCrudosCliente } = loadSource('src/utils/embarqueCrudos.js');
  const { hilosCrudosParaNota } = loadSource('src/utils/pdf/hilosCrudos.js', {
    'firebase/firestore': { getFirestore: () => ({}), collection: () => 'pedidos', where: () => fecha,
      query: () => ({}), getDocs: async () => ({ docs: [{ data: () => pedido }] }) }
  });
  const venta = { id: 'v', talla: 'Med c/c venta', taras: '17-19', precio: 110 };
  const base = { fecha, clientes: [
    { id: '3', nombre: 'Otilio', productos: [], crudos: [{ id: 'g', items: [venta] }] },
    { id: '1', nombre: 'Joselito', productos: [], crudos: [{ id: 'otro', items: [{ ...venta, id: 'j' }] }] }
  ] };
  const local = structuredClone(base);
  local.clientes[0].crudos[0].items[0].hiloCrudo = 'Amarillo';
  const remoto = structuredClone(base);
  remoto.clientes[0].crudos[0].items[0].barco = 'Mar';
  const { campos } = fusionarDocEditor({ base, local, remoto });
  const guardado = estadoDesdeDoc(campos);
  const celda = resumenCrudosCliente(guardado.clienteCrudos[3]).get('med c/c venta');
  assert.deepEqual([celda.hiloManual, celda.taras, celda.pedido, celda.items[0].barco], ['Amarillo', 17, 0, 'Mar']);
  const hilos = await hilosCrudosParaNota(guardado, []);
  assert.deepEqual(hilos.get('3').get('med c/c venta'), new Set(['Amarillo']));
  assert.equal(hilos.get('1').has('med c/c venta'), false);
  assert.equal(pedido.pedidos.Otilio['med c/c venta'], undefined);
  assert.deepEqual((await hilosCrudosParaNota(guardado, [], [])).get('3').get('med c/c venta'), new Set(['Amarillo']));
});

test('una nota sólo de crudos lleva los hilos en las dos hojas, sin alterar cantidades ni precios', async t => {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  // pdfmake y los logos son reales. Simular el canvas y la entrega evita abrir el navegador.
  const logo = readFileSync(require.resolve('../public/pdf/rey-pez.png')).toString('base64');
  global.Image = class { set src(url) { this.onload(); } };
  global.document = { createElement: () => ({
    getContext: () => ({ drawImage() {} }), toDataURL: () => 'data:image/png;base64,' + logo
  }) };
  t.after(() => { delete global.Image; delete global.document; });
  const { obtenerBufferPdf } = loadSource('src/utils/pdf/delivery.js');
  let bytes;
  const mocks = {
    '@/firebase': {}, 'firebase/firestore': {},
    './pdf/delivery': { obtenerBufferPdf, entregarPdf: async (pdf, nombre, modo, buffer) => {
      bytes = new Uint8Array(buffer || await obtenerBufferPdf(pdf));
    } },
    '@/utils/pdf/resumenTaras': {}, '@/utils/pdf/resumenEmbarque': {}, '@/stores/ui': {},
    '@/services/EmbarqueCuentasService': {}, '@/services/RendimientosReport': {}, '@/services/DriveNotasSync': {}
  };
  const { default: pdf } = loadSource('src/views/Embarques/mixins/pdfGenerationMixin.js', mocks);
  const { embarquePedidoMixin } = loadSource('src/views/Embarques/mixins/embarquePedidoMixin.js', mocks);
  const clienteCrudos = { 3: grupos(), 1: grupos() };
  const antes = JSON.stringify(clienteCrudos);
  let recibir;
  const editor = {
    ...embarquePedidoMixin.data(), ...embarquePedidoMixin.methods,
    escucharPedidosFecha(dia, aplicar) {
      recibir = (docs, fromCache = false) => aplicar({ metadata: { fromCache }, docs: docs.map(data => ({ data: () => data })) });
    },
    embarque: { fecha, productos: [] }, productosPorCliente: { 3: [] }, clienteCrudos,
    clientesDisponibles: [{ id: '3', nombre: 'Otilio' }, { id: '1', nombre: 'Joselito' }],
    clientesIncluirPrecios: { 3: true }, clientesCuentaEnPdf: { 3: true }
  };
  editor.cargarPedidoReferenciaDelDia();
  recibir([], true);
  assert.equal(editor.pedidosConHilos, null);
  recibir([pedido, { ...pedido, fecha: '2026-12-18', hilosPorPedido: { Otilio: { 'med-esp': 'Otro día' } } }]);
  await pdf.methods.generarPDFCliente.call(editor, '3');
  const documento = await getDocument({ data: bytes }).promise;
  try {
    assert.equal(documento.numPages, 2);
    for (let i = 1; i <= documento.numPages; i++) {
      const pagina = await documento.getPage(i);
      const texto = (await pagina.getTextContent()).items.map(item => item.str + (item.hasEOL ? ' ' : '')).join('').replace(/\s+/g, ' ');
      assert.match(texto, /Cliente: Otilio/);
      assert.match(texto, /40 kg Med Esp c\/c Hilo: Azul marino/);
      assert.equal(texto.match(/Hilo:/g).length, 1);
      assert.doesNotMatch(texto, /Rojo|Otro día|Quitar/);
      assert.match(texto, /Taras de crudo: 3/);
      if (i === 1) assert.match(texto, /\$8,400/);
      else assert.doesNotMatch(texto, /\$/);
    }
  } finally { await documento.destroy(); }
  assert.equal(JSON.stringify(clienteCrudos), antes);
  recibir([{ fecha, tipo: 'crudo', pedidos: pedido.pedidos }]);
  assert.deepEqual(editor.pedidosConHilos, []);
  editor.clienteCrudos[3] = [{ items: [
    { talla: 'Med c/c venta', taras: '17-19', precio: 110, hiloCrudo: 'Amarillo' }
  ] }];
  await pdf.methods.generarPDFCliente.call(editor, '3');
  const manual = await getDocument({ data: bytes }).promise;
  try {
    assert.equal(manual.numPages, 2);
    for (let i = 1; i <= manual.numPages; i++) {
      const pagina = await manual.getPage(i);
      const texto = (await pagina.getTextContent()).items.map(item => item.str + (item.hasEOL ? ' ' : '')).join('').replace(/\s+/g, ' ');
      assert.match(texto, /340 kg Med c\/c venta Hilo: Amarillo/);
      assert.match(texto, /Taras de crudo: 17/);
      if (i === 1) assert.match(texto, /\$37,400/);
      else assert.doesNotMatch(texto, /\$/);
    }
  } finally { await manual.destroy(); }
});
