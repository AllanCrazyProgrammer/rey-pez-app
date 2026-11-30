// Resumen de ganancias por cliente (src/utils/resumenGanancias.js).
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
const r = cargarModulo('src/utils/resumenGanancias.js')

const limpios = {
  '51/60': { costoFinal: 135, costoFuente: 'catalogo', detallesPorCliente: [
    { cliente: 'Veronica', totalEmbarcado: 300, precioVenta: 150, gananciaTotal: 4500 },
    { cliente: 'Joselito', totalEmbarcado: 100, precioVenta: 160, gananciaTotal: 2500 },
    { cliente: 'Refri', totalEmbarcado: 50, precioVenta: 150, gananciaTotal: 0, noCuenta: true },
    { cliente: 'Otilio', totalEmbarcado: 0, precioVenta: 0, gananciaTotal: 0 }
  ] },
  macuil: { costoFinal: 117, costoFuente: 'manual', macuil: { costoKg: 116.7619 }, detallesPorCliente: [
    { cliente: 'Veronica', totalEmbarcado: 63, precioVenta: 125, gananciaTotal: 519 }
  ] }
}
const crudos = {
  'Med-Gde c/c': { costoFuente: 'catalogo', detallesPorCliente: [
    { cliente: 'Veronica', kilos: 80, precioVenta: 290, gananciaUnitaria: 58, gananciaTotal: 4640 },
    { cliente: 'Joselito', kilos: 100, precioVenta: 160, gananciaUnitaria: 25.5, gananciaTotal: 2550 }
  ] },
  'Jumbo c/c': { sinKilos: true, detallesPorCliente: [] }
}

test('resumen: un renglón por cliente y medida con kilos, precio, costo y ganancia', () => {
  const res = r.construirResumenGanancias(limpios, crudos)
  assert.equal(res.lineas.length, 5) // sin refri ni líneas sin precio
  assert.deepEqual(res.lineas.find(l => l.tipo === 'macuil'), { tipo: 'macuil', medida: 'macuil', cliente: 'Veronica', kilos: 63, precio: 125, costoKg: 116.76, ganancia: 519, sinCosto: false })
  assert.deepEqual(res.lineas.find(l => l.tipo === 'crudo' && l.cliente === 'Veronica'), { tipo: 'crudo', medida: 'Med-Gde c/c', cliente: 'Veronica', kilos: 80, precio: 290, costoKg: 232, ganancia: 4640, sinCosto: false })
  assert.equal(res.total, 4500 + 2500 + 519 + 4640 + 2550)
  assert.ok(r.resumenesIguales(res, { ...res, actualizado: 'otra hora' }))
  assert.ok(!r.resumenesIguales(res, null))
})

test('cuenta de Lorena: solo sus renglones, sumados, y aviso de medidas sin análisis', () => {
  assert.equal(r.esClienteLorena('Veronica'), true)
  assert.equal(r.esClienteLorena(' Verónica '), true)
  assert.equal(r.esClienteLorena('Lorena'), true)
  assert.equal(r.esClienteLorena('Joselito'), false)
  const res = r.construirResumenGanancias(limpios, crudos)
  const otro = { lineas: [{ tipo: 'limpio', medida: '51/60', cliente: 'Lorena', kilos: 20, precio: 150, costoKg: 135, ganancia: 300 }] }
  const lorena = r.gananciasDelCliente([res, otro], r.esClienteLorena, ['51/60', 'macuil', 'Med-Gde c/c', '36/40'])
  assert.deepEqual(lorena.filas.map(f => [f.tipo, f.medida, f.kilos, f.ganancia]),
    [['limpio', '51/60', 320, 4800], ['macuil', 'macuil', 63, 519], ['crudo', 'Med-Gde c/c', 80, 4640]])
  assert.equal(lorena.total, 4800 + 519 + 4640)
  assert.equal(lorena.venta, 320 * 150 + 63 * 125 + 80 * 290)
  assert.deepEqual(lorena.sinAnalisis, ['36/40'])
  assert.equal(lorena.sinResumen, false)
  assert.equal(r.gananciasDelCliente([{}, null]).sinResumen, true)
})
