const test = require('node:test')
const assert = require('node:assert/strict')
const { inventarioCrudos, compararPedido } = require('../src/utils/disponibilidadCrudos')
const { calcularTotalesPedidosCrudo } = require('../src/utils/pedidosCrudoTotales')

const lote = (proveedor, cuartoFrio, kilos) => ({ proveedor, producto: 'Pac', cuartoFrio, kilos })
const inventario = inventarioCrudos([
  { fecha: new Date(3), salidas: [lote('A', 'Todos los cuartos', 21)] },
  { fecha: new Date(1), entradas: [lote('A', '1', 20), lote('A', '2', 25), lote('B', '1', 19)] },
  { fecha: new Date(2), salidas: [lote('A', '2', 5)] }
], [{ proveedor: 'C', nombre: 'Extra' }, { proveedor: 'A', nombre: 'Pac' }])

test('descuenta salidas en orden y distingue proveedores y medidas sin movimientos', () => {
  assert.deepEqual(inventario.map(i => [i.proveedor, i.kilos]), [['A', 19], ['B', 19], ['C', 0]])
})

test('suma varios productos para una medida personalizada, sin duplicar kilos por alias', () => {
  const columnas = ['Especial', 'Especial c/c', 'Med']
  const totales = calcularTotalesPedidosCrudo({ a: { especial: 1 }, b: { 'especial c/c': 1 } }, columnas)
  const asociaciones = { [inventario[0].id]: 'ESPECIAL c/c', [inventario[1].id]: 'Especial' }
  const filas = compararPedido(columnas, totales, inventario, asociaciones)
  assert.deepEqual(filas, [{ columna: 'Especial', kilos: 38, disponible: 38, saldo: 0, asociada: true }])
})

test('diferencia sobrante, faltante, cero disponible y sin asociación', () => {
  const columnas = ['Med', 'Gde', 'Cam s/c', 'Cam']
  const totales = calcularTotalesPedidosCrudo({ a: { med: 0.5, gde: 2, 'cam s/c': 1, cam: 1 } }, columnas)
  const asociaciones = { [inventario[0].id]: 'Med', [inventario[1].id]: 'Gde', [inventario[2].id]: 'Cam s/c' }
  const filas = compararPedido(columnas, totales, inventario, asociaciones)
  assert.deepEqual(filas.map(f => [f.asociada, f.saldo]), [[true, 9.5], [true, -19], [true, -19], [false, -19]])
})
