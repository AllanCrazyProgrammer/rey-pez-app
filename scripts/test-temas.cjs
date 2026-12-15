// Ejecutar después de npm run build:web. Los archivos se sirven desde dist
// y se bloquean las conexiones externas, sin abrir una cuenta de Firebase.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { loadSource } = require('./helpers/embarques-source.cjs');
const { CLAVE_TEMA } = loadSource('src/stores/tema.js');
const { CLIENTE_COLORS, tintaCliente } = loadSource('src/constants/coloresClientes.js');
const origen = 'http://localhost';
const dist = path.resolve(__dirname, '../dist');

async function iniciar(t) {
  const executablePath = process.env.CHROME_PATH || ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(existsSync);
  const browser = await chromium.launch({ executablePath });
  t.after(() => browser.close());
  const ctx = await browser.newContext({ serviceWorkers: 'block', reducedMotion: 'reduce' });
  ctx.setDefaultTimeout(15000);
  await ctx.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origen) return route.abort();
    const archivo = route.request().resourceType() === 'document' ? 'index.html' : url.pathname;
    return route.fulfill({ path: path.join(dist, archivo) });
  });
  await ctx.routeWebSocket('**/*', socket => socket.close());
  return ctx;
}

async function verificarPortada(pagina, tema) {
  await pagina.waitForSelector('html[data-tema="' + tema + '"] .rp-portada');
  const arte = await pagina.locator('.rp-portada').evaluate(async el => {
    const fondo = getComputedStyle(el, '::before').backgroundImage;
    const imagen = new Image();
    imagen.src = fondo.match(/url\("([^"]+)"\)/)[1];
    await imagen.decode();
    return imagen.src;
  });
  assert.ok(arte.includes('/' + tema + '.'), arte);
}

test('el selector aplica, sincroniza y restaura el tema sin perder el foco', async t => {
  const ctx = await iniciar(t);
  const pagina = await ctx.newPage();
  await pagina.setViewportSize({ width: 320, height: 568 });
  await pagina.goto(origen);
  const boton = pagina.getByRole('button', { name: 'Configuración de temas' });
  const dialogo = pagina.getByRole('dialog', { name: 'Tema de la aplicación' });
  await boton.click();
  assert.equal(await dialogo.getByRole('radio', { checked: true }).inputValue(), 'default');
  assert.equal(await dialogo.evaluate(el => el.scrollWidth <= el.clientWidth), true);
  await pagina.keyboard.press('ArrowRight');
  await pagina.keyboard.press('Escape');
  assert.equal(await boton.evaluate(el => document.activeElement === el), true);
  assert.equal(await pagina.evaluate(clave => localStorage.getItem(clave), CLAVE_TEMA), 'manga');
  await pagina.reload();
  await verificarPortada(pagina, 'manga');

  const otra = await ctx.newPage();
  await otra.goto(origen);
  await otra.getByRole('button', { name: 'Configuración de temas' }).click();
  await otra.getByRole('radio', { name: 'Vaporwave' }).check();
  await otra.getByRole('button', { name: 'Listo' }).click();
  await verificarPortada(pagina, 'vaporwave');
  await boton.click();
  await dialogo.getByRole('radio', { name: 'Predeterminado' }).check();
  await dialogo.getByRole('button', { name: 'Cerrar configuración' }).click();
  await otra.waitForSelector('html:not([data-tema]) .rp-portada h1 svg');
  assert.equal(await pagina.evaluate(clave => localStorage.getItem(clave), CLAVE_TEMA), null);
});

test('los tres temas conservan el fondo y la tinta de cada cliente, incluso los personalizados', async t => {
  const ctx = await iniciar(t);
  const pagina = await ctx.newPage();
  await pagina.goto(origen);
  const colores = [...new Set(Object.values(CLIENTE_COLORS)), '#1a2148', '#f1dba5'];
  const rgb = hex => 'rgb(' + hex.slice(1).match(/../g).map(n => parseInt(n, 16)).join(', ') + ')';
  const fichas = colores.map(fondo => ({ fondo, tinta: tintaCliente(fondo) }));
  await pagina.waitForSelector('.rp-portada');
  await pagina.evaluate(fichas => {
    const hoja = document.createElement('div');
    hoja.className = 'rp-hoja';
    document.querySelector('.content-wrapper').append(hoja);
    for (const { fondo, tinta } of fichas) {
      const boton = document.createElement('button');
      boton.className = 'rp-cliente tab-button active';
      boton.style.setProperty('--cliente-color', fondo);
      boton.style.setProperty('--cliente-tinta', tinta);
      hoja.append(boton);
    }
  }, fichas);
  for (const nombre of ['Manga', 'Vaporwave', 'Predeterminado']) {
    await pagina.getByRole('button', { name: 'Configuración de temas' }).click();
    await pagina.getByRole('radio', { name: nombre }).check();
    await pagina.keyboard.press('Escape');
    const resultado = await pagina.locator('.rp-hoja .rp-cliente').evaluateAll(elementos =>
      elementos.map(el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]));
    assert.deepEqual(resultado, fichas.map(({ fondo, tinta }) => [rgb(fondo), rgb(tinta)]), nombre);
  }
});

test('una preferencia inválida o sin permiso de escritura permite seguir cambiando el tema', async t => {
  const ctx = await iniciar(t);
  const pagina = await ctx.newPage();
  await pagina.addInitScript(clave => {
    localStorage.setItem(clave, 'desconocido');
    const guardar = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === clave) throw new DOMException('Almacenamiento lleno', 'QuotaExceededError');
      guardar.call(this, key, value);
    };
  }, CLAVE_TEMA);
  await pagina.goto(origen);
  await pagina.waitForSelector('html:not([data-tema]) .rp-portada h1 svg');
  await pagina.getByRole('button', { name: 'Configuración de temas' }).click();
  await pagina.getByRole('radio', { name: 'Manga' }).check();
  assert.equal(await pagina.locator('html').getAttribute('data-tema'), 'manga');
  assert.match(await pagina.locator('#configuracion-tema [role=status]').innerText(), /esta sesión/);
});
