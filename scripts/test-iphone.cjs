// WebKit con las dimensiones del iPhone 16. Usar solo el build de emuladores
// indicado en docs/APP_IPHONE.md. Nunca intenta iniciar sesión en producción.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { webkit, devices } = require('playwright');

const dist = path.resolve(process.argv[2] || 'out/iphone-qa');
const leer = nombre => fs.readFileSync(path.join(dist, nombre), 'utf8');
const enlace = 'https://reypezapp-1ced2.web.app/iphone';
const iphone = { ...devices['iPhone 16'], locale: 'es-MX', reducedMotion: 'reduce' };
const vertical = { width: 393, height: 852 };
const horizontal = { width: 852, height: 393 };
const tipos = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript', '.mjs': 'application/javascript',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };

function servir(req, res) {
  let archivo = path.resolve(dist, '.' + new URL(req.url, 'http://127.0.0.1').pathname);
  if (!archivo.startsWith(dist + path.sep) || !fs.existsSync(archivo) || !fs.statSync(archivo).isFile()) {
    archivo = path.join(dist, 'index.html');
  }
  res.writeHead(200, { 'Content-Type': tipos[path.extname(archivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(archivo).pipe(res);
}

async function probar() {
  const codigo = fs.readdirSync(path.join(dist, 'js')).filter(a => a.endsWith('.js')).map(a => leer('js/' + a)).join('');
  for (const marca of ['demo-reypez', '127.0.0.1:9399', '127.0.0.1:8385', '127.0.0.1:9300']) {
    assert.ok(codigo.includes(marca), 'La prueba exige un build de emuladores. Falta ' + marca);
  }
  const usuario = 'iphone-' + Date.now();
  const clave = 'solo-en-emulador';
  const alta = await fetch('http://127.0.0.1:9399/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: usuario + '@reypez.app', password: clave })
  });
  assert.ok(alta.ok, 'Hace falta el emulador de Auth');
  const browser = await webkit.launch();
  const server = http.createServer(servir);
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    const manifest = JSON.parse(leer('manifest.webmanifest'));
    assert.equal(manifest.name, 'Rey Pez');
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.scope, '/');
    assert.equal(manifest.start_url, '/login');
    for (const [nombre, medida] of [['apple-touch-icon.png', 180], ['icon-192.png', 192], ['icon-512.png', 512]]) {
      const png = fs.readFileSync(path.join(dist, nombre));
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [medida, medida]);
      assert.ok(leer('service-worker.js').includes('/' + nombre));
    }

    const safari = await browser.newPage({ ...iphone, serviceWorkers: 'block' });
    await safari.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async texto => { window.copia = texto; } }
    }));
    await safari.goto(base + '/iphone?ejemplo=privado');
    await safari.getByRole('heading', { name: 'Instalar en iPhone' }).waitFor();
    assert.equal(await safari.getAttribute('[rel=apple-touch-icon]', 'href'), '/apple-touch-icon.png');
    assert.match(await safari.getAttribute('meta[name=viewport]', 'content'), /viewport-fit=cover/);
    assert.equal(await safari.locator('.codigo').isVisible(), false);
    assert.equal(await safari.locator('.barra-puerto, .resumen-inicio').count(), 0);
    await safari.getByRole('button', { name: 'Copiar enlace' }).tap();
    assert.equal(await safari.evaluate(() => window.copia), enlace);
    await safari.locator('summary').tap();
    assert.ok(await safari.locator('details p').isVisible());
    await safari.getByRole('link', { name: 'Entrar en la web' }).tap();
    await safari.locator('.login-box .instalar').waitFor();
    await safari.close();
    const escritorio = await browser.newPage({ serviceWorkers: 'block' });
    await escritorio.goto(base + '/iphone');
    await escritorio.locator('.codigo img').waitFor();
    assert.ok(await escritorio.locator('.codigo img').evaluate(async img => { await img.decode(); return img.naturalWidth > 0; }));
    await escritorio.close();
    console.log('OK · Safari, QR de escritorio, íconos y enlace sin parámetros');

    const app = await browser.newPage({ ...iphone, viewport: vertical });
    await app.addInitScript(() => {
      Object.defineProperty(navigator, 'standalone', { value: true });
      Object.defineProperty(navigator, 'share', { value: async info => { window.compartido = info; } });
      if (!sessionStorage.getItem('iniciada')) {
        sessionStorage.setItem('iniciada', '1');
        localStorage.setItem('user', JSON.stringify({ username: 'anterior', userId: 'local', firebase: true }));
      }
    });
    await app.goto(base + '/embarques');
    await app.locator('.login-box').waitFor();
    assert.equal(await app.locator('.barra-puerto, .instalar, .lista-embarques').count(), 0);
    await app.setViewportSize(horizontal);
    assert.ok(await app.locator('.login-button').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight - 21));
    await app.fill('#username', usuario);
    await app.fill('#password', 'incorrecta');
    await app.tap('.ver-clave');
    assert.equal(await app.getAttribute('#password', 'type'), 'text');
    await app.tap('.login-button');
    await app.locator('.error-message').waitFor();
    assert.equal(await app.getAttribute('#password', 'type'), 'password');
    await app.fill('#password', clave);
    await app.tap('.login-button');
    await app.locator('.resumen-inicio').waitFor();
    assert.equal(new URL(app.url()).pathname, '/');
    console.log('OK · Sesión local inválida, rechazo de contraseña y acceso con Firebase');

    for (const vista of [horizontal, vertical]) {
      await app.setViewportSize(vista);
      await app.evaluate(() => {
        const raiz = document.documentElement.style;
        const vertical = innerWidth < innerHeight;
        raiz.setProperty('--iphone-arriba', vertical ? '59px' : '0px');
        raiz.setProperty('--iphone-abajo', vertical ? '34px' : '21px');
        for (const lado of ['izquierda', 'derecha']) raiz.setProperty('--iphone-' + lado, vertical ? '0px' : '59px');
      });
      await app.tap('.mobile-toggle');
      await app.locator('.mobile-open').waitFor();
      assert.ok(await app.locator('a[href="/mi-cuenta"]').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight - 21));
      await app.tap('.mobile-open a[href="/procesos/pedidos"]');
      await app.locator('#filtro-pedido-tipo').waitFor();
      assert.ok(await app.locator('#filtro-pedido-tipo').evaluate(el => el.offsetHeight >= 44));
      assert.ok(await app.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await app.tap('.marca-puerto');
      await app.locator('.resumen-inicio').waitFor();
    }
    console.log('OK · Menús y controles en 393 × 852 y 852 × 393');

    await app.waitForFunction(() => !!navigator.serviceWorker.controller);
    // Se desconecta el servidor web para verificar la caché de WebKit sin
    // desactivar al propio service worker. Los emuladores siguen disponibles.
    server.close();
    server.closeAllConnections();
    await app.goto(base + manifest.start_url);
    await app.locator('.resumen-inicio').waitFor();
    await app.tap('a[href="/menu-rapido"]');
    await app.locator('.menu-rapido').waitFor();
    await app.tap('.mobile-toggle');
    await app.tap('a[href="/mi-cuenta"]');
    await app.locator('.enlace button').tap();
    const compartido = await app.evaluate(() => window.compartido);
    assert.equal(compartido.url, enlace);
    assert.ok(!JSON.stringify(compartido).includes(usuario));
    console.log('OK · Reapertura sin servidor web, Menú rápido y compartir sin credenciales');

    app.on('dialog', dialog => dialog.accept());
    const clavePesada = 'reypez.pesadas.pending.2026-01-01:prueba';
    await app.evaluate(k => localStorage.setItem(k, JSON.stringify({ fields: {}, order: 1 })), clavePesada);
    await app.tap('.rp-peligro');
    await app.getByText(/pesadas pendientes/).waitFor();
    await app.evaluate(k => localStorage.removeItem(k), clavePesada);
    await app.tap('.rp-peligro');
    await app.locator('.login-box').waitFor();
    await app.goBack();
    await app.locator('.login-box').waitFor();
    assert.equal(await app.evaluate(() => localStorage.getItem('user')), null);
    assert.equal(await app.locator('.resumen-inicio, .menu-rapido, .cuenta-app').count(), 0);
    console.log('OK · Protección de cambios pendientes y cierre de sesión incluso al volver atrás');
  } finally {
    await browser.close();
    if (server.listening) server.close();
  }
}
probar().catch(error => { console.error(error); process.exitCode = 1; });
