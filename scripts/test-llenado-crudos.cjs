const { test } = require('node:test');
const assert = require('node:assert/strict');
const Vue = require('vue');
const { loadSource, vueOptions } = require('./helpers/embarques-source.cjs');
const { tablaCrudos, resumenCrudosCliente } = loadSource('src/utils/embarqueCrudos.js');
const { totalesCrudo, formatearKilos } = loadSource('src/utils/embarqueTotales.js');
const { embarquePedidoMixin } = loadSource('src/views/Embarques/mixins/embarquePedidoMixin.js');
const { embarqueCrudosMixin } = loadSource('src/views/Embarques/mixins/embarqueCrudosMixin.js');
const { actualizarCrudosCliente } = vueOptions('src/views/Embarques/NuevoEmbarque.vue', ['methods']).methods;
const { escribirCampo, presenciaCampo, abrirBarco, editandoBarco, terminarPulsacion } =
  vueOptions('src/views/Embarques/components/LlenadoCrudos.vue', ['methods'], { formatearKilos }).methods;

test('el pedido de 55 taras aparece antes del esqueleto sin crear capturas ni duplicar alias', () => {
  const pedidos = [{ tipo: 'crudo', pedidos: {
    '8a': { gde: 3, 'cam s/c': 3 },
    Catarro: { med: 1, 'med-gde': 1, gde: 1, extra: 1 },
    Otilio: { med: 10, 'med-esp': 2, 'Med Esp c/c': 3, gde: 8, 'cam s/c': 4 },
    Veronica: { med: 4, jumbo: 4, 'cam s/c': 10 }
  } }];
  const indice = embarquePedidoMixin.methods.construirIndicePedidoReferenciaCrudos.call(embarquePedidoMixin.methods, pedidos);
  const antes = JSON.stringify(indice);
  const tabla = tablaCrudos(Object.entries(indice).map(([id, referencias]) => ({
    id, resumen: resumenCrudosCliente([], referencias)
  })));
  assert.deepEqual(tabla.columnas.map(c => c.talla), ['Med c/c', 'Med-Esp c/c', 'Med-Gde c/c', 'Gde c/c', 'Extra c/c', 'Jumbo c/c', 'Cam s/c']);
  assert.deepEqual(tabla.columnas.map(c => c.pedido), [15, 5, 1, 12, 1, 4, 17]);
  assert.deepEqual(tabla.total, { taras: 0, pedido: 55, kilos: 0 });
  assert.ok(tabla.filas.every(f => f.celdas.every(c => !c.items.length)));
  assert.equal(JSON.stringify(indice), antes);
});

test('varios bloques, barcos y sobrantes suman por talla sin cambiar las filas editables', () => {
  const item = { id: 'a', talla: 'med', barco: 'Norte', taras: '2-19', sobrante: '1-10', sobrante2: '1-5' };
  const grupos = [
    { items: [item] },
    { items: [{ id: 'b', talla: 'Med c/c', barco: 'Sur', taras: '1-19' }, { id: 'c', medida: 'Med s/c', taras: '2-18' }] }
  ];
  const antes = JSON.stringify(grupos);
  const resumen = resumenCrudosCliente(grupos, { Med: { taras: 5 }, 'Med c/c': { taras: 5 } });
  const tabla = tablaCrudos([{ resumen }]);
  const med = tabla.filas[0].celdas[0];
  assert.deepEqual([med.taras, med.kilos, med.cubierto, med.barcos], [5, 75, true, 'Norte · Sur']);
  assert.equal(med.items[0], item);
  assert.equal(tabla.columnas.length, 2);
  assert.deepEqual(tabla.total, { ...totalesCrudo(grupos), pedido: 5 });
  assert.equal(JSON.stringify(grupos), antes);
});

test('sin pedido se conservan las tallas comunes y las personalizadas, incluso al teclear un peso parcial', () => {
  const grupos = [{ items: [{ talla: 'PacSC', taras: '3' }, { talla: '', taras: '1-19' }] }];
  const tabla = tablaCrudos([{ resumen: resumenCrudosCliente(grupos) }]);
  assert.equal(tabla.columnas.length, 9);
  assert.deepEqual(tabla.total, { pedido: 0, taras: 4, kilos: 20 });
  assert.equal(tabla.columnas.at(-2).talla, 'PacSC');
  assert.equal(tabla.columnas.at(-1).talla, '');
});

test('editar una celda cambia sólo las taras del barco indicado y conserva ambos sobrantes', () => {
  const norte = { id: 'a', talla: 'Med c/c', barco: 'Norte', taras: '2-19' };
  const sur = { id: 'b', talla: 'med', barco: 'Sur', taras: '3-15', sobrante: '1-10', sobrante2: '1-5', precio: 110 };
  const grupos = [{ id: 'g1', items: [norte] }, { id: 'g2', items: [sur] }];
  const fila = { id: '3', grupos, resumen: resumenCrudosCliente(grupos) };
  const celda = fila.resumen.get('med c/c');
  const eventos = [];
  const captura = { $set: Vue.set, $emit: (...args) => eventos.push(args) };
  assert.deepEqual(presenciaCampo.call(captura, fila, sur, 'taras').campo,
    { tipo: 'crudo', crudoId: 'g2', itemId: 'b', campo: 'taras' });
  escribirCampo.call(captura, fila, celda, celda.items[1], 'taras', '4-19');
  assert.deepEqual(eventos, [['update:crudos', '3', grupos]]);
  assert.equal(norte.taras, '2-19');
  assert.equal(sur.taras, '4-19');
  assert.equal(sur.precio, 110);
  assert.deepEqual(totalesCrudo(grupos), { taras: 8, kilos: 135 });
  escribirCampo.call(captura, fila, celda, sur, 'taras', '');
  assert.deepEqual(totalesCrudo(grupos), { taras: 4, kilos: 55 });
  captura.embarqueBloqueado = true;
  escribirCampo.call(captura, fila, celda, norte, 'taras', '7-19');
  assert.equal(norte.taras, '2-19');
  assert.equal(eventos.length, 2);
});

test('el clic derecho edita el barco de esa partida, sin tocar otras partidas, taras ni sobrantes', () => {
  const norte = { id: 'a', talla: 'Med c/c', barco: 'Norte', taras: '2-19' };
  const sur = { id: 'b', talla: 'med', barco: 'Sur', taras: '3-15', sobrante: '1-10', sobrante2: '1-5', precio: 110 };
  const grupos = [{ id: 'g1', items: [norte] }, { id: 'g2', items: [sur] }];
  const fila = { id: '3', grupos };
  const celda = resumenCrudosCliente(grupos).get('med c/c');
  const eventos = [];
  const captura = {
    $set: Vue.set, $emit: (...args) => eventos.push(args), $nextTick: fn => fn(),
    $refs: { tablaScroll: { querySelector: () => null } }
  };
  const evento = { preventDefault() { this.cancelado = true; } };
  abrirBarco.call(captura, evento, fila, celda, sur);
  assert.ok(evento.cancelado);
  assert.equal(editandoBarco.call(captura, fila, celda, sur), true);
  assert.equal(editandoBarco.call(captura, fila, celda, norte), false);
  assert.equal(editandoBarco.call(captura, { id: '2' }, celda, sur), false);
  assert.deepEqual(presenciaCampo.call(captura, fila, sur, 'barco').campo,
    { tipo: 'crudo', crudoId: 'g2', itemId: 'b', campo: 'barco' });
  const esperado = { ...sur, barco: 'Mar del Sur' };
  escribirCampo.call(captura, fila, celda, sur, 'barco', 'Mar del Sur');
  assert.deepEqual(sur, esperado);
  assert.equal(resumenCrudosCliente(grupos).get('med c/c').kilos, celda.kilos);
  assert.equal(norte.barco, 'Norte');
  escribirCampo.call(captura, fila, celda, sur, 'barco', '');
  assert.equal(sur.barco, '');
  captura.edicionBarco = null;
  captura.embarqueBloqueado = true;
  abrirBarco.call(captura, evento, fila, celda, norte);
  escribirCampo.call(captura, fila, celda, norte, 'barco', 'Otro');
  assert.equal(captura.edicionBarco, null);
  assert.equal(norte.barco, 'Norte');
  assert.deepEqual(eventos, [['update:crudos', '3', grupos], ['update:crudos', '3', grupos]]);
});

test('un toque corto en las taras no abre el barco aunque el navegador dispare contextmenu', () => {
  const fila = { id: '2' }, celda = { talla: 'Med c/c', items: [] };
  const aperturas = [];
  const captura = { inicioPulsacion: 100, abrirBarco: (...args) => aperturas.push(args) };
  terminarPulsacion.call(captura, { timeStamp: 140 }, fila, celda, null);
  abrirBarco.call(captura, { pointerType: 'touch' }, fila, celda);
  assert.equal(aperturas.length, 0);
  captura.inicioPulsacion = 200;
  terminarPulsacion.call(captura, { timeStamp: 750 }, fila, celda, null);
  assert.equal(aperturas.length, 1);
  assert.equal(captura.inicioPulsacion, null);
});

function capturaVacia() {
  const clienteCrudos = {};
  const crear = embarqueCrudosMixin.methods.agregarCrudoItem;
  const modelo = { clienteCrudos, actualizarCrudosCliente(id, grupos) { clienteCrudos[id] = grupos; } };
  const fila = () => {
    const grupos = clienteCrudos['2'] || [];
    return { id: '2', grupos, resumen: resumenCrudosCliente(grupos, { med: { taras: 5 } }) };
  };
  const captura = {
    clienteId: '2', $set: Vue.set, $nextTick: Vue.nextTick,
    get clientes() { return { 2: fila() }; },
    seleccionarCelda(f, item) { this.itemId = item.id; },
    $emit(evento, ...args) {
      if (evento === 'agregar-crudo-item') crear.call(modelo, ...args);
      else modelo.actualizarCrudosCliente(...args);
    }
  };
  const escribir = (valor, campo = 'taras') => {
    const f = fila();
    const celda = f.resumen.get('med c/c');
    escribirCampo.call(captura, f, celda, celda.items[0], campo, valor);
  };
  return { escribir, clienteCrudos, captura };
}

test('se puede empezar por el barco y después añadir las taras a la misma partida', async () => {
  const { escribir, clienteCrudos, captura } = capturaVacia();
  escribir(' ', 'barco');
  assert.deepEqual(clienteCrudos, {});
  escribir('P', 'barco');
  await Vue.nextTick();
  const item = clienteCrudos['2'][0].items[0];
  assert.equal(captura.itemId, item.id);
  assert.equal(item.taras, null);
  assert.equal(item.barco, 'P');
  assert.equal(item.pedidoReferencia.taras, 5);
  escribir('Pacífico', 'barco');
  escribir('3-19');
  assert.equal(clienteCrudos['2'][0].items.length, 1);
  assert.equal(item.barco, 'Pacífico');
  assert.equal(item.taras, '3-19');
  assert.deepEqual(totalesCrudo(clienteCrudos['2']), { taras: 3, kilos: 60 });
});

test('una celda vacía se crea con el primer valor y conserva su identidad al seguir escribiendo', async () => {
  const { escribir, clienteCrudos, captura } = capturaVacia();
  escribir('');
  captura.embarqueBloqueado = true;
  escribir('5');
  assert.deepEqual(clienteCrudos, {});
  captura.embarqueBloqueado = false;
  escribir('5');
  await Vue.nextTick();
  const item = clienteCrudos['2'][0].items[0];
  assert.equal(captura.itemId, item.id);
  assert.equal(item.taras, '5');
  assert.equal(item.pedidoReferencia.taras, 5);
  escribir('5-');
  escribir('5-19');
  assert.equal(clienteCrudos['2'][0].items.length, 1);
  assert.equal(item.taras, '5-19');
  assert.deepEqual(totalesCrudo(clienteCrudos['2']), { taras: 5, kilos: 100 });
});

test('la tabla y Medidas comparten las altas, las correcciones, la referencia local y el bloqueo', () => {
  const editor = new Vue({
    mixins: [embarqueCrudosMixin],
    data: () => ({
      clienteCrudos: {}, productosPorCliente: { 4: [], otro: [] }, clientesModificados: {},
      pedidoReferenciaCrudosPorCliente: {}, embarqueBloqueado: false, guardadoAutomaticoActivo: true,
      embarqueId: 'prueba', guardados: 0
    }),
    methods: {
      actualizarCrudosCliente, obtenerNombreCliente: id => String(id), fichaColorCliente: () => ({}),
      guardarCambiosEnTiempoReal() { this.guardados++; }
    },
    computed: { tabla() { return tablaCrudos(Object.values(this.clientesParaCrudos)); } }
  });
  try {
    editor.agregarCrudoItem('4', 0, 'Med c/c', 2);
    const grupo = editor.clienteCrudos['4'][0];
    const item = grupo.items[0];
    assert.ok(item.id && grupo.id && item.id !== grupo.id);
    assert.equal(item.esVenta, true);
    assert.equal(editor.clientesModificados['4'], true);
    assert.equal(editor.guardados, 1);
    item.taras = '2-19';
    assert.equal(editor.clientesParaCrudos['4'].resumen.get('med c/c').cubierto, true);
    assert.deepEqual(editor.tabla.total, { taras: 2, pedido: 2, kilos: 40 });
    editor.pedidoReferenciaCrudosPorCliente = { 4: { med: { taras: 3 } } };
    assert.equal(editor.clientesParaCrudos['4'].resumen.get('med c/c').cubierto, false);
    editor.agregarCrudoItem('otro', 0, 'Med c/c');
    editor.clienteCrudos.otro[0].items[0].taras = '1-15';
    assert.deepEqual(editor.tabla.total, { taras: 3, pedido: 3, kilos: 55 });
    assert.equal(editor.clientesParaCrudos['4'].resumen.get('med c/c').cubierto, false);
    editor.embarqueBloqueado = true;
    editor.agregarCrudoItem('4', 0);
    editor.eliminarCrudo(0, '4');
    assert.equal(editor.clienteCrudos['4'][0].items.length, 1);
    assert.equal(editor.guardados, 2);
    editor.embarqueBloqueado = false;
    editor.eliminarCrudo(0, '4');
    assert.deepEqual(editor.tabla.total, { taras: 1, pedido: 3, kilos: 15 });
  } finally { editor.$destroy(); }
});
