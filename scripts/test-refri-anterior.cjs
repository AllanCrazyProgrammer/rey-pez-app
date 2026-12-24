const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const compiler = require('vue-template-compiler')
const { transformSync } = require('@babel/core')
const source = fs.readFileSync(path.join(__dirname, '../src/utils/kilosRefrigerados.js'), 'utf8')
const helpers = import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))
const component = compiler.parseComponent(fs.readFileSync(path.join(__dirname, '../src/views/Procesos/PedidoLimpioImpresion.vue'), 'utf8'))
function loadComponent(docs = [], utils = {}, firestore) {
  const module = { exports: {} }
  const requireMock = name => {
    if (name.endsWith('/embarquesAnteriores')) return require('../functions/lib/embarquesAnteriores')
    if (name === 'firebase/firestore') return firestore || {collection: () => ({}), getDocs: async () => ({docs: docs.map(data => ({id:data.id,data:()=>data}))})}
    if (name === '@/utils/dateUtils') return { normalizarFechaValor: value => typeof value === 'string' ? value.slice(0,10) : null }
    if (name === '@/utils/kilosRefrigerados') return { desglosarRefriEmbarques: rows => rows.flatMap(row => row.filas || []), ...utils }
    return {}
  }
  new Function('require', 'module', 'exports', transformSync(component.script.content, {configFile:false,babelrc:false,plugins:['@babel/plugin-transform-modules-commonjs']}).code)(requireMock,module,module.exports)
  return module.exports.default
}
const product = (extra = {}) => ({id:'p1',medida:'36/40',tipo:'S/H20',kilos:[100],...extra})
const shipment = (products, extra = {}) => ({id:'e1',clientes:[{nombre:'Refri',productos:products}],...extra})
test('plantilla Vue compila sin errores', () => assert.deepEqual(compiler.compile(component.template.content).errors, []))
test('solo Refri, descuenta taras y respeta noSumarKilos y ceros', async () => {
 const {desglosarRefriEmbarques: rows}=await helpers
 const data=shipment([product({restarTaras:true,taras:[2]}),product({id:'ignorado',noSumarKilos:true}),product({id:'cero',kilos:[0]})])
 data.clientes.push({nombre:'Otilio',productos:[product({kilos:[9999]})]})
 assert.deepEqual(rows([data]).map(x=>x.kilos), [94])
})
test('respeta agua personalizada y reporte de bolsas; conserva etiquetas y nombres',async()=>{
 const {desglosarRefriEmbarques: rows}=await helpers
 const result=rows([shipment([product({tipo:'C/H20',camaronNeto:0.7,reporteTaras:[2],reporteBolsas:[20],etiqueta:'Selecta',proveedor:'Proveedor',nombreAlternativoPDF:'36/40 especial'})])])
 assert.equal(result[0].kilos,28);assert.equal(result[0].agua,0.7);assert.equal(result[0].medida,'36/40 especial');assert.equal(result[0].etiqueta,'Selecta')
})
test('variantes quedan separadas aunque tengan misma talla; sin filtro por pedido',async()=>{
 const {desglosarRefriEmbarques: rows}=await helpers
 assert.equal(rows([shipment([product(),product({id:'p2',etiqueta:'Ahumada'}),product({id:'p3',medida:'91/110'})])]).length,3)
})
test('esquema antiguo compatible y esquema doble no se suma dos veces',async()=>{
 const {desglosarRefriEmbarques: rows}=await helpers
 const old={id:'old',clientesPersonalizados:[{nombre:'Refri',id:'r'}],productos:[product({clienteId:'r'})]}
 assert.equal(rows([old])[0].kilos,100)
 assert.equal(rows([{...old,...shipment([product()])}]).length,1)
 assert.equal(rows([shipment([product(),product()]),shipment([product()])]).length,1)
})
test('agrupa los embarques de la última fecha anterior, ignora borradores, hoy y futuros',async()=>{
 const options=loadComponent([{id:'viejo',fecha:'2026-10-11'},{id:'anterior',fecha:'2026-10-12'},{id:'otro',fecha:'2026-10-12'},{id:'borrador',fecha:'2026-10-12',borrador:true},{id:'hoy',fecha:'2026-10-13'},{id:'futuro',fecha:'2026-10-14'}])
 const result=await options.methods.obtenerEmbarquesAnteriores.call({fecha:'2026-10-13'})
 assert.equal(result.fecha,'2026-10-12');assert.deepEqual(result.embarques.map(x=>x.id),['anterior','otro'])
})
test('omite borradores y días sin embarque aunque cambie el año',async()=>{
 const options=loadComponent([{id:'ultimo',fecha:'2025-12-29'},{id:'viejo',fecha:'2025-12-20'},{id:'borrador',fecha:'2026-01-02',borrador:true}])
 const result=await options.methods.obtenerEmbarquesAnteriores.call({fecha:'2026-01-03'})
 assert.equal(result.fecha,'2025-12-29')
 assert.deepEqual(result.embarques.map(e=>e.id),['ultimo'])
})
test('sin embarques anteriores no toma los del pedido ni los posteriores',async()=>{
 const options=loadComponent([{fecha:'2026-10-13'},{fecha:'2026-10-14'}])
 const result=await options.methods.obtenerEmbarquesAnteriores.call({fecha:'2026-10-13'})
 assert.deepEqual(result,{fecha:null,embarques:[]})
})
test('no busca sobrantes viejos si el último embarque no tiene Refri',async()=>{
 const options=loadComponent([{id:'viejo',fecha:'2026-10-11',filas:[{kilos:99}]},{id:'nuevo',fecha:'2026-10-12',filas:[]}])
 const state={fecha:'2026-10-13',refriAnteriorSolicitud:0,...options.methods}
 await state.cargarRefriAnterior(); assert.deepEqual(state.refriAnterior.filas,[])
})
test('cambio de fecha no conserva resultado anterior ni acepta respuestas atrasadas',async()=>{
 const options=loadComponent();let resolveFirst
 const state={...options.methods,refriAnteriorSolicitud:0,refriAnterior:{filas:[{kilos:999}]},obtenerEmbarquesAnteriores:()=>new Promise(resolve=>{resolveFirst=resolve})}
 const first=options.methods.cargarRefriAnterior.call(state);assert.deepEqual(state.refriAnterior.filas,[])
 state.obtenerEmbarquesAnteriores=async()=>({fecha:'2026-10-12',embarques:[{filas:[{kilos:10}]}]})
 await options.methods.cargarRefriAnterior.call(state)
 resolveFirst({fecha:'2026-10-10',embarques:[{filas:[{kilos:99}]}]});await first
 assert.equal(state.refriAnterior.fecha,'2026-10-12');assert.equal(state.refriAnterior.filas[0].kilos,10)
})
test('fallo de lectura se informa sin mostrar cantidades antiguas',async()=>{
 const state={refriAnteriorSolicitud:0,refriAnterior:{filas:[{kilos:999}]},obtenerEmbarquesAnteriores:async()=>{throw Error('offline')}}
 await loadComponent().methods.cargarRefriAnterior.call(state)
 assert.deepEqual(state.refriAnterior.filas,[]);assert.match(state.refriAnterior.error,/No se pudo/)
})

test('reconstruye la captura, el refri y el redondeo sin sumar ediciones de otras medidas', async () => {
  const { ultimasCapturasRefrigerados, desglosarRefrigerados } = await helpers
  const registro = (fecha, before, after) => ({ timestamp: { toMillis: () => fecha }, before, after })
  const registros = [
    registro(3, { '51/60': 1746.6 }, { '51/60': 1746.6, '51/60 Maq': 50 }),
    registro(2, {}, { '51/60': 1129.56 }),
    registro(1, {}, { '51/60': 850 })
  ]
  const captura = ultimasCapturasRefrigerados(registros)['51/60']
  assert.deepEqual(captura, { fecha: 2, kilos: 1129.56 })
  const fecha = '2026-12-16'
  const fila = { medida: '51/60', kilos: 617 }
  const datos = {
    medida: '51/60', total: 1746.6, captura,
    marcador: { fecha, kilosPorMedida: { '51/60': 617 } },
    anterior: { fecha, filas: [fila, { medida: '51/60 Maq', kilos: 50 }] }
  }
  assert.deepEqual(desglosarRefrigerados(datos), {
    total: 1746.6, asistente: captura, refri: { fecha, kilos: 617, filas: [fila] }, redondeo: 0.04
  })
  const cambio = desglosarRefrigerados({ ...datos, total: 1250, anterior: { fecha, filas: [{ ...fila, kilos: 501 }] } })
  assert.equal(cambio.sinDetalle, 633)
  assert.equal(cambio.asistente, undefined)
  assert.deepEqual(cambio.refri.filas, [])
  assert.deepEqual(desglosarRefrigerados({ ...datos, total: 1129.56 }), { total: 1129.56, asistente: captura })
  registros.push(registro(4, { '51/60': 1746.6 }, {}))
  assert.equal(ultimasCapturasRefrigerados(registros)['51/60'].kilos, 0)
})

test('el acomodo conserva las fuentes, el rendimiento y la medida de origen de cada fila', async () => {
  const utils = await helpers
  const { methods } = loadComponent([], utils)
  const medida = '51/60'
  const embarque = shipment([
    product({ medida: '51/60 especial', restarTaras: true, taras: [2] }),
    product({ medida: '51/60 Maq', id: 'p2', kilos: [25] })
  ])
  const state = {
    ...methods,
    kilosRefrigerados: { '99/100': 30 }, desgloseRefrigerados: { '99/100': { manual: 30, total: 30 } },
    resumenSacadaPedido: {
      fecha: '2026-10-12',
      salidasClientes: [{ medida, key: 'p', proveedor: 'Proveedor', total: 200 }],
      salidasMaquilas: [{ medida, key: 'm', maquila: 'Maquila', total: 140 }]
    },
    rendimientosResumen: {}, rendimientosResumenMaquilas: { m: 1.4 },
    calcularTotalesPorMedida: () => [{ medida }, { medida: '51/60 Maq' }],
    obtenerEmbarquesAnteriores: async () => ({ fecha: '2026-10-11', embarques: [embarque] }),
    persistirKilosRefrigerados: async () => {},
    $set: (obj, key, val) => { obj[key] = val },
    $delete: (obj, key) => { delete obj[key] },
    formatDecimal: String
  }
  await state.acomodarKilosRefrigeradosAutomaticamente()
  assert.deepEqual(state.kilosRefrigerados, { '51/60': 260.7, '51/60 Maq': 125, '99/100': 30 })
  state.rendimientosResumen.p = 2
  state.resumenSacadaPedido.salidasClientes[0].total = 900
  const guardado = state.obtenerOrigenRefrigerados(medida)
  assert.equal(guardado.resumen.fecha, '2026-10-12')
  assert.equal(guardado.resumen.kilos, 166.7)
  assert.deepEqual(guardado.resumen.filas, [{ medida, total: 200, rendimiento: 1.2, proveedor: 'Proveedor', maquila: false }])
  assert.equal(guardado.refri.filas[0].medida, '51/60 especial')
  assert.equal(guardado.refri.kilos, 94)
  assert.equal(state.obtenerOrigenRefrigerados('51/60 Maq').resumen.filas[0].rendimiento, 1.4)
  assert.equal(state.obtenerOrigenRefrigerados('99/100').manual, 30)
  state.registrarCapturaManual(medida, 250)
  state.registrarCapturaManual(medida, 255)
  assert.equal(state.obtenerOrigenRefrigerados(medida).manual, -5.7)
  assert.equal(state.obtenerOrigenRefrigerados(medida).resumen.kilos, 166.7)
  state.registrarCapturaManual(medida, 0)
  assert.deepEqual(state.obtenerOrigenRefrigerados(medida), { total: 0 })
  assert.equal(state.desgloseRefrigerados[medida], undefined)
})

test('sumar el refri al abrir guarda la base original y no la vuelve a sumar', async () => {
  const { methods } = loadComponent([], await helpers)
  const state = {
    ...methods, editando: true, pedidoId: 'pedido', desgloseRefrigerados: {},
    kilosRefrigerados: { '51/60': 1129.56 },
    refriAnterior: { fecha: '2026-12-16', filas: [{ medida: '51/60', kilos: 617 }] },
    $set: (obj, key, val) => { obj[key] = val },
    persistirKilosRefrigerados: async () => { state.escrituras++ },
    escrituras: 0
  }
  await state.aplicarRefriAnteriorAutomaticamente()
  await state.aplicarRefriAnteriorAutomaticamente()
  assert.equal(state.escrituras, 1)
  assert.equal(state.obtenerOrigenRefrigerados('51/60').sinDetalle, 1129.56)
  state.capturasRefrigerados = { '51/60': { fecha: 1, kilos: 1129.56 } }
  const origen = state.obtenerOrigenRefrigerados('51/60')
  assert.equal(origen.asistente.kilos, 1129.56)
  assert.equal(origen.refri.kilos, 617)
  assert.equal(origen.redondeo, 0.04)
  assert.equal(origen.total, 1746.6)
})

test('el desglose del asistente y el marcador del embarque cuentan el refri una sola vez', () => {
  const modal = compiler.parseComponent(fs.readFileSync(path.join(__dirname, '../src/components/Existencias/KilosRefrigeradosModal.vue'), 'utf8'))
  const mod = { exports: {} }
  const script = transformSync(modal.script.content, { configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs'] })
  new Function('require', 'module', 'exports', script.code)(() => ({}), mod, mod.exports)
  const { lineasDesglose, fuentes } = mod.exports.default.computed
  const parcial = [{ concepto: 'Porción de rezaga', kilos: 1129.56 }]
  const completo = [...parcial, { concepto: 'Refri anterior', kilos: 617 }]
  for (const desglose of [parcial, completo]) {
    const estado = {
      desglose, kilosRefrigeradosIniciales: 1746.6,
      origen: { refri: { kilos: 617, fecha: '2026-12-16' }, sinDetalle: 1129.6 },
      fechaCorta: () => '16/12/2026'
    }
    estado.lineasDesglose = lineasDesglose.call(estado)
    assert.deepEqual(estado.lineasDesglose.map(fila => fila.kilos), [1129.56, 617])
    assert.deepEqual(fuentes.call(estado), { redondeo: 0.04 })
  }
})

test('el resumen incluye solo las sacadas del día local del pedido y descarta consultas atrasadas', async () => {
  const consultas = []
  const options = loadComponent([], {}, {
    collection: (_, nombre) => nombre,
    where: (...args) => args,
    query: (...args) => args,
    getDocs: filtros => new Promise(resolve => consultas.push({ filtros, resolve }))
  })
  const state = { ...options.methods, fecha: '2024-02-29', cargarRefriAnterior() {} }
  const primera = state.cargarResumenSacadaPedido()
  assert.deepEqual(consultas[0].filtros, [
    'sacadas',
    ['fecha', '>=', new Date(2024, 1, 29)],
    ['fecha', '<=', new Date(2024, 1, 29, 23, 59, 59, 999)]
  ])
  const datos = { docs: [{ data: () => ({ salidas: [
    { tipo: 'proveedor', medida: '36/40', kilos: 50 },
    { tipo: 'maquila', medida: '41/50', kilos: 20 }
  ] }) }] }
  consultas[0].resolve(datos)
  await primera
  assert.equal(state.resumenSacadaPedido.fecha, state.fecha)
  assert.equal(state.resumenSacadaPedido.totalSalidas, 70)
  assert.equal(state.resumenSacadaPedido.salidasClientes[0].total, 50)
  assert.equal(state.resumenSacadaPedido.salidasMaquilas[0].total, 20)

  const atrasada = state.cargarResumenSacadaPedido()
  state.fecha = '2024-03-01'
  options.watch.fecha.call(state)
  assert.deepEqual(consultas[2].filtros[1], ['fecha', '>=', new Date(2024, 2, 1)])
  consultas[2].resolve({ empty: true })
  consultas[1].resolve(datos)
  await atrasada
  assert.equal(state.resumenSacadaPedido.fecha, state.fecha)
  assert.equal(state.resumenSacadaPedido.loading, false)
  assert.equal(state.resumenSacadaPedido.totalSalidas, 0)
  assert.deepEqual(state.resumenSacadaPedido.salidasClientes, [])
  assert.deepEqual(state.resumenSacadaPedido.salidasMaquilas, [])
})

test('al aparecer otro embarque reemplaza el Refri aplicado y conserva las capturas', async () => {
  const state = {
    ...loadComponent([], await helpers).methods, editando: true, pedidoId: 'pedido',
    desgloseRefrigerados: {}, kilosRefrigerados: { '51/60': 10.56, '41/50': 30 },
    refriAnterior: { fecha: '2026-12-16', filas: [{ medida: '51/60', kilos: 100 }, { medida: '36/40', kilos: 20 }] },
    persistirKilosRefrigerados: async () => {}
  }
  await state.aplicarRefriAnteriorAutomaticamente()
  state.refriAnterior = { fecha: '2026-12-19', filas: [{ medida: '51/60', kilos: 50 }] }
  await state.aplicarRefriAnteriorAutomaticamente()
  assert.deepEqual(state.kilosRefrigerados, { '51/60': 60.6, '41/50': 30 })
  state.refriAnterior = { fecha: '2026-12-21', filas: [] }
  await state.aplicarRefriAnteriorAutomaticamente()
  assert.deepEqual(state.kilosRefrigerados, { '51/60': 10.56, '41/50': 30 })
  assert.equal(state.refriAnteriorAplicado, null)
})

test('el asistente usa el último embarque válido aunque hayan pasado varios días', async () => {
  const { crearHandlersRefriAnterior } = require('../functions/lib/pedidosLimpioRefriAnterior')
  const docs = ['2026-12-10', '2026-12-16', '2026-12-20'].map(fecha => ({
    id: fecha, data: () => shipment([product()], { id: fecha, fecha, borrador: fecha === '2026-12-20' })
  }))
  const db = { collection: nombre => nombre === 'embarques' ? { get: async () => ({ docs }) } : {
    where() { return this }, limit() { return this }, get: async () => ({ empty: true })
  } }
  const { handleGetRefriAnterior } = crearHandlersRefriAnterior({ db })
  const result = await handleGetRefriAnterior({ query: { fecha: '2026-12-21' } }, { json: data => data })
  assert.equal(result.fecha, '2026-12-16')
  assert.equal(result.totalKilos, 100)
})
