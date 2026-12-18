// Botón "Acomodar según sacadas del día" de Rendimientos: mapeo de salidas a kilosCrudos
// (src/utils/acomodarRendimientos.js) y que la pantalla no guarde hasta que se pida.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { transformSync } = require('@babel/core')
const compiler = require('vue-template-compiler')

const root = path.resolve(__dirname, '..')
const leer = file => fs.readFileSync(path.join(root, file), 'utf8')
function compilar(codigo, requerir) {
  const { code } = transformSync(codigo, {
    configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs']
  })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', code)(requerir, module, module.exports)
  return module.exports
}
const refrigerados = compilar(leer('src/utils/kilosRefrigerados.js'), require)
const { acomodarRendimientos, filasRefriAnterior } = compilar(leer('src/utils/acomodarRendimientos.js'), id => {
  assert.equal(id, './kilosRefrigerados')
  return refrigerados
})

const salida = (medida, kilos, proveedor = 'Selecta', tipo = 'proveedor') => ({ medida, kilos, proveedor, tipo })
const crudo = (producto, proveedor, kilos, destino = 'macuil') => ({ producto, proveedor, kilos, destino })
// medidas: nombres (embarcado 100) o [nombre, embarcado]
const acomodar = (medidas, datos = {}) => acomodarRendimientos({
  medidas: medidas.map(m => (Array.isArray(m) ? { medida: m[0], embarcado: m[1] } : { medida: m, embarcado: 100 })),
  refriAnterior: [],
  ...datos
})

test('medida normal: suma las salidas y las variantes en la clave base', () => {
  const r = acomodar(['51/60', '71/90'], {
    salidas: [salida('51/60 1ra Nacional', 300.5), salida('51/60', 200), salida('71/90', 80)]
  })
  assert.deepEqual(r.kilosCrudos, { '51/60': 500.5, '71/90': 80 })
  assert.deepEqual(r.avisos, { sinRespaldo: [], salidasSinMedida: [], cambiosGrandes: [], dudas: [] })
})

test('conserva las mayúsculas de la clave del embarque y respeta la variante exacta', () => {
  const r = acomodar(['71/90 Selecta', '71/90', '36/40 Selecta'], {
    salidas: [salida('71/90 selecta', 50), salida('71/90', 70), salida('36/40', 90)]
  })
  assert.deepEqual(r.kilosCrudos, { '71/90 Selecta': 50, '71/90': 70, '36/40 Selecta': 90 })
})

test('61/70 va a "71/90 61 selecta" y no se mezcla con 71/90', () => {
  const r = acomodar(['71/90', '71/90 61 selecta'], { salidas: [salida('61/70', 120), salida('71/90', 40)] })
  assert.deepEqual(r.kilosCrudos, { '71/90': 40, '71/90 61 selecta': 120 })
})

test('una salida de 71/90 no cae en "71/90 61 selecta" aunque sea la única', () => {
  const r = acomodar(['71/90 61 selecta'], { salidas: [salida('71/90', 40)] })
  assert.deepEqual(r.kilosCrudos, {})
  assert.deepEqual(r.avisos.salidasSinMedida, [{ medida: '71/90 · Selecta', kilos: 40 }])
})

test('Pac sc y Golfo son la misma clave', () => {
  const r = acomodar(['Golfo'], {
    salidas: [salida('Pac sc', 100), salida('Pac S/C', 10), salida('PacSC', 5), salida('Golfo', 50)]
  })
  assert.deepEqual(r.kilosCrudos, { Golfo: 165 })
})

test('combinada 41 y 51: la parte igual va a 51/60 y el excedente queda en 41/50', () => {
  const r = acomodar(['41/50', '51/60'], {
    salidas: [salida('51/60 1ra nacional', 500), salida('41/50 Prime', 500), salida('41/50 Prime', 200)]
  })
  assert.deepEqual(r.kilosCrudos, { '51/60': 1000, '41/50': 200 })
  assert.deepEqual(r.avisos.dudas, [])
})

test('combinada partida en dos lotes: se reconoce por el total', () => {
  const r = acomodar(['51/60'], {
    salidas: [salida('51/60 1ra nacional', 300), salida('51/60 1ra nacional', 200), salida('41/50 Prime', 500)]
  })
  assert.deepEqual(r.kilosCrudos, { '51/60': 1000 })
  const alReves = acomodar(['51/60'], {
    salidas: [salida('51/60 1ra nacional', 500), salida('41/50 Prime', 300), salida('41/50 Prime', 200)]
  })
  assert.deepEqual(alReves.kilosCrudos, { '51/60': 1000 })
})

test('combinada sin partes iguales: cada una en su medida y avisa la duda', () => {
  const r = acomodar(['41/50', '51/60'], {
    salidas: [salida('51/60 1ra nacional', 500), salida('41/50 Prime', 700)]
  })
  assert.deepEqual(r.kilosCrudos, { '51/60': 500, '41/50': 700 })
  assert.equal(r.avisos.dudas.length, 1)
  assert.match(r.avisos.dudas[0], /Combinada 41 y 51.*700 kg.*500 kg/)
})

test('rezaga: salida menos la entrada de rezaga gde, nunca negativa', () => {
  const salidas = [salida('Rezaga', 300), salida('Rezaga gde', 100)]
  const entradas = [salida('Rezaga gde', 150), salida('Rezaga ch', 40), salida('51/60', 900)]
  assert.deepEqual(acomodar(['rezaga'], { salidas, entradas }).kilosCrudos, { rezaga: 250 })

  const negativa = acomodar(['rezaga'], { salidas, entradas: [salida('Rezaga Gde', 500)] })
  assert.deepEqual(negativa.kilosCrudos, { rezaga: 0 })
  assert.match(negativa.avisos.dudas[0], /Rezaga/)
  assert.equal(negativa.avisos.sinRespaldo[0].medida, 'rezaga')
})

test('ahumada: 41/50 y 51/60 ahumadas suman a la clave ahumada del embarque', () => {
  const r = acomodar(['51/60', '51/60 ahumada'], {
    salidas: [salida('41/50 ahumada', 60), salida('51/60 Ahumada', 90), salida('51/60', 500)]
  })
  assert.deepEqual(r.kilosCrudos, { '51/60 ahumada': 150, '51/60': 500 })
})

test('proveedor Ahumada: va a la clave ahumada con aviso, o a la medida normal si no hay', () => {
  const salidas = [salida('51/60', 90, 'Ahumada')]
  const con = acomodar(['51/60', '51/60 ahumada'], { salidas })
  assert.deepEqual(con.kilosCrudos, { '51/60 ahumada': 90 })
  assert.match(con.avisos.dudas[0], /proveedor es Ahumada/)
  assert.deepEqual(acomodar(['51/60'], { salidas }).kilosCrudos, { '51/60': 90 })
})

test('maquila de Ozuna: clave propia, también si el asistente la guardó como proveedor', () => {
  const r = acomodar(['51/60', '51/60 Maquila Ozuna'], {
    salidas: [salida('51/60', 400, 'Ozuna', 'maquila'), salida('51/60', 50, 'Ozuna'), salida('51/60', 700)]
  })
  assert.deepEqual(r.kilosCrudos, { '51/60 Maquila Ozuna': 450, '51/60': 700 })
})

test('maquila de Ozuna sin su clave no se suma a la medida normal', () => {
  const r = acomodar(['51/60'], { salidas: [salida('51/60', 400, 'Ozuna', 'maquila')] })
  assert.deepEqual(r.kilosCrudos, {})
  assert.deepEqual(r.avisos.salidasSinMedida, [{ medida: '51/60 · Ozuna', kilos: 400 }])
})

test('maquila de Joselito: granja s/c y cam s/c van a "Granja desc"', () => {
  const r = acomodar(['Granja desc'], {
    salidas: [salida('Granja s/c', 200, 'Joselito', 'maquila'), salida('Cam s/c', 100, 'Joselito', 'maquila')]
  })
  assert.deepEqual(r.kilosCrudos, { 'Granja desc': 300 })
})

test('macuil por etiqueta; solo cuentan las salidas con destino macuil', () => {
  const r = acomodar(['macuil pac maria', 'macuil especial', 'macuil pac rm'], {
    salidasCrudos: [
      crudo('Pac ch Otilio', 'Maria Guadalupe', 100), crudo('M3', 'Rey Mar', 200), crudo('Pac ch', 'Rey Mar', 300),
      crudo('Pac ch', 'Rey Mar', 999, 'embarque'), { producto: 'M3', proveedor: 'Rey Mar', kilos: 888 }
    ]
  })
  assert.deepEqual(r.kilosCrudos, { 'macuil pac maria': 100, 'macuil especial': 200, 'macuil pac rm': 300 })
  assert.deepEqual(r.avisos.dudas, [])
})

test('macuil sin etiqueta conocida: a la única clave con aviso; con varias no se inventa', () => {
  const salidasCrudos = [crudo('36/40', 'Galileo', 70)]
  const una = acomodar(['Macuil'], { salidasCrudos })
  assert.deepEqual(una.kilosCrudos, { Macuil: 70 })
  assert.match(una.avisos.dudas[0], /36\/40 · Galileo/)

  const varias = acomodar(['macuil especial', 'macuil pac rm'], { salidasCrudos })
  assert.deepEqual(varias.kilosCrudos, {})
  assert.equal(varias.avisos.salidasSinMedida[0].kilos, 70)
})

test('refri: kilos netos del cliente Refri del embarque anterior', () => {
  const filas = filasRefriAnterior([
    { id: 'a', clientes: [
      { nombre: 'Refri', productos: [{ id: 1, medida: '71/90', kilos: [100], taras: [4], restarTaras: true }] },
      { nombre: 'Catarro', productos: [{ id: 2, medida: '71/90', kilos: [900] }] }
    ] },
    { id: 'b', clientes: [{ nombre: 'Refri', productos: [{ id: 1, medida: '71/90 refri', kilos: [12] }] }] }
  ])
  const r = acomodar(['71/90', '71/90 refri'], { refriAnterior: filas, salidas: [salida('71/90', 500)] })
  assert.deepEqual(r.kilosCrudos, { '71/90': 500, '71/90 refri': 100 })
})

test('refri sin dato: no toca la clave y avisa', () => {
  for (const refriAnterior of [null, []]) {
    const r = acomodar(['71/90 refri'], { refriAnterior, kilosActuales: { '71/90 refri': 33 } })
    assert.deepEqual(r.kilosCrudos, {})
    assert.match(r.avisos.dudas[0], /Refri.*71\/90 refri/)
  }
})

test('medida embarcada sin salida: conserva su valor y avisa', () => {
  const r = acomodar([['51/60', 250], ['41/50', 80], ['36/40', 0]], {
    salidas: [salida('51/60', 300)], kilosActuales: { '41/50': 95 }
  })
  assert.deepEqual(r.kilosCrudos, { '51/60': 300 })
  assert.deepEqual(r.avisos.sinRespaldo, [{ medida: '41/50', embarcado: 80, kilos: 95 }])
})

test('salida sin medida en el embarque: avisa medida y kilos sumados', () => {
  const r = acomodar(['51/60'], { salidas: [salida('16/20', 30), salida('16/20', 15)] })
  assert.deepEqual(r.avisos.salidasSinMedida, [{ medida: '16/20 · Selecta', kilos: 45 }])
})

test('mix se captura a mano: no se llena y se avisa', () => {
  const clave = '41/50-51/60 mix'
  const r = acomodar([clave], { kilosActuales: { [clave]: { medida1: 10, medida2: 20 } } })
  assert.deepEqual(r.kilosCrudos, {})
  assert.equal(r.avisos.sinRespaldo[0].kilos, 30)
})

test('cambio grande contra lo guardado: antes → después; los chicos no se avisan', () => {
  const r = acomodar(['51/60', '71/90', '36/40'], {
    salidas: [salida('51/60', 500), salida('71/90', 505), salida('36/40', 80)],
    kilosGuardados: { '51/60': 300, '71/90': 500, '36/40': 0 }
  })
  assert.deepEqual(r.avisos.cambiosGrandes, [{ medida: '51/60', antes: 300, despues: 500 }])
})

// ---- Pantalla ----
const sfc = compiler.parseComponent(leer('src/views/Embarques/Rendimientos.vue'))
const calculos = compilar(leer('src/utils/rendimientosCalculos.js'), require)
const pantalla = compilar(sfc.script.content, id => {
  if (id === '@/utils/rendimientosCalculos') return calculos
  if (id === '@/utils/embarqueRevision') return { prepararPayloadServidor: campos => campos }
  if (id === '@/utils/gananciasRendimientos') return { normalizarCargoTara: valor => valor }
  if (id === '@/utils/acomodarRendimientos') return { acomodarRendimientos, filasRefriAnterior }
  return {}
}).default

function abrirPantalla() {
  const ctx = Object.assign(pantalla.data(), pantalla.methods)
  ctx.$route = { params: { id: 'e1' } }
  ctx.$set = (objeto, clave, valor) => { objeto[clave] = valor }
  ctx.$nextTick = fn => fn && fn()
  ctx.guardados = []
  ctx.calcularGanancias = async () => {}
  ctx.actualizarOfflineRendimientos = async (pendiente, campos) => { ctx.guardados.push(campos) }
  ctx.embarqueData = {
    fecha: '2026-12-16',
    clientes: [{ nombre: 'Catarro', productos: [{ medida: '51/60', kilos: [250] }] }]
  }
  ctx.medidasUnicas = ['51/60']
  ctx.kilosCrudos = { '51/60': 10 }
  ctx.guardadoAutomaticoActivo = true
  ctx.leerDocumentosDelDia = async coleccion => (coleccion === 'sacadas' ? [{ salidas: [salida('51/60', 300)] }] : [])
  ctx.leerRefriAnterior = async () => []
  return ctx
}
// Sin conexión, persistirCamposRendimientos deja lo que guardaría en la copia local.
async function conNavegador(enLinea, fn) {
  const previo = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const nav = { onLine: enLinea }
  Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true })
  try { await fn(nav) } finally {
    if (previo) Object.defineProperty(globalThis, 'navigator', previo)
    else delete globalThis.navigator
  }
}

test('pantalla: acomodar llena y marca, pero ningún guardado sube los kilos hasta pulsar Guardar', () => conNavegador(true, async nav => {
  const ctx = abrirPantalla()
  await ctx.acomodarSegunSacadas()
  assert.equal(ctx.acomodoError, '')
  assert.equal(ctx.kilosCrudos['51/60'], 300)
  assert.equal(ctx.acomodo.marcadas['51/60'], true)
  assert.deepEqual(ctx.guardados, [])

  nav.onLine = false
  pantalla.watch.kilosCrudos.handler.call(ctx)
  await ctx.actualizarTotalGanancias()
  assert.deepEqual(ctx.guardados, [], 'ni los kilos ni el total de ganancia se guardan solos')
  // Otro guardado de la pantalla (p. ej. el rendimiento manual) pasa sin los kilos.
  await ctx.guardarCambiosEnTiempoReal()
  assert.equal('kilosCrudos' in ctx.guardados[0], false)
  assert.equal('medidaOculta' in ctx.guardados[0], true)

  await ctx.guardarAcomodo()
  assert.equal(ctx.acomodo, null)
  assert.deepEqual(ctx.guardados[1].kilosCrudos, { '51/60': 300 })
}))

test('pantalla: Deshacer regresa los kilos guardados, aun después de acomodar dos veces', () => conNavegador(true, async () => {
  const ctx = abrirPantalla()
  await ctx.acomodarSegunSacadas()
  ctx.kilosCrudos['51/60'] = 999
  await ctx.acomodarSegunSacadas()
  assert.deepEqual(ctx.acomodo.avisos.cambiosGrandes, [{ medida: '51/60', antes: 10, despues: 300 }])
  await ctx.deshacerAcomodo()
  assert.deepEqual(ctx.kilosCrudos, { '51/60': 10 })
  assert.equal(ctx.acomodo, null)
}))

test('pantalla: sin salidas ese día no cambia nada', () => conNavegador(true, async () => {
  const ctx = abrirPantalla()
  ctx.leerDocumentosDelDia = async () => []
  await ctx.acomodarSegunSacadas()
  assert.equal(ctx.kilosCrudos['51/60'], 10)
  assert.equal(ctx.acomodo, null)
  assert.match(ctx.acomodoError, /No hay salidas/)
}))

test('las plantillas compilan', () => {
  for (const file of [
    'src/views/Embarques/Rendimientos.vue',
    'src/views/Embarques/components/rendimientos/CapturaMedidaFila.vue',
    'src/views/Embarques/components/rendimientos/AvisosAcomodo.vue'
  ]) {
    assert.deepEqual(compiler.compile(compiler.parseComponent(leer(file)).template.content).errors, [], file)
  }
})
