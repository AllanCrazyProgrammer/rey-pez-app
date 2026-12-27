// Progreso del embarque frente al pedido del día (src/utils/progresoEmbarque.js).
// Fija el denominador: kilos pedidos en limpios (kilos directos + peso de taras)
// y en crudos (taras × 19, sin duplicar la medida normalizada).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { loadSource } = require('../scripts/helpers/embarques-source.cjs')
const u = loadSource('src/utils/progresoEmbarque.js')

// Índice limpio con la forma de construirIndicePedidoReferencia: por cliente,
// porMedida { kilos, taras }.
const pedidoLimpio = {
  1: { porMedida: { '51/60': { kilos: 500, taras: 0 }, '36/40': { kilos: 0, taras: 10 } } },
  2: { porMedida: { '71/90': { kilos: 230, taras: 0 } } },
}

test('kilosPedidoLimpio: kilos directos + taras sueltas × 20 kg', () => {
  // 500 + (10 × 20) + 230 = 930
  assert.equal(u.kilosPedidoLimpio(pedidoLimpio), 930)
  assert.equal(u.kilosPedidoLimpio({}), 0)
  assert.equal(u.kilosPedidoLimpio(), 0)
})

test('20 taras de Kileado requieren 500 kg y conservan la referencia de 20 T', () => {
  const { embarquePedidoMixin } = loadSource('src/views/Embarques/mixins/embarquePedidoMixin.js')
  const indice = otilio => embarquePedidoMixin.methods.construirIndicePedidoReferencia([{ tipo: 'limpio', otilio }])
  const fila = { medida: '61/70', tipo: 'S/H20', nota: 'Kileado', kilos: 20, esTara: true }
  const pedido = indice([fila])
  assert.deepEqual(pedido['3'].porClave['61/70 kileado__s/h20__'], { kilos: 0, taras: 20 })
  const avance = u.calcularProgresoEmbarque({ limpio: { kilos: 400 } }, pedido)
  assert.equal(avance.pedidoLimpio, 500)
  assert.equal(avance.porcentaje, 80)
  assert.equal(avance.faltante, 100)
  assert.equal(avance.completo, false)

  const mezcla = indice([fila, { ...fila, tipo: 'C/H20', agua: 0.7 }, { ...fila, tipo: '1.4' },
    { ...fila, tipo: '1.5' }, { ...fila, esTara: false }, { ...fila, nota: '' }])
  assert.equal(u.kilosPedidoLimpio(mezcla), 500 + 420 + 560 + 600 + 20 + 400)
  // Una etiqueta con el mismo texto no equivale a seleccionar el empaque.
  assert.equal(u.kilosPedidoLimpio(indice([fila, { ...fila, nota: '', etiqueta: 'Kileado' }])), 900)
})

test('kilosPedidoCrudo: taras × 19 kg sin duplicar la medida normalizada', () => {
  // El índice trae "Med" y "Med c/c" con las mismas taras: es el mismo pedido.
  const pedidoCrudo = {
    2: { Med: { taras: 4 }, 'Med c/c': { taras: 4 }, 'Pac ch': { taras: 5 } },
    1: { Jumbo: { taras: 2 }, 'Jumbo c/c': { taras: 2 } },
  }
  // (4 + 5 + 2) × 19 = 209, no 380
  assert.equal(u.kilosPedidoCrudo(pedidoCrudo), 209)
  assert.equal(u.kilosPedidoCrudo({}), 0)
})

test('calcularProgresoEmbarque: limpios + crudos, de 0 a 100', () => {
  const pesado = { limpio: { taras: 20, kilos: 400 }, crudo: { taras: 5, kilos: 100 } }
  const pedidoCrudo = { 2: { Med: { taras: 4 }, 'Med c/c': { taras: 4 } } }
  const p = u.calcularProgresoEmbarque(pesado, pedidoLimpio, pedidoCrudo)
  // Pedido: 930 limpio + 76 crudo (4 taras × 19) = 1,006.
  // Pesado: 400 limpio + 5 taras × 19 = 495 de 1,006 ≈ 49 %.
  // El crudo se cuenta por taras: los 100 kg del resumen del embarque
  // (5 × 20) no se usan, para no inflar el pedido.
  assert.equal(p.pedidoLimpio, 930)
  assert.equal(p.pedidoCrudo, 76)
  assert.equal(p.pedidoTotal, 1006)
  assert.equal(p.pesadoTotal, 495)
  assert.equal(p.porcentaje, 49)
  assert.equal(p.porcentajeLimpio, 43)
  assert.equal(p.porcentajeCrudo, 100)
  assert.equal(p.faltante, 511)
  assert.equal(p.tienePedido, true)
  assert.equal(p.completo, false)
})

test('calcularProgresoEmbarque: sin pedido no inventa porcentaje; pesado de más se topa en 100', () => {
  const sinPedido = u.calcularProgresoEmbarque({ limpio: { kilos: 100 }, crudo: { kilos: 0 } }, {}, {})
  assert.equal(sinPedido.porcentaje, 0)
  assert.equal(sinPedido.tienePedido, false)
  assert.equal(sinPedido.completo, false)

  const deMas = u.calcularProgresoEmbarque(
    { limpio: { kilos: 1000 }, crudo: { kilos: 0 } },
    { 1: { porMedida: { '51/60': { kilos: 500, taras: 0 } } } },
    {}
  )
  assert.equal(deMas.porcentaje, 100)
  assert.equal(deMas.completo, true)
  assert.equal(deMas.faltante, 0)
})
