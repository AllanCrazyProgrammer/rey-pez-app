const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');
const { cuentaInicio, despiqueHoy, deudaProveedores, pedidosHoy } = loadSource('src/utils/inicio.js');
const { calcularTotalesPedidoLimpio } = loadSource('src/utils/calculosPedidoLimpio.js');
const hoy = '2026-12-14';
const ayer = '2026-12-13';

test('Allan suma por proveedor, incluidos pagos al comprar, y omite lotes liquidados', () => {
  const entradas = [
    { id: 'a', proveedor: 'Costa Azul', kilos: 100, precio: 10, pagadoInicial: 200 },
    { id: 'b', proveedor: ' COSTA   AZUL ', kilos: 10, precio: 50 },
    { id: 'c', vendedor: 'Mar', kilos: 5, precio: 10 },
    { id: 'd', proveedor: 'Granja', kilos: 20, precio: 5, pagadoInicial: 100 }
  ];
  const resultado = deudaProveedores(entradas, [{ entradaId: 'a', monto: 300.01 }]);
  assert.equal(resultado.total, 1049.99);
  assert.equal(resultado.filas.length, 2);
  assert.equal(resultado.filas[0].deuda, 999.99);
  assert.deepEqual(resultado.filas[1], { nombre: 'Mar', deuda: 50 });
});

test('Ozuna conserva los abonos automáticos en el saldo, sin sumarlos al dinero recibido', () => {
  const cuenta = cuentaInicio([
    { fecha: hoy, totalGeneral: 1000, cobros: [{ monto: 150 }], abonos: [
      { descripcion: 'Venta de crudo: 2 taras × $100', monto: 200 },
      { monto: 300, fechaAbono: ayer, fechaRegistro: hoy + 'T14:00:00Z' }
    ] },
    { fecha: ayer, totalGeneral: 500, abonos: [
      { fechaAbono: hoy, monto: 250, descripcion: 'SPEI' },
      { fechaRegistro: '2026-12-15T03:10:00Z', monto: 35, esEfectivo: true }
    ] }
  ], 'Ozuna', hoy);
  assert.equal(cuenta.saldo, 865);
  assert.deepEqual(cuenta.abonos, [
    { cliente: 'Ozuna', detalle: 'SPEI', monto: 250 },
    { cliente: 'Ozuna', detalle: 'Efectivo', monto: 35 }
  ]);
});

test('Lorena calcula por fecha, descuenta fletes, respeta ajustes y agrupa depósitos repartidos', () => {
  const pieza = { stashItemId: 'deposito', fechaOriginalStash: hoy, metodo: 'Transferencia' };
  const cuentas = [
    { fecha: hoy, totalGeneralVenta: 500, cobros: [{ monto: '25' }], ajusteManual: 15,
      abonos: [{ ...pieza, monto: 100 }, { monto: 30, fechaOriginalStash: ayer, fechaAplicacion: hoy }] },
    { fecha: ayer, totalGeneralVenta: 200, abonos: [{ ...pieza, monto: 210 }] }
  ];
  const original = JSON.stringify(cuentas);
  const cuenta = cuentaInicio(cuentas, 'Lorena', hoy);
  assert.equal(cuenta.saldo, 360);
  assert.deepEqual(cuenta.abonos, [{ cliente: 'Lorena', detalle: 'Transferencia', monto: 310 }]);
  assert.equal(JSON.stringify(cuentas), original);
});

test('dos abonos manuales sin fecha ni identificador usan la fecha de la nota y siguen separados', () => {
  const data = { fecha: hoy, abonos: [{ monto: 40 }, { monto: 40 }] };
  assert.equal(cuentaInicio([data], 'Lorena', hoy).abonos.length, 2);
  assert.equal(cuentaInicio([data], 'Lorena', ayer).abonos.length, 0);
});

test('limpios agrupa pedidos y clientes temporales, con los factores y redondeos de Pedidos', () => {
  const documentos = [
    { tipo: 'limpio', otilio: [{ medida: '41/50', esTara: true, kilos: 2, tipo: '1.4' }],
      ozuna: [{ medida: '41-50', esTara: true, kilos: 2, esMaquila: true }],
      clientesTemporales: { id: { nombre: 'Mar', pedidos: [{ medida: '51/60', kilos: 50, tipo: 'C/H20' }] } } },
    { tipo: 'limpio', ozuna: [{ medida: '41/50', kilos: 75 }],
      clientesTemporales: { Mar: [{ medida: '51/60', kilos: 27 }] } }
  ];
  const [limpio, crudo] = pedidosHoy(documentos);
  const totales = documentos.map(calcularTotalesPedidoLimpio);
  assert.equal(limpio.kilos, totales[0].kilosTotal + totales[1].kilosTotal);
  assert.equal(limpio.taras, totales[0].tarasTotal + totales[1].tarasTotal);
  assert.deepEqual(limpio.clientes[0], { nombre: 'Ozuna', kilos: 125, taras: 5 });
  assert.equal(limpio.clientes.find(c => c.nombre === 'Mar').kilos, 60);
  assert.deepEqual(limpio.medidas, [
    { nombre: '41/50', kilos: 181, taras: 7 }, { nombre: '51/60', kilos: 59.5, taras: 1 }
  ]);
  assert.equal(crudo.kilos, 0);
});

test('crudos muestra kilos y taras por cliente y medida incluyendo columnas adicionales', () => {
  const [, crudo] = pedidosHoy([
    { tipo: 'crudo', columnas: ['Med', 'Cam s/c'], pedidos: { Otilio: { med: '2', 'cam s/c': 1 }, Ozuna: { med: 4 } } },
    { tipo: 'crudo', pedidos: { Otilio: { med: 2, extra: 0 } } }
  ]);
  assert.equal(crudo.kilos, 171);
  assert.equal(crudo.taras, 9);
  assert.deepEqual(crudo.clientes[0], { nombre: 'Otilio', kilos: 95, taras: 5 });
  assert.deepEqual(crudo.medidas, [
    { nombre: 'Cam s/c', kilos: 19, taras: 1 }, { nombre: 'Med c/c', kilos: 152, taras: 8 }
  ]);
});

test('despique suma solo personas y columnas vigentes, sin granel ni jornadas eliminadas', () => {
  const dia = {
    personas: { a: { nombre: 'A' }, b: { nombre: 'B' }, c: { nombre: 'C', eliminado: true } },
    columnas: { x: { medida: '41/50', precio: 10 }, y: { medida: '41 / 50', precio: 10 }, z: { eliminado: true } },
    pesos: { a: { x: 30.1, y: -1.2, z: 99 }, b: { y: 2.5 }, c: { x: 100 } },
    granel: { x: { kilos: 1234 } }
  };
  assert.deepEqual(despiqueHoy(dia), { kilos: 31.4, medidas: [{ medida: '41/50', kilos: 31.4 }] });
  assert.deepEqual(despiqueHoy({ ...dia, eliminado: true }), despiqueHoy());
});

test('Inicio escucha solo los pedidos y pesadas de hoy, coordina los saldos y cierra las seis lecturas', () => {
  const escuchas = new Map();
  const firestore = {
    collection: (_, nombre) => nombre, doc: (_, nombre, fecha) => nombre + '/' + fecha,
    orderBy: campo => campo, query: (nombre, filtro) => nombre + '/' + filtro,
    where: (...args) => args.join(''),
    onSnapshot(ref, opciones, recibir, error) {
      escuchas.set(ref, { recibir, error });
      return () => escuchas.delete(ref);
    }
  };
  const { observarInicio } = loadSource('src/services/inicio.js', { '@/firebase': {}, 'firebase/firestore': firestore });
  const datos = {};
  const cerrar = observarInicio(hoy, (clave, dato) => { datos[clave] = dato; });
  assert.equal(escuchas.size, 6);
  assert.ok(escuchas.has('pedidos/fecha==' + hoy));
  assert.ok(escuchas.has('pesadasDiarias/' + hoy));
  const compras = escuchas.get('cuentasAllanCamaronEntradas');
  const pagos = escuchas.get('cuentasAllanCamaronAbonos');
  const snapshot = (registros, fromCache = false) => ({
    metadata: { fromCache, hasPendingWrites: false }, empty: !registros.length,
    docs: registros.map(data => ({ id: 'uno', data: () => data }))
  });
  compras.recibir(snapshot([{ kilos: 10, precio: 30 }]));
  assert.equal(datos.proveedores, undefined);
  pagos.recibir(snapshot([], true));
  assert.equal(datos.proveedores.valor, null);
  pagos.recibir(snapshot([]));
  assert.equal(datos.proveedores.valor.total, 300);
  pagos.recibir(snapshot([{ entradaId: 'uno', monto: 120 }]));
  assert.equal(datos.proveedores.valor.total, 180);
  cerrar();
  assert.equal(escuchas.size, 0);
});

test('desglose de limpios conserva la captura original y agrupa tallas equivalentes en varios pedidos', () => {
  const { desglosePedido } = loadSource('src/utils/inicio.js');
  const [pedido] = pedidosHoy([
    { tipo: 'limpio', ozuna: [{ medida: '41/50', kilos: 2, esTara: true, tipo: 'C/H20' }],
      lorena: [{ medida: '41-50', kilos: 50 }] },
    { tipo: 'limpio', ozuna: [{ medida: '41-50', kilos: 25, nota: 'Sellado' }, { medida: '51/60', kilos: 100 }] }
  ]);
  const [cliente] = desglosePedido(pedido, 'clientes', 'Ozuna');
  assert.equal(cliente.lineas.length, 3);
  assert.equal(cliente.lineas[0].pedido, 2);
  assert.equal(cliente.lineas[0].unidad, 'taras');
  assert.equal(cliente.lineas[0].kilos, 39);
  assert.equal(cliente.lineas[1].detalle, 'Sellado');
  const grupos = desglosePedido(pedido, 'medidas');
  assert.equal(grupos.length, 2);
  assert.equal(grupos[0].kilos, 114);
  assert.deepEqual(grupos[0].lineas.map(l => l.cliente), ['Lorena', 'Ozuna', 'Ozuna']);
  assert.deepEqual(desglosePedido(pedido, 'medidas', '41-50'), [grupos[0]]);
  assert.deepEqual(desglosePedido(pedido, 'clientes', 'Eliminado'), []);
});

test('crudo desglosa cada medida por cliente y cada cliente por medida', () => {
  const { desglosePedido } = loadSource('src/utils/inicio.js');
  const [, pedido] = pedidosHoy([{ tipo: 'crudo', columnas: ['Med', 'Extra'],
    pedidos: { Ozuna: { med: 3, extra: 2 }, Otilio: { med: 1 } } }]);
  assert.deepEqual(desglosePedido(pedido, 'clientes', 'Ozuna')[0].lineas.map(l => l.kilos), [57, 38]);
  const [medida] = desglosePedido(pedido, 'medidas', 'Med c/c');
  assert.equal(medida.taras, 4);
  assert.deepEqual(medida.lineas.map(l => l.cliente), ['Ozuna', 'Otilio']);
});
