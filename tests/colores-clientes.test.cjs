const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');

const { CLIENTE_COLORS, colorCliente, tintaCliente, celdaCliente, colorFichaCliente } =
  loadSource('src/constants/coloresClientes.js');
const { CLIENTES_PREDEFINIDOS } = loadSource('src/constants/embarque.js');
const { aplicarColorCliente } = loadSource('src/directives/colorCliente.js');
const { generarResumenLimpios } = loadSource('src/utils/resumenLimpios.js');

test('pedidos, cuentas, notas y embarques usan el mismo color por ID, nombre o alias', () => {
  for (const [color, ...claves] of [
    ['#2196f3', 1, '1', 'joselito', ' 8a ', '8A'],
    ['#ff5252', 2, '2', 'Catarro'],
    ['#ffeb3b', 3, '3', 'OTILIO', 'otilioIndependiente', 'Otilio Independiente'],
    ['#4caf50', 4, '4', ' Ozuna '],
    ['#e67e22', 5, '5', 'Verónica', 'VERONICA', 'lorena', 'Lorena-D22'],
    ['#b388ff', 'Allan']
  ]) {
    for (const clave of claves) {
      assert.equal(colorCliente(clave), color);
      assert.equal(celdaCliente(clave).fillColor, color);
      assert.equal(celdaCliente(clave).textColor, '#000000');
    }
  }
  for (const ficha of CLIENTES_PREDEFINIDOS) {
    assert.equal(colorCliente(ficha.id), ficha.color);
    assert.equal(colorCliente(ficha.nombre), ficha.color);
    assert.equal(colorCliente(ficha.nombreNotas || ficha.nombre), ficha.color);
    assert.equal(colorCliente({ id: ficha.id, nombre: 'Renombrado', color: '#112233' }), ficha.color);
  }
});

test('conserva el color elegido para un cliente nuevo y admite las dos claves de las fichas', () => {
  const ficha = { id: 'abc', clienteId: 'local', nombreCliente: 'Invitado', color: '#123ABC' };
  assert.equal(colorCliente(ficha), ficha.color);
  assert.equal(colorCliente({ id: 'extra', nombre: 'Lorena', color: '#007bff' }), CLIENTE_COLORS.VERONICA);
  assert.equal(colorFichaCliente('abc', 'Invitado', [ficha]), ficha.color);
  assert.equal(colorFichaCliente('local', 'Invitado', [ficha]), ficha.color);
  assert.equal(colorFichaCliente('abc', 'Verónica', null), CLIENTE_COLORS.VERONICA);
  assert.equal(colorCliente({ color: 'red', nombre: '8a' }), CLIENTE_COLORS.JOSELITO);
  for (const valor of [undefined, '', 'Proveedor', { color: ['#ff0000'] }, { color: '#abcd' }]) {
    assert.equal(colorCliente(valor), CLIENTE_COLORS.DEFAULT);
  }
});

test('todos los fondos tienen al menos 4.5 a 1 de contraste, incluidos tonos personalizados', () => {
  const grises = Array.from({ length: 256 }, (_, n) => '#' + n.toString(16).padStart(2, '0').repeat(3));
  for (const color of [...Object.values(CLIENTE_COLORS), ...grises]) {
    const canales = color.slice(1).match(/../g).map(hex => parseInt(hex, 16) / 255)
      .map(c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const luz = canales[0] * 0.2126 + canales[1] * 0.7152 + canales[2] * 0.0722;
    const tinta = tintaCliente(color);
    assert.ok(['#000000', '#ffffff'].includes(tinta));
    const contraste = tinta === '#000000' ? (luz + 0.05) / 0.05 : 1.05 / (luz + 0.05);
    assert.ok(contraste >= 4.5, color);
  }
});

test('al cambiar el proveedor se actualiza el color y se limpia sin teñir proveedores ajenos', () => {
  const nodo = JSDOM.fragment('<span class="medida"></span>').firstChild;
  const actualizar = value => aplicarColorCliente(nodo, { value, modifiers: { proveedor: true } });
  actualizar('Ozuna');
  assert.ok(nodo.classList.contains('rp-cliente'));
  assert.equal(nodo.style.getPropertyValue('--cliente-color'), '#4caf50');
  actualizar('8a');
  assert.equal(nodo.style.getPropertyValue('--cliente-color'), '#2196f3');
  for (const otro of ['Mar Azul', '1', '']) {
    actualizar(otro);
    assert.equal(nodo.className, 'medida');
    assert.equal(nodo.style.getPropertyValue('--cliente-color'), '');
    assert.equal(nodo.style.getPropertyValue('--cliente-tinta'), '');
  }
});

test('los encabezados del resumen de limpios conservan la escala, el fondo y la tinta de cada ficha', () => {
  const items = [{ kilos: [20], taras: [1], medida: '31/35', tipo: 's/h20' }];
  const ficha = { id: 'extra', nombre: 'Cliente nuevo', color: '#0b1234' };
  const generar = escala => generarResumenLimpios({ 3: items, extra: items }, {}, escala, [ficha]);
  const encabezados = contenido => {
    const resultados = {};
    JSON.stringify(contenido, (key, value) => {
      if (value?.fillColor && value.text) {
        resultados[value.text] = { fondo: value.fillColor, tinta: value.color, tamano: value.fontSize };
      }
      if (value?.stack?.[0]?.canvas?.[0]?.type === 'rect' && value.stack[1]?.text) {
        const [rect, texto] = value.stack;
        resultados[texto.text] = { fondo: rect.canvas[0].color, tinta: texto.color, tamano: texto.fontSize };
      }
      return value;
    });
    return resultados;
  };
  const normal = encabezados(generar(100));
  const mitad = encabezados(generar(50));
  assert.equal(normal.Otilio.fondo, '#ffeb3b');
  assert.equal(normal.Otilio.tinta, '#000000');
  assert.equal(normal[ficha.nombre].fondo, ficha.color);
  assert.equal(normal[ficha.nombre].tinta, '#ffffff');
  assert.equal(mitad[ficha.nombre].tamano, normal[ficha.nombre].tamano / 2);
});

test('el resumen de limpios identifica a Refri por el producto aunque el selector conserve otro ID', () => {
  const id = '81773d05-151b-40d6-ae7d-97479ab08000';
  const producto = { clienteId: id, kilos: [86], taras: [3], restarTaras: true, medida: '71/90', tipo: 's/h20', precio: 165 };
  const generar = nombreCliente => generarResumenLimpios(
    { [id]: [{ ...producto, nombreCliente }] }, {}, 100, [{ id: 'anterior', nombre: 'Refri' }]
  );
  const resumen = generar('Refri');
  const [nombre, total] = resumen[1].columns[0].stack[0].table.body[0];
  assert.equal(nombre.text, 'Refri');
  assert.equal(total.text, '3T\n77.0Kg');
  assert.doesNotMatch(JSON.stringify(resumen), new RegExp(id));
  assert.equal(generar()[1].columns[0].stack[0].table.body[0][0].text, 'Sin nombre');
});
