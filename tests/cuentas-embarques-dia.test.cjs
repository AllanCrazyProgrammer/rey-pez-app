const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');

const fecha = '2026-12-20';
const origen = loadSource('src/utils/cuentasPorEmbarque.js');
const carga = (id, kilos = 10, precio = 100) => ({
  fecha, embarqueId: id, clienteCrudos: {}, clientesSumarKgCatarro: { '2': false },
  productos: [{ medida: '41/50', kilos: [kilos], taras: [1], precio, esVenta: true }],
});

function entorno() {
  const notas = new Map();
  const escrituras = [];
  const snap = (id, data) => ({ id, data: () => data, exists: () => Boolean(data) });
  const escribir = (key, data) => {
    escrituras.push(key);
    notas.set(key, { ...notas.get(key), ...structuredClone(data) });
  };
  const servicio = loadSource('src/services/EmbarqueCuentasService.js', {
    'firebase/firestore': {
      getFirestore: () => ({}), collection: (_, nombre) => nombre,
      doc: (_, nombre, id) => nombre + '/' + id,
      query: (ref, ...filtros) => ({ ref, filtros }), where: (...args) => args,
      limit: n => n, orderBy: (...args) => args,
      async getDocs(q) {
        let docs = [...notas].filter(([key]) => key.startsWith((q.ref || q) + '/'))
          .map(([key, data]) => snap(key.split('/')[1], data));
        for (const [, op, valor] of (q.filtros || []).filter(Array.isArray)) {
          if (op === '==') docs = docs.filter(d => d.data().fecha === valor);
          if (op === '<') docs = docs.filter(d => d.data().fecha < valor);
        }
        return { docs, empty: !docs.length };
      },
      runTransaction: (_, fn) => fn({
        get: async key => snap(key.split('/')[1], notas.get(key)),
        set: escribir, update: escribir,
      }),
    },
  });
  return { servicio, notas, escrituras };
}

test('cada cliente tiene una sola cuenta por día y un mismo embarque solo entra una vez', async () => {
  const { servicio, notas, escrituras } = entorno();
  for (const nombre of ['Veronica', 'Ozuna', 'Catarro', 'Joselito', 'Otilio']) {
    const crear = servicio['crearCuenta' + nombre];
    const a = carga('uno');
    const b = carga('dos', 20, 90);
    await crear(a);
    let preguntas = 0;
    const confirmar = mensaje => {
      preguntas++;
      assert.match(mensaje, /¿Deseas fusionar este embarque/);
      assert.match(mensaje, /20\/12\/2026/);
      return true;
    };
    await crear([{ ...a, fecha: fecha + 'T12:00:00Z' }, b], null, confirmar);
    assert.equal(preguntas, 1);
    const antes = escrituras.length;
    await crear(b);
    assert.equal(escrituras.length, antes);
    const cuenta = notas.get('cuentas' + nombre + '/' + fecha);
    assert.deepEqual(cuenta.embarqueIds, ['uno', 'dos']);
    assert.deepEqual(cuenta.items.map(i => i.kilos), [10, 20]);
    if (nombre === 'Ozuna') assert.equal(cuenta.totalGeneral, 2800);
    else assert.equal(cuenta.totalGeneralVenta, 2800);
  }
  assert.equal(notas.size, 5);
  await servicio.crearCuentaVeronica({ ...carga('tres'), fecha: '2026-12-21' });
  assert.equal(notas.size, 6);
  assert.equal(notas.get('cuentasVeronica/2026-12-21').nuevoSaldoAcumulado, 3800);
  await assert.rejects(servicio.crearCuentaVeronica([carga('cuatro'), { ...carga('cinco'), fecha: '2026-12-21' }]), /misma fecha/);
});

test('Lorena conserva el costo de cada carga, abonos, ajuste, observación y productos editados', async () => {
  const { servicio, notas } = entorno();
  const a = { ...carga('uno'), costosPorMedida: { '41/50': 40 } };
  const b = { ...carga('dos'), costosPorMedida: { '41/50': 65 } };
  await servicio.crearCuentaVeronica(a);
  const clave = 'cuentasVeronica/' + fecha;
  const cuenta = notas.get(clave);
  cuenta.itemsVenta[0].precioVenta = 120;
  cuenta.itemsVenta[0].totalVenta = 1200;
  Object.assign(cuenta, {
    abonos: [{ monto: 200, stashItemId: 'a' }], cobros: [{ monto: 50 }],
    observacion: 'pendiente', ajusteManual: -80, notaBloqueada: true,
  });
  await servicio.crearCuentaVeronica(b, null, () => true);
  const final = notas.get(clave);
  assert.deepEqual(final.items.map(i => i.costo), [40, 65]);
  assert.equal(final.totalGeneral, 1050);
  assert.equal(final.totalGeneralVenta, 2200);
  assert.equal(final.nuevoSaldoAcumulado, 1870);
  assert.equal(final.observacion, 'pendiente');
  assert.equal(final.notaBloqueada, true);
  assert.equal(final.abonos[0].stashItemId, 'a');
});

test('Catarro redondea la suma una vez y encadena fletes, pagos y correcciones', async () => {
  const { servicio, notas } = entorno();
  const clave = 'cuentasCatarro/' + fecha;
  await servicio.crearCuentaCatarro(carga('uno', 1, 200.30));
  Object.assign(notas.get(clave), { abonos: [{ monto: 30 }], correcciones: [{ monto: 5 }] });
  notas.set('cuentasCatarro/siguiente', { fecha: '2026-12-21', totalGeneralVenta: 100, abonos: [] });
  await servicio.crearCuentaCatarro(carga('dos', 1, 200.30), null, () => true);
  const cuenta = notas.get(clave);
  assert.equal(cuenta.totalGeneralVenta, 401);
  assert.deepEqual(cuenta.cobros.map(c => c.monto), [100, 100]);
  assert.equal(cuenta.nuevoSaldoAcumulado, 166);
  assert.equal(notas.get('cuentasCatarro/siguiente').nuevoSaldoAcumulado, 266);
});

test('la nota PDF de Ozuna suma y luego actualiza solo su embarque, sin perder abonos', async () => {
  const { servicio, notas } = entorno();
  await servicio.crearCuentaOzuna(carga('a'));
  const cuenta = notas.get('cuentasOzuna/' + fecha);
  cuenta.abonos.push({ monto: 40, descripcion: 'Efectivo' });
  cuenta.cobros.push({ monto: 20 });
  const imprimir = (id, kg, confirmar) => servicio.sincronizarCuentaOzunaParaNota(carga(id, kg), id, confirmar);
  const cancelada = await imprimir('b', 20, () => false);
  assert.equal(cancelada.accion, 'cancelar');
  assert.equal(cancelada.datos, null);
  assert.equal(notas.get('cuentasOzuna/' + fecha), cuenta);
  assert.equal((await imprimir('b', 20, () => true)).datos.totalGeneral, 3000);
  assert.equal((await imprimir('a', 10)).accion, 'reusar');
  const { datos } = await imprimir('a', 12);
  assert.equal(datos.totalGeneral, 3200);
  assert.deepEqual(datos.abonos.map(a => a.monto), [100, 100, 40]);
  assert.equal(datos.totalSaldo, 2980);
  assert.equal((await imprimir('b', 20)).accion, 'reusar');
  notas.get('cuentasOzuna/' + fecha).items[0].kilos = 22;
  assert.equal((await imprimir('a', 15)).accion, 'manual');
});

test('un precio faltante no guarda media cuenta ni altera una ya creada', async () => {
  const { servicio, notas } = entorno();
  await assert.rejects(servicio.crearCuentaVeronica([carga('a'), carga('b', 10, 0)]), /precio/);
  assert.equal(notas.size, 0);
  await servicio.crearCuentaOzuna(carga('a'));
  await assert.rejects(servicio.crearCuentaOzuna(carga('b', 10, 0)), { code: 'cuenta-sin-precio' });
  assert.deepEqual(notas.get('cuentasOzuna/' + fecha).embarqueIds, ['a']);
});

test('una cuenta anterior sin origen solo admite la suma confirmada y mantiene su id', async () => {
  const { servicio, notas } = entorno();
  await servicio.crearCuentaVeronica(carga('uno'));
  const cuenta = notas.get('cuentasVeronica/' + fecha);
  delete cuenta.embarqueIds;
  notas.clear();
  notas.set('cuentasVeronica/antigua', cuenta);
  const respuesta = await servicio.crearCuentaVeronica(carga('dos'), null, mensaje => {
    assert.match(mensaje, /no identifica todos sus embarques/);
    return false;
  });
  assert.equal(respuesta, null);
  assert.equal(notas.get('cuentasVeronica/antigua'), cuenta);
  await assert.rejects(servicio.crearCuentaSegura('cuentasVeronica', fecha, {}, 'Veronica'), { code: 'cuenta-duplicada' });
  assert.equal(await servicio.crearCuentaVeronica(carga('dos'), null, () => true), 'antigua');
  await servicio.crearCuentaVeronica(carga('dos'));
  assert.equal(notas.size, 1);
  assert.equal(notas.get('cuentasVeronica/antigua').totalGeneralVenta, 2000);
});

test('las listas detectan crudos antiguos y actuales, separan clientes y muestran la fecha una sola vez', () => {
  const doc = (id, data) => ({ id, data: () => ({ fecha, ...data }) });
  const clientes = [{ id: '5', productos: carga('a').productos }, { id: '4', productos: carga('b').productos }];
  const docs = [
    doc('a', { clientes, productos: [{ ...carga('a').productos[0], clienteId: '5' }] }),
    doc('b', { clientesCrudos: { '5': [{ items: [{ taras: '2-19' }] }] } }),
    doc('otro', { clientes: [clientes[1]] }),
    doc('ayer', { clientes, fecha: '2026-12-19' }),
  ];
  const datos = origen.embarquesDeCliente(docs, '5', fecha);
  assert.deepEqual(datos.map(d => d.embarqueId), ['a', 'b']);
  assert.equal(datos[0].productos.length, 1);
  assert.equal(datos[1].clienteCrudos['5'].length, 1);
  assert.deepEqual(origen.marcarEmbarquesPendientes([], datos), [fecha]);
  const cuenta = { fecha, embarqueIds: ['a'] };
  assert.deepEqual(origen.marcarEmbarquesPendientes([cuenta], datos), []);
  assert.equal(cuenta.faltanEmbarques, true);
});

test('una pestaña abierta antes de la segunda carga no puede borrar sus partidas al autoguardar', async () => {
  const cuenta = { embarqueIds: ['a', 'b'], items: [1, 2] };
  const { veronicaCuentas } = loadSource('src/services/cuentas.service.js', {
    '@/firebase': { db: {} },
    'firebase/firestore': {
      doc: (_, coleccion, id) => coleccion + '/' + id,
      runTransaction: (_, fn) => fn({
        get: async () => ({ data: () => cuenta }),
        update: (_, datos) => Object.assign(cuenta, datos),
      }),
    },
  });
  await assert.rejects(veronicaCuentas.update(fecha, { items: [1] }, ['a']), { code: 'embarques-modificados' });
  assert.deepEqual(cuenta.items, [1, 2]);
  await veronicaCuentas.update(fecha, { items: [1, 2, 3] }, ['a', 'b']);
  assert.deepEqual(cuenta.items, [1, 2, 3]);
});

test('Crear cuenta de Lorena pregunta antes de escribir, cancelar no abre ni modifica y aceptar fusiona una sola vez', async t => {
  const { servicio, notas, escrituras } = entorno();
  const { embarqueCuentasMixin: mixin } = loadSource('src/views/Embarques/mixins/embarqueCuentasMixin.js', {
    '@/services/EmbarqueCuentasService': servicio,
    '@/services/cuentas.service': {},
    '@/stores/ui': {},
  });
  const fechaCaso = '2026-12-21';
  const clave = 'cuentasVeronica/' + fechaCaso;
  const preguntas = [], rutas = [], avisos = [];
  let aceptar = false;
  const ventana = global.window, alerta = global.alert;
  global.window = {
    location: { origin: 'https://reypez.test' },
    confirm(mensaje) {
      preguntas.push(mensaje);
      assert.equal(escrituras.length, 1);
      return aceptar;
    },
    open: ruta => rutas.push(ruta),
  };
  global.alert = mensaje => avisos.push(mensaje);
  t.after(() => { global.window = ventana; global.alert = alerta; });
  const vista = { ...mixin.data(), ...mixin.methods, $router: {}, clienteCrudos: {}, embarque: { fecha: fechaCaso } };
  const pulsar = async (id, kilos) => {
    vista.embarqueId = id;
    vista.embarque.productos = carga(id, kilos).productos;
    await vista.crearCuentaVeronica('5', vista.embarque.productos, []);
    assert.equal(vista.isCreatingAccount, false);
  };
  await pulsar('primero', 10);
  assert.equal(preguntas.length, 0);
  const original = structuredClone(notas.get(clave));
  rutas.length = avisos.length = 0;
  await pulsar('segundo', 15);
  assert.equal(preguntas.length, 1);
  assert.match(preguntas[0], /fusionar este embarque con la cuenta de Lorena \/ Verónica del 21\/12\/2026/);
  assert.match(preguntas[0], /\$1,000\.00[\s\S]+\$2,500\.00/);
  assert.deepEqual(notas.get(clave), original);
  assert.equal(escrituras.length, 1);
  assert.deepEqual(rutas, []);
  assert.deepEqual(avisos, []);
  aceptar = true;
  await pulsar('segundo', 15);
  assert.equal(preguntas.length, 2);
  assert.equal(notas.size, 1);
  assert.equal(notas.get(clave).totalGeneralVenta, 2500);
  assert.deepEqual(rutas, ['https://reypez.test/cuentas-veronica/2026-12-21?edit=true']);
  await pulsar('segundo', 15);
  assert.equal(preguntas.length, 2);
  assert.equal(escrituras.length, 2);
});

test('se conserva el abono recibido durante la pregunta y se rechaza una fusión si cambió la venta', async () => {
  const { servicio, notas } = entorno();
  const clave = 'cuentasVeronica/' + fecha;
  await servicio.crearCuentaVeronica(carga('a'));
  await servicio.crearCuentaVeronica(carga('b'), null, () => {
    notas.get(clave).abonos.push({ monto: 250 });
    return true;
  });
  assert.equal(notas.get(clave).nuevoSaldoAcumulado, 1750);
  await assert.rejects(servicio.crearCuentaVeronica(carga('c'), null, async () => {
    await servicio.crearCuentaVeronica(carga('d'), null, () => true);
    return true;
  }), /cuenta cambió/);
  assert.deepEqual(notas.get(clave).embarqueIds, ['a', 'b', 'd']);
});
