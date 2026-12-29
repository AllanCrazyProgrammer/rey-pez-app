const { test } = require('node:test');
const assert = require('node:assert/strict');
const Vue = require('vue');
const { loadSource, vueOptions } = require('../scripts/helpers/embarques-source.cjs');
const revision = loadSource('src/utils/revisionPedidoEmbarque.js');
const { embarquePedidoMixin } = loadSource('src/views/Embarques/mixins/embarquePedidoMixin.js');
const { embarqueCrudosMixin } = loadSource('src/views/Embarques/mixins/embarqueCrudosMixin.js');
const { computed } = vueOptions('src/views/Embarques/NuevoEmbarque.vue', ['computed'], revision);
const barra = vueOptions('src/views/Embarques/components/ProgresoEmbarque.vue',
  ['computed', 'data', 'props'], loadSource('src/utils/progresoEmbarque.js'));

function editor(t, productos = {}, crudos = {}, embarque = {}) {
  const vue = new Vue({
    mixins: [embarquePedidoMixin, embarqueCrudosMixin],
    data: () => ({
      embarque: { fecha: '2026-12-28', ...embarque },
      productosPorCliente: { 1: [], 2: [], 3: [], 4: [], 5: [], ...productos },
      clienteCrudos: crudos, clientesPersonalizados: []
    }),
    computed: { revisionPedido: computed.revisionPedido, resumenPedido: computed.resumenPedido },
    methods: {
      obtenerNombreCliente(id) { return this.clientesPersonalizados.find(c => c.id === id)?.nombre || 'Cliente ' + id; },
      fichaColorCliente: () => ({}),
      escucharPedidosFecha(fecha, recibir) {
        this.emitir = (pedidos, fromCache = false) => recibir({
          metadata: { fromCache }, docs: pedidos.map(dato => ({ data: () => ({ ...dato, fecha }) }))
        });
        return () => {};
      }
    }
  });
  t.after(() => vue.$destroy());
  vue.cargarPedidoReferenciaDelDia();
  return vue;
}
const pedido = (medida, kilos, mas = {}) => ({ medida, kilos, tipo: 'S/H20', ...mas });
const producto = (id, medida, kilos, mas = {}) => ({ id, medida, tipo: 's/h20', kilos: [kilos], ...mas });
const crudo = pedidos => ({ tipo: 'crudo', pedidos });
const limpio = clientes => ({ tipo: 'limpio', ...clientes });

test('Ozuna: reconoce las pesadas por talla y tipo y abre la tarjeta con kilos', t => {
  const vm = editor(t, { 4: [
    producto('vacia', '51/60 ahumada hacer 180', 0),
    producto('31', '31/35', 501),
    producto('51', '51/60', 65, { tipo: 's/h2o' })
  ] });
  vm.emitir([limpio({ ozuna: [
    pedido('31/35 hacer 100', 600),
    pedido('51/60', 600, { tipo: '.7 y .3' }),
    pedido('51/60', 300, { etiqueta: 'ahumada', proveedor: 'hacer 180' })
  ] })]);
  assert.deepEqual(vm.revisionPedido.map(f => [f.medida, f.tipo, f.cargado, f.pedido, f.diferencia, f.productoId]), [
    ['31/35 hacer 100', 'S/H20', 501, 600, -99, '31'],
    ['51/60', '.7 y .3', 0, 600, -600, undefined],
    ['51/60 ahumada hacer 180', 'S/H20', 65, 300, -235, '51']
  ]);
  assert.equal(vm.resumenPedido.excedentes.length, 0);
  assert.equal(revision.totalDiferencias(vm.resumenPedido.faltantes), 'Limpio 934 kg');
  Vue.set(vm.productosPorCliente[4][0].kilos, 0, 235);
  assert.equal(vm.revisionPedido[2].estado, 'exacto');
  assert.equal(vm.resumenPedido.cubiertas, 1);
});

test('una talla sin etiqueta requiere un solo destino del mismo cliente y tipo', t => {
  const vm = editor(t, { 4: [
    producto('simple', '51/60', 65),
    producto('otra', '51/60 selecta', 25),
    producto('agua', '51/60', 40, { tipo: 'c/h20' })
  ] });
  const ahumada = pedido('51/60 ahumada hacer 180', 300);
  const selecta = pedido('51/60 selecta hacer 50 kg', 100);
  vm.emitir([limpio({ ozuna: [ahumada, selecta] })]);
  assert.deepEqual(vm.revisionPedido.map(f => [f.cargado, f.estado]), [
    [0, 'falta'], [25, 'falta'], [65, 'extra'], [40, 'extra']
  ]);
  vm.emitir([limpio({ ozuna: [ahumada], catarro: [selecta] })]);
  assert.deepEqual(vm.revisionPedido.map(f => [f.cliente.id, f.cargado, f.estado]), [
    ['2', 0, 'falta'], ['4', 65, 'falta'], ['4', 25, 'extra'], ['4', 40, 'extra']
  ]);
  vm.emitir([limpio({ ozuna: [ahumada, pedido('51/60', 65)] })]);
  assert.deepEqual(vm.revisionPedido.map(f => f.cargado), [0, 65, 25, 40]);
});

test('la equivalencia conserva tipos personalizados, etiquetas explícitas y los límites de la talla', t => {
  const vm = editor(t, { 4: [
    producto('pdf', '51/60', 15, { nombreAlternativoPDF: '51/60 selecta' }),
    producto('otraTalla', '51/6', 10),
    producto('neto', '51/60', 30, { tipo: 'c/h20', camaronNeto: 0.7 }),
    producto('especial', '51/60', 40, { tipo: 'otro', tipoPersonalizado: '1.3 y .2' }),
    producto('sinTipo', '41/50', 20, { tipo: '' })
  ] });
  vm.emitir([limpio({ ozuna: [
    pedido('51/60 ahumada', 300),
    pedido('51/60 ahumada', 20, { tipo: '.7 y .3' }),
    pedido('51/60 ahumada', 10, { tipo: '.7 y .3' }),
    pedido('51/60 ahumada', 40, { tipo: '1.3 y .2' }),
    pedido('51/60', 50, { tipo: 'C/H20' }),
    pedido('41/50 ahumada', 60)
  ] })]);
  assert.deepEqual(vm.revisionPedido.map(f => [f.productoId, f.cargado, f.estado]), [
    [undefined, 0, 'falta'], ['neto', 30, 'exacto'], ['especial', 40, 'exacto'],
    [undefined, 0, 'falta'], [undefined, 0, 'falta'],
    ['pdf', 15, 'extra'], ['otraTalla', 10, 'extra'], ['sinTipo', 20, 'extra']
  ]);
});

test('Ozuna: Reportado cierra los dos faltantes sin cambiar los kilos y se puede deshacer', t => {
  const especial = producto('especial', '51/60 maquila', 594, {
    tipo: 'c/h20', camaronNeto: 0.7, nombreAlternativoPDF: '51/60', taras: [25], reporteTaras: [25]
  });
  const ahumada = producto('ahumada', '51/60', 267, { taras: [11], reporteTaras: [11] });
  const vm = editor(t, { 4: [especial, ahumada] });
  vm.emitir([limpio({ ozuna: [
    pedido('51/60', 600, { tipo: '.7 y .3' }),
    pedido('51/60 ahumada hacer 180', 300)
  ] })]);
  // «Pendiente · Reportado» sigue pendiente hasta marcar como completo.
  assert.equal(revision.totalDiferencias(vm.resumenPedido.faltantes), 'Limpio 39 kg');
  Vue.set(especial, 'completadoManual', true);
  assert.equal(revision.totalDiferencias(vm.resumenPedido.faltantes), 'Limpio 33 kg');
  Vue.set(ahumada, 'completadoManual', true);
  assert.equal(vm.resumenPedido.avance.porcentaje, 100);
  assert.equal(vm.resumenPedido.cubiertas, 2);
  assert.equal(vm.resumenPedido.faltantes.length, 0);
  assert.equal(vm.resumenPedido.excedentes.length, 0);
  assert.deepEqual(vm.revisionPedido.map(f => [f.cargado, f.pedido, revision.diferenciaRevision(f)]), [
    [594, 600, 'Completado'], [267, 300, 'Completado']
  ]);
  const texto = revision.textoRevision(revision.agruparPorCliente(vm.revisionPedido), 'Todas', '28/12/2026', 1);
  assert.match(texto, /Completado \(594 de 600 kg\)/);
  assert.doesNotMatch(texto, /Faltan/);
  especial.completadoManual = false;
  assert.deepEqual(vm.resumenPedido.faltantes.map(f => f.diferencia), [-6]);
  assert.equal(vm.resumenPedido.avance.porcentaje, 50);
});

test('en una medida dividida cuentan todas las tarjetas con pesada y se ignoran las vacías', t => {
  const a = producto('a', '31/35', 105, { taras: [4], completadoManual: true });
  const b = producto('b', '31/35', 120, { taras: [5], completadoManual: false });
  const vm = editor(t, { 4: [producto('vacia', '31/35', 0), a, b] });
  vm.emitir([limpio({ ozuna: [pedido('31/35', 10, { esTara: true })] })]);
  assert.equal(revision.totalDiferencias(vm.resumenPedido.faltantes), 'Limpio 1 tara');
  b.completadoManual = true;
  assert.equal(vm.resumenPedido.cubiertas, 1);
  assert.equal(revision.avanceRevision(vm.revisionPedido[0]), '9 de 10 taras');
  a.completadoManual = false;
  assert.equal(vm.resumenPedido.cubiertas, 0);
});

test('marcar como completo no oculta excedentes ni inventa un pedido', t => {
  const vm = editor(t, { 4: [
    producto('extra', '31/35', 18, { completadoManual: true }),
    producto('exceso', '51/60', 115, { completadoManual: true })
  ] });
  vm.emitir([limpio({ ozuna: [pedido('51/60', 100)], catarro: [pedido('51/60', 100)] })]);
  assert.deepEqual(vm.resumenPedido.excedentes.map(f => f.estado), ['exceso', 'extra']);
  assert.equal(vm.resumenPedido.faltantes.length, 1);
  assert.equal(vm.resumenPedido.faltantes[0].cliente.id, '2');
});

test('el peso global puede alcanzar 100 % con una medida faltante para otro cliente', t => {
  const vm = editor(t, { 1: [producto('a', '51/60', 120)], 2: [producto('b', '51/60', 80)] });
  vm.emitir([limpio({ joselito: [pedido('51/60', 100)], catarro: [pedido('51/60', 100)] })]);
  const antes = JSON.stringify(vm.productosPorCliente);
  const { pedidas, cubiertas, faltantes, excedentes, avance } = vm.resumenPedido;
  assert.deepEqual([pedidas, cubiertas, avance.porcentaje], [2, 1, 50]);
  assert.deepEqual(faltantes.map(f => [f.productoId, f.diferencia]), [['b', -20]]);
  assert.deepEqual(excedentes.map(f => [f.productoId, f.diferencia]), [['a', 20]]);
  assert.equal(JSON.stringify(vm.productosPorCliente), antes);
  Vue.set(vm.productosPorCliente[2][0].kilos, 0, 100);
  assert.equal(vm.resumenPedido.avance.porcentaje, 100);
  assert.equal(vm.resumenPedido.faltantes.length, 0);
});

test('suma tarjetas repetidas por kilos netos, conserva la medida original al editar el PDF y separa variantes', t => {
  const vm = editor(t, { 3: [
    producto('a', '51/60', '33,5', { tipo: 's/h2o', restarTaras: true, taras: [1],
      origenPedido: { nombre: '51/60 Río sellado', medida: '51/60' }, nombreAlternativoPDF: 'Grande' }),
    producto('b', '51/60', 30, { nombreAlternativoPDF: '51/60 Río sellado', completadoManual: true }),
    producto('c', '51/60', 25, { tipo: 'c/h20', reporteTaras: [10], reporteBolsas: [25] }),
    producto('d', '51/60', 80, { taras: [2], tarasExtra: [1] })
  ] });
  vm.emitir([limpio({ otilio: [
    pedido('51/60', 80, { proveedor: 'Río', nota: 'Sellado' }),
    pedido('51/60', 30, { tipo: 'C/H20' }),
    pedido('51/60', 3, { esTara: true }),
    pedido('51/60', 15, { nota: 'Kileado' })
  ] })]);
  assert.deepEqual(vm.revisionPedido.map(f => [f.medida, f.tipo, f.unidad, f.cargado, f.diferencia]), [
    ['51/60 Río sellado', 'S/H20', 'kg', 60.5, -19.5],
    ['51/60', 'C/H20', 'kg', 25, -5],
    ['51/60', 'S/H20', 'taras', 3, 0],
    ['51/60 kileado', 'S/H20', 'kg', 0, -15]
  ]);
  assert.equal(vm.revisionPedido[3].productoId, undefined);
});

test('los crudos conservan alias, sobrantes, varias partidas, tallas cambiadas y omisiones', t => {
  const vm = editor(t, {}, { 1: [
    { items: [{ talla: 'Med', taras: '2-19', sobrante: '1-10', sobrante2: '1-12' }] },
    { items: [{ talla: 'Med c/c', taras: '3-19' }, { talla: 'Extra grande', taras: '1-19' }] }
  ] }, {
    columnasCrudos: { especial: { origen: 'extra c/c', talla: 'Extra grande' } },
    omisionesCrudos: { [JSON.stringify(['1', 'gde c/c'])]: true }
  });
  const antes = JSON.stringify(vm.clienteCrudos);
  vm.emitir([crudo({ '8a': { Med: 4, Gde: 10, Extra: 4 } }), crudo({ Joselito: { Med: 2 } })]);
  assert.deepEqual(vm.revisionPedido.map(f => [f.clave, f.pedido, f.cargado, f.estado]), [
    ['med c/c', 6, 7, 'exceso'], ['extra grande', 4, 1, 'falta']
  ]);
  assert.equal(vm.resumenPedido.avance.crudo, 1);
  assert.equal(JSON.stringify(vm.clienteCrudos), antes);
});

test('la presentación .7 y .3 del esqueleto queda separada de C/H20 de la misma medida', t => {
  const vm = editor(t, { 4: [
    producto('agua', '51/60', 100, { tipo: 'c/h20', camaronNeto: 0.65 }),
    producto('especial', '51/60', 80, { tipo: 'c/h20', camaronNeto: '0.7' })
  ] });
  vm.emitir([limpio({ ozuna: [
    pedido('51/60', 90, { tipo: '.7 y .3' }), pedido('51/60', 90, { tipo: 'C/H20' })
  ] })]);
  assert.deepEqual(vm.revisionPedido.map(f => [f.productoId, f.tipo, f.diferencia]), [
    ['especial', '.7 y .3', -10], ['agua', 'C/H20', 10]
  ]);
});

test('en pedidos mixtos las taras de crudo se comparan en su celda y no como producto limpio', t => {
  const vm = editor(t, { 1: [producto('a', 'Med-Esp', 40)] },
    { 1: [{ items: [{ talla: 'Med-Esp c/c', taras: '3-19' }] }] });
  vm.emitir([limpio({ joselito: [pedido('Med-Esp', 40), pedido('Med-Esp', 2, { tipo: 'crudo', esTara: true })] }),
    crudo({ '8a': { 'Med Esp': 3 } })]);
  assert.deepEqual(vm.revisionPedido.map(f => [f.clase, f.pedido, f.cargado, f.unidad]), [
    ['limpio', 40, 40, 'kg'], ['crudo', 5, 3, 'taras']
  ]);
  assert.equal(vm.resumenPedido.faltantes[0].clave, 'med-esp c/c');
});

test('el crudo pedido por kilos usa los kilos de la celda y no duplica la captura como taras extra', t => {
  const vm = editor(t, {}, { 1: [{ items: [{ talla: 'PacSC', taras: '2-15', sobrante: '1-5' }] }] });
  vm.emitir([limpio({ joselito: [pedido('PacSC', 50, { tipo: 'crudo' })] })]);
  assert.deepEqual(vm.revisionPedido.map(f => [f.clase, f.unidad, f.cargado, f.diferencia]), [
    ['crudo', 'kg', 35, -15]
  ]);
  assert.equal(revision.totalDiferencias(vm.resumenPedido.faltantes), 'Crudo 15 kg');
});

test('capturar taras antes del peso no infla la cantidad por surtir y los campos inválidos se señalan', t => {
  const vm = editor(t, { 2: [
    producto('a', '21/25', 0, { restarTaras: true, taras: [2] }),
    producto('b', '31/35', 'error')
  ] });
  vm.emitir([limpio({ catarro: [pedido('21/25', 20), pedido('31/35', 40)] })]);
  assert.equal(revision.totalDiferencias(vm.resumenPedido.faltantes), 'Limpio 60 kg');
  assert.match(vm.revisionPedido[0].aviso, /negativa/);
  assert.match(vm.revisionPedido[1].aviso, /no numéricos/);
  assert.equal(vm.productosPorCliente[2][1].kilos[0], 'error');
});

test('la captura extra no aumenta las medidas cubiertas y un esqueleto vacío no es un excedente', t => {
  const vm = editor(t, { 4: [producto('a', '36/40', 99), producto('b', '16/20', 0)] },
    { 4: [{ items: [{ talla: 'Med', taras: '6-19' }, { talla: 'Gde' }] }] });
  vm.emitir([limpio({ ozuna: [pedido('41/50', 40)] })]);
  assert.deepEqual(vm.revisionPedido.map(f => f.estado), ['falta', 'extra', 'extra']);
  assert.equal(vm.resumenPedido.pedidas, 1);
  assert.equal(vm.resumenPedido.avance.porcentaje, 0);
  vm.emitir([]);
  assert.equal(vm.resumenPedido.pedidas, 0);
  assert.equal(vm.resumenPedido.avance.porcentaje, 0);
  assert.equal(vm.resumenPedido.excedentes.length, 2);
});

test('la caché recupera la referencia una vez y no revive pedidos eliminados al confirmar', t => {
  const vm = editor(t, { 2: ['a', 'b'].map(id => producto(id, '16/20', 0, { pedidoReferencia: { kilos: 90 } })) },
    { 2: [{ items: [{ talla: 'Med', pedidoReferencia: { taras: 5 } }] }] });
  vm.emitir([], true);
  assert.deepEqual(vm.resumenPedido.faltantes.map(f => f.pedido), [90, 5]);
  vm.emitir([]);
  assert.deepEqual(vm.revisionPedido, []);
  vm.emitir([crudo({ Catarro: { Med: 2 } })]);
  vm.emitir([], true);
  assert.equal(vm.resumenPedido.faltantes[0].pedido, 2);
});

test('un cliente sin ficha se ve antes de agregarlo y se vincula sin duplicar ni guardar el pedido', async t => {
  const vm = editor(t);
  vm.emitir([limpio({ clientesTemporales: { a: { nombre: 'Tienda', pedidos: [pedido('41/50', 90)] } } }),
    crudo({ Tienda: { Med: 3 } })]);
  assert.equal(vm.revisionPedido.length, 2);
  assert.ok(vm.revisionPedido.every(f => f.cliente.sinFicha));
  assert.deepEqual(vm.pedidoReferenciaPorCliente, {});
  assert.deepEqual(vm.pedidoReferenciaCrudosPorCliente, {});
  const pesoDelDia = () => barra.computed.progreso.call({
    pedidoLimpio: vm.pedidoReferenciaPorCliente, pedidoCrudo: vm.pedidoCrudosEmbarque,
    pedidosSinCliente: vm.pedidosSinCliente
  }).pedidoTotal;
  assert.equal(pesoDelDia(), 90 + 3 * 19);
  vm.clientesPersonalizados.push({ id: 'local', nombre: 'Tienda' });
  Vue.set(vm.productosPorCliente, 'local', [producto('a', '41/50', 95)]);
  await Vue.nextTick();
  assert.equal(vm.revisionPedido.length, 2);
  assert.ok(vm.revisionPedido.every(f => f.cliente.id === 'local'));
  assert.equal(vm.resumenPedido.cubiertas, 1);
  assert.equal(pesoDelDia(), 90 + 3 * 19);
  vm.cargarPedidoReferenciaDelDia('2026-12-29');
  assert.equal(vm.resumenPedido.pedidas, 0);
  assert.equal(pesoDelDia(), 0);
});

test('el total de faltantes separa las taras de limpio y de crudo y nunca descuenta excedentes', t => {
  const vm = editor(t, { 1: [producto('a', '51/60', 120)], 2: [producto('b', '51/60', 80)] });
  vm.emitir([limpio({ joselito: [pedido('51/60', 100)], catarro: [pedido('51/60', 100)],
    otilio: [pedido('41/50', 1, { esTara: true })], ozuna: [pedido('26/30', '50,5')] }),
    crudo({ Catarro: { Jumbo: 2 } })]);
  assert.equal(revision.totalDiferencias(vm.resumenPedido.faltantes), 'Limpio 70.5 kg y 1 tara · Crudo 2 taras');
  assert.equal(revision.totalDiferencias(vm.resumenPedido.excedentes), 'Limpio 20 kg');
  assert.equal(revision.totalDiferencias([]), '');
});

test('una medida sin tipo se asocia solo si no se confunden variantes', t => {
  const vm = editor(t, { 3: [producto('a', '16/20', 80), producto('b', '26/30', 40, { tipo: '' })] });
  vm.emitir([limpio({ otilio: [pedido('16/20', 80, { tipo: '' }), pedido('26/30', 40),
    pedido('26/30', 40, { tipo: 'C/H20' })] })]);
  assert.equal(vm.resumenPedido.pedidas, 3);
  assert.equal(vm.resumenPedido.cubiertas, 1);
  assert.equal(vm.resumenPedido.excedentes[0].productoId, 'b');
  assert.equal(vm.resumenPedido.faltantes.length, 2);
});

test('las dos vistas de avance distinguen el peso total de los pedidos cubiertos y los datos locales', t => {
  const vm = editor(t, { 1: [producto('a', '51/60', 120)], 2: [producto('b', '51/60', 80)] });
  vm.emitir([limpio({ joselito: [pedido('51/60', 100)], catarro: [pedido('51/60', 100)] })]);
  const progreso = new Vue({ ...barra, propsData: {
    confirmado: true, revision: vm.resumenPedido, pesado: { limpio: { kilos: 200 } },
    pedidoLimpio: vm.pedidoReferenciaPorCliente
  } });
  t.after(() => progreso.$destroy());
  assert.equal(progreso.avance.porcentaje, 50);
  progreso.porMedida = false;
  assert.equal(progreso.avance.porcentaje, 100);
  assert.equal(progreso.completo, false);
  Vue.set(vm.productosPorCliente[2][0].kilos, 0, 100);
  progreso.revision = vm.resumenPedido;
  assert.equal(progreso.completo, true);
  progreso.confirmado = false;
  assert.equal(progreso.completo, false);
  progreso.cargando = true;
  assert.equal(progreso.avance.porcentaje, 0);
});

test('texto para copiar por cliente, sin precios, con unidades y aviso local', t => {
  const vm = editor(t, { 2: [producto('a', '21/25', 80, { precio: 4356 })] });
  vm.emitir([limpio({ catarro: [pedido('21/25', 100)], otilio: [pedido('16/20', 100)] }),
    crudo({ Catarro: { Med: 1 } })]);
  const filas = vm.resumenPedido.faltantes.filter(f => f.cliente.id === '2');
  const texto = revision.textoRevision(revision.agruparPorCliente(filas), 'Faltantes', '28/12/2026', 2, true);
  assert.match(texto, /28\/12\/2026 · Camión 2/);
  assert.match(texto, /Datos locales sin confirmar/);
  assert.match(texto, /Faltan 20 kg/);
  assert.match(texto, /Falta 1 tara/);
  assert.doesNotMatch(texto, /16\/20|Cliente 3|4356/);
});

test('no redondea a 100 % si todavía falta una línea de un pedido grande', () => {
  const filas = Array.from({ length: 220 }, (_, i) => ({ clase: 'crudo', pedido: 2, estado: i ? 'exacto' : 'falta' }));
  assert.equal(revision.resumenRevision(filas).avance.porcentaje, 99);
});
