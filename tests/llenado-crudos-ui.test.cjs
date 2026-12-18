// El campo de captura cubre la celda completa. Su fondo debe dejar ver el
// avance y los faltantes, incluso si el tema personaliza todos los inputs.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, existsSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { parseComponent } = require('vue-template-compiler');
const { transformSync } = require('@babel/core');

const leer = nombre => readFileSync(path.join(__dirname, '../src', nombre), 'utf8');
const sfc = parseComponent(leer('views/Embarques/components/LlenadoCrudos.vue'));
const estilos = ['puerto', 'temas', 'temas-embarques', 'minimalista-embarques', 'tema-minimalista']
  .map(nombre => leer('styles/' + nombre + '.css').replace(/^@import .*$/gm, '')).join('\n');
const compilar = codigo => transformSync(codigo, {
  babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs']
}).code;

// Montar la hoja y sus cálculos sin cargar Firebase, precios ni colaboración.
async function montar(pagina, bloqueado, otrosItems) {
  const modulos = ['embarqueCrudos', 'medidasPedidoCrudo', 'preciosHistoricos', 'embarquePedidoEstado',
    'embarqueTotales', 'embarquePesadas', 'progresoEmbarque'];
  const fuentes = Object.fromEntries(modulos.map(id => [id, compilar(leer('utils/' + id + '.js'))]));
  fuentes.hoja = compilar(sfc.script.content);
  await pagina.setContent('<div id="app"><main class="nuevo-embarque-container"><div id="hoja"></div></main></div>');
  await pagina.addStyleTag({ content: '*{box-sizing:border-box}' + estilos + sfc.styles[0].content });
  await pagina.addScriptTag({ path: require.resolve('vue/dist/vue.js') });
  await pagina.evaluate(({ fuentes, template, bloqueado, otrosItems }) => {
    function cargar(ruta) {
      const id = ruta.split('/').pop();
      if (id === 'CrudoItem.vue') return { render: h => h() };
      if (id === 'campoColaborativo' || id === 'dateUtils') return {};
      const exports = {};
      new Function('require', 'exports', fuentes[id])(cargar, exports);
      return exports;
    }
    const { Vue } = window;
    const { resumenCrudosCliente } = cargar('embarqueCrudos');
    const Hoja = Vue.extend({ ...cargar('hoja').default, template });
    Vue.directive('color-cliente', () => {});
    const datos = new Vue({
      el: '#hoja',
      data: { bloqueado, items: [{ id: 'a', talla: 'Med', taras: '2-19' }] },
      computed: {
        clientes() {
          const grupos = [{ id: 'barco', items: this.items }];
          const pedido = { Med: { taras: 2 }, 'Cam s/c': { taras: 3 } };
          const clientes = { 3: { id: '3', nombre: 'Otilio', grupos, resumen: resumenCrudosCliente(grupos, pedido) } };
          if (otrosItems.length) {
            const otrosGrupos = [{ id: 'otros', items: otrosItems }];
            clientes[2] = { id: '2', nombre: 'Catarro', grupos: otrosGrupos, resumen: resumenCrudosCliente(otrosGrupos) };
          }
          return clientes;
        }
      },
      render(h) {
        return h(Hoja, {
          ref: 'tabla',
          props: { clientes: this.clientes, embarqueBloqueado: this.bloqueado, columnasAdicionales: { extra: 'Extra c/c' } },
          on: { 'agregar-crudo-item': (id, indice, talla, pedido, campos) => this.items.push({ id: 'b', talla, ...campos }) }
        });
      }
    });
    datos.$refs.tabla.abrir('3');
  }, { fuentes, template: sfc.template.content, bloqueado, otrosItems });
}

async function abrirHoja(t, bloqueado = false, otrosItems = []) {
  const executablePath = process.env.CHROME_PATH || ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync);
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const pagina = await browser.newPage({ viewport: { width: 320, height: 568 } });
  pagina.setDefaultTimeout(5000);
  await pagina.route('**/*', ruta => ruta.abort());
  await montar(pagina, bloqueado, otrosItems);
  return pagina;
}

test('Barco sugiere por prefijo en la misma columna y solo completa al aceptar', async t => {
  const pagina = await abrirHoja(t, false, [
    { id: 'c', talla: 'Med c/c', barco: 'Mar del Norte' },
    { id: 'd', talla: 'Cam s/c', barco: 'Mar Azul' },
    { id: 'e', talla: 'Cam s/c', barco: 'María Guadalupe' }
  ]);
  await pagina.setViewportSize({ width: 1200, height: 800 });
  const celda = pagina.locator('tr[data-cliente="3"] td[data-talla="cam s/c"]');
  await celda.locator('.taras-celda').click({ button: 'right' });
  const campo = celda.locator('.barco-celda');
  const sugerencia = celda.locator('.sugerencia-barco');
  assert.equal(await sugerencia.count(), 0);
  await campo.pressSequentially('mar');
  assert.equal(await sugerencia.locator('span').innerText(), 'Mar Azul');
  assert.equal(await sugerencia.locator('kbd').innerText(), 'Tab');
  await campo.pressSequentially('i');
  assert.equal(await sugerencia.locator('span').innerText(), 'María Guadalupe');
  assert.equal(await campo.inputValue(), 'mari');
  await campo.press('Tab');
  assert.equal(await campo.inputValue(), 'María Guadalupe');
  assert.ok(await campo.evaluate(el => el === document.activeElement));
  assert.equal(await sugerencia.count(), 0);
  await campo.press('Enter');
  assert.equal(await celda.locator('.nombre-barco').innerText(), 'María Guadalupe');
  assert.equal(await celda.locator('.taras-celda').count(), 1);
  assert.match(await celda.innerText(), /Faltan 3/);

  await celda.locator('.taras-celda').click({ button: 'right' });
  for (const texto of ['   ', 'azul', 'mar azul', 'mar d']) {
    await campo.fill(texto);
    assert.equal(await sugerencia.count(), 0, texto);
  }
  await campo.press('Tab');
  assert.ok(await campo.evaluate(el => el !== document.activeElement));
  assert.equal(await campo.inputValue(), 'mar d');
  await campo.fill('mar');
  await campo.press('Shift+Tab');
  assert.ok(await campo.evaluate(el => el !== document.activeElement));
  assert.equal(await campo.inputValue(), 'mar');
  assert.equal(await sugerencia.count(), 0);
  await campo.fill('mar a');
  await sugerencia.click();
  assert.equal(await campo.inputValue(), 'Mar Azul');
});

test('Llenar crudos muestra, localiza y actualiza lo pendiente en ambos modos de Minimalista', async t => {
  const pagina = await abrirHoja(t);
  const celda = pagina.locator('td[data-talla="cam s/c"]');
  const campo = celda.locator('.taras-celda');
  const estado = pagina.locator('.resumen .estado-pedido');
  for (const modo of ['claro', 'oscuro']) {
    await pagina.evaluate(modo => {
      document.documentElement.dataset.tema = 'minimalista';
      document.documentElement.dataset.modo = modo;
    }, modo);
    assert.match(await celda.innerText(), /Faltan 3/);
    const transparente = await campo.evaluate(el => [
      getComputedStyle(el).backgroundColor, getComputedStyle(el).color, getComputedStyle(el, '::placeholder').color
    ].every(color => color === 'rgba(0, 0, 0, 0)'));
    assert.ok(transparente, modo + ' debe dejar ver el pedido debajo del campo');
    await estado.click();
    const lista = pagina.getByRole('dialog', { name: 'Taras por llenar' });
    assert.equal(await lista.locator('.lista-pendientes button').count(), 1);
    await lista.getByRole('button', { name: /Otilio Cam s\/c Faltan 3/ }).click();
    assert.ok(await campo.evaluate(el => el === document.activeElement));
    await campo.pressSequentially('2-19');
    assert.equal(await celda.getAttribute('class'), 'parcial');
    assert.match(await campo.getAttribute('aria-label'), /Falta 1/);
    assert.match(await estado.innerText(), /Falta 1 tara/);
    await campo.fill('3-19');
    assert.equal(await celda.getAttribute('class'), 'completa');
    assert.match(await estado.innerText(), /Taras completas/);
    await campo.fill('');
    await campo.press('Escape');
    assert.equal(await celda.getAttribute('class'), 'pendiente');
    assert.match(await estado.innerText(), /Faltan 3 taras/);
  }
});

test('un embarque protegido permite localizar lo que falta sin taparlo ni habilitar la captura', async t => {
  const pagina = await abrirHoja(t, true);
  await pagina.evaluate(() => {
    document.documentElement.dataset.tema = 'minimalista';
    document.documentElement.dataset.modo = 'oscuro';
    document.documentElement.style.fontSize = '32px';
  });
  await pagina.getByRole('button', { name: 'Faltan 3 taras' }).click();
  const lista = pagina.getByRole('dialog', { name: 'Taras por llenar' });
  assert.ok(await lista.evaluate(el => el.scrollWidth <= el.clientWidth));
  const opcion = lista.getByRole('button', { name: /Otilio Cam s\/c Faltan 3/ });
  const lineas = await opcion.locator('span').evaluateAll(datos => datos.map(el => {
    const rango = document.createRange();
    rango.selectNodeContents(el);
    return rango.getClientRects().length;
  }));
  assert.deepEqual(lineas, [1, 1]);
  await opcion.click();
  const celda = pagina.locator('td[data-talla="cam s/c"]');
  assert.ok(await celda.evaluate(el => el === document.activeElement));
  assert.equal(await pagina.locator('.taras-celda').count(), 0);
  assert.equal(await celda.locator('button').count(), 0);
  assert.equal(await celda.locator('.faltante').innerText(), 'Faltan 3');
});
