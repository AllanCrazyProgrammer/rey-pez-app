// Ejecutar después de npm run build:web. Los archivos se sirven desde dist
// y se bloquean las conexiones externas, sin abrir una cuenta de Firebase.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { loadSource } = require('./helpers/embarques-source.cjs');
const { CLAVE_TEMA, TEMAS } = loadSource('src/stores/tema.js');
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

test('el movimiento del sistema y el ajuste propio controlan portada, miniatura y pulsación', async t => {
  const ctx = await iniciar(t);
  const p = await ctx.newPage();
  await p.setViewportSize({ width: 320, height: 568 });
  await p.goto(origen);
  const abrir = p.getByRole('button', { name: 'Configuración de temas' });
  const efectos = p.getByRole('switch', { name: 'Efectos visuales' });
  const dialogo = p.locator('#configuracion-tema');
  await abrir.click();
  assert.equal(await efectos.isDisabled(), true);
  assert.equal(await p.locator('.ambiente-tema, .pulso-tema').count(), 0);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.waitForSelector('.rp-portada .ambiente-default');
  const formas = { default: '.onda', manga: '.tinta', vaporwave: '.prisma' };
  for (const { id, nombre } of TEMAS) {
    await dialogo.getByRole('radio', { name: nombre }).check();
    await dialogo.locator('.ambiente-' + id).waitFor();
    assert.equal(await dialogo.evaluate(el => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth), true);
    assert.equal(await p.locator('.rp-portada .ambiente-' + id).evaluate(el =>
      getComputedStyle(el).pointerEvents === 'none' && el.getAnimations({ subtree: true }).length > 0), true);
    await p.keyboard.press('Escape');
    const marca = p.locator('.marca-puerto');
    if (id === 'vaporwave') await marca.press('Enter');
    else await marca.click();
    const pulso = p.locator('.pulso-' + id);
    await pulso.locator(formas[id]).first().waitFor({ state: 'attached' });
    const medida = await pulso.evaluate((el, selector) => {
      el.getAnimations({ subtree: true }).forEach(animacion => { animacion.currentTime = 120; });
      const forma = el.querySelector(selector).getBoundingClientRect();
      const enlace = document.querySelector('.marca-puerto').getBoundingClientRect();
      const dx = forma.x + forma.width / 2 - (enlace.x + enlace.width / 2);
      const dy = forma.y + forma.height / 2 - (enlace.y + enlace.height / 2);
      return { eventos: getComputedStyle(el).pointerEvents, desfase: Math.hypot(dx, dy) };
    }, formas[id]);
    assert.equal(medida.eventos, 'none');
    assert.ok(medida.desfase < 4, nombre);
    await pulso.waitFor({ state: 'detached' });
    await abrir.click();
  }
  await efectos.click();
  assert.equal(await p.locator('.ambiente-tema, .pulso-tema').count(), 0);
  await p.reload();
  await abrir.click();
  assert.equal(await efectos.getAttribute('aria-checked'), 'false');
  await efectos.click();
  await p.waitForSelector('.rp-portada .ambiente-vaporwave');
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.waitForSelector('.ambiente-tema', { state: 'detached' });
  assert.equal(await efectos.isDisabled(), true);
  assert.equal(await p.getByRole('switch', { name: 'Sonidos del embarque' }).isEnabled(), true);
});

test('la prueba de sonido usa Web Audio únicamente tras un gesto y se corta al cambiar, cerrar o silenciar', async t => {
  const ctx = await iniciar(t);
  const p = await ctx.newPage();
  await p.addInitScript(() => {
    // Observar las fuentes del navegador sin reemplazar la síntesis ni la reproducción.
    window.senales = [];
    window.AudioContext = class extends window.AudioContext {
      constructor(...args) { super(...args); window.contextoPrueba = this; }
      createGain() { window.salidaPrueba = super.createGain(); return window.salidaPrueba; }
      createBufferSource() {
        const fuente = super.createBufferSource();
        const detener = fuente.stop.bind(fuente);
        fuente.stop = (...args) => { fuente.detenida = true; detener(...args); };
        window.senales.push(fuente);
        return fuente;
      }
    };
  });
  await p.goto(origen);
  const abrir = p.getByRole('button', { name: 'Configuración de temas' });
  const probar = p.getByRole('button', { name: 'Probar sonido' });
  const detener = p.getByRole('button', { name: 'Detener' });
  const sonidos = p.getByRole('switch', { name: 'Sonidos del embarque' });
  const volumen = p.getByRole('slider', { name: 'Volumen del embarque' });
  await abrir.click();
  await volumen.press('ArrowLeft');
  assert.equal(await volumen.inputValue(), '65');
  assert.equal(await p.evaluate(() => Boolean(window.contextoPrueba)), false);

  const duraciones = [];
  for (const { nombre, sonido } of TEMAS) {
    await p.getByRole('radio', { name: nombre }).check();
    assert.equal(await p.locator('#detalle-sonidos').innerText(), sonido);
    await probar.click();
    await detener.waitFor();
    const datos = await p.evaluate(() => window.senales.slice(-8).map(f => f.buffer.duration));
    assert.equal(datos.length, 8);
    duraciones.push(datos);
    assert.ok(await p.evaluate(() => Math.abs(window.salidaPrueba.gain.value - 0.22 * 65 / 70) < 0.001));
    if (nombre === 'Predeterminado') await detener.click();
    if (nombre === 'Vaporwave') await sonidos.click();
  }
  for (let i = 0; i < 8; i++) assert.equal(new Set(duraciones.map(d => d[i])).size, 3);
  assert.ok(await p.evaluate(() => [7, 15, 23].every(i => window.senales[i].detenida)));
  assert.equal(await probar.isDisabled(), true);
  assert.equal(await volumen.isDisabled(), true);
  await p.reload();
  await abrir.click();
  assert.equal(await sonidos.getAttribute('aria-checked'), 'false');
  assert.equal(await volumen.inputValue(), '65');
  await sonidos.click();
  await probar.click();
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => window.senales.at(-1).detenida);
  await abrir.click();
  await probar.click();
  await detener.waitFor();
  await probar.waitFor();
  assert.equal(await p.evaluate(() => window.senales.at(-1).detenida), undefined);
});

test('sin Web Audio se avisa al probar y sigue siendo posible elegir tema', async t => {
  const ctx = await iniciar(t);
  const p = await ctx.newPage();
  await p.addInitScript(() => { window.AudioContext = window.webkitAudioContext = undefined; });
  await p.goto(origen);
  await p.getByRole('button', { name: 'Configuración de temas' }).click();
  await p.getByRole('button', { name: 'Probar sonido' }).click();
  await p.locator('#configuracion-tema [role=alert]').waitFor();
  await p.getByRole('radio', { name: 'Manga' }).check();
  await p.getByRole('button', { name: 'Listo' }).click();
  await verificarPortada(p, 'manga');
});
