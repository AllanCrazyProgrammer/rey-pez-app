// Isolated browser fixture using the real Vue components; Firebase is never loaded.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const babel = require('@babel/core');
const compiler = require('vue-template-compiler');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const out = process.env.PREVIEW_OUTPUT || '/tmp/reypez-hilos-preview';
fs.mkdirSync(out, { recursive: true });
const files = {
  '@/utils/barcosEntrada': 'src/utils/barcosEntrada.js',
  '@/utils/coloresHilo': 'src/utils/coloresHilo.js',
  '@/components/Barcos/SelectorColoresHilo.vue': 'src/components/Barcos/SelectorColoresHilo.vue',
  view: 'src/views/Barcos/EntradaProductoBarco.vue'
};
let css = '', modules = '';
for (const [name, file] of Object.entries(files)) {
  let source = fs.readFileSync(path.join(root, file), 'utf8'), template = '';
  if (file.endsWith('.vue')) {
    const parsed = compiler.parseComponent(source);
    source = parsed.script.content; template = parsed.template.content;
    css += parsed.styles.map(style => style.content).join('\n');
  }
  const code = babel.transformSync(source, { configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-modules-commonjs'] }).code;
  modules += 'factories[' + JSON.stringify(name) + '] = function(exports, require) {' + code + (template ? '\nexports.default.template = ' + JSON.stringify(template) + ';' : '') + '};\n';
}
const runtime = `
const records = new Map(); let adds = 0;
const factories = {}, cache = {
  '@/firebase': { db: {} },
  '@/utils/formatters': { formatNumber: (n, d = 2) => Number(n || 0).toLocaleString('es-MX', { minimumFractionDigits: d, maximumFractionDigits: d }) },
  '@/components/layout/BackButton.vue': { __esModule: true, default: { template: '<span></span>' } },
  '@/components/Bascula/BotonBascula.vue': { __esModule: true, default: { template: '<span></span>' } },
  '@/views/Embarques/components/BasculaPesoFlotante.vue': { __esModule: true, default: { template: '<span></span>' } },
  'firebase/firestore': {
    collection: () => 'test', doc: (db, col, id) => id, query() {}, where() {}, orderBy() {},
    async getDocs() { return { docs: [...records].map(([id, data]) => ({ id, data: () => JSON.parse(JSON.stringify(data)) })) }; },
    async addDoc(col, data) { const id = 'fixture-' + (++adds); records.set(id, JSON.parse(JSON.stringify(data))); return { id }; },
    async updateDoc(id, data) { records.set(id, JSON.parse(JSON.stringify(data))); }
  }
};
function require(name) { if (!cache[name]) { cache[name] = {}; factories[name](cache[name], require); } return cache[name]; }
${modules}
const Component = require('view').default; Component.mounted = function() { this.barcoSeleccionado = 'galileo'; this.nuevaDescarga(); this.medidaActiva.nombre = 'Pac ch'; this.medidaActiva.filas = [{ taras: 2, kilos: 30 }]; };
window.app = new Vue(Component).$mount('#app');
window.fixture = { records, get adds() { return adds; } };
`;
async function testDOM() {
  // No canvas is exercised; tolerate an unavailable optional native canvas binding.
  try { require('canvas'); } catch (_) {
    try { const id = require.resolve('canvas'); require.cache[id] = { id, filename: id, loaded: true, exports: {} }; } catch (_) { /* optional dependency absent */ }
  }
  const { JSDOM } = require('jsdom');
  const dom = new JSDOM('<html><body><div id="app"></div></body></html>', { runScripts: 'dangerously', url: 'https://fixture.invalid/' });
  const window = dom.window;
  window.eval(fs.readFileSync(path.join(root, 'node_modules/vue/dist/vue.js'), 'utf8'));
  window.eval(runtime);
  const tick = () => window.Vue.nextTick();
  await tick();
  const selector = () => window.document.querySelector('.selector-hilos');
  const button = () => selector().querySelector('.boton-color');
  const clickColor = name => [...selector().querySelectorAll('.opcion-hilo')].find(el => el.textContent.trim().startsWith(name)).click();
  const key = (el, code, keyCode) => el.dispatchEvent(new window.KeyboardEvent('keydown', { key: code, keyCode, bubbles: true }));
  assert.equal(selector().querySelectorAll('.colores-hilo').length, 0);
  assert.equal(button().textContent, 'Color');
  button().click(); await tick();
  assert.equal(button().getAttribute('aria-expanded'), 'true');
  assert.equal(window.document.activeElement.type, 'checkbox');
  clickColor('Rojo'); await tick();
  const checkbox = selector().querySelector('input'); checkbox.click(); await tick();
  clickColor('Azul'); await tick();
  assert.deepEqual(JSON.parse(JSON.stringify(window.app.medidaActiva.coloresHilo)), ['rojo', 'azul']);
  const top = window.document.querySelector('.medida-tab');
  assert.equal(top.title, 'Hilos: Rojo + Azul');
  assert.equal(top.getAttribute('aria-pressed'), 'true');
  assert(top.classList.contains('medida-tab-con-color'));
  assert.equal(top.querySelector('.medida-hilos-descripcion').textContent, 'Rojo + Azul');
  const previousData = JSON.stringify(window.app.prepararMedidasParaGuardar());
  window.app.form.medidas.push({ nombre: 'Pac gde', coloresHilo: ['amarillo'], filas: [{ taras: 1, kilos: 13 }] });
  window.app.form.medidas.push({ nombre: 'Legado', filas: [{ taras: 2, kilos: 26 }] });
  const beforeSummary = JSON.stringify(window.app.prepararMedidasParaGuardar());
  window.app.resumenActivo = true; await tick();
  const cells = [...window.document.querySelectorAll('.tabla-resumen tbody .medida-col')];
  assert.equal(cells.length, 3);
  assert.equal(cells[0].title, 'Hilos: Rojo + Azul');
  assert.equal(cells[0].querySelector('.medida-hilos-descripcion').textContent, 'Rojo + Azul');
  assert.equal(cells[1].title, 'Hilos: Amarillo');
  assert.equal(cells[1].style.background, 'rgb(254, 243, 176)');
  assert.equal(cells[2].title, 'Hilos: Sin color');
  assert.equal(cells[2].style.background, '');
  assert.equal(cells[2].querySelector('.medida-hilos-descripcion'), null);
  assert.equal(window.document.querySelector('.medida-tab').getAttribute('aria-pressed'), 'false');
  assert.equal(JSON.stringify(window.app.prepararMedidasParaGuardar()), beforeSummary);
  window.app.resumenActivo = false; window.app.form.medidas.splice(1); await tick();
  assert.equal(JSON.stringify(window.app.prepararMedidasParaGuardar()), previousData);
  button().click(); await tick();
  const reopenedCheckbox = selector().querySelector('input');
  key(reopenedCheckbox, 'Escape', 27); await tick();
  assert.equal(selector().querySelectorAll('.colores-hilo').length, 0);
  assert.equal(window.document.activeElement, button());
  key(button(), 'ArrowDown', 40); await tick();
  assert.equal(button().getAttribute('aria-expanded'), 'true');
  window.document.body.dispatchEvent(new window.Event('pointerdown', { bubbles: true })); await tick();
  assert.equal(button().getAttribute('aria-expanded'), 'false');
  button().click(); await tick();
  window.document.querySelector('.medida-input').focus(); await tick();
  assert.equal(button().getAttribute('aria-expanded'), 'false');
  button().click(); await tick(); clickColor('Sin color'); await tick();
  assert.equal(window.app.medidaActiva.coloresHilo.length, 0);
  assert.equal(window.document.querySelector('.medida-tab').title, 'Hilos: Sin color');
  assert(!window.document.querySelector('.medida-tab').classList.contains('medida-tab-con-color'));
  assert.equal(window.document.querySelector('.medida-tab .medida-hilos-descripcion'), null);
  selector().querySelector('.cerrar-hilos').click(); await tick();
  assert.equal(window.document.activeElement, button());
  window.app.$destroy(); dom.window.close();
  console.log('PASS: real Vue/DOM compact button, open/focus, two colors, Escape/ArrowDown, outside pointer/focus dismissal, clear, close/focus restore. Summary and top cards: dual/single/legacy/cleared colors, active indicator and unchanged data. No visual layout validation.');
}
(async () => {
  if (process.env.DOM_ONLY === '1') { await testDOM(); return; }
  const browser = await chromium.launch({ executablePath: process.env.PREVIEW_CHROME || '/usr/bin/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => route.abort());
  await page.setContent('<html lang="es"><meta name="viewport" content="width=device-width, initial-scale=1"><style>body{margin:0;font-family:Arial,sans-serif}*{box-sizing:border-box}' + css + '</style><div id="app"></div></html>');
  await page.addScriptTag({ content: fs.readFileSync(path.join(root, 'node_modules/vue/dist/vue.js'), 'utf8') });
  await page.addScriptTag({ content: runtime });
  const campos = page.locator('.tabla-medida tbody input');
  assert.deepEqual(await campos.evaluateAll(inputs => inputs.map(el => [el.type, el.inputMode])), [
    ['text', 'decimal'], ['text', 'decimal']
  ]);
  for (const separador of ['.', ',']) {
    await campos.nth(0).fill('');
    await campos.nth(0).pressSequentially('1' + separador + '5');
    await campos.nth(1).fill('');
    await campos.nth(1).pressSequentially('30' + separador + '25');
    await campos.nth(1).blur();
    assert.equal(await page.locator('.neto-cell').innerText(), '25.75');
    assert.deepEqual(await page.evaluate(() => app.prepararMedidasParaGuardar()[0].filas), [{ taras: 1.5, kilos: 30.25 }]);
  }
  const open = async () => { if (!(await page.locator('.colores-hilo').count())) await page.getByRole('button', { name: 'Color', exact: true }).click(); };
  await open();
  const color = name => page.getByRole('button', { name, exact: false }).filter({ has: page.locator('.muestra-hilo') });
  await color('Rojo').click();
  await page.locator('.medida-input').evaluate(el => Promise.all(el.getAnimations().map(anim => anim.finished)));
  assert.equal(await page.locator('.medida-input').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(254, 202, 202)');
  await page.getByLabel('Combinar dos colores').check(); await color('Azul').click();
  assert.match(await page.locator('.medida-input').evaluate(el => getComputedStyle(el).backgroundImage), /linear-gradient/);
  await page.locator('.medida-card').screenshot({ path: path.join(out, 'hilos-dos-colores-movil.png') });
  await page.evaluate(async () => { await Promise.all([app.guardarDescarga(), app.guardarDescarga()]); app.editarDescarga({ id: app.editandoId, ...fixture.records.get(app.editandoId) }); });
  assert.equal(await page.evaluate(() => fixture.adds), 1);
  assert.deepEqual(await campos.evaluateAll(inputs => inputs.map(el => el.value)), ['1.5', '30.25']);
  await open();
  assert(await page.getByLabel('Combinar dos colores').isChecked());
  assert.match(await page.locator('.estado-hilos').innerText(), /Rojo \+ Azul/);
  // Switching, adding, deleting and reopening preserve independent measure colors.
  await page.evaluate(() => { app.form.medidas.push({ nombre: 'Pac gde', coloresHilo: ['verde'], filas: [{ taras: 1, kilos: 10 }] }); app.seleccionarMedida(1); });
  await open();
  assert(!(await page.getByLabel('Combinar dos colores').isChecked()));
  await page.evaluate(() => app.seleccionarMedida(0));
  await open();
  assert(await page.getByLabel('Combinar dos colores').isChecked());
  page.on('dialog', dialog => dialog.accept());
  await page.evaluate(() => { app.eliminarMedida(0); });
  await open();
  assert(!(await page.getByLabel('Combinar dos colores').isChecked()));
  assert.match(await page.locator('.estado-hilos').innerText(), /Verde/);
  await page.getByRole('button', { name: 'Sin color', exact: true }).click();
  assert.equal(await page.locator('.medida-input').evaluate(el => el.style.background), '');
  await page.evaluate(async () => { await app.guardarDescarga(); app.editarDescarga({ id: app.editandoId, ...fixture.records.get(app.editandoId) }); });
  await open();
  assert.match(await page.locator('.estado-hilos').innerText(), /Sin color/);
  assert.equal(await page.evaluate(() => fixture.adds), 1);
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    assert(await page.locator('.colores-hilo').evaluate(el => el.scrollWidth <= el.clientWidth), 'Color selector overflow at ' + width);
  }
  await open();
  await color('Amarillo').click();
  await page.locator('.medida-card').screenshot({ path: path.join(out, 'hilos-un-color-escritorio.png') });
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.colores-hilo').count(), 0);
  assert(await page.getByRole('button', { name: 'Color', exact: true }).evaluate(el => el === document.activeElement));
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.locator('.colores-hilo').count(), 1);
  await page.locator('.medida-input').click();
  assert.equal(await page.locator('.colores-hilo').count(), 0);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log('PASS: decimal keyboard and dot/comma entry for Taras and Kilos, mobile/desktop UI, real Vue reactivity, dual/single/none, isolated save/reopen, repeat save, same-index delete, per-measure separation; no Firebase/network writes.');
})().catch(error => { console.error(error); process.exit(1); });
