// Ejecutar después de npm run build:web. Los archivos se sirven desde dist
// y se bloquean las conexiones externas, sin abrir una cuenta de Firebase.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { loadSource } = require('./helpers/embarques-source.cjs');
const { CLAVE_TEMA, MODO_MINIMALISTA, TEMAS } = loadSource('src/stores/tema.js');
const { CLIENTE_COLORS, tintaCliente } = loadSource('src/constants/coloresClientes.js');
const { contraste } = loadSource('src/views/Embarques/temaEmbarque.js');
const origen = 'http://localhost';
const dist = path.resolve(__dirname, '../dist');
const hex = rgb => '#' + rgb.match(/\d+/g).map(c => Number(c).toString(16).padStart(2, '0')).join('');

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

test('todos los temas conservan el fondo y la tinta de cada cliente, incluso los personalizados', async t => {
  const ctx = await iniciar(t);
  const pagina = await ctx.newPage();
  await pagina.goto(origen);
  const colores = [...new Set(Object.values(CLIENTE_COLORS)), '#1a2148', '#f1dba5', '#000000', '#ffffff', '#767676'];
  const rgb = hex => 'rgb(' + hex.slice(1).match(/../g).map(n => parseInt(n, 16)).join(', ') + ')';
  const fichas = colores.map(fondo => ({ fondo, tinta: tintaCliente(fondo) }));
  for (const { fondo, tinta } of fichas) assert.ok(contraste(fondo, tinta) >= 4.5, fondo);
  await pagina.waitForSelector('.rp-portada');
  await pagina.evaluate(fichas => {
    const hoja = document.createElement('div');
    hoja.className = 'rp-hoja';
    document.querySelector('.content-wrapper').append(hoja);
    for (const { fondo, tinta } of fichas) {
      for (const [tag, clase] of [['button', 'tab-button active'], ['h4', 'cliente-header'], ['select', '']]) {
        const ficha = document.createElement(tag);
        ficha.className = 'rp-cliente ' + clase;
        ficha.style.setProperty('--cliente-color', fondo);
        ficha.style.setProperty('--cliente-tinta', tinta);
        hoja.append(ficha);
      }
    }
  }, fichas);
  for (const { nombre, oscuro } of [...TEMAS, { nombre: 'Minimalista', oscuro: true }]) {
    await pagina.getByRole('button', { name: 'Configuración de temas' }).click();
    await pagina.getByRole('radio', { name: nombre }).check();
    if (oscuro) await pagina.getByRole('radio', { name: 'Oscuro' }).check();
    await pagina.keyboard.press('Escape');
    const resultado = await pagina.locator('.rp-hoja .rp-cliente').evaluateAll(elementos =>
      elementos.map(el => [getComputedStyle(el).backgroundColor, getComputedStyle(el).color]));
    assert.deepEqual(resultado, fichas.flatMap(({ fondo, tinta }) => Array(3).fill([rgb(fondo), rgb(tinta)])), nombre);
  }
});

test('Minimalista recuerda la apariencia por dispositivo, sincroniza pestañas y la limita a ese tema', async t => {
  const ctx = await iniciar(t);
  const p = await ctx.newPage();
  const otra = await ctx.newPage();
  await p.setViewportSize({ width: 320, height: 568 });
  await p.goto(origen);
  await otra.goto(origen);
  const abrir = p.getByRole('button', { name: 'Configuración de temas' });
  const claro = p.getByRole('radio', { name: 'Claro' });
  const oscuro = p.getByRole('radio', { name: 'Oscuro' });
  const tema = p.getByRole('radio', { name: 'Minimalista' });
  await abrir.click();
  assert.equal(await oscuro.count(), 0);
  await tema.check();
  assert.ok(await claro.isChecked());
  await claro.press('ArrowRight');
  assert.ok(await oscuro.isChecked());
  await otra.waitForSelector('html[data-tema="minimalista"][data-modo="oscuro"]');
  assert.ok(await p.locator('#configuracion-tema').evaluate(el => el.scrollHeight <= el.clientHeight));
  await p.reload();
  await p.waitForSelector('html[data-modo="oscuro"] .rp-portada');
  await abrir.click();
  assert.ok(await oscuro.isChecked());
  await p.getByRole('radio', { name: 'Manga' }).check();
  assert.equal(await claro.count(), 0);
  await otra.waitForSelector('html[data-tema="manga"]:not([data-modo])');
  await tema.check();
  assert.ok(await oscuro.isChecked());
  await claro.check();
  await otra.waitForSelector('html[data-modo="claro"]');
  await p.reload();
  await abrir.click();
  assert.ok(await claro.isChecked());
});

for (const modo of ['claro', 'oscuro']) {
  test('Minimalista ' + modo + ' conserva el contraste y la legibilidad al navegar y recargar',
    t => comprobarMinimalista(t, modo));
}

async function comprobarMinimalista(t, modo) {
  const ctx = await iniciar(t);
  const pagina = await ctx.newPage();
  await pagina.setViewportSize({ width: 320, height: 568 });
  await pagina.goto(origen);
  const fondoAlImprimir = async () => {
    await pagina.emulateMedia({ media: 'print' });
    const fondo = await pagina.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--rp-fondo'));
    await pagina.emulateMedia({ media: 'screen' });
    return fondo;
  };
  await pagina.waitForSelector('.rp-portada h1');
  const original = await fondoAlImprimir();
  await pagina.getByRole('button', { name: 'Configuración de temas' }).click();
  await pagina.getByRole('radio', { name: 'Minimalista' }).check();
  await pagina.locator('input[name="modo-minimalista"][value="' + modo + '"]').check();
  for (const tamano of [20, 32]) {
    const legible = await pagina.evaluate(px => {
      document.documentElement.style.fontSize = px + 'px';
      const panel = document.querySelector('#configuracion-tema');
      const nombres = [...panel.querySelectorAll('.nombre')];
      const opciones = [...nombres, ...panel.querySelectorAll('.modos span')];
      return panel.scrollWidth <= panel.clientWidth &&
        opciones.every(el => el.scrollWidth <= el.clientWidth && el.offsetHeight > 0) &&
        new Set(nombres.map(el => el.getBoundingClientRect().top)).size === nombres.length;
    }, tamano);
    assert.ok(legible, 'Nombres completos en una columna con letra de ' + tamano + ' px');
  }
  await pagina.evaluate(() => document.documentElement.style.removeProperty('font-size'));
  await pagina.getByRole('button', { name: 'Listo' }).click();
  await pagina.reload();
  await pagina.waitForSelector('html[data-tema="minimalista"] .rp-portada h1');
  const paleta = await pagina.evaluate(() => {
    const valores = getComputedStyle(document.documentElement);
    return Object.fromEntries(['fondo', 'panel', 'alto', 'texto', 'suave', 'principal', 'sobre-principal']
      .map(k => [k, valores.getPropertyValue('--rp-' + k).trim()]));
  });
  for (const color of Object.values(paleta)) assert.match(color, /^#([0-9a-f]{1,2})\1\1$/i);
  assert.equal(contraste(paleta.fondo, '#fff') > contraste(paleta.fondo, '#000'), modo === 'oscuro');
  for (const fondo of ['fondo', 'panel', 'alto']) {
    for (const texto of ['texto', 'suave']) assert.ok(contraste(paleta[fondo], paleta[texto]) >= 7, fondo + '/' + texto);
  }
  assert.ok(contraste(paleta.principal, paleta['sobre-principal']) >= 7);
  assert.equal(await fondoAlImprimir(), original);
  assert.equal(await pagina.locator('.rp-portada h1').evaluate(el => getComputedStyle(el).textShadow), 'none');
  assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await pagina.goto(origen + '/login');
  const campo = pagina.locator('.login-box input').first();
  await campo.waitFor();
  const estilos = await campo.evaluate(el => {
    const estilo = getComputedStyle(el);
    return [estilo.colorScheme, parseFloat(estilo.fontSize), estilo.color, estilo.backgroundColor, getComputedStyle(el, '::placeholder').color];
  });
  const [esquema, tamano, texto, fondo, sugerencia] = estilos;
  assert.equal(esquema, modo === 'oscuro' ? 'dark' : 'light');
  assert.ok(tamano >= 16);
  assert.ok(contraste(hex(texto), hex(fondo)) >= 7);
  assert.ok(contraste(hex(sugerencia), hex(fondo)) >= 4.5);
}

for (const modo of ['claro', 'oscuro']) {
  test('Minimalista ' + modo + ' distingue el pedido y el reporte de taras con colores y marcas',
    t => comprobarEstados(t, modo));
}

async function comprobarEstados(t, modo) {
  const ctx = await iniciar(t);
  const pagina = await ctx.newPage();
  await pagina.addInitScript(([clave, claveModo, modo]) => {
    localStorage.setItem(clave, 'minimalista');
    localStorage.setItem(claveModo, modo);
  }, [CLAVE_TEMA, MODO_MINIMALISTA, modo]);
  await pagina.goto(origen);
  await pagina.waitForSelector('html[data-tema="minimalista"] .rp-portada');
  // Probar los estilos globales sin abrir una sesión ni crear un embarque.
  const estados = await pagina.evaluate(() => {
    const grupo = document.createElement('div');
    grupo.className = 'cliente-grupo';
    grupo.innerHTML = `
      <button class="medida-movil-chip medida-incompleto"><small class="medida-estado">Faltan 3 taras</small></button>
      <button class="medida-movil-chip medida-falta-reportar"><small class="medida-estado">Falta reportar</small></button>
      <button class="medida-movil-chip medida-pendiente"><small class="medida-estado">Pendiente</small></button>
      <button class="medida-movil-chip medida-cubierta"><small class="medida-estado">✓ Reportado</small></button>
      <div class="pedido-referencia pedido-cumple">Pedido 100 kg</div>
      <div class="pedido-referencia pedido-falta">Pedido 130 kg</div>
      <div class="producto taras-reportadas"><div class="total-taras-reporte coincide">Reportadas 4</div></div>
      <div class="producto taras-no-reportadas"><div class="total-taras-reporte no-coincide">Reportadas 2</div></div>
      <div class="producto"><div class="input-group"><input aria-invalid="true"></div></div>`;
    document.querySelector('#app').append(grupo);
    return [...grupo.children].map(el => {
      const estilo = getComputedStyle(el.querySelector('.medida-estado, .total-taras-reporte, input') || el);
      const caja = getComputedStyle(el);
      const fondo = estilo.backgroundColor === 'rgba(0, 0, 0, 0)' ? caja.backgroundColor : estilo.backgroundColor;
      return { texto: estilo.color, fondo, borde: caja.borderStyle };
    });
  });
  for (const { texto, fondo } of estados) assert.ok(contraste(hex(texto), hex(fondo)) >= 7);
  const [parcial, sinReporte, pendiente, completa, cumple, falta, reportadas, sinReportar, invalida] = estados;
  assert.equal(new Set([parcial.fondo, sinReporte.fondo, pendiente.fondo, completa.fondo]).size, 4);
  const canales = estado => estado.texto.match(/\d+/g).map(Number);
  const [r, g, b] = canales(pendiente);
  assert.ok(r > g && r > b);
  const [r2, g2, b2] = canales(completa);
  assert.ok(g2 > r2 && g2 > b2);
  assert.equal(parcial.borde, 'dashed');
  assert.notEqual(cumple.borde, falta.borde);
  assert.equal(reportadas.fondo, completa.fondo);
  assert.equal(sinReportar.fondo, pendiente.fondo);
  assert.equal(invalida.fondo, pendiente.fondo);
}

test('una preferencia inválida o sin permiso de escritura permite seguir cambiando el tema', async t => {
  const ctx = await iniciar(t);
  const pagina = await ctx.newPage();
  await pagina.addInitScript(claves => {
    claves.forEach(clave => localStorage.setItem(clave, 'desconocido'));
    const guardar = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (claves.includes(key)) throw new DOMException('Almacenamiento lleno', 'QuotaExceededError');
      guardar.call(this, key, value);
    };
  }, [CLAVE_TEMA, MODO_MINIMALISTA]);
  await pagina.goto(origen);
  await pagina.waitForSelector('html:not([data-tema]) .rp-portada h1 svg');
  await pagina.getByRole('button', { name: 'Configuración de temas' }).click();
  await pagina.getByRole('radio', { name: 'Manga' }).check();
  assert.equal(await pagina.locator('html').getAttribute('data-tema'), 'manga');
  await pagina.getByRole('radio', { name: 'Minimalista' }).check();
  assert.ok(await pagina.getByRole('radio', { name: 'Claro' }).isChecked());
  await pagina.getByRole('radio', { name: 'Oscuro' }).check();
  assert.equal(await pagina.locator('html').getAttribute('data-modo'), 'oscuro');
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
  const formas = { default: '.onda', manga: '.tinta', vaporwave: '.prisma', minimalista: '.anillo' };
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
  await p.waitForSelector('.rp-portada .ambiente-' + TEMAS.at(-1).id);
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
    if (nombre === TEMAS.at(-1).nombre) await sonidos.click();
  }
  for (let i = 0; i < 8; i++) assert.equal(new Set(duraciones.map(d => d[i])).size, TEMAS.length);
  const finales = await p.evaluate(() => window.senales.filter((_, i) => i % 8 === 7).map(f => f.detenida));
  assert.deepEqual(finales, TEMAS.map(() => true));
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
