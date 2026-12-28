const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const { chromium } = require('playwright');
const { parseComponent } = require('vue-template-compiler');
const { transformSync } = require('@babel/core');

const leer = ruta => readFileSync(__dirname + '/../src/' + ruta, 'utf8');
const compilar = codigo => transformSync(codigo, {
  babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs']
}).code;

async function abrirRevision(t) {
  const executablePath = process.env.CHROME_PATH || ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync);
  const navegador = await chromium.launch({ executablePath });
  t.after(() => navegador.close());
  const pagina = await navegador.newPage({ viewport: { width: 320, height: 568 }, offline: true });
  pagina.setDefaultTimeout(5000);
  const sfc = parseComponent(leer('views/Embarques/components/RevisionPedido.vue'));
  const fuentes = {
    revision: compilar(sfc.script.content),
    revisionPedidoEmbarque: compilar(leer('utils/revisionPedidoEmbarque.js')),
    formatters: compilar(leer('utils/formatters.js'))
  };
  await pagina.setContent('<main id="prueba"></main>');
  await pagina.addStyleTag({ content: '*{box-sizing:border-box}' + sfc.styles[0].content });
  await pagina.addScriptTag({ path: require.resolve('vue/dist/vue.js') });
  await pagina.evaluate(({ fuentes, template }) => {
    // Las filas llegan ya calculadas desde el editor. Aislar la vista de los datos remotos.
    function cargar(ruta) {
      const id = ruta.split('/').pop();
      if (id === 'dateUtils') return { normalizarFechaISO: valor => valor };
      const exports = {};
      if (fuentes[id]) new Function('require', 'exports', fuentes[id])(cargar, exports);
      return exports;
    }
    const { Vue } = window;
    Vue.directive('color-cliente', () => {});
    const Revision = Vue.extend({ ...cargar('revision').default, template });
    const cliente = { id: 'a', nombre: 'Norte' };
    const base = { clase: 'limpio', unidad: 'kg', clave: '51/60', medida: '51/60', pedido: 100, cliente };
    const filas = [
      { ...base, productoId: 'x', cargado: 80, diferencia: -20, estado: 'falta' },
      { ...base, clase: 'crudo', medida: 'Med c/c', clave: 'med c/c', pedido: 6, cargado: 4,
        unidad: 'taras', diferencia: -2, estado: 'falta' },
      { ...base, cliente: { id: 'b', nombre: 'Sur' }, cargado: 120, diferencia: 20, estado: 'exceso' }
    ];
    window.prueba = new Vue({
      el: '#prueba', data: { filas, abierto: true, confirmado: false, destino: null },
      render(h) {
        if (!this.abierto) return h('main');
        return h(Revision, {
          props: { filas: this.filas, fecha: '2026-12-28', camion: 2, confirmado: this.confirmado },
          on: { cerrar: () => { this.abierto = false; }, localizar: fila => { this.destino = fila.clave; } }
        });
      }
    });
  }, { fuentes, template: sfc.template.content });
  return pagina;
}

test('en móvil se copia solo la selección, se puede localizar una talla y se oculta una copia desactualizada', async t => {
  const pagina = await abrirRevision(t);
  const modal = pagina.getByRole('dialog', { name: 'Revisar pedido' });
  await modal.getByText(/Datos locales/).waitFor();
  assert.ok(await modal.evaluate(el => el.scrollWidth <= el.clientWidth));
  assert.equal(await modal.locator('.renglon').count(), 2);
  await modal.getByLabel('Filtrar por cliente').selectOption('a');
  await modal.getByText('Copiar faltantes').click();
  // En un documento sin contexto seguro no está disponible navigator.clipboard.
  const manual = modal.locator('textarea');
  const texto = await manual.inputValue();
  assert.match(texto, /Faltantes · 28\/12\/2026 · Camión 2/);
  assert.match(texto, /Datos locales sin confirmar/);
  assert.match(texto, /Limpio 20 kg · Crudo 2 taras/);
  assert.doesNotMatch(texto, /Sur/);
  assert.ok(await manual.evaluate(el => el === document.activeElement && el.selectionEnd === el.value.length));
  await pagina.evaluate(() => { window.prueba.confirmado = true; });
  assert.equal(await manual.count(), 0);
  await modal.getByRole('button', { name: /De más/ }).click();
  await modal.getByText('Sin excedentes en esta lista.').waitFor();
  assert.equal(await modal.locator('.copiar').count(), 0);
  await modal.getByRole('button', { name: /Todas/ }).click();
  assert.equal(await modal.locator('.total').count(), 0);
  await modal.getByText('Med c/c').click();
  await modal.waitFor({ state: 'hidden' });
  assert.equal(await pagina.evaluate(() => window.prueba.destino), 'med c/c');
});

test('si solo hay excedentes se muestran al abrir y Escape cierra sin seleccionar', async t => {
  const pagina = await abrirRevision(t);
  await pagina.keyboard.press('Escape');
  await pagina.getByRole('dialog').waitFor({ state: 'hidden' });
  await pagina.evaluate(() => {
    window.prueba.filas = window.prueba.filas.slice(-1);
    window.prueba.abierto = true;
  });
  await pagina.getByText('20 kg de más').waitFor();
  assert.equal(await pagina.getByRole('button', { name: /De más 1/ }).getAttribute('aria-pressed'), 'true');
  assert.equal(await pagina.evaluate(() => window.prueba.destino), null);
});

test('una baja remota no amplía la lista seleccionada a otros clientes', async t => {
  const pagina = await abrirRevision(t);
  const selector = pagina.getByLabel('Filtrar por cliente');
  await selector.selectOption('a');
  await pagina.getByRole('button', { name: /Todas/ }).click();
  await pagina.evaluate(() => { window.prueba.filas = window.prueba.filas.slice(-1); });
  await pagina.getByText(/Este cliente ya no tiene medidas/).waitFor();
  assert.equal(await pagina.locator('.copiar').count(), 0);
  assert.equal(await pagina.locator('.renglon').count(), 0);
  await selector.selectOption('');
  assert.equal(await pagina.locator('.renglon').count(), 1);
});
