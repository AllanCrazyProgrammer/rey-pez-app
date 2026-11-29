// Costo de crudo desde el inventario (src/utils/costoCrudoInventario.js).
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { transformSync } = require('@babel/core')

const root = path.resolve(__dirname, '..')
function cargarModulo(file) {
  const code = transformSync(fs.readFileSync(path.join(root, file), 'utf8'), {
    configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs']
  }).code
  const module = { exports: {} }
  new Function('require', 'module', 'exports', code)(() => ({}), module, module.exports)
  return module.exports
}
const c = cargarModulo('src/utils/costoCrudoInventario.js')

// Nombres como los del inventario real: el producto no es la talla del embarque.
const registros = [
  { fecha: '2026-11-20', entradas: [
    { proveedor: 'Rey Mar', producto: 'M2', kilos: 500, precio: 140 },
    { proveedor: 'Rey Mar', producto: 'Gde c/c', kilos: 300, precio: 170 },
    { proveedor: 'Maria Guadalupe', producto: 'Pac Gde (med esp)', kilos: 400, precio: 98 },
    { proveedor: 'Maria Guadalupe', producto: 'Mediano (grande c/ extra)', kilos: 200, precio: 230 },
    { proveedor: 'Maria Guadalupe', producto: 'Pac Ch', kilos: 300, precio: 80 },
    { proveedor: 'Galileo', producto: 'Pac Ch (med)', kilos: 600, precio: 85 },
    { proveedor: 'Galileo', producto: 'Pac Gde', kilos: 200, precio: 100 }
  ] },
  { fecha: '2026-11-24', entradas: [
    { proveedor: 'Rey Mar', producto: 'M2', kilos: 100, precio: 145 },
    { proveedor: 'Memo', producto: 'Pac Ch hilo verde', kilos: 50, precio: null }
  ], salidas: [{ proveedor: 'Rey Mar', producto: 'm2', kilos: 450 }] },
  { fecha: '2026-11-28', salidas: [{ proveedor: 'Rey Mar', producto: 'M2', kilos: 150 }] },
  { fecha: '2026-11-30', entradas: [{ proveedor: 'Rey Mar', producto: 'M2', kilos: 999, precio: 200 }] },
  { fecha: '2026-09-01', entradas: [{ proveedor: 'Galileo', producto: 'Viejo', kilos: 10, precio: 50 }],
    salidas: [] },
  { fecha: '2026-09-02', salidas: [{ proveedor: 'Galileo', producto: 'Viejo', kilos: 10 }] }
]

const buscar = (ops, barco, producto, precio) => ops.find(o => o.barco === barco && o.producto === producto && (precio === undefined || o.precio === precio))

test('opciones: lotes por barco + producto + costo a la fecha del embarque', () => {
  const ops = c.opcionesInventarioCrudos(registros, '2026-11-28')
  const m2a = buscar(ops, 'Rey Mar', 'M2', 140)
  assert.equal(m2a.kilosEntrada, 500)
  assert.equal(m2a.kilosDisponibles, 50) // 450 salieron el 24 (primero en llegar, primero en salir)
  assert.equal(buscar(ops, 'Rey Mar', 'M2', 145).kilosDisponibles, 100) // la salida del 28 no se descuenta
  assert.equal(buscar(ops, 'Memo', 'Pac Ch hilo verde').precio, null)
  assert.ok(!buscar(ops, 'Rey Mar', 'M2', 200), 'lo que entró después del embarque no aparece')
  assert.ok(!buscar(ops, 'Galileo', 'Viejo'), 'un lote agotado hace meses no aparece')
})

test('coincidencias de barco, producto y talla', () => {
  assert.equal(c.coincidenciaBarco('m2 rey mar', 'Rey Mar'), 3)
  assert.equal(c.coincidenciaBarco('pac gde maria', 'Maria Guadalupe'), 2)
  assert.equal(c.coincidenciaBarco('pac ch gali', 'Galileo'), 3)
  assert.equal(c.coincidenciaBarco('pac ch mg', 'Maria Guadalupe'), 1)
  assert.equal(c.coincidenciaBarco('pac ch y pac gde', 'Galileo'), 0)
  assert.equal(c.coincidenciaProducto('m2 rey mar', 'M2'), 1)
  assert.equal(c.coincidenciaProducto('pac gde maria', 'Pac Gde (med esp)'), 1)
  assert.equal(c.coincidenciaProducto('pac gde maria', 'Pac Ch'), 0.5)
  assert.equal(c.coincidenciaProducto('mediano maria', 'Mediano (grande c/ extra)'), 1)
  assert.equal(c.productoMencionaTalla('Pac Gde (med esp)', 'Med-Esp c/c'), true)
  assert.equal(c.productoMencionaTalla('Pac Gde', 'Med-Esp c/c'), false)
})

test('sugerencia por lo escrito en el embarque (casos reales)', () => {
  const ops = c.opcionesInventarioCrudos(registros, '2026-11-28')
  const caso = (escrito, talla) => c.sugerirCostoCrudo(ops, [{ barco: escrito, kilos: 100 }], talla)

  const m2 = caso('m2 rey mar', 'Med-Gde c/c')
  assert.equal(m2.sugerida.barco, 'Rey Mar')
  assert.equal(m2.sugerida.producto, 'M2')
  assert.equal(m2.sugerida.precio, 140) // el lote más viejo con existencia
  assert.equal(m2.opciones[0], m2.sugerida)
  assert.match(m2.motivo, /m2 rey mar/)

  const pgm = caso('pac gde maria', 'Med-Esp c/c')
  assert.deepEqual([pgm.sugerida.barco, pgm.sugerida.producto, pgm.sugerida.precio], ['Maria Guadalupe', 'Pac Gde (med esp)', 98])

  assert.equal(caso('gde rey mar', 'Gde c/c').sugerida.producto, 'Gde c/c')
  assert.equal(caso('mediano maria', 'Jumbo c/c').sugerida.producto, 'Mediano (grande c/ extra)')

  // El lote que coincide no tiene costo en el inventario: igual se sugiere
  const sinCosto = caso('pac ch hilo verde memo', 'Med c/c')
  assert.deepEqual([sinCosto.sugerida.barco, sinCosto.sugerida.precio], ['Memo', null])
  assert.match(sinCosto.motivo, /no tiene costo en el inventario/)

  // Sin barco claro: sugiere, pero avisa que se revise
  const dudoso = caso('pac ch y pac gde', 'Med c/c')
  assert.ok(dudoso.sugerida)
  assert.match(dudoso.motivo, /revisa/)

  // Nada coincide
  const nada = caso('titanic', 'Med c/c')
  assert.equal(nada.sugerida, null)
  assert.match(nada.motivo, /titanic/)

  // Sin texto
  const sin = c.sugerirCostoCrudo(ops, [], 'Med c/c')
  assert.equal(sin.sugerida, null)
  assert.match(sin.motivo, /no tiene barco/)
})

test('varios lotes en la misma talla: promedio por kilos enviados', () => {
  const ops = c.opcionesInventarioCrudos(registros, '2026-11-28')
  const r = c.sugerirCostoCrudo(ops, [{ barco: 'pac gde maria', kilos: 300 }, { barco: 'pac gde galileo', kilos: 100 }], 'Med-Esp c/c')
  assert.equal(r.sugerida.barco, 'Maria Guadalupe') // el de más kilos
  assert.deepEqual(r.promedio.partes.map(p => [p.barco, p.precio, p.kilos]), [['Maria Guadalupe', 98, 300], ['Galileo', 100, 100]])
  assert.equal(r.promedio.precio, 98.5)
})

test('texto "barco" de los renglones de la talla con sus kilos', () => {
  const clientes = [
    { nombre: 'Joselito', crudos: [{ items: [
      { talla: 'Med-Gde c/c', barco: 'm2 rey mar', kg: 100 },
      { talla: 'med-gde c/c', barco: 'M2 Rey Mar ', kg: 40 },
      { talla: 'Med-Gde c/c', barco: '', kg: 5 },
      { talla: 'Gde c/c', barco: 'gde rey mar', kg: 70 }
    ] }] },
    { nombre: 'Ozuna', crudos: [{ items: [
      { talla: 'Med-Gde c/c', barco: 'pac gde maria', kg: 60, esVenta: false },
      { talla: 'Med-Gde c/c', barco: 'pac gde maria', kg: 20, esVenta: true }
    ] }] }
  ]
  assert.deepEqual(c.barcosDeTalla(clientes, 'Med-Gde c/c', it => it.kg), [
    { barco: 'm2 rey mar', kilos: 140 },
    { barco: 'pac gde maria', kilos: 20 }
  ])
})

test('buscador de opciones por barco o producto', () => {
  const ops = c.opcionesInventarioCrudos(registros, '2026-11-28')
  assert.deepEqual(c.filtrarOpciones(ops, 'gali pac').map(o => o.producto).sort(), ['Pac Ch (med)', 'Pac Gde'])
  assert.equal(c.filtrarOpciones(ops, '').length, ops.length)
})

test('fecha: Timestamp, Date y texto', () => {
  assert.equal(c.fechaYMD({ toDate: () => new Date(2026, 10, 28, 15) }), '2026-11-28')
  assert.equal(c.fechaYMD({ seconds: Math.floor(new Date(2026, 10, 28, 12).getTime() / 1000) }), '2026-11-28')
  assert.equal(c.fechaYMD('2026-11-28T23:00:00Z'), '2026-11-28')
  assert.equal(c.fechaYMD(null), '')
})
