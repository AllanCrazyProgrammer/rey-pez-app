// Nombres de medida escritos un poco distinto ("med ch" = "Med Ch c/c") en la búsqueda de precios.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { transformSync } = require('@babel/core')

const root = path.resolve(__dirname, '..')
function cargarModulo (file) {
  const code = transformSync(fs.readFileSync(path.join(root, file), 'utf8'), {
    configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs']
  }).code
  const module = { exports: {} }
  new Function('require', 'module', 'exports', code)(() => ({}), module, module.exports)
  return module.exports
}
const { claveTolerante, obtenerGrupoPreciosTolerante } = cargarModulo('src/utils/preciosAliasCatalogo.js')

test('claveTolerante: mismo nombre con otra escritura da la misma clave', () => {
  const medch = claveTolerante('med ch')
  assert.equal(medch, 'medch')
  assert.equal(claveTolerante('Med Ch c/c'), medch)
  assert.equal(claveTolerante('MED-CH C/C'), medch)
  assert.equal(claveTolerante('  med   ch '), medch)
  assert.equal(claveTolerante('Camarón'), claveTolerante('camaron'))
  assert.equal(claveTolerante('51/60'), claveTolerante('51 - 60'))
})

test('claveTolerante: medidas distintas no se confunden', () => {
  assert.notEqual(claveTolerante('Med'), claveTolerante('Med-Esp c/c'))
  assert.notEqual(claveTolerante('Med Ch'), claveTolerante('Med'))
  assert.notEqual(claveTolerante('71/90'), claveTolerante('71/90 61 selecta'))
  assert.notEqual(claveTolerante('Gde c/c'), claveTolerante('Jumbo c/c'))
  assert.equal(claveTolerante(''), '')
  assert.equal(claveTolerante(null), '')
})

test('precios: "med ch" encuentra el catálogo "Med Ch c/c"; sin coincidencia da null', () => {
  const catalogo = {
    'Med Ch c/c': [{ precio: 90, fecha: '2026-11-11' }, { precio: 88, fecha: '2026-11-01' }],
    'Med c/c': [{ precio: 110, fecha: '2026-11-11' }],
    'Archivado': []
  }
  const r = obtenerGrupoPreciosTolerante(catalogo, 'med ch')
  assert.equal(r.medidaEncontrada, 'Med Ch c/c')
  assert.equal(r.precios.length, 2)
  // "Med" y "Med Ch" son productos distintos
  assert.equal(obtenerGrupoPreciosTolerante(catalogo, 'med').medidaEncontrada, 'Med c/c')
  assert.equal(obtenerGrupoPreciosTolerante(catalogo, 'jumbo'), null)
  assert.equal(obtenerGrupoPreciosTolerante(catalogo, 'archivado'), null)
  assert.equal(obtenerGrupoPreciosTolerante({}, 'med ch'), null)
})

test('precios: si varios productos coinciden se juntan, el más reciente primero', () => {
  const catalogo = {
    'med ch': [{ precio: 80, fecha: '2026-10-01' }],
    'Med Ch c/c': [{ precio: 90, fecha: '2026-11-11' }]
  }
  const r = obtenerGrupoPreciosTolerante(catalogo, 'MED-CH')
  assert.deepEqual(r.precios.map(p => p.precio), [90, 80])
})
