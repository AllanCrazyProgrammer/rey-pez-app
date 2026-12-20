const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');

const { CLIENTES_PREDEFINIDOS } = loadSource('src/constants/embarque.js');
const { generarNotaVentaPDF } = loadSource('src/utils/pdfGenerator.js', {
  '@/firebase': {}, 'firebase/firestore': {}
});
let getDocument;

before(async () => {
  ({ getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs'));
  // Usar el logo y el generador reales sin abrir el navegador ni consultar Firestore.
  const logo = readFileSync(require.resolve('../public/pdf/veronica.png'), 'base64');
  global.Image = class { set src(url) { this.onload(); } };
  global.document = { createElement: () => ({
    getContext: () => ({ drawImage() {} }), toDataURL: () => 'data:image/png;base64,' + logo
  }) };
});
after(() => { delete global.Image; delete global.document; });

function producto(medida, kg, precio, extra = {}) {
  return {
    id: medida, clienteId: '5', medida, tipo: 's/h20', kilos: [kg], precio,
    taras: [4], reporteTaras: [4], reporteBolsas: [25], ...extra
  };
}

async function nota(productos, crudos = [], cuenta = true) {
  const embarque = {
    fecha: '2026-12-03', cargaCon: 'Caminante', productos,
    clienteCrudos: crudos.length ? { 5: [{ items: crudos }] } : {}
  };
  const original = structuredClone(embarque);
  const { data } = await generarNotaVentaPDF(embarque, CLIENTES_PREDEFINIDOS, {}, {},
    { 5: true }, {}, { 5: cuenta }, { returnForDrive: true });
  assert.deepEqual(embarque, original);
  const pdf = await getDocument({ data }).promise;
  const paginas = [];
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const pagina = await pdf.getPage(i);
      const { items } = await pagina.getTextContent();
      paginas.push(items.filter(item => item.str.trim()));
    }
  } finally { await pdf.destroy(); }
  assert.ok(paginas.slice(0, 2).flat().every(item => !item.str.includes('$')));
  const venta = paginas.findIndex(items => items.some(item => item.str === 'Precio'));
  assert.ok(venta >= 2);
  return paginas.slice(venta);
}

// Comparar fragmentos del PDF sin unir renglones y verificar las coordenadas de cada importe.
function revisarTabla(items, esperados) {
  const inicio = items.findIndex(item => item.str === 'Precio');
  const fin = items.findIndex((item, i) => i > inicio && item.str === 'Taras');
  const tabla = items.slice(inicio, fin < 0 ? undefined : fin);
  const encabezados = tabla.filter(item => item.transform[5] === tabla[0].transform[5]);
  const importes = tabla.filter(item => item.str.startsWith('$'));
  assert.deepEqual(importes.map(item => item.str), esperados);
  for (const item of importes) {
    const x = item.transform[4];
    const subtotal = tabla[tabla.indexOf(item) - 1].str === 'TOTAL:';
    const siguiente = encabezados.find(col => col.transform[4] > x + 1);
    const borde = !subtotal && siguiente ? siguiente.transform[4] - 5 : 555.28;
    assert.ok(x + item.width <= borde, item.str + ' invade la siguiente columna o el margen');
  }
}

test('Lorena-D22 conserva completos los importes de limpio, crudos y la cuenta de la captura', async () => {
  const taras = { reporteTaras: [1, 3], reporteBolsas: [24, 25] };
  const paginas = await nota([
    producto('31/35', 99, 190, { ...taras, hilos: 'h negro' }),
    producto('36/40', 99.3, 195, taras),
    producto('51/60', 100, 185),
    producto('armada empanadas', 32, 70, { taras: [2], reporteTaras: [2], reporteBolsas: [16] }),
    producto('pulpa', 51, 330, { tipo: '', taras: [2], reporteTaras: [1, 1], reporteBolsas: [24, 25] })
  ], [
    { talla: 'Cam s/c', taras: '4-19', precio: 145 }, { talla: 'Med c/c', taras: '4-19', precio: 110 },
    { talla: 'Gde c/c', taras: '2-19', precio: 190 }, { talla: 'Extra c/c', taras: '4-19', precio: 220 }
  ]);
  const items = paginas.flat();
  revisarTabla(items, ['$190', '$18,810', '$195', '$19,364', '$185', '$18,500', '$70', '$2,240', '$330', '$16,830', '$75,744']);
  revisarTabla(items.slice(items.findIndex(item => item.str === 'Cantidad')),
    ['$145', '$11,600', '$110', '$8,800', '$190', '$7,410', '$220', '$17,160', '$44,970']);
  assert.deepEqual(items.filter(item => item.str.startsWith('$')).slice(-3).map(item => item.str),
    ['$75,744', '$44,970', '$120,714']);
});

for (const extra of [{}, { nota: 'Prioridad' }, { nota: 'Prioridad', hilos: 'Azul' }]) {
  test('precios decimales y millones con ' + (5 + Object.keys(extra).length) + ' columnas', async () => {
    const [pagina] = await nota([producto('armada empanadas', 1000, 1234.56, extra)]);
    revisarTabla(pagina, ['$1,234.56', '$1,234,560', '$1,234,560']);
  });
}

test('con Cuenta en PDF desactivada se respeta la columna de precio sin añadir totales', async () => {
  const [pagina] = await nota([producto('31/35', 99, 1234.567, { hilos: 'Gris', nota: 'Ver' })], [], false);
  revisarTabla(pagina, ['$1,234.567']);
  assert.ok(!pagina.some(item => item.str === 'TOTAL:'));
});

test('crudos de Lorena conserva los importes grandes y los decimales del precio', async () => {
  const [pagina] = await nota([], [{ talla: 'Cam s/c', taras: '111-19', precio: 1234.56 }]);
  revisarTabla(pagina, ['$1,234.56', '$2,740,723', '$2,740,723']);
});

test('Lorena conserva el precio cero en limpio y crudos sólo en la hoja con importes', async () => {
  const [pagina] = await nota([producto('31/35', 99, 0, { hilos: 'Negro' })],
    [{ talla: 'Med c/c', taras: '2-19', precio: '0' }]);
  revisarTabla(pagina, ['$0', '$0', '$0']);
  revisarTabla(pagina.slice(pagina.findIndex(item => item.str === 'Cantidad')), ['$0', '$0', '$0']);
});

test('una nota de 500 caracteres puede continuar sin perder el producto ni su precio', async () => {
  const comentario = 'Pedido especial '.repeat(31) + 'FIN.';
  const paginas = await nota([producto('31/35', 99, 190, { hilos: 'Azul', nota: comentario })]);
  const items = paginas.flat();
  assert.ok(items.some(item => item.str === '$190'));
  assert.ok(items.some(item => item.str === 'FIN.'));
  assert.equal(items.filter(item => item.str === '$18,810').length, 4);
});

test('una tabla con varias páginas mantiene los precios y totales bajo cada encabezado', async () => {
  const productos = Array.from({ length: 28 }, (_, i) =>
    producto('Producto especial ' + i, 100, 200, { nota: 'Listo', hilos: 'Verde' }));
  const paginas = (await nota(productos)).filter(items => items.some(item => item.str === 'Precio'));
  assert.ok(paginas.length > 1);
  let filas = 0;
  for (const pagina of paginas) {
    const cantidad = pagina.filter(item => item.str === '$200').length;
    const esperados = Array.from({ length: cantidad }, () => ['$200', '$20,000']).flat();
    if (pagina === paginas.at(-1)) esperados.push('$560,000');
    revisarTabla(pagina, esperados);
    filas += cantidad;
  }
  assert.equal(filas, productos.length);
});
