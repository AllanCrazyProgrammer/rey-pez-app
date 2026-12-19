const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync, existsSync } = require('node:fs')
const { chromium } = require('playwright')
const { parseComponent } = require('vue-template-compiler')
const { transformSync } = require('@babel/core')

test('asocia desde cada fila solo productos con existencias y oculta el resumen al imprimir', async t => {
  const leer = ruta => readFileSync(__dirname + '/../src/' + ruta, 'utf8')
  const sfc = parseComponent(leer('components/Existencias/DisponibilidadCrudos.vue'))
  const script = transformSync(sfc.script.content, {
    babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs']
  }).code
  const executablePath = process.env.CHROME_PATH || ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync)
  const browser = await chromium.launch({ executablePath })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } })
  page.setDefaultTimeout(5000)
  await page.setContent('<div id="app"></div>')
  await page.addScriptTag({ path: require.resolve('vue/dist/vue.js') })
  await page.addStyleTag({ content: sfc.styles[0].content })
  await page.evaluate(({ script, template, calculos, lotes }) => {
    const guardadas = {}
    let actualizar
    const referencia = (_, nombre) => nombre
    const firestore = {
      doc: referencia, collection: referencia,
      onSnapshot(nombre, opciones, callback) {
        const metadata = { fromCache: false }
        if (nombre === 'configuracion') {
          actualizar = data => callback({ metadata, data: () => data })
          actualizar({})
        } else {
          const entradas = [{ producto: 'Pac', proveedor: 'A', kilos: 38 }, { producto: 'Otro', proveedor: 'B', kilos: 12 }]
          entradas.push({ producto: 'Agotado', proveedor: 'A', kilos: 10 }, { producto: 'Sin stock', proveedor: 'C', kilos: 0 })
          const salidas = [{ producto: 'Agotado', proveedor: 'A', kilos: 10 }]
          window.actualizarStock = lista => callback({ metadata, docs: [{ data: () => ({ entradas: lista, salidas }) }] })
          window.actualizarStock(entradas)
        }
        return () => {}
      },
      deleteField: () => null,
      setDoc: async (_, data, opciones) => {
        if (!opciones.merge) throw new Error('Se perderían las asociaciones anteriores')
        for (const [id, valor] of Object.entries(data.medidas)) {
          if (valor) guardadas[id] = valor
          else delete guardadas[id]
        }
        actualizar({ medidas: { ...guardadas } })
      }
    }
    function cargar(ruta) {
      if (ruta === 'firebase/firestore') return firestore
      if (ruta === '@/firebase') return {}
      if (ruta.endsWith('medidasPedidoCrudo')) return { formatearMedidaPedidoCrudo: x => x }
      const module = { exports: {} }
      const fuente = ruta === 'vista' ? script : ruta.endsWith('Vista') ? lotes : calculos
      new Function('require', 'module', 'exports', fuente)(cargar, module, module.exports)
      return module.exports
    }
    const Componente = window.Vue.extend({ ...cargar('vista').default, template })
    window.pedido = new window.Vue({
      el: '#app', data: { columnas: [], totales: {} },
      render(h) { return h(Componente, { props: { columnas: this.columnas, totales: this.totales } }) }
    })
  }, { script, template: sfc.template.content, calculos: leer('utils/disponibilidadCrudos.js'), lotes: leer('utils/existenciasCrudosVista.js') })
  await page.evaluate(() => {
    window.pedido.columnas = ['Especial', 'Med']
    window.pedido.totales = { especial: { kilos: 38 }, med: { kilos: 57 } }
  })
  const abrir = nombre => page.getByRole('button', { name: 'Asociar ' + nombre, exact: true }).click()
  const modal = page.getByRole('dialog')
  const proveedor = modal.getByLabel('Proveedor')
  const medida = modal.getByLabel('Medida en existencias')
  const opciones = async campo => (await campo.locator('option').allTextContents()).map(t => t.trim())
  await abrir('Especial')
  await modal.getByText('Asociar Especial').waitFor()
  assert.equal(await modal.locator('select').count(), 2)
  assert.ok(await medida.isDisabled())
  assert.deepEqual(await opciones(proveedor), ['Elige un proveedor', 'A', 'B'])
  await proveedor.selectOption('B')
  assert.deepEqual(await opciones(medida), ['Elige una medida', 'Otro · 12 kg'])
  await medida.selectOption({ index: 1 })
  await proveedor.selectOption('A')
  assert.equal(await medida.inputValue(), '')
  assert.deepEqual(await opciones(medida), ['Elige una medida', 'Pac · 38 kg'])
  await medida.selectOption({ index: 1 })
  assert.ok(await modal.evaluate(el => el.scrollWidth <= el.clientWidth))
  await modal.getByText('Guardar asociación').click()
  await page.getByText('Alcanza justo').waitFor()
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  await abrir('Med')
  await proveedor.selectOption('A')
  await medida.selectOption({ index: 1 })
  await modal.getByText(/pasará de Especial a Med/).waitFor()
  await modal.getByText('Guardar asociación').click()
  await page.getByText('Faltan 19 kg').waitFor()
  const otra = page.getByRole('button', { name: 'Asociar otra a Med', exact: true })
  await otra.click()
  await modal.getByText('Pac', { exact: true }).waitFor()
  assert.deepEqual(await opciones(proveedor), ['Elige un proveedor', 'B'])
  await proveedor.selectOption('B')
  await medida.selectOption({ index: 1 })
  await modal.getByText('Guardar asociación').click()
  await page.getByText('Disponible 50 kg').waitFor()
  await page.getByText('Faltan 7 kg').waitFor()
  await otra.click()
  assert.equal(await modal.getByRole('button', { name: /^Quitar/ }).count(), 2)
  assert.equal(await modal.locator('select').count(), 0)
  await modal.getByRole('button', { name: 'Quitar Otro de B' }).click()
  await page.getByText('Disponible 38 kg').waitFor()
  await otra.click()
  await modal.getByRole('button', { name: 'Quitar Pac de A' }).click()
  await modal.waitFor({ state: 'hidden' })
  assert.equal(await page.getByText('Sin asociación').count(), 2)
  await abrir('Especial')
  await proveedor.selectOption('A')
  await medida.selectOption({ index: 1 })
  await page.evaluate(() => window.actualizarStock([]))
  await modal.getByText('No hay medidas con existencias disponibles.').waitFor()
  assert.equal(await modal.locator('select').count(), 0)
  await modal.getByText('Cancelar').click()
  await page.emulateMedia({ media: 'print' })
  assert.equal(await page.locator('.surtido').isVisible(), false)
})
