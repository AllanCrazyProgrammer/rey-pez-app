const { test } = require('node:test');
const assert = require('node:assert/strict');
const Vue = require('vue');
const { loadSource, vueOptions } = require('./helpers/embarques-source.cjs');
const { tablaCrudos, resumenCrudosCliente, textoFaltantes } = loadSource('src/utils/embarqueCrudos.js');
const { totalesCrudo, formatearKilos } = loadSource('src/utils/embarqueTotales.js');
const { embarquePedidoMixin } = loadSource('src/views/Embarques/mixins/embarquePedidoMixin.js');
const { embarqueCrudosMixin } = loadSource('src/views/Embarques/mixins/embarqueCrudosMixin.js');
const { actualizarCrudosCliente } = vueOptions('src/views/Embarques/NuevoEmbarque.vue', ['methods']).methods;
const { editarPrecio, escribirCampo, presenciaCampo, abrirBarco, editandoBarco, terminarPulsacion, siguienteExtra, valoresExtra } =
  vueOptions('src/views/Embarques/components/LlenadoCrudos.vue', ['methods'], { formatearKilos, textoFaltantes }).methods;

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
  assert.deepEqual(tabla.total, { taras: 0, pedido: 55, kilos: 0, faltan: 55 });
  assert.ok(tabla.filas.every(f => f.celdas.every(c => !c.items.length)));
  assert.equal(JSON.stringify(indice), antes);
});

test('48 de 69 taras deja cuatro celdas por llenar y 21 faltantes, incluso sin crear partidas vacías', () => {
  const cliente = (id, pedidos, cargadas) => {
    const referencias = Object.fromEntries(Object.entries(pedidos).map(([talla, taras]) => [talla, { taras }]));
    const items = Object.entries(cargadas).map(([talla, cantidad]) => ({ talla, taras: cantidad + '-19' }));
    return { id, resumen: resumenCrudosCliente([{ items }], referencias) };
  };
  const tabla = tablaCrudos([
    cliente('8a', { 'med-gde': 5, gde: 6, jumbo: 2, 'med ch': 6 }, { 'med-gde': 5, gde: 6, jumbo: 2, 'med ch': 6 }),
    cliente('Catarro', { med: 3, 'med-esp': 3, gde: 3 }, { 'med-esp': 3, gde: 3 }),
    cliente('Otilio', { med: 10, 'med-esp': 5, gde: 10, 'Cam s/c': 4 }, { 'med-esp': 5, gde: 10 }),
    cliente('Veronica', { med: 4, gde: 4, jumbo: 4 }, { gde: 4, jumbo: 4 })
  ]);
  assert.deepEqual(tabla.total, { taras: 48, pedido: 69, faltan: 21, kilos: 960 });
  assert.deepEqual(tabla.filas.map(f => f.subtotal.faltan), [0, 3, 14, 4]);
  assert.deepEqual(tabla.columnas.map(c => c.faltan), [17, 0, 0, 0, 0, 4, 0]);
  assert.deepEqual(tabla.filas.flatMap(f => f.celdas.filter(c => c.faltan).map(c => [f.id, c.talla, c.faltan])), [
    ['Catarro', 'Med c/c', 3], ['Otilio', 'Med c/c', 10], ['Otilio', 'Cam s/c', 4], ['Veronica', 'Med c/c', 4]
  ]);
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
  assert.deepEqual(tabla.total, { ...totalesCrudo(grupos), pedido: 5, faltan: 0 });
  assert.equal(JSON.stringify(grupos), antes);
});

test('sin pedido se conservan las tallas comunes y las personalizadas, incluso al teclear un peso parcial', () => {
  const grupos = [{ items: [{ talla: 'PacSC', taras: '3' }, { talla: '', taras: '1-19' }] }];
  const tabla = tablaCrudos([{ resumen: resumenCrudosCliente(grupos) }]);
  assert.equal(tabla.columnas.length, 9);
  assert.deepEqual(tabla.total, { pedido: 0, taras: 4, kilos: 20, faltan: 0 });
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
    editandoBarco, $refs: { tablaScroll: { querySelector: () => null } }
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
  abrirBarco.call(captura, evento, fila, celda, sur);
  assert.equal(captura.edicionBarco, null);
  abrirBarco.call(captura, evento, fila, celda, sur);
  abrirBarco.call(captura, evento, fila, celda, norte);
  assert.equal(captura.edicionBarco.itemId, norte.id);
  abrirBarco.call(captura, evento, fila, celda, norte);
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
    assert.deepEqual(editor.tabla.total, { taras: 2, pedido: 2, kilos: 40, faltan: 0 });
    editor.pedidoReferenciaCrudosPorCliente = { 4: { med: { taras: 3 } } };
    assert.equal(editor.clientesParaCrudos['4'].resumen.get('med c/c').cubierto, false);
    editor.agregarCrudoItem('otro', 0, 'Med c/c');
    editor.clienteCrudos.otro[0].items[0].taras = '1-15';
    assert.deepEqual(editor.tabla.total, { taras: 3, pedido: 3, kilos: 55, faltan: 1 });
    assert.equal(editor.clientesParaCrudos['4'].resumen.get('med c/c').cubierto, false);
    editor.embarqueBloqueado = true;
    editor.agregarCrudoItem('4', 0);
    editor.eliminarCrudo(0, '4');
    assert.equal(editor.clienteCrudos['4'][0].items.length, 1);
    assert.equal(editor.guardados, 2);
    editor.embarqueBloqueado = false;
    editor.eliminarCrudo(0, '4');
    assert.deepEqual(editor.tabla.total, { taras: 1, pedido: 3, kilos: 15, faltan: 3 });
  } finally { editor.$destroy(); }
});

test('el botón de la celda permite dos taras extra por barco sin duplicar las cantidades', async () => {
  const { escribir, clienteCrudos, captura } = capturaVacia();
  assert.equal(siguienteExtra(null), 'sobrante');
  escribir('1-10', 'sobrante');
  await Vue.nextTick();
  const grupos = clienteCrudos['2'];
  const item = grupos[0].items[0];
  assert.equal(item.mostrarSobrante, true);
  assert.equal(siguienteExtra(item), 'sobrante2');
  escribir('8-19');
  escribir('Sur', 'barco');
  escribir('1-15', 'sobrante2');
  assert.equal(item.mostrarSobrante2, true);
  assert.equal(siguienteExtra(item), null);
  assert.deepEqual(valoresExtra(item), ['1-10', '1-15']);
  assert.deepEqual(totalesCrudo(grupos), { taras: 10, kilos: 185 });
  assert.equal(item.barco, 'Sur');
  captura.embarqueBloqueado = true;
  escribir('', 'sobrante');
  assert.equal(item.sobrante, '1-10');
  captura.embarqueBloqueado = false;
  escribir('', 'sobrante');
  assert.equal(siguienteExtra(item), 'sobrante');
  assert.deepEqual(valoresExtra(item), ['1-15']);
  assert.deepEqual(totalesCrudo(grupos), { taras: 9, kilos: 175 });
});

test('el precio de la tabla abre la partida indicada y respeta el bloqueo', () => {
  const eventos = [];
  const captura = { $emit: (...args) => eventos.push(args) };
  const item = { id: 'b', precio: 140 };
  const celda = { talla: 'Med c/c', items: [{ id: 'a' }, item] };
  editarPrecio.call(captura, { id: '2' }, celda, item);
  assert.equal(eventos[0][0], 'mostrar-modal-precio');
  assert.equal(eventos[0][1], item);
  captura.embarqueBloqueado = true;
  editarPrecio.call(captura, { id: '2' }, celda, item);
  assert.equal(eventos.length, 1);
});

test('cancelar el precio no crea partidas y confirmarlo conserva el pedido sin sumar taras', async () => {
  const { embarqueModalesMixin } = loadSource('src/views/Embarques/mixins/embarqueModalesMixin.js');
  const modelo = {
    ...embarqueModalesMixin.methods, ...embarqueCrudosMixin.methods,
    clienteCrudos: {}, clientesParaCrudos: { 2: { resumen: new Map() } },
    actualizarCrudosCliente(id, grupos) { this.clienteCrudos[id] = grupos; },
    $emit(evento, ...args) { this.abrirModalPrecio(...args); }
  };
  const abrir = () => editarPrecio.call(modelo, { id: '2' }, { talla: 'Med c/c', clave: 'med c/c', pedido: 5 }, null);
  abrir();
  modelo.cerrarModalPrecio();
  assert.equal(modelo.altaCrudoPrecio, null);
  abrir();
  await modelo.guardarPrecio(null);
  assert.deepEqual(modelo.clienteCrudos, {});
  abrir();
  await modelo.guardarPrecio(125.5);
  const grupos = modelo.clienteCrudos['2'];
  const item = grupos[0].items[0];
  assert.equal(item.precio, 125.5);
  assert.equal(item.precioOrigen, 'manual');
  assert.equal(item.precioMedidaBase, 'Med c/c');
  assert.equal(item.pedidoReferencia.taras, 5);
  assert.deepEqual(totalesCrudo(grupos), { taras: 0, kilos: 0 });
});

test('quitar el pedido de un cliente o la columna completa conserva el pedido original y los otros crudos', () => {
  const pedidos = { 1: { med: { taras: 3 } }, 2: { 'Med c/c': { taras: 4 }, gde: { taras: 1 } } };
  const editor = new Vue({
    mixins: [embarqueCrudosMixin],
    data: () => ({
      embarque: {}, clientesModificados: {}, productosPorCliente: { 1: [], 2: [] },
      pedidoReferenciaCrudosPorCliente: pedidos, embarqueBloqueado: false,
      clienteCrudos: {
        1: [{ id: 'a', items: [{ talla: 'med', taras: '1-19' }, { medida: 'Gde c/c', taras: '2-19' }] },
          { id: 'b', items: [{ talla: 'Med c/c', sobrante: '1-15' }] }],
        2: [{ id: 'c', items: [{ talla: 'Med c/c', taras: '4-19' }] }]
      }
    }),
    methods: { obtenerNombreCliente: id => id, fichaColorCliente: () => ({}) },
    computed: { tabla() { return tablaCrudos(Object.values(this.clientesParaCrudos), this.embarque.omisionesCrudos); } }
  });
  try {
    editor.embarqueBloqueado = true;
    editor.quitarPedidoCrudo('med c/c');
    assert.equal(editor.tabla.total.pedido, 8);
    editor.embarqueBloqueado = false;
    editor.quitarPedidoCrudo('med c/c', '1');
    assert.equal(editor.clienteCrudos[1].length, 1);
    assert.deepEqual(editor.tabla.total, { pedido: 5, taras: 6, kilos: 120, faltan: 1 });
    editor.quitarPedidoCrudo('med c/c');
    assert.deepEqual(editor.tabla.total, { pedido: 1, taras: 2, kilos: 40, faltan: 1 });
    assert.deepEqual(editor.tabla.columnas.map(c => c.talla), ['Gde c/c']);
    editor.quitarPedidoCrudo('gde c/c');
    assert.equal(editor.tabla.columnas.some(c => c.clave === 'gde c/c' || c.clave === 'med c/c'), false);
    assert.equal(pedidos[1].med.taras, 3);
    assert.equal(pedidos[2]['Med c/c'].taras, 4);
  } finally { editor.$destroy(); }
});

test('las exclusiones independientes se fusionan al guardar y se recuperan al abrir el embarque', () => {
  const { fusionarDocEditor } = loadSource('src/utils/embarqueFusion.js');
  const { estadoDesdeDoc } = loadSource('src/utils/embarqueColaboracion.js');
  const base = { fecha: '2026-12-14', clientes: [] };
  const propio = { ...base, omisionesCrudos: { '["1","med c/c"]': true } };
  const remoto = { ...base, omisionesCrudos: { '[null,"cam s/c"]': true } };
  const fusion = fusionarDocEditor({ base, local: propio, remoto });
  assert.deepEqual(estadoDesdeDoc(fusion.campos).omisionesCrudos, { ...propio.omisionesCrudos, ...remoto.omisionesCrudos });
});

test('las columnas nuevas se añaden al final, sin partidas vacías, y sobreviven al guardado', () => {
  const { tallasParaAgregar } = loadSource('src/utils/embarqueCrudos.js');
  const { fusionarDocEditor } = loadSource('src/utils/embarqueFusion.js');
  const { estadoDesdeDoc } = loadSource('src/utils/embarqueColaboracion.js');
  const editor = new Vue({
    mixins: [embarqueCrudosMixin],
    data: () => ({
      embarque: {}, clienteCrudos: {}, productosPorCliente: { 1: [] }, clientesModificados: {},
      pedidoReferenciaCrudosPorCliente: { 1: { med: { taras: 3 } } }, embarqueBloqueado: false
    }),
    methods: { obtenerNombreCliente: id => id, fichaColorCliente: () => ({}) },
    computed: { tabla() { return tablaCrudos(Object.values(this.clientesParaCrudos),
      this.embarque.omisionesCrudos, this.embarque.columnasCrudos); } }
  });
  try {
    editor.embarqueBloqueado = true;
    editor.agregarColumnaCrudo('Acamaya');
    assert.equal(editor.tabla.columnas.length, 1);
    editor.embarqueBloqueado = false;
    editor.agregarColumnaCrudo('Acamaya');
    editor.agregarColumnaCrudo('PacSC');
    editor.agregarColumnaCrudo('Chico c/c');
    assert.deepEqual(editor.tabla.columnas.map(c => c.talla), ['Med c/c', 'Acamaya', 'PacSC', 'Chico c/c']);
    assert.ok(!tallasParaAgregar(editor.tabla.columnas).includes('Acamaya'));
    assert.deepEqual(editor.clienteCrudos, {});
    assert.deepEqual(editor.tabla.total, { pedido: 3, taras: 0, kilos: 0, faltan: 3 });
    const { cambios } = fusionarDocEditor({ base: {}, local: editor.embarque, remoto: {} });
    assert.deepEqual(estadoDesdeDoc(cambios).columnasCrudos, { ...editor.embarque.columnasCrudos });
    editor.quitarPedidoCrudo('acamaya');
    assert.ok(tallasParaAgregar(editor.tabla.columnas).includes('Acamaya'));
    editor.agregarColumnaCrudo('Acamaya');
    assert.equal(editor.tabla.columnas.at(-1).talla, 'Acamaya');
  } finally { editor.$destroy(); }
});

test('cambiar talla mueve barcos y pedidos sin duplicar referencias y permite quitar un solo barco', () => {
  const editor = new Vue({
    mixins: [embarqueCrudosMixin],
    data: () => ({
      embarque: { fecha: '2026-12-14' }, clienteCrudos: {}, productosPorCliente: { 1: [], 2: [] },
      clientesModificados: {}, embarqueBloqueado: false,
      preciosActuales: [{ producto: 'Acamaya', fecha: '2026-12-14', precio: 120 }],
      pedidoReferenciaCrudosPorCliente: { 1: { med: { taras: 3 }, 'Med c/c': { taras: 3 } }, 2: { med: { taras: 4 } } }
    }),
    methods: { actualizarCrudosCliente, obtenerNombreCliente: id => id, fichaColorCliente: () => ({}) },
    computed: { tabla() { return tablaCrudos(Object.values(this.clientesParaCrudos),
      this.embarque.omisionesCrudos, this.embarque.columnasCrudos); } }
  });
  try {
    editor.agregarCrudoItem('1', 0, 'Med c/c', 3, { barco: 'Norte', taras: '2-19', precio: 101 });
    editor.agregarCrudoItem('1', 0, 'Med c/c', 3, { barco: 'Sur', taras: '1-19' });
    editor.cambiarColumnaCrudo('med c/c', 'Acamaya');
    assert.deepEqual(editor.tabla.columnas.map(c => c.talla), ['Acamaya']);
    assert.equal(editor.tabla.total.pedido, 7);
    assert.equal(editor.tabla.filas[0].subtotal.taras, 3);
    const [norte, sur] = editor.tabla.filas[0].celdas[0].items;
    assert.equal(norte.precio, 101);
    assert.equal(sur.precio, 120);
    editor.embarqueBloqueado = true;
    editor.quitarBarcoCrudo('1', sur.id);
    editor.cambiarColumnaCrudo('acamaya', 'Med c/c');
    assert.equal(editor.tabla.total.taras, 3);
    assert.equal(editor.tabla.columnas[0].talla, 'Acamaya');
    editor.embarqueBloqueado = false;
    editor.quitarBarcoCrudo('1', sur.id);
    assert.equal(editor.tabla.total.taras, 2);
    assert.equal(editor.tabla.filas[0].celdas[0].barcos, 'Norte');
    editor.cambiarColumnaCrudo('acamaya', 'Med c/c');
    assert.equal(editor.tabla.total.pedido, 7);
    assert.equal(editor.pedidoReferenciaCrudosPorCliente[2].med.taras, 4);
    editor.pedidoReferenciaCrudosPorCliente = {};
    editor.quitarBarcoCrudo('1', norte.id);
    assert.equal(editor.tabla.total.taras, 0);
    assert.equal(editor.tabla.total.pedido, 3);
  } finally { editor.$destroy(); }
});

test('escucha del pedido diario actualiza altas, cambios y bajas sin tocar las capturas del embarque', () => {
  const escuchas = [];
  const editor = new Vue({
    mixins: [embarquePedidoMixin, embarqueCrudosMixin],
    data: () => ({
      embarque: { fecha: '2026-12-14' }, productosPorCliente: { 1: [], 3: [], 4: [] },
      clienteCrudos: { 3: [{ id: 'g', items: [{ id: 'b', talla: 'Gde c/c', barco: 'La Perla',
        precio: 190, taras: '8-19', sobrante: '1-12', pedidoReferencia: { taras: 8 } }] }] }
    }),
    methods: {
      obtenerNombreCliente: id => id, fichaColorCliente: () => ({}),
      escucharPedidosFecha(dia, recibir) {
        const entrada = { dia, detenida: false, emitir(pedidos, fromCache = false) {
          recibir({ metadata: { fromCache }, docs: pedidos.map(pedido => ({ data: () => pedido })) });
        } };
        escuchas.push(entrada);
        return () => { entrada.detenida = true; };
      }
    },
    computed: { tabla() { return tablaCrudos(Object.values(this.clientesParaCrudos)); } }
  });
  const antes = JSON.stringify(editor.clienteCrudos);
  const pedido = pedidos => ({ tipo: 'crudo', pedidos });
  try {
    editor.cargarPedidoReferenciaDelDia();
    editor.cargarPedidoReferenciaDelDia();
    assert.equal(escuchas.length, 1);
    const primera = escuchas[0];
    primera.emitir([], true);
    assert.equal(editor.tabla.total.pedido, 8);
    primera.emitir([pedido({ Otilio: { gde: 12 } })]);
    assert.equal(editor.tabla.total.pedido, 12);
    assert.equal(editor.clientesParaCrudos[3].resumen.get('gde c/c').cubierto, false);
    primera.emitir([pedido({ Otilio: { gde: 6 } }), pedido({ Ozuna: { chico: 3 }, Otilio: { gde: 1 } })]);
    assert.equal(editor.tabla.total.pedido, 10);
    assert.equal(editor.clientesParaCrudos[3].resumen.get('gde c/c').cubierto, true);
    assert.equal(editor.clientesParaCrudos[4].resumen.get('chico c/c').pedido, 3);
    primera.emitir([], true);
    assert.equal(editor.tabla.total.pedido, 10);
    primera.emitir([pedido({ Otilio: { gde: 0 } })]);
    assert.equal(editor.tabla.total.pedido, 0);
    assert.equal(editor.tabla.total.taras, 9);
    editor.cargarPedidoReferenciaDelDia('2026-12-15');
    assert.equal(primera.detenida, true);
    escuchas[1].emitir([pedido({ '8a': { med: 2 } })]);
    primera.emitir([pedido({ Otilio: { gde: 20 } })]);
    assert.equal(editor.tabla.total.pedido, 2);
    assert.equal(JSON.stringify(editor.clienteCrudos), antes);
  } finally { editor.$destroy(); }
  assert.equal(escuchas[1].detenida, true);
});
