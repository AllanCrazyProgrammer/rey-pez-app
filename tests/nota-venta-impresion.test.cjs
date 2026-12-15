const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolveObjectURL } = require('node:buffer');
const { JSDOM } = require('jsdom');
const { loadSource, vueOptions } = require('../scripts/helpers/embarques-source.cjs');

const estilos = loadSource('src/utils/notaVentaPdfPrintStyles.js');

function nota(window, temporizadores = {}) {
  const { document } = new JSDOM(`
    <div class="nota-venta-print-root">
      <p>Folio F-0042</p>
      <table><tbody><tr><td><input value="Camarón"></td></tr></tbody></table>
      <div class="flete-section"><input id="flete" type="number" value="15"></div>
      <div class="abonos-container">Registrar abonos</div>
    </div>`).window;
  const { methods } = vueOptions('src/views/SaleNote.vue', ['methods'], {
    ...estilos, document, window, formatNumber: String, ...temporizadores
  });
  return { ...methods, $refs: { printSection: document.querySelector('.nota-venta-print-root') } };
}

function verificarNota(html) {
  const { document } = new JSDOM(html).window;
  const contenido = document.querySelector('.nota-venta-print-root');
  assert.equal(contenido.querySelector('style').textContent, estilos.NOTA_VENTA_PDF_INLINE_CSS);
  assert.match(contenido.textContent, /F-0042/);
  assert.equal(contenido.querySelector('td').textContent, 'Camarón');
  assert.match(contenido.querySelector('.pdf-flete-line').textContent, /15/);
  assert.equal(contenido.querySelector('input, .abonos-container'), null);
}

test('escritorio abre una nota local y espera su carga en cada intento de impresión', async () => {
  let url, vista;
  let impresiones = 0;
  const vm = nota({
    desktop: { platform: 'darwin' },
    open(destino) {
      url = destino;
      if (!url.startsWith('blob:')) return null; // Política de electron/main.js
      vista = { focus() {}, print() { impresiones++; } };
      return vista;
    }
  });
  for (let intento = 1; intento <= 2; intento++) {
    vm.printSection();
    assert.equal(impresiones, intento - 1);
    const archivo = resolveObjectURL(url);
    assert.match(archivo.type, /^text\/html/);
    verificarNota(await archivo.text());
    vista.onload();
    assert.equal(impresiones, intento);
    assert.equal(resolveObjectURL(url), undefined);
  }
  assert.ok(vm.$refs.printSection.querySelector('#flete'));
});

test('web conserva la ventana de impresión con el mismo contenido', () => {
  let html, impresiones = 0;
  const vista = {
    document: { open() {}, write(texto) { html = texto; }, close() {}, readyState: 'complete' },
    focus() {}, print() { impresiones++; }
  };
  nota({ open(url) { assert.equal(url, ''); return vista; } }, { setTimeout: fn => fn() }).printSection();
  verificarNota(html);
  assert.equal(impresiones, 1);
});

test('si se cierra la vista antes de cargar, la nota temporal se libera sin imprimir', () => {
  let url, liberar;
  const vista = { print: () => assert.fail('No debe imprimirse una vista cerrada') };
  nota({
    desktop: { platform: 'darwin' },
    open(destino) { url = destino; return vista; }
  }, { setTimeout: fn => { liberar = fn; } }).printSection();
  vista.closed = true;
  assert.ok(resolveObjectURL(url));
  liberar();
  assert.equal(resolveObjectURL(url), undefined);
});

test('una ventana bloqueada muestra un aviso y libera la URL local', () => {
  for (const desktop of [undefined, { platform: 'darwin' }]) {
    let url, aviso;
    nota({ desktop, open(destino) { url = destino; return null; }, alert(texto) { aviso = texto; } }).printSection();
    assert.match(aviso, desktop ? /vista de impresión/ : /ventanas emergentes/);
    if (desktop) assert.equal(resolveObjectURL(url), undefined);
  }
});
