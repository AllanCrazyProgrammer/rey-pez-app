const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { transformSync } = require('@babel/core')
const compiler = require('vue-template-compiler')
const Vue = require('vue')

const root = path.resolve(__dirname, '..')
const cache = new Map()
function load(file) {
  if (cache.has(file)) return cache.get(file)
  let source = fs.readFileSync(path.join(root, file), 'utf8')
  if (file.endsWith('.vue')) source = compiler.parseComponent(source).script.content
  const module = { exports: {} }
  const requireMock = name => /^@\/utils\/(resumenTotalesPedidoLimpio|analisisPedidosLimpio|calculosPedidoLimpio|factorAgua|kilosRefrigerados|medidasPedidoLimpio)$/.test(name)
    ? load(`src/${name.slice(2)}.js`)
    : {}
  const code = transformSync(source, { configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs'] }).code
  new Function('require', 'module', 'exports', code)(requireMock, module, module.exports)
  cache.set(file, module.exports)
  return module.exports
}

const { resumirTotalesPedidoLimpio: resumen } = load('src/utils/resumenTotalesPedidoLimpio.js')
const { agruparMedidasPedidoLimpio: agrupar, cambiosNombreMedida: renombrar } = load('src/utils/medidasPedidoLimpio.js')
const componentPath = 'src/views/Procesos/PedidoLimpioImpresion.vue'
const component = load(componentPath).default
const parsed = compiler.parseComponent(fs.readFileSync(path.join(root, componentPath), 'utf8'))
const item = (kilos, extra = {}) => ({ medida: '51/60', tipo: 'S/H20', kilos, ...extra })
const pedido = extra => ({ tipo: 'limpio', ...extra })

test('excluye Robalo normalizado de venta, maquila y total sin cambiar los datos', () => {
  const data = pedido({
    otilio: [item(500, { medida: '  RÓBALO  ', etiqueta: 'Selecta' }), item(120)],
    ozuna: [item(30, { medida: 'robalo', esMaquila: true })],
    clientesTemporales: { a: { pedidos: [item(40, { medida: 'RoBaLo', tipoOperacion: 'Maquila' })] } }
  })
  const original = JSON.stringify(data)
  assert.deepEqual(resumen(data), { venta: 120, maquila: 0, total: 120, tieneMaquila: false })
  assert.equal(JSON.stringify(data), original)
})

test('incluye los cinco clientes fijos y temporales actuales o legacy una sola vez', () => {
  assert.deepEqual(resumen(pedido({
    otilio: [item(1)], catarro: [item(2)], joselito: [item(3)], lorena: [item(4)], ozuna: [item(5)],
    clientesTemporales: { actual: { pedidos: [item(6)] }, legacy: [item(7)] }
  })), { venta: 28, maquila: 0, total: 28, tieneMaquila: false })
})

test('usa los controles explícitos de operación y las clasificaciones legacy de maquila', () => {
  assert.deepEqual(resumen(pedido({
    otilio: [item(1, { esMaquila: true })],
    joselito: [item(2, { medida: ' MACUIL ' }), item(3, { medida: 'Maquila' }), item(4)],
    ozuna: [item(5, { esMaquila: true }), item(6, { medida: 'maquila', esMaquila: false }), item(7, { esMaquila: false })],
    clientesTemporales: { a: { pedidos: [
      item(8, { tipoOperacion: ' MaQuIlA ' }),
      item(9, { tipoOperacion: 'Venta', esMaquila: true }),
      item(10, { tipoOperacion: '' })
    ] } }
  })), { venta: 30, maquila: 25, total: 55, tieneMaquila: true })
})

test('reutiliza las conversiones de agua, rendimiento, taras y Sellado', () => {
  assert.deepEqual(resumen(pedido({
    otilio: [item(2, { esTara: true, tipo: '1.4' }), item(10, { tipo: 'C/H20', agua: 0.7 })],
    ozuna: [item(2, { esTara: true, nota: 'Sellado', esMaquila: true }), item(2, { esTara: true, tipo: 'C/H20', esMaquila: true })]
  // Sellado 2×25 = 50. Con agua cada tara lleva 30 bolsas, 2×30×0.65 = 39.
  })), { venta: 63, maquila: 89, total: 152, tieneMaquila: true })
})

test('Otilio muestra 500 kg por 20 taras de Kileado en el cliente, la medida y el resumen', () => {
  const filas = [item(20, { medida: '61/70', esTara: true, nota: 'Kileado' })]
  const props = { pedidoOtilio: filas, kilosRefrigerados: {} }
  assert.equal(component.methods.calcularTotalKilosCliente(filas, 'otilio'), 500)
  assert.deepEqual(component.methods.calcularTotalesPorMedida.call(props), [{ medida: '61/70', total: 500 }])
  assert.deepEqual(component.computed.totalesResumen.call(props), { venta: 500, maquila: 0, total: 500, tieneMaquila: false })
})

test('las ventanas de embarques aplican 25 kg a Kileado y conservan el agua y el rendimiento', () => {
  const dia = load('src/views/Embarques/components/PedidoDelDiaModal.vue').default.methods
  const cliente = load('src/views/Embarques/components/modals/PedidoClienteModal.vue').default.computed
  for (const [tipo, esperado] of [['S/H20', 500], ['C/H20', 420], ['1.4', 560], ['1.5', 600]]) {
    const otilio = [item(20, { tipo, esTara: true, nota: 'Kileado', agua: 0.7 })]
    const pedidoLimpio = pedido({ otilio })
    assert.equal(dia.calcularKilosPedido(pedidoLimpio), String(esperado), tipo)
    assert.equal(cliente.calcularKilosPedidoLimpio.call({ pedidoLimpio, itemsPedidoLimpio: otilio }), String(esperado), tipo)
  }
})

test('conserva decimales y el total coincide con la suma de las dos cantidades mostradas', () => {
  const data = pedido({ otilio: [item(0.1), item(0.2), item(0.145)], ozuna: [item(0.145, { esMaquila: true })] })
  const result = resumen(data)
  assert.deepEqual(result, { venta: 0.45, maquila: 0.15, total: 0.6, tieneMaquila: true })
  assert.equal(result.total, Number((result.venta + result.maquila).toFixed(2)))
})

test('vacíos, cantidades inválidas y maquila sin kilos no generan un subtotal de maquila', () => {
  const empty = { venta: 0, maquila: 0, total: 0, tieneMaquila: false }
  assert.deepEqual(resumen(null), empty)
  assert.deepEqual(resumen(pedido({ otilio: [null, item(-1), item('no'), item(50, { medida: '' })], ozuna: [item(0, { esMaquila: true })] })), empty)
})

test('redondea correctamente los medios centésimos tras convertir kilos con agua', () => {
  assert.deepEqual(resumen(pedido({
    otilio: [item(12.7, { tipo: 'C/H20', agua: 0.65 })],
    ozuna: [item(10.075, { esMaquila: true })]
  })), { venta: 8.26, maquila: 10.08, total: 18.34, tieneMaquila: true })
})

test('mantiene la tarjeta Robalo y las claves de rendimiento del resumen por medida', () => {
  const props = { pedidoOtilio: [item(500, { medida: 'Robalo' }), item(100)], pedidoOzuna: [item(50, { esMaquila: true, etiqueta: 'Honduras' })], kilosRefrigerados: {} }
  const cards = component.methods.calcularTotalesPorMedida.call(props)
  assert.deepEqual(cards, [
    { medida: '51/60', total: 100 }, { medida: '51/60 Maq Honduras', total: 50 }, { medida: 'Robalo', total: 500 }
  ])
  assert.deepEqual(component.computed.totalesResumen.call(props), { venta: 100, maquila: 50, total: 150, tieneMaquila: true })
})

test('renombrar Solo refrigerado conserva los kilos, sus fuentes y el marcador sin duplicar el refri', async () => {
  const fila = { medida: '51 muela', kilos: 944 }
  const fecha = '2026-12-29'
  const detalle = { total: 944, refri: { fecha, kilos: 944, filas: [fila] } }
  const datos = pedido({
    kilosRefrigerados: { '51 muela': 944, '31 muela': 1450 },
    desgloseRefrigerados: { '51 muela': detalle },
    kilosRefrigeradosDesglose: { '51 MUELA': [{ concepto: 'Refri', kilos: 944 }] },
    refriAnteriorAplicado: { fecha, kilosPorMedida: { '51 muela': 944 } },
    rendimientos: { '51 muela': '1.25' }, divisores: { '51 muela': 22 }
  })
  const antes = structuredClone(datos)
  const cambios = renombrar(datos, agrupar(datos)[1], '  51/60  ')
  assert.deepEqual(datos, antes)
  assert.deepEqual(cambios.kilosRefrigerados, { '51/60': 944, '31 muela': 1450 })
  assert.deepEqual(cambios.desgloseRefrigerados, { '51/60': detalle })
  assert.deepEqual(cambios.kilosRefrigeradosDesglose, { '51/60': datos.kilosRefrigeradosDesglose['51 MUELA'] })
  assert.deepEqual(cambios.rendimientos, { '51/60': '1.25' })
  assert.deepEqual(cambios.divisores, { '51/60': 22 })
  assert.deepEqual(cambios.refriAnteriorAplicado, { fecha, kilosPorMedida: { '51/60': 944 } })
  const vista = { ...component.methods, ...cambios, editando: true, pedidoId: 'p', refriAnterior: { fecha, filas: [fila] } }
  await vista.aplicarRefriAnteriorAutomaticamente()
  assert.deepEqual(vista.calcularTotalesPorMedida().map(t => t.medida), ['31 muela', '51/60'])
  assert.equal(vista.obtenerKilosRefrigerados('51/60'), 944)
})

test('conserva el origen verificable en pedidos anteriores al desglose guardado', () => {
  const fecha = '2026-12-29'
  const fila = { medida: '51 muela', kilos: 944 }
  const datos = pedido({
    kilosRefrigerados: { '51 muela': 974 },
    refriAnteriorAplicado: { fecha, kilosPorMedida: { '51 muela': 944 } }
  })
  const captura = { fecha: 10, kilos: 30 }
  const cambios = renombrar(datos, agrupar(datos)[0], '51/60', { anterior: { fecha, filas: [fila] }, captura })
  assert.deepEqual(cambios.desgloseRefrigerados['51/60'], {
    total: 974, asistente: captura, refri: { fecha, kilos: 944, filas: [fila] }, redondeo: 0
  })
})

test('solo renombra las filas de la tarjeta elegida y mantiene el preparado por fila al ordenar', () => {
  const datos = pedido({
    otilio: [item(10, { medida: '36/40' }), item(20, { nota: 'Kileado' }), item(30, { esSelecta: true })],
    ozuna: [item(40, { esMaquila: true, etiqueta: 'Selecta' })],
    clientesTemporales: { uno: { nombre: 'Uno', pedidos: [item(50)] }, dos: [item(60)] },
    completados: { otilio: { 0: true, 1: false, 2: true } },
    kilosRefrigerados: { '51/60': 9, '51/60 Maq Selecta': 8 }
  })
  const original = agrupar(datos).find(t => t.medida === '51/60')
  const cambios = renombrar(datos, original, '22.5 especial')
  assert.deepEqual(cambios.otilio, [item(20, { medida: '22.5 especial', nota: 'Kileado' }), datos.otilio[0], datos.otilio[2]])
  assert.deepEqual(cambios.completados.otilio, { 0: false, 1: true, 2: true })
  assert.equal(cambios.clientesTemporales.uno.pedidos[0].medida, '22.5 especial')
  assert.equal(cambios.clientesTemporales.dos[0].medida, '22.5 especial')
  assert.ok(!('ozuna' in cambios))
  assert.deepEqual(cambios.kilosRefrigerados, { '22.5 especial': 9, '51/60 Maq Selecta': 8 })
  assert.deepEqual(resumen({ ...datos, ...cambios }), resumen(datos))
  const maquila = agrupar(datos).find(t => t.medida === '51/60 Maq Selecta')
  assert.equal(maquila.base, '51/60')
  assert.deepEqual(renombrar(datos, maquila, '61/70'), {
    ozuna: [item(40, { medida: '61/70', esMaquila: true, etiqueta: 'Selecta' })],
    kilosRefrigerados: { '51/60': 9, '61/70 Maq Selecta': 8 }
  })
})

test('evita nombres vacíos, colisiones y guardados sobre una medida que cambió', () => {
  const datos = pedido({ otilio: [item(10)], kilosRefrigerados: { '51 muela': 944 }, rendimientos: { '51 muela': 1.1, '61/70': 1.3 } })
  const grupo = agrupar(datos).find(t => t.soloRefri)
  for (const nombre of [' ', '( )', '__proto__', '51/60', '61/70']) assert.throws(() => renombrar(datos, grupo, nombre))
  assert.throws(() => renombrar(datos, agrupar(datos).find(t => !t.soloRefri), '51  MUÉLA'), /otra medida/)
  assert.throws(() => renombrar(pedido({}), grupo, '41/50'), /cambió/)
  assert.deepEqual(renombrar(datos, grupo, '51 Muela').kilosRefrigerados, { '51 Muela': 944 })
})

test('el nombre distingue el clic y el toque de la pulsación larga y del menú contextual', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const ruta = 'src/views/Procesos/components/TarjetaMedidaResumen.vue'
  const componente = load(ruta).default
  const plantilla = compiler.parseComponent(fs.readFileSync(path.join(root, ruta), 'utf8')).template.content
  const vm = new Vue({
    ...componente, ...compiler.compileToFunctions(plantilla),
    methods: { ...componente.methods, formatDecimal: String },
    propsData: { medida: { medida: '51 muela', total: 0, soloRefri: true }, kilosRefri: 944 }
  })
  const eventos = []
  vm.$on('renombrar', () => eventos.push('nombre'))
  vm.$on('abrir-refri', () => eventos.push('kilos'))
  const franja = vm._render().children[0]
  const nombre = franja.children[0].data.on
  const dedo = x => ({ touches: [{ clientX: x, clientY: 40 }] })
  const inicio = () => nombre['&touchstart'](dedo(20))
  const menu = () => nombre.contextmenu({ preventDefault() {}, stopPropagation() {} })
  inicio()
  t.mock.timers.tick(100)
  nombre.touchend({ cancelable: true, preventDefault: () => assert.fail('toque corto') })
  franja.data.on.click()
  menu()
  inicio()
  t.mock.timers.tick(600)
  menu() // Algunos móviles envían los dos eventos.
  let cancelado = false
  nombre.touchend({ cancelable: true, preventDefault: () => { cancelado = true } })
  assert.ok(cancelado)
  inicio()
  nombre['&touchmove'](dedo(45))
  t.mock.timers.tick(600)
  inicio()
  nombre.touchcancel()
  t.mock.timers.tick(600)
  inicio()
  vm.$destroy()
  t.mock.timers.tick(600)
  assert.deepEqual(eventos, ['kilos', 'nombre', 'nombre'])
})

test('la fila renderiza Venta y Total, y añade Maquila reactivamente solo cuando hay kilos', () => {
  const template = parsed.template.content.trim()
  const compiled = compiler.compile(template, { outputSourceRange: true })
  assert.deepEqual(compiled.errors, [])
  function find(node) {
    if (node.attrsMap?.class === 'medidas-total-general') return node
    return (node.children || []).map(find).find(Boolean)
  }
  const footer = find(compiled.ast)
  const footerTemplate = template.slice(footer.start, footer.end)
  assert.deepEqual(compiler.compile(footerTemplate).errors, [])
  const render = compiler.compileToFunctions(footerTemplate)
  const vm = new Vue({
    data: () => ({ pedidoOtilio: [item(20)], pedidoOzuna: [] }),
    computed: component.computed,
    ...render
  })
  const labels = () => vm._render().children.filter(node => node.tag).map(node => node.children.find(child => child.tag === 'span').children[0].text)
  assert.deepEqual(labels(), ['Venta', 'Total'])
  vm.pedidoOzuna.push(item(5, { esMaquila: true }))
  assert.deepEqual(labels(), ['Venta', 'Maquila', 'Total'])
  assert.equal(vm.totalesResumen.total, 25)
  assert.equal(vm._render().data.class['con-maquila'], true)
  vm.pedidoOzuna[0].kilos = 0
  assert.deepEqual(labels(), ['Venta', 'Total'])
})
