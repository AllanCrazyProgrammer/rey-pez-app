const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync, existsSync } = require('node:fs')
const { chromium } = require('playwright')
const { parseComponent } = require('vue-template-compiler')
const { transformSync } = require('@babel/core')

test('asocia una medida personalizada antes de pedirla y oculta el resumen al imprimir', async t => {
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
    let actualizar
    const referencia = (_, nombre) => nombre
    const firestore = {
      doc: referencia, collection: referencia,
      getDocs: async () => ({ docs: [] }),
      onSnapshot(nombre, opciones, callback) {
        const metadata = { fromCache: false }
        if (nombre === 'configuracion') {
          actualizar = data => callback({ metadata, data: () => data })
          actualizar({})
        } else {
          const entradas = [{ producto: 'Pac', proveedor: 'A', kilos: 38 }, { producto: 'Otro', proveedor: 'B', kilos: 12 }]
          callback({ metadata, docs: [{ data: () => ({ entradas }) }] })
        }
        return () => {}
      },
      deleteField: () => null,
      setDoc: async (_, data) => actualizar({ medidas: Object.fromEntries(Object.entries(data.medidas).filter(([, v]) => v)) })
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
  await page.getByRole('button', { name: 'Asociar medidas' }).click()
  const modal = page.getByRole('dialog')
  await modal.waitFor()
  const proveedor = modal.getByLabel('Proveedor')
  const medida = modal.getByLabel('Medida en existencias')
  assert.ok(await medida.isDisabled())
  await proveedor.selectOption('B')
  assert.deepEqual((await medida.locator('option').allTextContents()).map(texto => texto.trim()), ['Elige una medida', 'Otro · 12 kg'])
  await medida.selectOption({ index: 1 })
  await proveedor.selectOption('A')
  assert.equal(await medida.inputValue(), '')
  await medida.selectOption({ index: 1 })
  await modal.locator('select').last().selectOption({ label: 'Otra medida…' })
  await page.locator('input').fill('Especial')
  assert.ok(await modal.evaluate(el => el.scrollWidth <= el.clientWidth))
  await page.getByText('Guardar asociación').click()
  await modal.waitFor({ state: 'hidden' })
  await page.evaluate(() => {
    window.pedido.totales = { especial: { kilos: 38 } }
    window.pedido.columnas = ['Especial']
  })
  await page.getByText('Alcanza justo').waitFor()
  await page.evaluate(() => { window.pedido.totales.especial.kilos = 57 })
  await page.getByText('Faltan 19 kg').waitFor()
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  await page.getByText('Asociar medidas', { exact: true }).first().click()
  await proveedor.selectOption('A')
  await medida.selectOption({ index: 1 })
  assert.equal(await modal.locator('select').last().inputValue(), 'Especial')
  await page.evaluate(() => { window.pedido.columnas = ['Especial', 'Med']; window.pedido.totales = { especial: { kilos: 57 }, med: { kilos: 0 } } })
  await modal.locator('select').last().selectOption('Med')
  await modal.getByText('Guardar asociación').click()
  await page.getByText('Sin asociación').waitFor()
  await page.getByRole('button', { name: 'Asociar medidas' }).click()
  await proveedor.selectOption('A')
  await medida.selectOption({ index: 1 })
  assert.equal(await modal.locator('select').last().inputValue(), 'Med')
  await modal.getByText('Quitar asociación').click()
  await modal.waitFor({ state: 'hidden' })
  await page.getByText('Sin asociación').waitFor()
  await page.emulateMedia({ media: 'print' })
  assert.equal(await page.locator('.surtido').isVisible(), false)
})
