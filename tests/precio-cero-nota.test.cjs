const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { loadSource, vueOptions } = require('../scripts/helpers/embarques-source.cjs');

const { CLIENTES_PREDEFINIDOS } = loadSource('src/constants/embarque.js');
const { aplicarPrecioCrudo } = loadSource('src/utils/precioCrudoEmbarque.js');
const { tienePrecioVenta } = loadSource('src/utils/preciosHistoricos.js');
const { embarqueModalesMixin } = loadSource('src/views/Embarques/mixins/embarqueModalesMixin.js');
const modal = vueOptions('src/views/Embarques/components/modals/PrecioModal.vue', ['methods']);
let consultas = 0;
const { generarNotaVentaPDF } = loadSource('src/utils/pdfGenerator.js', {
  '@/firebase': {},
  'firebase/firestore': {
    collection: (_, nombre) => nombre, query: nombre => nombre,
    async getDocs() {
      consultas++;
      return { docs: [{ data: () => ({ producto: 'Med c/c', precio: 110 }) }] };
    }
  }
});
let getDocument;

before(async () => {
  ({ getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs'));
  const logo = readFileSync(require.resolve('../public/pdf/rey-pez.png'), 'base64');
  global.Image = class { set src(url) { this.onload(); } };
  global.document = { createElement: () => ({
    getContext: () => ({ drawImage() {} }), toDataURL: () => 'data:image/png;base64,' + logo
  }) };
});
after(() => { delete global.Image; delete global.document; });

async function editarPrecio(item, precioLocal) {
  let guardado;
  const editor = {
    ...embarqueModalesMixin.methods, itemSeleccionado: item, clientesModificados: {},
    reengancharSeleccionModal: () => true, obtenerNombreCliente: () => 'Otilio',
    $set: Reflect.set, $delete: Reflect.deleteProperty, $forceUpdate() {}, $nextTick() {},
    guardarCambiosEnTiempoReal() { guardado = structuredClone(item); }
  };
  let guardar;
  modal.methods.guardarPrecio.call({
    precioLocal, $emit(evento, valor) {
      assert.equal(evento, 'guardar');
      guardar = editor.guardarPrecio(valor);
    }
  });
  await guardar;
  return guardado;
}

async function nota(items, { cliente = '3', precios = true, cuenta = true } = {}) {
  const embarque = {
    fecha: '2026-12-20', productos: [], clienteCrudos: { [cliente]: [{ items }] }
  };
  consultas = 0;
  const { data } = await generarNotaVentaPDF(embarque, CLIENTES_PREDEFINIDOS, {}, {},
    { [cliente]: precios }, {}, { [cliente]: cuenta }, { returnForDrive: true });
  const pdf = await getDocument({ data }).promise;
  try {
    const paginas = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const pagina = await pdf.getPage(i);
      const contenido = await pagina.getTextContent();
      paginas.push(contenido.items.map(item => item.str.trim()).filter(Boolean));
    }
    assert.equal(paginas.length, 2);
    assert.doesNotMatch(paginas[1].join(' '), /Precio|\$/);
    return paginas[0].filter(texto => texto.startsWith('$'));
  } finally { await pdf.destroy(); }
}

test('guardar 0 en Llenar crudos gana al precio del catálogo y conserva el resto de la cuenta', async () => {
  const crudo = await editarPrecio({ clienteId: '3', talla: 'Med c/c', taras: '350-19', precio: 110 }, '0');
  assert.equal(crudo.precio, 0);
  assert.equal(crudo.precioOrigen, 'manual');
  aplicarPrecioCrudo(crudo, 'Otilio', '2026-12-20',
    [{ producto: 'Med c/c', precio: 110, fecha: '2026-12-18' }], Reflect.set, Reflect.deleteProperty);
  const importes = await nota([crudo, { talla: 'Med-Esp c/c', taras: '30-19', precio: 125 }]);
  assert.equal(consultas, 0);
  assert.equal(crudo.precio, 0);
  assert.deepEqual(importes, ['$0', '$0', '$125', '$75,000', '$75,000', '$0', '$75,000', '$75,000']);
});

test('el indicador de venta de limpio muestra el cero aunque no haya pedido de referencia', () => {
  const { computed } = vueOptions('src/views/Embarques/components/ProductoItem.vue', ['computed'], { tienePrecioVenta });
  for (const precio of [0, '0', '0.00', 125, null, undefined, '', '   ']) {
    const tienePrecio = computed.tienePrecio.call({ producto: { precio } });
    assert.equal(computed.mostrarIndicadoresProducto.call({ tienePrecio, tienePedidoReferencia: false }),
      [0, '0', '0.00', 125].includes(precio));
  }
});

test('una nota con un único precio cero conserva precio, importe, subtotal y cuenta', async () => {
  const importes = await nota([{ talla: 'Gde c/c', taras: '2-19', precio: 0 }], { cliente: '1' });
  assert.equal(consultas, 0);
  assert.deepEqual(importes, ['$0', '$0', '$0', '$0', '$0', '$0']);
});

test('el precio cero respeta las opciones de precios y cuenta en PDF', async () => {
  const items = [{ talla: 'Med c/c', taras: '1-19', precio: 0 }];
  assert.deepEqual(await nota(items, { cuenta: false }), ['$0']);
  assert.deepEqual(await nota(items, { precios: false }), []);
});

test('borrar el precio lo deja en blanco y una talla sin capturar aún admite el precio automático', async () => {
  const borrado = await editarPrecio({ clienteId: '3', talla: 'Med c/c', taras: '1-19', precio: 0 }, '');
  assert.equal(borrado.precioBorradoManualmente, true);
  const importes = await nota([borrado, { talla: 'Med c/c', taras: '2-19', precio: null },
    { talla: 'Grande', taras: '1-19', precio: '' }], { cuenta: false });
  assert.equal(consultas, 1);
  assert.deepEqual(importes, ['$110']);
});
