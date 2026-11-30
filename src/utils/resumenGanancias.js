// Resumen de ganancias por cliente que Rendimientos guarda en el embarque
// (`resumenGanancias`) para que otras pantallas (cuenta de Lorena) usen los
// mismos números sin volver a calcular.
// Autocontenido: sin imports (las pruebas lo cargan con un require vacío).

const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const r2 = (v) => Math.round(n(v) * 100) / 100;
const plano = (v) => (v || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/**
 * @param {object} limpios  gananciasCalculadas de Rendimientos (medida → resultado)
 * @param {object} crudos   gananciasCalculadasCrudos (talla → resultado)
 * @returns {{ version:number, lineas:Array, total:number }}
 */
export function construirResumenGanancias(limpios = {}, crudos = {}) {
  const lineas = [];
  Object.entries(limpios || {}).forEach(([medida, g]) => {
    if (!g) return;
    const tipo = g.macuil ? 'macuil' : 'limpio';
    const costoKg = g.macuil ? r2(g.macuil.costoKg) : r2(g.costoFinal);
    (g.detallesPorCliente || []).forEach(d => {
      if (d.noCuenta) return;
      const precio = n(d.precioVenta);
      if (!(precio > 0)) return;
      lineas.push({
        tipo,
        medida,
        cliente: d.cliente || '',
        kilos: n(d.totalEmbarcado),
        precio,
        costoKg,
        ganancia: Math.round(n(d.gananciaTotal)),
        sinCosto: !g.costoFuente || Boolean(g.sinRendimiento)
      });
    });
  });
  Object.entries(crudos || {}).forEach(([talla, g]) => {
    if (!g || g.sinKilos) return;
    (g.detallesPorCliente || []).forEach(d => {
      const precio = n(d.precioVenta);
      const kilos = n(d.kilos);
      if (!(precio > 0) || !(kilos > 0)) return;
      lineas.push({
        tipo: 'crudo',
        medida: talla,
        cliente: d.cliente || '',
        kilos: r2(kilos),
        precio,
        costoKg: r2(precio - n(d.gananciaUnitaria)),
        ganancia: Math.round(n(d.gananciaTotal)),
        sinCosto: !g.costoFuente
      });
    });
  });
  const total = lineas.reduce((s, l) => s + l.ganancia, 0);
  return { version: 1, lineas, total };
}

/** Mismo contenido (sin contar la fecha de cálculo). */
export function resumenesIguales(a, b) {
  const limpiar = (x) => JSON.stringify(x ? { lineas: x.lineas || [], total: x.total || 0 } : null);
  return limpiar(a) === limpiar(b);
}

/** Lorena aparece como "Veronica" o "Lorena" en el embarque (cliente id 5). */
export function esClienteLorena(nombre) {
  const t = plano(nombre);
  return t === 'veronica' || t === 'lorena' || t.startsWith('lorena ') || t.startsWith('veronica ');
}

/**
 * Ganancia del día de un cliente a partir de los resúmenes de los embarques
 * del día. Junta renglones iguales (misma medida, tipo y precio).
 * `medidasCliente`: medidas/tallas que el cliente llevó, para avisar cuáles no
 * tienen análisis de ganancia.
 */
export function gananciasDelCliente(resumenes = [], esDelCliente = esClienteLorena, medidasCliente = []) {
  const filas = new Map();
  let conResumen = 0;
  (resumenes || []).forEach(resumen => {
    if (!resumen || !Array.isArray(resumen.lineas)) return;
    conResumen += 1;
    resumen.lineas.forEach(l => {
      if (!esDelCliente(l.cliente)) return;
      const clave = `${l.tipo}__${plano(l.medida)}__${n(l.precio)}__${n(l.costoKg)}`;
      if (!filas.has(clave)) filas.set(clave, { tipo: l.tipo, medida: l.medida, precio: n(l.precio), costoKg: n(l.costoKg), kilos: 0, ganancia: 0, sinCosto: false });
      const f = filas.get(clave);
      f.kilos = r2(f.kilos + n(l.kilos));
      f.ganancia += n(l.ganancia);
      f.sinCosto = f.sinCosto || Boolean(l.sinCosto);
    });
  });
  const orden = { limpio: 0, macuil: 1, crudo: 2 };
  const lista = [...filas.values()].sort((a, b) => (orden[a.tipo] - orden[b.tipo]) || String(a.medida).localeCompare(String(b.medida), 'es', { numeric: true }));
  const analizadas = new Set(lista.map(f => plano(f.medida)));
  const sinAnalisis = [...new Set((medidasCliente || []).map(m => String(m || '').trim()).filter(Boolean))]
    .filter(m => !analizadas.has(plano(m)));
  return {
    filas: lista,
    venta: Math.round(lista.reduce((s, f) => s + f.kilos * f.precio, 0)),
    kilos: r2(lista.reduce((s, f) => s + f.kilos, 0)),
    total: lista.reduce((s, f) => s + f.ganancia, 0),
    sinAnalisis,
    sinResumen: conResumen === 0
  };
}
