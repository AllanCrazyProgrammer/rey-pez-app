const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../src/utils/existenciasGranja.js'), 'utf8');
const helpers = import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));

const existencias = {
  Selecta: {
    a: { medida: '51/60 Granja', precio: 120, lotes: [{ kilos: 300 }, { kilos: 0.5 }] },
    b: { medida: '51/60 Granja', precio: 125, lotes: [{ kilos: 200 }] },
    c: { medida: '36/40', precio: 140, lotes: [{ kilos: 80 }] },
  },
  'Mar Azul': {
    a: { medida: '51/60  granja', lotes: [{ kilos: 50 }] },
  },
  Ozuna: {
    a: { medida: '61/70', lotes: [{ kilos: 40 }] },
  },
};

test('agrupa por proveedor + medida sin importar precio, espacios ni mayúsculas', async () => {
  const { opcionesGranja, claveGranja } = await helpers;
  const opciones = opcionesGranja(existencias);
  const selecta = opciones.find((o) => o.clave === claveGranja('Selecta', '51/60 granja'));
  assert.equal(selecta.kilos, 500, 'suma lotes de distintos precios e ignora lotes de 1 kg o menos');
  assert.equal(opciones.length, 4);
  assert.notEqual(claveGranja('Selecta', '51/60 Granja'), claveGranja('Mar Azul', '51/60 Granja'));
});

test('ordena por talla y deja las maquilas al final', async () => {
  const { opcionesGranja } = await helpers;
  const orden = opcionesGranja(existencias).map((o) => `${o.proveedor} ${o.medida}`);
  assert.deepEqual(orden, ['Selecta 36/40', 'Mar Azul 51/60  granja', 'Selecta 51/60 Granja', 'Ozuna 61/70']);
});

test('el total de granja solo suma lo marcado', async () => {
  const { resumenGranja, claveGranja } = await helpers;
  const marcadas = {
    [claveGranja('Selecta', '51/60 Granja')]: { proveedor: 'Selecta', medida: '51/60 Granja' },
    [claveGranja('Mar Azul', '51/60 granja')]: { proveedor: 'Mar Azul', medida: '51/60 granja' },
    [claveGranja('Selecta', '21/25')]: { proveedor: 'Selecta', medida: '21/25' },
  };
  const resumen = resumenGranja(existencias, marcadas);
  assert.equal(resumen.kilos, 550, 'una marca sin existencia no suma');
  assert.equal(resumen.renglones.length, 2);
  assert.equal(resumenGranja(existencias, {}).kilos, 0);
});

test('precio promedio ponderado por kilos de lo marcado; los kilos sin precio no lo mueven', async () => {
  const { resumenGranja, opcionesGranja, claveGranja } = await helpers;
  const selecta = opcionesGranja(existencias).find((o) => o.clave === claveGranja('Selecta', '51/60 Granja'));
  assert.equal(selecta.precioPromedio, (300 * 120 + 200 * 125) / 500);
  const marcadas = {
    [claveGranja('Selecta', '51/60 Granja')]: { proveedor: 'Selecta', medida: '51/60 Granja' },
    [claveGranja('Selecta', '36/40')]: { proveedor: 'Selecta', medida: '36/40' },
    [claveGranja('Mar Azul', '51/60 granja')]: { proveedor: 'Mar Azul', medida: '51/60 granja' },
  };
  const resumen = resumenGranja(existencias, marcadas);
  assert.equal(resumen.kilos, 630);
  assert.equal(resumen.kilosConPrecio, 580, 'Mar Azul no tiene precio');
  assert.equal(resumen.precioPromedio, (300 * 120 + 200 * 125 + 80 * 140) / 580);
  const sinPrecio = resumenGranja(existencias, { [claveGranja('Mar Azul', '51/60 granja')]: {} });
  assert.equal(sinPrecio.precioPromedio, null);
});

test('leerMarcasGranja ignora marcas apagadas y documentos vacíos', async () => {
  const { leerMarcasGranja } = await helpers;
  assert.deepEqual(leerMarcasGranja(undefined), {});
  assert.deepEqual(
    leerMarcasGranja({ marcadas: { 'a::b': { proveedor: 'A', medida: 'B' }, 'c::d': false } }),
    { 'a::b': { proveedor: 'A', medida: 'B' } }
  );
});
