// Reglas del análisis de ganancia de Rendimientos (src/utils/gananciasRendimientos.js).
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
const g = cargarModulo('src/utils/gananciasRendimientos.js')

const catalogo = [
  { precio: 180, fecha: '2026-11-01', clienteId: 'catarro' },
  { precio: 200, fecha: '2026-11-20' },
  { precio: 190, fecha: '2026-11-10' },
  { precio: 175, fecha: '2026-12-05', clienteId: 'catarro' }
]

test('precio específico del cliente gana aunque el general sea más nuevo', () => {
  const r = g.resolverPrecioCatalogo(catalogo, '2026-11-25', 'catarro')
  assert.equal(r.precio, 180)
  assert.equal(r.origen, 'especifico')
  // Cliente sin precio específico: general vigente.
  assert.equal(g.resolverPrecioCatalogo(catalogo, '2026-11-25', 'otilio').precio, 200)
  assert.equal(g.resolverPrecioCatalogo(catalogo, '2026-11-25').origen, 'general')
})

test('solo cuentan precios con fecha <= embarque (no los capturados después)', () => {
  assert.equal(g.resolverPrecioCatalogo(catalogo, '2026-11-15').precio, 190)
  assert.equal(g.resolverPrecioCatalogo(catalogo, '2026-12-06', 'catarro').precio, 175)
  // Antes de cualquier precio: el más antiguo, marcado como posterior.
  const r = g.resolverPrecioCatalogo(catalogo, '2026-01-01')
  assert.equal(r.precio, 190)
  assert.equal(r.posterior, true)
  assert.equal(g.resolverPrecioCatalogo([], '2026-01-01'), null)
})

test('mismo día: gana la captura más reciente', () => {
  const lista = [
    { precio: 100, fecha: '2026-11-20', timestamp: 1 },
    { precio: 110, fecha: '2026-11-20', timestamp: 2 }
  ]
  assert.equal(g.resolverPrecioCatalogo(lista, '2026-11-20').precio, 110)
})

test('precio de la línea del embarque (manual o específico); maquila no cuenta', () => {
  assert.deepEqual(
    g.precioVentaDeProducto({ precio: 210, precioOrigen: 'manual', precioFecha: '2026-11-20' }),
    { precio: 210, origen: 'manual', fecha: '2026-11-20', clienteId: null, desdeEmbarque: true }
  )
  assert.equal(g.precioVentaDeProducto({ precio: '195', precioOrigen: 'especifico' }).origen, 'especifico')
  // Sin origen registrado (embarques viejos): general.
  assert.equal(g.precioVentaDeProducto({ precio: 200 }).origen, 'general')
  assert.equal(g.precioVentaDeProducto({ precio: 21 }, { esMaquila: true }), null)
  assert.equal(g.precioVentaDeProducto({ precio: 0 }), null)
  assert.equal(g.precioVentaDeProducto({}), null)
})

test('ganancia limpio: precio por cliente, promedio ponderado y kilos sin precio', () => {
  const r = g.calcularGananciaLimpio([
    { cliente: 'Catarro', kilos: 100, precio: 180, origen: 'especifico' },
    { cliente: 'Otilio', kilos: 50, precio: 200, origen: 'general' },
    { cliente: 'Otilio', kilos: 50, precio: 200, origen: 'general' },
    { cliente: 'Nuevo', kilos: 10, precio: null }
  ], 150)
  assert.equal(r.totalEmbarcado, 200)
  assert.equal(r.precioVenta, 190)
  assert.equal(r.gananciaTotal, 100 * 30 + 100 * 50)
  assert.equal(r.gananciaUnitaria, 40)
  assert.equal(r.kilosSinPrecio, 10)
  assert.deepEqual(r.clientesSinPrecio, ['Nuevo'])
  assert.equal(r.esPromedio, true)
  assert.deepEqual(r.clientesConEspecifico, ['Catarro'])
  assert.equal(r.detallesPorCliente.length, 2)
  const suma = r.detallesPorCliente.reduce((s, d) => s + d.gananciaTotal, 0)
  assert.equal(suma, r.gananciaTotal)
})

test('ganancia limpio respeta precios con centavos (no redondea antes de multiplicar)', () => {
  const r = g.calcularGananciaLimpio([{ cliente: 'A', kilos: 1000, precio: 152.5 }], 150)
  assert.equal(r.gananciaTotal, 2500)
  assert.equal(g.calcularGananciaLimpio([{ cliente: 'A', kilos: 10, precio: 0 }], 150), null)
})

test('costo: manual del embarque > catálogo > guardado', () => {
  const catalogoCosto = { costo: 121, medidaEncontrada: '51/60', proveedorNombre: 'Tirado' }
  assert.deepEqual(
    g.resolverCostoMedida({ medida: '51/60 tirado', catalogo: catalogoCosto, manuales: { '51/60 TIRADO': 130 }, guardados: { '51/60 tirado': 149 } }),
    { costo: 130, fuente: 'manual' }
  )
  const cat = g.resolverCostoMedida({ medida: '51/60 tirado', catalogo: catalogoCosto, guardados: { '51/60 tirado': 149 } })
  assert.equal(cat.costo, 121)
  assert.equal(g.describirFuenteCosto(cat), 'Catálogo: 51/60 – Tirado')
  assert.deepEqual(g.resolverCostoMedida({ medida: 'x', guardados: { X: 90 } }), { costo: 90, fuente: 'embarque' })
  assert.equal(g.resolverCostoMedida({ medida: 'x' }), null)
  assert.equal(g.describirFuenteCosto(null), 'Sin costo')
})

test('costo extra: 0 es válido; vacío usa 18', () => {
  assert.equal(g.normalizarCostoExtra(0), 0)
  assert.equal(g.normalizarCostoExtra('0'), 0)
  assert.equal(g.normalizarCostoExtra(undefined), 18)
  assert.equal(g.normalizarCostoExtra(''), 18)
  assert.equal(g.normalizarCostoExtra('abc'), 18)
  assert.equal(g.calcularCostoFinalKg({ costo: 100, rendimiento: 1.234, aplicarExtra: true, costoExtra: 0 }), 123)
  assert.equal(g.calcularCostoFinalKg({ costo: 100, rendimiento: 1.234, aplicarExtra: true }), 141)
  assert.equal(g.calcularCostoFinalKg({ costo: 100, rendimiento: 1.234 }), 123)
})

test('crudos: ganancia por cliente con su propio precio y suma exacta', () => {
  const r = g.calcularGananciaCrudo([
    { cliente: 'A', kilos: 60, precioVenta: 100 },
    { cliente: 'B', kilos: 40, precioVenta: 120 },
    { cliente: 'C', kilos: 0, precioVenta: 90 }
  ], 80, 110)
  assert.equal(r.totalKilos, 100)
  assert.equal(r.totalCosto, 8800)
  assert.equal(r.gananciaTotal, 6000 + 4800 - 8800)
  assert.equal(r.detalles.length, 2)
  assert.equal(r.detalles[0].gananciaUnitaria, 100 - 88)
  assert.equal(r.detalles[1].gananciaUnitaria, 120 - 88)
  assert.ok(Math.abs(r.detalles.reduce((s, d) => s + d.gananciaTotal, 0) - r.gananciaTotal) < 1e-9)
  assert.equal(g.calcularGananciaCrudo([], 80, 10), null)
})

test('crudos: desde el 28/nov el cargo es el flete por tara, como la Cuenta de Fletes', () => {
  const joselito = { id: 1, nombre: 'Joselito' }
  const lorena = { id: 5, nombre: 'Veronica', nombreNotas: 'Lorena' }
  const catarro = { id: 2, nombre: 'Catarro' }
  const otilio = { nombre: 'Otilio' }
  const ozuna = { nombre: 'Ozuna' }
  const cargo = g.calcularCargoCrudo({
    fecha: '2026-11-28',
    tarasPorCliente: [
      { cliente: joselito, taras: 4 }, { cliente: joselito, taras: 1 },
      { cliente: lorena, taras: 2 }, { cliente: catarro, taras: 3 },
      { cliente: otilio, taras: 1 }, { cliente: ozuna, taras: 6 }
    ]
  })
  assert.equal(cargo.modo, 'fletes')
  assert.equal(cargo.unidades, 17)
  assert.equal(cargo.total, 5 * 80 + 2 * 80 + 3 * 80 + 1 * 80 + 0) // 880
  assert.deepEqual(cargo.desglose.map(d => [d.cliente, d.taras, d.porTara]),
    [['Joselito', 5, 80], ['Veronica', 2, 80], ['Catarro', 3, 80], ['Otilio', 1, 80], ['Ozuna', 6, 0]])
  // Med c/c: 5 taras de Otilio, 95 kg de costo a $135, 100 kg vendidos a $110
  const c2 = g.calcularCargoCrudo({ fecha: '2026-11-28', tarasPorCliente: [{ cliente: otilio, taras: 5 }] })
  const r = g.calcularGananciaCrudo([{ cliente: 'Otilio', kilos: 100, precioVenta: 110 }], 135, 95, c2.total)
  assert.equal(r.totalCosto, 12825 + 400)
  // Embarque no enviado a México: no se paga flete
  assert.equal(g.calcularCargoCrudo({ fecha: '2026-11-28', noEnviadoMexico: true, tarasPorCliente: [{ cliente: joselito, taras: 5 }] }).total, 0)
  // Embarque viejo sin cargo guardado: $3.50 por kilo de costo
  assert.deepEqual(g.calcularCargoCrudo({ fecha: '2026-11-25', taras: 5, kilosCosto: 95 }),
    { modo: 'kg', porUnidad: 3.5, unidades: 95, total: 332.5 })
  // Cargo guardado en el embarque gana (también en días viejos); 0 es válido
  assert.equal(g.calcularCargoCrudo({ cargoTara: 120, fecha: '2026-11-25', taras: 5 }).total, 600)
  assert.equal(g.calcularCargoCrudo({ cargoTara: 0, fecha: '2026-11-30', taras: 5 }).total, 0)
  assert.equal(g.calcularCargoCrudo({ cargoTara: '', fecha: '2026-11-30', taras: 2 }).modo, 'fletes')
  assert.equal(g.normalizarCargoTara('abc'), null)
})

test('crudos: tarifa de flete por cliente y fecha (mismas fechas que la Cuenta de Fletes)', () => {
  const joselito = { nombre: 'Joselito' }
  const catarro = { nombre: 'Catarro' }
  assert.equal(g.tarifaFleteTaraCrudo(joselito, '2026-05-10'), 60)
  assert.equal(g.tarifaFleteTaraCrudo(joselito, '2026-05-11'), 80)
  assert.equal(g.tarifaFleteTaraCrudo({ nombre: 'Lorena' }, '2026-11-28'), 80)
  assert.equal(g.tarifaFleteTaraCrudo(catarro, '2026-06-14'), 0)
  assert.equal(g.tarifaFleteTaraCrudo(catarro, '2026-06-15'), 80)
  assert.equal(g.tarifaFleteTaraCrudo({ nombre: 'Otilio' }, '2026-11-28'), 80)
  assert.equal(g.tarifaFleteTaraCrudo({ nombre: 'Ozuna' }, '2026-11-28'), 0)
  assert.equal(g.tarifaFleteTaraCrudo(joselito, '2026-11-28', { noEnviadoMexico: true }), 0)
})

test('crudos: la fecha del cargo se normaliza (Timestamp, Date, ISO con hora)', () => {
  // Antes se comparaba String(fecha): un Timestamp o Date viejo caía en el cargo nuevo.
  const viejoTs = { seconds: Math.floor(new Date(2026, 4, 10).getTime() / 1000), nanoseconds: 0 }
  assert.equal(g.calcularCargoCrudo({ fecha: viejoTs, taras: 5, kilosCosto: 95 }).modo, 'kg')
  assert.equal(g.calcularCargoCrudo({ fecha: new Date(2025, 0, 1), taras: 5, kilosCosto: 95 }).modo, 'kg')
  const nuevoTs = { seconds: Math.floor(new Date(2026, 10, 29).getTime() / 1000), nanoseconds: 0 }
  assert.equal(g.calcularCargoCrudo({ fecha: nuevoTs, tarasPorCliente: [{ cliente: { nombre: 'Joselito' }, taras: 5 }] }).total, 400)
  assert.equal(g.calcularCargoCrudo({ fecha: '2026-11-28T18:00:00', taras: 1 }).modo, 'fletes')
  // Sin fecha: cargo viejo por kilo
  assert.equal(g.calcularCargoCrudo({ fecha: null, taras: 1, kilosCosto: 19 }).modo, 'kg')
})

test('crudos: taras y kilos de costo de un renglón (19 → peso de costo, sobrantes cuentan tara)', () => {
  assert.deepEqual(g.tarasYKilosCostoCrudo({ taras: '5-19', sobrante: '1-8' }, 19), { taras: 6, kilos: 103 })
  assert.deepEqual(g.tarasYKilosCostoCrudo({ taras: '5-19', sobrante: '1-19', sobrante2: '2-10' }, 18), { taras: 8, kilos: 128 })
  assert.deepEqual(g.tarasYKilosCostoCrudo({ taras: '3-20' }, 19), { taras: 3, kilos: 60 })
  assert.deepEqual(g.tarasYKilosCostoCrudo({}, 19), { taras: 0, kilos: 0 })
})

test('crudos sin kilos: estimado por tara de 19 (20 kg venta, 19 kg costo, $100 por tara)', () => {
  const e = g.estimarCrudoPorTara({ costoKg: 135, pesoVenta: 20, pesoCosto: 19, cargo: { modo: 'tara', porUnidad: 100 }, precios: [110, 110, 0, 120] })
  assert.equal(e.costoTara, 19 * 135 + 100) // 2,665
  assert.equal(e.costoPorKgVendido, 2665 / 20) // 133.25
  assert.deepEqual(e.porPrecio.map(p => p.precio), [110, 120])
  assert.equal(e.porPrecio[0].porTara, 2200 - 2665)
  assert.equal(e.porPrecio[1].porKg, 120 - 133.25)
  // Cargo viejo por kilo: 19 × (135 + 3.5)
  assert.equal(g.estimarCrudoPorTara({ costoKg: 135, pesoVenta: 20, pesoCosto: 19, cargo: { modo: 'kg', porUnidad: 3.5 }, precios: [] }).costoTara, 19 * 138.5)
  assert.equal(g.estimarCrudoPorTara({ costoKg: 0, pesoVenta: 20, pesoCosto: 19, cargo: null, precios: [110] }), null)
  // Modo fletes: cada precio con el flete de su cliente
  const f = g.estimarCrudoPorTara({ costoKg: 135, pesoVenta: 20, pesoCosto: 19, cargo: { modo: 'fletes' },
    precios: [{ precio: 140, cargoTara: 80, cliente: 'Joselito' }, { precio: 140, cargoTara: -20, cliente: 'Catarro' }, { precio: 140, cargoTara: 80, cliente: 'Lorena' }] })
  assert.equal(f.costoTara, 19 * 135)
  assert.deepEqual(f.porPrecio.map(p => [p.precio, p.cargoTara, p.clientes.join(',')]), [[140, -20, 'Catarro'], [140, 80, 'Joselito,Lorena']])
  assert.equal(f.porPrecio[1].porTara, 2800 - (2565 + 80))
  assert.equal(f.porPrecio[0].porKg, 140 - (2565 - 20) / 20)
})

test('precio de maquila ponderado de las líneas del embarque', () => {
  assert.equal(g.precioMaquilaPonderado([{ kilos: 100, precio: 21 }, { kilos: 100, precio: 23 }]), 22)
  assert.equal(g.precioMaquilaPonderado([{ kilos: 0, precio: 21 }]), 0)
})

const embarqueEjemplo = () => ([
  { nombre: 'Catarro', productos: [
    { id: 1, medida: '51/60', precio: 185, precioOrigen: 'general' },
    { id: 2, medida: '41/50', precio: 230, precioOrigen: 'general' }
  ] },
  { nombre: 'Otilio', productos: [
    { id: 3, medida: '51/60', precio: 180, precioOrigen: 'especifico', precioClienteId: 'otilio' },
    { id: 4, medida: '51/60', precio: 180, precioOrigen: 'especifico', refrigerar: true }
  ] },
  { nombre: 'Joselito', productos: [{ id: 5, medida: '51/60', precio: 190, precioOrigen: 'manual', precioMedidaBase: '51/60' }] },
  { nombre: 'guayaba', productos: [{ id: 6, medida: '51/60 ' }] },
  { nombre: 'Ozuna', productos: [
    { id: 7, medida: '51/60', precio: 21, esVenta: false },
    { id: 8, medida: '51/60', precio: 185, esVenta: true, precioOrigen: 'general' }
  ] }
])
const precioDe = (clientes, id) => clientes.flatMap(c => c.productos).find(p => p.id === id)

test('editar precio solo en este embarque: líneas del cliente quedan manuales', () => {
  const original = embarqueEjemplo()
  const copia = JSON.stringify(original)
  const r = g.aplicarPrecioEnClientes(original, { medida: '51/60', precio: 188, alcance: 'embarque', cliente: 'catarro', fecha: '2026-11-27' })
  assert.equal(JSON.stringify(original), copia, 'no muta la entrada')
  assert.equal(r.cambiadas, 1)
  const linea = precioDe(r.clientes, 1)
  assert.equal(linea.precio, 188)
  assert.equal(linea.precioOrigen, 'manual')
  assert.equal(linea.precioMedidaBase, '51/60')
  assert.equal(precioDe(r.clientes, 2).precio, 230, 'otra medida no cambia')
  assert.equal(precioDe(r.clientes, 8).precio, 185, 'otro cliente no cambia')
})

test('editar precio específico del cliente: sus líneas pasan a 📌 (refrigerados no)', () => {
  const r = g.aplicarPrecioEnClientes(embarqueEjemplo(), { medida: '51/60', precio: 178, alcance: 'cliente', cliente: 'Otilio', fecha: '2026-11-27', clienteId: 'otilio' })
  assert.equal(r.cambiadas, 1)
  assert.equal(precioDe(r.clientes, 3).precio, 178)
  assert.equal(precioDe(r.clientes, 3).precioOrigen, 'especifico')
  assert.equal(precioDe(r.clientes, 4).precio, 180)
})

test('nuevo precio general: cambia lo que sigue al general; respeta manual y propio de otros', () => {
  const r = g.aplicarPrecioEnClientes(embarqueEjemplo(), { medida: '51/60', precio: 190, alcance: 'general', cliente: 'Catarro', fecha: '2026-11-27' })
  assert.equal(precioDe(r.clientes, 1).precio, 190)
  assert.equal(precioDe(r.clientes, 6).precio, 190, 'línea sin precio toma el general')
  assert.equal(precioDe(r.clientes, 8).precio, 190, 'venta de Ozuna sigue el general')
  assert.equal(precioDe(r.clientes, 7).precio, 21, 'maquila de Ozuna no se toca')
  assert.equal(precioDe(r.clientes, 3).precio, 180, 'Otilio conserva su precio propio')
  assert.equal(precioDe(r.clientes, 5).precio, 190 , 'Joselito manual ya estaba en 190')
  assert.equal(precioDe(r.clientes, 5).precioOrigen, 'manual', 'manual de otro cliente no se toca')
  assert.equal(r.cambiadas, 3)
})

test('nuevo precio general desde un cliente con precio propio: quitarPropio decide', () => {
  const conserva = g.aplicarPrecioEnClientes(embarqueEjemplo(), { medida: '51/60', precio: 195, alcance: 'general', cliente: 'Otilio', fecha: '2026-11-27' })
  assert.equal(precioDe(conserva.clientes, 3).precio, 180)
  const quita = g.aplicarPrecioEnClientes(embarqueEjemplo(), { medida: '51/60', precio: 195, alcance: 'general', cliente: 'Otilio', fecha: '2026-11-27', quitarPropio: true })
  assert.equal(precioDe(quita.clientes, 3).precio, 195)
  assert.equal(precioDe(quita.clientes, 3).precioOrigen, 'general')
  assert.equal(precioDe(quita.clientes, 3).precioClienteId, null)
})

test('origen de línea y categoría de catálogo', () => {
  assert.equal(g.origenPrecioLinea({ precio: 0 }), null)
  assert.equal(g.origenPrecioLinea({ precio: 10 }), 'general')
  assert.equal(g.origenPrecioLinea({ precio: 10, precioOrigen: 'manual' }), 'manual')
  assert.equal(g.categoriaProductoPrecio('51/60'), 'Camarón S/C')
  assert.equal(g.categoriaProductoPrecio('Med-Gde c/c'), 'Camarón C/C')
  assert.equal(g.categoriaProductoPrecio('Piojo'), 'Otros')
})

test('costo recordado: medida nueva va al catálogo sin proveedor', () => {
  const ahora = new Date(2026, 10, 27, 10)
  const e = g.entradaCatalogoCosto({ medida: ' Piojo  Panga ', costo: '95', fecha: '2026-11-27', ahora })
  assert.equal(e.medida, 'Piojo  Panga')
  assert.equal(e.costoKey, 'piojo panga__sin-proveedor')
  assert.equal(e.costoBase, 95)
  assert.equal(e.tipoCosto, 'limpio')
  assert.equal(e.nuevo, true)
  assert.equal(e.archivado, false)
  assert.equal(e.timestamp, ahora)
  assert.equal(g.generarCostoKey('51 / 60 - Tirado', ' Tirado  Sur '), '51/60-tirado__tirado sur')
})

test('costo recordado: misma medida del catálogo actualiza su medida + proveedor', () => {
  const detalle = { medidaEncontrada: '51/60 Tirado', proveedorNombre: 'Tirado', proveedorId: 'x', costo: 121 }
  const e = g.entradaCatalogoCosto({ medida: '51/60 tirado', costo: 125, fecha: '2026-11-27', detalle })
  assert.equal(e.medida, '51/60 Tirado')
  assert.equal(e.proveedorNombre, 'Tirado')
  assert.equal(e.costoKey, '51/60 tirado__tirado')
  assert.equal(e.nuevo, false)
})

test('costo recordado: si venía de la talla base no cambia la talla base', () => {
  const detalle = { medidaEncontrada: '51/60', proveedorNombre: 'Selecta', costo: 149 }
  const e = g.entradaCatalogoCosto({ medida: '51/60 tirado', costo: 121, fecha: '2026-11-27', detalle, tipoCosto: 'crudo' })
  assert.equal(e.medida, '51/60 tirado')
  assert.equal(e.proveedorNombre, '')
  assert.equal(e.costoKey, '51/60 tirado__sin-proveedor')
  assert.equal(e.tipoCosto, 'crudo')
})

test('proveedor activo: embarque > default general > nada', () => {
  assert.equal(g.proveedorActivoParaMedida('51/60', { '51/60': 'a' }, { '51/60': 'b' }), 'a')
  assert.equal(g.proveedorActivoParaMedida('51/60', {}, { '51/60': 'b' }), 'b')
  assert.equal(g.proveedorActivoParaMedida('51/60', undefined, undefined), null)
})

test('respaldo sin elección: sin proveedor primero, luego el más reciente; archivados fuera', () => {
  const lista = [
    { costoKey: 'selecta', proveedorNombre: '41 y 61 prime selecta', fecha: '2026-04-28' },
    { costoKey: 'tirado', proveedorNombre: 'Tirado', fecha: '2026-11-23' },
    { costoKey: 'honduras', proveedorNombre: 'Honduras', fecha: '2026-04-28', timestamp: 5 },
    { costoKey: 'viejo', proveedorNombre: 'X', fecha: '2026-12-01', archivado: true }
  ]
  assert.deepEqual(g.ordenarProveedoresDefault(lista).map(e => e.costoKey), ['tirado', 'honduras', 'selecta'])
  assert.equal(g.ordenarProveedoresDefault([...lista, { costoKey: 'base', proveedorNombre: '', fecha: '2026-01-01' }])[0].costoKey, 'base')
})

test('clonar foto: copia mapas pero conserva Timestamps', () => {
  class Timestamp { constructor (s) { this.seconds = s } }
  const ts = new Timestamp(10)
  const original = { mapa: { '51/60': 'a' }, lista: [{ x: 1 }], fecha: ts }
  const copia = g.clonarDatosPlanos(original)
  copia.mapa['51/60'] = 'b'
  copia.lista[0].x = 2
  assert.equal(original.mapa['51/60'], 'a')
  assert.equal(original.lista[0].x, 1)
  assert.equal(copia.fecha, ts)
})

test('costo extra: por default en todas las medidas de limpio, no en maquila', () => {
  assert.equal(g.aplicaCostoExtra('51/60'), true)
  assert.equal(g.aplicaCostoExtra('Piojo panga'), true)
  assert.equal(g.aplicaCostoExtra('Med-Gde c/c'), true)
  assert.equal(g.aplicaCostoExtra('51/60 Maquila Ozuna'), false)
  assert.equal(g.aplicaCostoExtra(''), false)
})

test('costo extra: decisión guardada y false automático viejo', () => {
  // false automático viejo en medida sin número: no cuenta, se suma
  assert.equal(g.aplicaCostoExtra('Piojo panga', { 'Piojo panga': false }), true)
  // apagado a propósito (decidido): se respeta
  assert.equal(g.aplicaCostoExtra('Piojo panga', { 'Piojo panga': false }, { 'Piojo panga': true }), false)
  // en medida con número el false solo pudo ser del usuario
  assert.equal(g.aplicaCostoExtra('51/60', { '51/60': false }), false)
  // maquila prendida a mano
  assert.equal(g.aplicaCostoExtra('51/60 Maquila Ozuna', { '51/60 Maquila Ozuna': true }), true)
})

test('cliente "refri": se anota en el desglose pero no cuenta en la ganancia', () => {
  const r = g.calcularGananciaLimpio([
    { cliente: 'Joselito', kilos: 97, precio: 165, origen: 'especifico' },
    { cliente: 'Otilio', kilos: 253, precio: 165, origen: 'especifico' },
    { cliente: 'refri', kilos: 6, precio: 165, origen: 'general' },
    { cliente: 'Refri ', kilos: 4, precio: null }
  ], 140)
  assert.equal(r.gananciaTotal, (97 + 253) * 25)
  assert.equal(r.totalEmbarcado, 350)
  assert.equal(r.kilosRefri, 10)
  assert.equal(r.kilosSinPrecio, 0, 'refri sin precio no sale como "sin precio"')
  const refri = r.detallesPorCliente.filter(d => d.noCuenta)
  assert.equal(refri.length, 2)
  assert.ok(refri.every(d => d.gananciaTotal === 0))
  assert.equal(r.detallesPorCliente.length, 4)
  assert.equal(g.esClienteRefri('Refrigerado'), true)
  assert.equal(g.esClienteRefri('Catarro'), false)
})

test('solo refri: no hay ganancia pero el desglose sigue', () => {
  const r = g.calcularGananciaLimpio([{ cliente: 'refri', kilos: 6, precio: 165 }], 140)
  assert.equal(r.gananciaTotal, 0)
  assert.equal(r.totalEmbarcado, 0)
  assert.equal(r.detallesPorCliente.length, 1)
})

test('kilos sin decimales por cliente: el total es la suma de lo que se ve (caso 71/90)', () => {
  const r = g.calcularGananciaLimpio([
    { cliente: 'Joselito', kilos: 97.6, precio: 165, origen: 'especifico' },
    { cliente: 'Otilio', kilos: 200.5, precio: 165, origen: 'especifico' },
    { cliente: 'Otilio', kilos: 53.3, precio: 165, origen: 'especifico' },
    { cliente: 'refri', kilos: 6.4, precio: 165, origen: 'general' }
  ], 140)
  const [joselito, otilio] = r.detallesPorCliente
  assert.equal(joselito.totalEmbarcado, 97)
  assert.equal(otilio.totalEmbarcado, 253, 'se suman las líneas del cliente y luego se quitan decimales')
  assert.equal(joselito.gananciaTotal, 97 * 25)
  assert.equal(otilio.gananciaTotal, 253 * 25)
  assert.equal(r.totalEmbarcado, 350)
  assert.equal(r.gananciaTotal, 8750)
  assert.equal(r.gananciaTotal, joselito.gananciaTotal + otilio.gananciaTotal)
})

test('líneas en bolsas (c/h2o): el desglose guarda "bolsas × neto"', () => {
  const r = g.calcularGananciaLimpio([
    { cliente: 'Joselito', kilos: 97.5, precio: 165, bolsas: 150, factorBolsa: 0.65 },
    { cliente: 'Catarro', kilos: 95, precio: 165 },
    { cliente: 'Otilio', kilos: 58.5, precio: 165, bolsas: 90, factorBolsa: 0.65 },
    { cliente: 'Otilio', kilos: 10, precio: 165 }
  ], 136)
  const [joselito, catarro, otilio] = r.detallesPorCliente
  assert.equal(joselito.bolsas, 150)
  assert.equal(joselito.factorBolsa, 0.65)
  assert.equal(joselito.totalEmbarcado, 97)
  assert.equal(catarro.bolsas, null)
  assert.equal(otilio.bolsas, null, 'mezcla de bolsas y kilos: solo kilos')
  assert.equal(otilio.totalEmbarcado, 68)
  assert.ok(!('factoresBolsa' in joselito))
})

test('esqueleto sin kilos: los clientes salen con 0 kg para editar precios', () => {
  const r = g.calcularGananciaLimpio([
    { cliente: 'Catarro', kilos: 0, precio: 185, origen: 'general' },
    { cliente: 'Otilio', kilos: 0, precio: 180, origen: 'especifico' },
    { cliente: 'Nuevo', kilos: 0, precio: null }
  ], 18)
  assert.ok(r, 'hay análisis aunque no haya kilos')
  assert.equal(r.detallesPorCliente.length, 3)
  assert.ok(r.detallesPorCliente.every(d => d.totalEmbarcado === 0 && d.gananciaTotal === 0))
  assert.equal(r.detallesPorCliente[2].origen, 'sin-precio')
  assert.equal(r.gananciaTotal, 0)
  assert.equal(r.kilosSinPrecio, 0, 'sin kilos no hay aviso de kilos sin precio')
  assert.equal(r.precioVenta, 185)
})

test('macuil: costo = crudo del inventario + $4 por kilo despicado + $100 por tara', () => {
  assert.equal(g.esMedidaMacuil('macuil'), true)
  assert.equal(g.esMedidaMacuil('Macuil grande'), true)
  assert.equal(g.esMedidaMacuil('51/60'), false)
  // Pesadas del 28/nov: una columna "macuil" con 16.9 + 12.8 + 15.3 + 19
  assert.equal(g.kilosMacuilDePesadas([{ medida: '51', kilos: 300 }, { medida: 'macuil', kilos: 64 }, { medida: 'Macuil chico', kilos: 0.3 }]), 64.3)
  assert.equal(g.kilosMacuilDePesadas(null), 0)
  const clientes = [
    { nombre: 'Veronica', productos: [{ medida: 'macuil', kilos: [75.3], taras: [4], tarasExtra: [] }, { medida: '51/60', taras: [9] }] },
    { nombre: 'Joselito', productos: [{ medida: 'Macuil', taras: ['2', ''], tarasExtra: [1] }] }
  ]
  assert.equal(g.tarasMacuilDeClientes(clientes), 7)
  // Manual gana (0 es válido); si no, pesadas
  assert.deepEqual(g.kilosDespicadosMacuil(60, 64), { kilos: 60, fuente: 'manual' })
  assert.deepEqual(g.kilosDespicadosMacuil(0, 64), { kilos: 0, fuente: 'manual' })
  assert.deepEqual(g.kilosDespicadosMacuil('', 64), { kilos: 64, fuente: 'pesadas' })
  assert.deepEqual(g.kilosDespicadosMacuil(null, null), { kilos: 0, fuente: null })
  const c = g.calcularCostoMacuil({ kilosCrudo: 67, costoCrudoKg: 80, kilosDespicados: 64, taras: 4 })
  assert.equal(c.costoCrudo, 5360)
  assert.equal(c.costoDespique, 768) // gastos: 64 kg × $12
  assert.equal(c.costoTaras, 400)
  assert.equal(c.total, 6528)
})

test('"41 nacional" se reconoce como la talla 41/50 con proveedor "nacional"', () => {
  assert.deepEqual(g.expandirTallaCorta('41 nacional'), { talla: '41/50', resto: 'nacional' })
  assert.deepEqual(g.expandirTallaCorta('  51   Tirado '), { talla: '51/60', resto: 'tirado' })
  assert.deepEqual(g.expandirTallaCorta('71'), { talla: '71/90', resto: '' })
  // Ya trae la talla completa, no es número de talla o no es limpio: no cambia
  assert.equal(g.expandirTallaCorta('41/50 nacional'), null)
  assert.equal(g.expandirTallaCorta('51/60 tirado'), null)
  assert.equal(g.expandirTallaCorta('45 nacional'), null)
  assert.equal(g.expandirTallaCorta('Med c/c'), null)
  assert.equal(g.expandirTallaCorta('61/70 mix'), null)
  assert.equal(g.expandirTallaCorta(''), null)
})

test('entradas del catálogo de una talla: la talla sola y la talla con proveedor en el nombre', () => {
  assert.equal(g.entradaEsDeTalla('41/50', '41/50'), true)
  assert.equal(g.entradaEsDeTalla('41/50 Honduras', '41/50'), true)
  assert.equal(g.entradaEsDeTalla('41/500', '41/50'), false)
  assert.equal(g.entradaEsDeTalla('51/60 tirado', '41/50'), false)
  assert.equal(g.entradaEsDeTalla('41 nacional', '41/50'), false)
  assert.equal(g.entradaEsDeTalla('41/50', ''), false)
})
