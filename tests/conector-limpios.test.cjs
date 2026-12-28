// El conector de Claude debe dar los mismos totales de limpio que el panel de inicio.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');
const { resumirLimpios } = require('../functions/lib/resumenLimpios');
const { pedidosHoy, desglosePedido } = loadSource('src/utils/inicio.js');

const cerca = (a, b) => assert.ok(Math.abs(a - b) < 0.00501, `${a} != ${b}`);

function comparar(docs) {
  const conector = resumirLimpios(docs);
  const inicio = pedidosHoy(docs).find(p => p.tipo === 'limpio');
  assert.equal(conector.kilos, inicio.kilos);
  assert.equal(conector.taras, inicio.taras);
  assert.deepEqual(conector.medidas.map(m => m.medida), inicio.medidas.map(m => m.nombre));
  conector.medidas.forEach((m, i) => { cerca(m.kilos, inicio.medidas[i].kilos); cerca(m.taras, inicio.medidas[i].taras); });
  assert.equal(conector.clientes.length, inicio.clientes.length);
  for (const c of conector.clientes) {
    const [igual] = desglosePedido(inicio, 'clientes', c.cliente);
    assert.deepEqual([c.kilos, c.taras], [igual.kilos, igual.taras]);
    const kilosLineas = igual.lineas.reduce((suma, l) => suma + l.kilos, 0);
    assert.ok(Math.abs(c.medidas.reduce((suma, m) => suma + m.kilos, 0) - kilosLineas) < 0.1);
  }
  return conector;
}

test('pedidos con agua, tipos, clientes temporales y tallas escritas distinto', () => {
  const r = comparar([
    { tipo: 'limpio', otilio: [{ medida: '41/50', esTara: true, kilos: 2, tipo: '1.4' }],
      ozuna: [{ medida: '41-50', esTara: true, kilos: 2, esMaquila: true }],
      clientesTemporales: { id: { nombre: 'Mar', pedidos: [{ medida: '51/60', kilos: 50, tipo: 'C/H20' }] } } },
    { tipo: 'limpio', ozuna: [{ medida: '41/50', kilos: 75 }], clientesTemporales: { Mar: [{ medida: '51/60', kilos: 27 }] } },
    { tipo: 'crudo', pedidos: { Ozuna: { med: 99 } } }
  ]);
  assert.equal(r.pedidos, 2);
  assert.equal(r.kilos, 241);
  assert.deepEqual(r.clientes[0], { cliente: 'Ozuna', kilos: 125, taras: 5, medidas: [{ medida: '41-50', taras: 5, kilos: 125 }] });
});

test('todas las combinaciones de cliente, tipo, unidad, nota y agua', () => {
  const tipos = ['', 'S/H20', 'C/H20', '1.4', '1.5', '1.35 y .15', '1.3 y .2', '1.5 y .3', '.7 y .3', '.9 y .1', '.9', 'libre', undefined];
  let casos = 0;
  for (const cliente of ['otilio', 'catarro', 'joselito', 'lorena', 'ozuna', 'temporal']) {
    for (const tipo of tipos) for (const esTara of [true, false]) for (const nota of ['', 'Sellado', ' kileado ']) for (const agua of [undefined, 0.7, '0.5', 0, 'x']) {
      const items = [{ medida: '41/50', kilos: 137, tipo, esTara, nota, agua }, { medida: '', kilos: '12.5', tipo, esTara, nota, agua }];
      comparar([cliente === 'temporal' ? { tipo: 'limpio', clientesTemporales: { Mar: items } } : { tipo: 'limpio', [cliente]: items }]);
      casos++;
    }
  }
  assert.equal(casos, 2340);
});

test('sin pedido, renglones en blanco o documentos incompletos no fallan', () => {
  const vacio = { taras: 0, kilos: 0, medidas: [], clientes: [] };
  assert.deepEqual(comparar([]), { pedidos: 0, ...vacio });
  assert.deepEqual(comparar([{ tipo: 'limpio', otilio: [{ medida: '41/50', kilos: null }, { kilos: -3 }], catarro: 'x', clientesTemporales: { a: null, b: {} } }]), { pedidos: 1, ...vacio });
});
