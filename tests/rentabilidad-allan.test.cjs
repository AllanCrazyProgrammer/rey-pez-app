const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');

const { calcularRentabilidadAllan: reporte } = loadSource('src/utils/rentabilidadAllan.js');
const { analizarCuentasAllan } = loadSource('src/utils/cuentasAllan.js');
const venta = (cliente, kilos, kilosCrudo, importe, costo) =>
  ({ cliente, kilos, kilosCrudo, importe, costo, fecha: '2026-11-30' });
const lotes = [
  {
    producto: 'Mediano', proveedor: 'Mar Azul', fecha: '2026-10-15',
    ventas: [venta('Ana', 2, 2.5, 400, 250), venta('Luis', 1, 1, 90, 100), venta(' ANA ', 0.4, 0.5, 80, 50)],
    gastos: [{ monto: 4, fecha: '2026-11-29' }, { monto: 6, fecha: '2026-12-01' }]
  },
  {
    producto: 'mediano', proveedor: 'Sur', fecha: '2026-11-03',
    ventas: [{ ...venta('Ana', 0.2, 0.3, 30, 20), fecha: '2026-12-01' }],
    gastos: [{ monto: 5, fecha: '2026-12-03' }]
  },
  {
    producto: 'Grande', proveedor: 'MAR  AZUL', fecha: '2026-12-03',
    ventas: [], gastos: [{ monto: 12, fecha: '2026-12-04' }]
  }
];

test('cliente agrupa ventas y reparte los gastos de cada lote según el crudo usado', () => {
  const { filas } = reporte(lotes, 'cliente');
  assert.equal(filas.length, 3);
  assert.deepEqual(filas[0], {
    clave: 'ana', etiqueta: 'Ana', kilos: 2.6, kilosCrudo: 3.3, ventas: 510, costo: 320,
    utilidadBruta: 190, gastos: 12.5, utilidadNeta: 177.5, margenNeto: 177.5 * 100 / 510
  });
  const luis = filas.find(f => f.clave === 'luis');
  assert.equal(luis.gastos, 2.5);
  assert.equal(luis.utilidadNeta, -12.5);
  assert.ok(luis.margenNeto < 0);
  const sinVentas = filas.find(f => f.clave === '');
  assert.equal(sinVentas.utilidadNeta, -12);
  assert.equal(sinVentas.margenNeto, null);
});

test('el reparto conserva los centavos, incluso con kilos iguales en distinto orden', () => {
  const ventas = ['B', 'C', 'A'].map(cliente => venta(cliente, 1, 1, 10, 5));
  const reparto = lista => reporte([{ ventas: lista, gastos: [{ monto: 1.01 }] }]).filas
    .map(f => [f.clave, f.gastos]).sort();
  const esperado = [['a', 0.34], ['b', 0.34], ['c', 0.33]];
  assert.deepEqual(reparto(ventas), esperado);
  assert.deepEqual(reparto([...ventas].reverse()), esperado);
});

test('producto y proveedor incorporan los gastos directos de sus lotes, aun sin ventas', () => {
  const productos = reporte(lotes, 'producto').filas;
  assert.deepEqual(productos.map(f => [f.clave, f.gastos, f.utilidadNeta]), [
    ['mediano', 15, 165], ['grande', 12, -12]
  ]);
  const proveedores = reporte(lotes, 'proveedor').filas;
  assert.deepEqual(proveedores.map(f => [f.clave, f.gastos, f.utilidadNeta]), [
    ['mar azul', 22, 148], ['sur', 5, 5]
  ]);
});

test('mes usa las fechas de venta y gasto, conserva pérdidas y separa fechas desconocidas', () => {
  const filas = reporte([...lotes, { gastos: [{ monto: 1 }, { monto: 3, fecha: '2027-01-01' }] }], 'mes').filas;
  assert.deepEqual(filas.map(f => [f.clave, f.ventas, f.costo, f.gastos, f.utilidadNeta]), [
    ['2027-01', 0, 0, 3, -3], ['2026-12', 30, 20, 23, -13],
    ['2026-11', 570, 400, 4, 166], ['', 0, 0, 1, -1]
  ]);
});

test('cada agrupación cuadra con el total y el margen se obtiene de las ventas totales', () => {
  const antes = JSON.stringify(lotes);
  for (const por of ['cliente', 'producto', 'proveedor', 'mes']) {
    assert.deepEqual(reporte(lotes, por).totales, {
      clave: 'total', etiqueta: 'Total', kilos: 3.6, kilosCrudo: 4.3, ventas: 600, costo: 420,
      utilidadBruta: 180, gastos: 27, utilidadNeta: 153, margenNeto: 25.5
    });
  }
  assert.equal(JSON.stringify(lotes), antes);
});

test('descarta ventas sin costo asignado y conserva costo cero explícito', () => {
  const ventas = [undefined, null, '', NaN, 0].map(costo => venta('A', 1, 1, 50, costo));
  const { totales } = reporte([{ ventas }]);
  assert.equal(totales.ventas, 50);
  assert.equal(totales.margenNeto, 100);
  assert.equal(reporte([]).totales.margenNeto, null);
  assert.deepEqual(reporte([]).filas, []);
});

test('venta histórica parcialmente costeada usa solo los segmentos asignados a lotes', () => {
  const entradas = [1, 2].map(n => ({
    id: String(n), fecha: '2026-10-01', producto: 'G', kilos: 3, precio: 100,
    gastos: [{ id: 'g', fecha: '2026-10-01', monto: 1.25 }]
  }));
  const ventas = [{ id: 'v', fecha: '2026-10-02', cliente: 'Ana', producto: 'G', kilos: 8, kilosCrudo: 10, totalVenta: 150 }];
  const cuentas = analizarCuentasAllan({ entradas, ventas });
  assert.equal(cuentas.resumen.sinCostear, 480);
  for (const por of ['cliente', 'producto', 'proveedor', 'mes']) {
    const { totales } = reporte(cuentas.lotes, por);
    assert.equal(totales.ventas, 720);
    assert.equal(totales.kilos, 4.8);
    assert.equal(totales.kilosCrudo, 6);
    assert.equal(totales.utilidadBruta, cuentas.resumen.utilidad);
    assert.equal(totales.utilidadNeta, 117.5);
    assert.equal(totales.utilidadNeta, cuentas.resumen.neta);
  }
});
