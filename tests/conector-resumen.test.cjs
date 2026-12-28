// El conector de Claude debe dar los mismos totales que el panel de inicio.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');
const { resumirCrudos, fechaMexico } = require('../functions/lib/resumenCrudos');
const { pedidosHoy } = loadSource('src/utils/inicio.js');

const columnas = ['Med', 'Med-Esp', 'Med-gde', 'Gde', 'Extra', 'Jumbo', 'Cam s/c', 'Lag 10-15'];
const crudo = { tipo: 'crudo', columnas, pedidos: {
  Ozuna: { 'cam s/c': 4, 'med-gde': 20, med: 12, gde: 0, 'lag 10-15': 1 },
  Catarro: { med: '7', extra: 2.5, jumbo: '' }, Otilio: { gde: null, med: 'x' }, Veronica: {}
} };
const limpio = { tipo: 'limpio', pedidos: { Ozuna: { med: 99 } } };

function comparar(docs) {
  const conector = resumirCrudos(docs);
  const inicio = pedidosHoy(docs).find(p => p.tipo === 'crudo');
  const ordenar = filas => filas.map(f => [f.nombre || f.medida || f.cliente, f.taras, f.kilos]).sort();
  assert.equal(conector.taras, inicio.taras);
  assert.equal(conector.kilos, inicio.kilos);
  assert.deepEqual(ordenar(conector.medidas), ordenar(inicio.medidas));
  assert.deepEqual(ordenar(conector.clientes), ordenar(inicio.clientes));
  for (const c of conector.clientes) assert.equal(c.medidas.reduce((s, m) => s + m.taras, 0), c.taras);
  return conector;
}

test('mismos totales que el panel de inicio, en el orden del pedido', () => {
  const r = comparar([limpio, crudo]);
  assert.equal(r.taras, 46.5);
  assert.equal(r.pedidos, 1);
  assert.deepEqual(r.medidas.map(m => m.medida), ['Med c/c', 'Med-gde c/c', 'Extra c/c', 'Cam s/c', 'Lag 10-15 c/c']);
  assert.deepEqual(r.clientes.map(c => c.cliente), ['Ozuna', 'Catarro']);
});

test('suma varios pedidos del día y reconoce el mismo cliente escrito distinto', () => {
  const r = comparar([crudo, { tipo: 'crudo', columnas, pedidos: { ozuna: { MED: 3 }, '8a': { med: 1 } } }]);
  assert.equal(r.pedidos, 2);
  assert.equal(r.clientes[0].taras, 40);
});

test('sin pedido o con un documento incompleto no falla', () => {
  assert.deepEqual(comparar([]), { pedidos: 0, taras: 0, kilos: 0, medidas: [], clientes: [] });
  assert.equal(comparar([limpio]).pedidos, 0);
  assert.equal(resumirCrudos([{ tipo: 'crudo' }]).taras, 0);
});

test('hoy es el día de México, no el de UTC', () => {
  assert.equal(fechaMexico(new Date('2026-12-29T05:59:00Z')), '2026-12-28');
  assert.equal(fechaMexico(new Date('2026-12-29T06:00:00Z')), '2026-12-29');
});
