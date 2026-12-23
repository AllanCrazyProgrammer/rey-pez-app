const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const compiler = require('vue-template-compiler');
const { chromium } = require('playwright');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');
const { TEMAS } = loadSource('src/stores/tema.js');
const { colorCliente, tintaCliente } = loadSource('src/constants/coloresClientes.js');

const leer = archivo => fs.readFileSync(path.resolve(__dirname, '../src', archivo), 'utf8');
const estilos = ['puerto', 'aplicacion', 'modulos', 'cuentas', 'temas', 'minimalista-modulos', 'tema-minimalista']
  .map(nombre => leer('styles/' + nombre + '.css').replace(/^@import .*$/gm, '')).join('\n');

// Montar las tarjetas y las tablas reales sin iniciar las suscripciones a Firebase.
function ejemplo(nombre, detalle) {
  const archivo = detalle ? 'CuentaCliente' : nombre + 'CuentasMenu';
  const sfc = compiler.parseComponent(leer('views/CuentasClientes/' + archivo + '.vue'));
  const plantilla = sfc.template.content.trim();
  const clase = detalle ? 'tabla-saldo' : 'cuenta-item';
  let nodo;
  let tarjeta = '';
  const { ast } = compiler.compile(plantilla, {
    outputSourceRange: true,
    modules: [{ postTransformNode(el) {
      if (el.attrsMap.class === clase) nodo = el;
      if (detalle && nombre === 'Veronica' && el.attrsMap.class === 'guardar-container') {
        tarjeta = plantilla.slice(el.start, el.end);
      }
    } }]
  });
  assert.ok(nodo, archivo + ' debe incluir ' + clase);
  const bloque = plantilla.slice(nodo.start, nodo.end);
  const fondo = colorCliente(nombre);
  const estilo = '--cliente-color:' + fondo + ';--cliente-tinta:' + tintaCliente(fondo);
  const clases = ast.attrsMap.class + (detalle ? ' cuenta-moderna-ui cuenta-' + (nombre === 'Catarro' ? 'catarro' : 'lorena') + '-ui' : '');
  const contenido = detalle ? '<div class="resumen-cuenta">' + bloque + '</div>' : '<ul class="cuentas-list">' + bloque + '</ul>';
  return {
    css: sfc.styles.map(s => s.content).join('\n'),
    template: '<div class="rp-hoja ' + clases + '" style="' + estilo + '">' + contenido + tarjeta + '</div>'
  };
}

for (const { id: tema } of TEMAS) {
  test('Contraste de importes, fletes y abonos de ambas cuentas y observaciones de Lorena en ' + tema,
    () => comprobarContraste(tema));
}

test('Lorena y Catarro conservan la legibilidad en Minimalista oscuro', () => comprobarContraste('minimalista', 'oscuro'));

async function comprobarContraste(tema, modo) {
  const executablePath = process.env.CHROME_PATH || ['/usr/bin/chromium', '/usr/bin/google-chrome'].find(fs.existsSync);
  const browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' });
  try {
    for (const nombre of ['Veronica', 'Catarro']) {
      for (const detalle of [false, true]) {
        const page = await browser.newPage();
        const { css, template } = ejemplo(nombre, detalle);
        await page.setContent('<div id="app"><div class="rey-puerto"><div id="ejemplo"></div></div></div>');
        if (tema !== 'default') await page.evaluate(id => { document.documentElement.dataset.tema = id; }, tema);
        if (modo) await page.evaluate(m => { document.documentElement.dataset.modo = m; }, modo);
        await page.addStyleTag({ content: '*{box-sizing:border-box}body{margin:0}' + estilos + css });
        await page.addScriptTag({ path: require.resolve('vue/dist/vue.js') });
        await page.evaluate(({ template, nombre }) => {
          const cobros = [{ monto: 1900, descripcion: 'Flete a bodega' }];
          const abonos = [{ monto: 5000, descripcion: 'Transferencia' }];
          new Vue({
            el: '#ejemplo', template,
            data: {
              clienteId: nombre.toLowerCase(), cobros, abonos, observacion: 'Confirmar la entrega del viernes.',
              cuentasPaginadas: [{ id: 'nota', fecha: '2026-12-12', saldoHoy: 86043, totalNota: 373034, pendienteNota: 79143, cobros, abonos }],
              correcciones: [], sinSaldoAnteriorCatarro: false, saldoAnteriorAFavor: false,
              totalGeneralVenta: 86043, subtotalSinFlete: 84143, saldoAcumuladoAnterior: 293891,
              etiquetaTotalHoy: 'Total', totalSinAbono: 378034, mostrarSaldoFinal: true,
              etiquetaSaldoFinal: 'Saldo pendiente', nuevoSaldoAcumulado: 373034
            },
            methods: {
              formatNumber: n => n.toFixed(2), formatDate: s => s, descripcionFlete: s => s,
              agregarObservacion() {}, editarObservacion() {}, eliminarObservacion() {}
            }
          });
        }, { template, nombre });
        const seleccion = detalle
          ? '.tabla-saldo td, .observacion-titulo, .observacion-texto'
          : '.cuenta-summary span, .cuenta-summary strong, .flete-detail > *, .abono-detail > *';
        for (const width of [320, 1360]) {
          await page.setViewportSize({ width, height: 900 });
          await page.locator(detalle ? 'tr.abono' : '.cuenta-item').hover({ timeout: 3000 });
          const valores = await page.locator(seleccion).evaluateAll(elementos => {
            const luminancia = rgb => rgb.match(/[\d.]+/g).slice(0, 3).map(n => n / 255)
              .map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4)
              .reduce((sum, n, i) => sum + n * [.2126, .7152, .0722][i], 0);
            return elementos.map(el => {
              let padre = el;
              while (getComputedStyle(padre).backgroundColor === 'rgba(0, 0, 0, 0)') padre = padre.parentElement;
              const fondo = getComputedStyle(padre).backgroundColor;
              const a = luminancia(fondo), b = luminancia(getComputedStyle(el).color);
              return { texto: el.innerText, fondo, contraste: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
            });
          });
          const esperados = (detalle ? 14 : 10) + (detalle && nombre === 'Veronica' ? 2 : 0);
          assert.equal(valores.length, esperados, nombre + JSON.stringify(valores));
          for (const v of valores) assert.ok(v.contraste >= (tema === 'minimalista' ? 7 : 4.5), nombre + ' ' + width + ' ' + JSON.stringify(v));
          const fondo = tipo => valores.find(v => v.texto.includes(tipo)).fondo;
          assert.notEqual(fondo('Flete'), fondo('Abono'));
        }
        await page.close();
      }
    }
  } finally { await browser.close(); }
}
