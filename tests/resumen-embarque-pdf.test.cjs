const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');

async function resumen({ productos, crudos = [], clientes = [], escala = 100 }) {
  let data;
  const { generarResumenEmbarquePDF } = loadSource('src/utils/pdf/resumenEmbarque.js', {
    '@/stores/ui': { useUIStore: () => ({ showPdfPreview(bytes) { data = bytes; } }) }
  });
  const embarque = {
    fecha: '2026-12-21', cargaCon: 'Prueba', crudos,
    medidasCrudos: crudos.map(c => c.medida)
  };
  const nombre = id => clientes.find(c => String(c.id) === id)?.nombre || 'Otilio';
  const original = structuredClone({ embarque, productos });
  await generarResumenEmbarquePDF(embarque, productos, nombre, clientes, escala);
  assert.deepEqual({ embarque, productos }, original);

  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await getDocument({ data }).promise;
  try {
    const paginas = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const pagina = await pdf.getPage(i);
      const { items } = await pagina.getTextContent();
      paginas.push(items.map(item => item.str).join(' ').replace(/\s+/g, ' '));
    }
    return paginas;
  } finally {
    await pdf.destroy();
  }
}

test('descuenta solo las líneas marcadas del cliente mixto y conserva los detalles del embarque', async () => {
  const [principal, limpios] = await resumen({
    crudos: [{ clienteId: '3', medida: 'Med c/c', taras: ['4-19', '1-12', '1-7'], barco: 'Mar' }],
    productos: {
      mixto: [
        { nombreCliente: 'Local', medida: '51/60 refri', kilos: [80], taras: [2, '1'], tarasExtra: [1] },
        { medida: '41/50', kilos: [60], taras: ['2'], tarasExtra: [1], refrigerar: true }
      ],
      vacio: [{ kilos: [0], taras: [9], refrigerar: true }]
    }
  });
  assert.match(principal, /TOTAL 6 KG 95/);
  assert.match(principal, /TOTAL CRUDOS: 6 TOTAL LIMPIOS: 7/);
  assert.match(principal, /TARAS REFRIGERADAS: 3 GRAN TOTAL: 10\b/);
  assert.match(principal, /Desglose por Medida .*Otilio Mar/);
  assert.match(limpios, /Local 7T 140\.0Kg/);
  assert.match(limpios, /51\/60 refri/);
  assert.match(limpios, /41\/50/);
});

test('reconoce Refri por nombre guardado o ficha, sin duplicar las taras también marcadas', async () => {
  const [principal, limpios] = await resumen({
    escala: 85,
    clientes: [{ id: 'anterior', nombre: 'Refri' }, { clienteId: 8, nombreCliente: 'Refrigerado' }],
    productos: {
      3: [{ kilos: [100], taras: [5] }],
      actual: [{ nombreCliente: ' REFRI (2) ', kilos: [50], taras: [2], refrigerar: true },
        { kilos: [21], taras: [1] }],
      8: [{ tipo: 'c/h20', reporteTaras: [4], reporteBolsas: [25], taras: [4] }]
    }
  });
  assert.match(principal, /TOTAL LIMPIOS: 12/);
  assert.match(principal, /TARAS REFRIGERADAS: 7 GRAN TOTAL: 5\b/);
  assert.match(limpios, /REFRI \(2\) 3T 71\.0Kg/);
  assert.match(limpios, /Refrigerado 4T 65\.0Kg/);
});

test('si todo queda en Refri, incluidos crudos y sobrantes, no se manda ninguna tara', async () => {
  const [principal] = await resumen({
    clientes: [{ id: 'frio', nombre: 'Refri' }],
    crudos: [{ clienteId: 'frio', medida: 'Gde', taras: ['3-19', '1-6'] }],
    productos: { frio: [{ kilos: [40], taras: [2] }] }
  });
  assert.match(principal, /TOTAL CRUDOS: 4 TOTAL LIMPIOS: 2/);
  assert.match(principal, /TARAS REFRIGERADAS: 6 GRAN TOTAL: 0\b/);
});

test('sin refrigeración se mantienen todas las taras en el gran total', async () => {
  const [principal] = await resumen({
    crudos: [{ clienteId: '3', medida: 'Gde', taras: [2, '3'] }],
    productos: { 3: [{ kilos: [80], taras: [4], refrigerar: false }] }
  });
  assert.match(principal, /TARAS REFRIGERADAS: 0 GRAN TOTAL: 9\b/);
});

test('mantiene juntos los totales al cambiar de página con crudos enviados y refrigerados de la misma medida', async () => {
  const clientes = Array.from({ length: 14 }, (_, i) => ({ id: String(i + 1), nombre: 'C' + (i + 1) }));
  clientes[13].nombre = 'Refri';
  const paginas = await resumen({
    clientes,
    crudos: clientes.map(c => ({ clienteId: c.id, medida: 'Med c/c', taras: ['2-19'] })),
    productos: { 3: [{ kilos: [75], taras: [3], refrigerar: true }] }
  });
  assert.match(paginas[0], /TOTAL 28 KG 532/);
  const totales = paginas.find(pagina => pagina.includes('TOTAL CRUDOS:'));
  assert.match(totales, /TOTAL CRUDOS: 28 TOTAL LIMPIOS: 3 MENOS TARAS REFRIGERADAS: 5 GRAN TOTAL: 26\b/);
});
