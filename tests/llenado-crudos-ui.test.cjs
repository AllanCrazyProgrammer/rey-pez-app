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
      data: { bloqueado, otrosItems, pedidoCam: 3, items: [{ id: 'a', talla: 'Med', taras: '2-19' }],
        hiloMed: 'Rojo', hiloCam: '', falla: false, guardados: 0, actualizaciones: [],
        columnas: { extra: 'Extra c/c' } },
      computed: {
        clientes() {
          const grupos = [{ id: 'barco', items: this.items }];
          const pedido = { Med: { taras: 2 }, 'Cam s/c': { taras: this.pedidoCam } };
          const clientes = { 3: { id: '3', nombre: 'Otilio', grupos, resumen: resumenCrudosCliente(grupos, pedido) } };
          if (this.otrosItems.length) {
            const otrosGrupos = [{ id: 'otros', items: this.otrosItems }];
            clientes[2] = { id: '2', nombre: 'Catarro', grupos: otrosGrupos, resumen: resumenCrudosCliente(otrosGrupos) };
          }
          return clientes;
        }
      },
      render(h) {
        return h(Hoja, {
          ref: 'tabla',
          props: {
            clientes: this.clientes, embarqueBloqueado: this.bloqueado, columnasAdicionales: this.columnas,
            fechaEmbarque: '2026-12-20',
            origenesHilos: new Map([['3', new Map([
              ['med c/c', [{ taras: 2, hilo: this.hiloMed }]],
              ['cam s/c', [{ taras: this.pedidoCam, hilo: this.hiloCam }]]
            ])]]),
            guardarHilos: async edicion => {
              if (this.falla) throw new Error('Sin conexión');
              this.guardados++;
              for (const medida of edicion.medidas) {
                if (medida.clave === 'med c/c') this.hiloMed = medida.hilo.trim();
                else if (medida.clave === 'cam s/c') this.hiloCam = medida.hilo.trim();
                else throw new Error('Una captura manual no se guarda en el pedido');
              }
            }
          },
          on: {
            'agregar-columna': talla => this.$set(this.columnas, JSON.stringify(talla.toLowerCase()), talla),
            'agregar-crudo-item': (id, indice, talla, pedido, campos) => this.items.push({ id: 'b', talla, ...campos }),
            'update:crudos': id => this.actualizaciones.push(id)
          }
        });
      }
    });
    window.hojaPrueba = datos;
    datos.$refs.tabla.abrir('3');
  }, { fuentes, template: sfc.template.content, bloqueado, otrosItems });
}

async function abrirHoja(t, bloqueado = false, otrosItems = [], hasTouch = false) {
  const executablePath = process.env.CHROME_PATH || ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync);
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const pagina = await browser.newPage({ hasTouch, viewport: { width: 320, height: 568 } });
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
  assert.equal(await pagina.getByText('Contar taras', { exact: true }).count(), 0);
  assert.equal(await celda.locator('button').count(), 0);
  assert.equal(await celda.locator('.faltante').innerText(), 'Faltan 3');
});

test('cuenta de cinco en cinco por medida y cliente, retoma el avance y completa solo las restantes', async t => {
  const pagina = await abrirHoja(t, false, [
    { id: 'c', talla: 'Cam s/c', taras: '1-12', pedidoReferencia: { taras: 6 } }
  ], true);
  await pagina.evaluate(() => { window.hojaPrueba.pedidoCam = 13; });
  const abrir = pagina.getByRole('button', { name: 'Contar taras', exact: true });
  const contador = pagina.getByRole('dialog', { name: 'Contar taras de crudo' });
  const medida = contador.getByLabel('Medida');
  const cliente = contador.getByLabel('Cliente');
  const boton = name => contador.getByRole('button', { name, exact: true });
  const leer = () => pagina.evaluate(() => window.hojaPrueba.items.map(i => i.taras));
  await abrir.tap();
  assert.ok(await cliente.isDisabled());
  await medida.selectOption('cam s/c');
  await cliente.selectOption('3');
  assert.ok(await contador.evaluate(el => el.scrollWidth <= el.clientWidth));
  await boton('+5').tap();
  assert.deepEqual(await leer(), ['2-19', '5-19']);
  await cliente.selectOption('2');
  assert.match(await contador.innerText(), /1 \/ 6/);
  await cliente.selectOption('3');
  await boton('+5').tap();
  await boton('−1').tap();
  assert.deepEqual(await leer(), ['2-19', '9-19']);
  await boton('Cerrar contador').tap();
  await abrir.tap();
  await medida.selectOption('cam s/c');
  await cliente.selectOption('3');
  await boton('+1').tap();
  await boton('+3').tap();
  assert.deepEqual(await leer(), ['2-19', '13-19']);
  assert.match(await contador.innerText(), /Pedido completo/);
  assert.ok(await boton('+5').isDisabled());
  assert.ok(await boton('+1').isDisabled());
  await medida.selectOption('med c/c');
  assert.equal(await contador.locator('.pasos').count(), 0);
  await boton('Cerrar contador').tap();
  assert.equal(await pagina.locator('tr[data-cliente="3"] td[data-talla="cam s/c"]').getAttribute('class'), 'completa');
});

test('captura numérica táctil con separador para teclados sin guion', async t => {
  const pagina = await abrirHoja(t, false, [], true);
  const campo = pagina.locator('td[data-talla="cam s/c"] .taras-celda');
  assert.equal(await campo.getAttribute('inputmode'), 'numeric');
  await campo.tap();
  await campo.fill('3');
  await pagina.getByRole('button', { name: '−19' }).tap();
  assert.equal(await campo.inputValue(), '3-19');
  await campo.fill('50');
  await campo.selectText();
  const guion = pagina.getByRole('button', { name: 'Insertar guion' });
  // Simular el teclado abierto y el desplazamiento de Safari.
  await pagina.evaluate(() => {
    Object.defineProperties(window.visualViewport, { height: { value: 300 }, offsetTop: { value: 75 } });
    window.visualViewport.dispatchEvent(new Event('resize'));
  });
  const caja = await guion.boundingBox();
  assert.ok(caja.y + caja.height <= 375 && caja.y > 300);
  await guion.tap();
  await pagina.keyboard.type('19');
  assert.equal(await campo.inputValue(), '50-19');
  await campo.blur();
  assert.equal(await guion.count(), 0);
});

test('mantener pulsado un cliente abre sus hilos una vez, tocar selecciona y deslizar no abre', async t => {
  const pagina = await abrirHoja(t, false, [{ id: 'otro', talla: 'Med', taras: '1-19' }], true);
  const nombre = pagina.locator('tr[data-cliente="3"] .nombre');
  const otro = pagina.locator('tr[data-cliente="2"] .nombre');
  const modal = pagina.getByRole('dialog', { name: 'Hilos de Otilio', exact: true });
  await otro.tap();
  assert.equal(await otro.getAttribute('aria-pressed'), 'true');
  assert.equal(await pagina.locator('.hilos-crudos').count(), 0);
  const sesion = await pagina.context().newCDPSession(pagina);
  const caja = await nombre.boundingBox();
  const inicio = { x: caja.x + caja.width / 2, y: caja.y + caja.height / 2 };
  const toque = (type, ...touchPoints) => sesion.send('Input.dispatchTouchEvent', { type, touchPoints });
  await toque('touchStart', inicio);
  await toque('touchMove', { ...inicio, x: inicio.x - 28 });
  await pagina.waitForTimeout(600);
  await toque('touchEnd');
  assert.equal(await pagina.locator('.hilos-crudos').count(), 0);
  await toque('touchStart', inicio);
  await modal.waitFor({ state: 'visible' });
  await toque('touchEnd');
  assert.equal(await modal.locator('input').count(), 2);
  assert.equal(await modal.getByLabel('Hilo de Med c/c').inputValue(), 'Rojo');
  assert.ok(await modal.evaluate(el => el.scrollWidth <= el.clientWidth));
  await modal.getByLabel('Hilo de Cam s/c').fill('Azul');
  await modal.getByRole('button', { name: 'Guardar hilos' }).tap();
  await modal.waitFor({ state: 'hidden' });
  assert.equal(await otro.getAttribute('aria-pressed'), 'true');
  assert.deepEqual(await pagina.evaluate(() => [hojaPrueba.guardados, hojaPrueba.hiloMed, hojaPrueba.hiloCam]), [1, 'Rojo', 'Azul']);
  await nombre.tap();
  assert.equal(await nombre.getAttribute('aria-pressed'), 'true');
  assert.equal(await pagina.locator('.hilos-crudos').count(), 0);
});

test('clic derecho y teclado editan hilos, conservan el borrador si falla y respetan el bloqueo', async t => {
  const pagina = await abrirHoja(t);
  await pagina.setViewportSize({ width: 1200, height: 800 });
  const nombre = pagina.locator('.nombre');
  const modal = pagina.locator('.hilos-crudos');
  await nombre.click({ button: 'right' });
  await modal.getByLabel('Hilo de Med c/c').fill('Verde');
  await pagina.keyboard.press('Escape');
  await modal.waitFor({ state: 'hidden' });
  await nombre.press('Shift+F10');
  assert.equal(await modal.getByLabel('Hilo de Med c/c').inputValue(), 'Rojo');
  await pagina.evaluate(() => { hojaPrueba.falla = true; });
  await modal.getByLabel('Hilo de Med c/c').fill('Blanco');
  await modal.getByText('Guardar hilos').click();
  await modal.getByRole('alert').waitFor();
  assert.equal(await modal.getByLabel('Hilo de Med c/c').inputValue(), 'Blanco');
  await modal.getByText('Cancelar').click();
  await pagina.evaluate(() => { hojaPrueba.bloqueado = true; });
  await nombre.click({ button: 'right' });
  assert.equal(await modal.count(), 0);
  assert.equal(await pagina.evaluate(() => hojaPrueba.guardados), 0);
});

test('una talla agregada con + admite hilo para el cliente que capturó taras, sin crear un pedido', async t => {
  const pagina = await abrirHoja(t, false, [{ id: 'c', talla: 'Gde', taras: '3-19' }]);
  await pagina.setViewportSize({ width: 1280, height: 760 });
  await pagina.getByRole('button', { name: 'Agregar columna' }).click();
  await pagina.getByLabel('Otra talla').fill('Med c/c venta');
  await pagina.getByRole('button', { name: 'Agregar talla personalizada' }).click();
  const fila = pagina.locator('tr[data-cliente="3"]');
  const campo = fila.locator('td[data-talla="med c/c venta"] .taras-celda');
  await campo.fill('17-19');
  await campo.blur();
  const nombre = fila.locator('.nombre');
  const modal = pagina.locator('.hilos-crudos');
  const color = modal.getByLabel('Hilo de Med c/c venta', { exact: true });
  await nombre.click({ button: 'right' });
  assert.equal(await modal.locator('input').count(), 3);
  assert.match(await modal.innerText(), /17 taras/);
  await color.fill(' Azul marino ');
  await modal.getByText('Guardar hilos').click();
  await modal.waitFor({ state: 'hidden' });
  assert.deepEqual(await pagina.evaluate(() => [hojaPrueba.guardados, hojaPrueba.actualizaciones,
    hojaPrueba.items[1].hiloCrudo, hojaPrueba.hiloMed]), [0, ['3'], 'Azul marino', 'Rojo']);
  await pagina.locator('tr[data-cliente="2"] .nombre').click({ button: 'right' });
  assert.equal(await color.count(), 0);
  await modal.getByText('Cancelar').click();
  await nombre.click({ button: 'right' });
  assert.equal(await color.inputValue(), 'Azul marino');
  await color.fill('');
  await modal.getByLabel('Hilo de Med c/c', { exact: true }).fill('Verde');
  await modal.getByText('Guardar hilos').click();
  await modal.waitFor({ state: 'hidden' });
  assert.equal(await campo.inputValue(), '17-19');
  assert.deepEqual(await pagina.evaluate(() => [hojaPrueba.guardados, hojaPrueba.hiloMed, 'hiloCrudo' in hojaPrueba.items[1]]),
    [1, 'Verde', false]);
});

test('una medida manual de varios barcos se edita una sola vez y respeta cambios simultáneos', async t => {
  const pagina = await abrirHoja(t, false, [
    { id: 'n', talla: 'Venta', taras: '10-19', barco: 'Norte', precio: 110 },
    { id: 's', talla: 'Venta', taras: '6-19', sobrante: '1-8', barco: 'Sur', precio: 115 }
  ], true);
  const nombre = pagina.locator('tr[data-cliente="2"] .nombre');
  const modal = pagina.locator('.hilos-crudos');
  await nombre.click({ button: 'right' });
  assert.equal(await modal.locator('input').count(), 1);
  assert.match(await modal.innerText(), /17 taras/);
  await modal.getByLabel('Hilo de Venta').fill('Negro');
  await modal.getByText('Guardar hilos').tap();
  await modal.waitFor({ state: 'hidden' });
  assert.deepEqual(await pagina.evaluate(() => hojaPrueba.clientes[2].grupos[0].items.map(
    ({ barco, taras, precio, hiloCrudo }) => [barco, taras, precio, hiloCrudo])),
    [['Norte', '10-19', 110, 'Negro'], ['Sur', '6-19', 115, 'Negro']]);
  await nombre.click({ button: 'right' });
  await modal.getByLabel('Hilo de Venta').fill('Rojo');
  await pagina.evaluate(() => { hojaPrueba.clientes[2].grupos[0].items[0].hiloCrudo = 'Azul'; });
  await modal.getByText('Guardar hilos').tap();
  await modal.getByRole('alert').waitFor();
  assert.equal(await pagina.evaluate(() => hojaPrueba.clientes[2].grupos[0].items[0].hiloCrudo), 'Azul');
});

test('el contador respeta otros pesos, sobrantes y el barco seleccionado', async t => {
  const pagina = await abrirHoja(t);
  await pagina.evaluate(() => {
    window.hojaPrueba.pedidoCam = 14;
    window.hojaPrueba.items.push(
      { id: 'b1', talla: 'Cam s/c', barco: 'Norte', taras: '1-12' },
      { id: 'b2', talla: 'Cam s/c', barco: 'Sur', taras: '2-19', sobrante: '1-8' },
      { id: 'b3', talla: 'Cam s/c', barco: 'Mar', taras: '5-19' }
    );
  });
  await pagina.getByRole('button', { name: 'Contar taras', exact: true }).click();
  const contador = pagina.getByRole('dialog', { name: 'Contar taras de crudo' });
  await contador.getByLabel('Medida').selectOption('cam s/c');
  await contador.getByLabel('Cliente').selectOption('3');
  const sumar = contador.getByRole('button', { name: '+5' });
  assert.ok(await sumar.isDisabled());
  await contador.getByLabel('Barco para el conteo').selectOption('b2');
  await sumar.click();
  assert.match(await contador.innerText(), /Pedido completo/);
  assert.deepEqual(await pagina.evaluate(() => window.hojaPrueba.items.slice(1).map(i => [i.taras, i.sobrante || ''])),
    [['1-12', ''], ['7-19', '1-8'], ['5-19', '']]);
});
