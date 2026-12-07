// Costo de una talla de crudo leído del inventario de crudos (existenciasCrudos)
// para el modal de costo de Rendimientos. Pruebas: tests/costo-crudo-inventario.test.cjs
//
// Cada día de existenciasCrudos tiene entradas y salidas con
// { proveedor (el barco), producto, kilos, precio ($/kg, opcional) }.
// Los productos del inventario no se llaman como las tallas del embarque
// ("Pac Gde (med esp)" vs "Med-Esp c/c"). En el embarque, el campo "barco" de
// cada renglón de crudo trae a mano el producto y el barco ("pac gde maria",
// "m2 rey mar"). Con ese texto se busca el lote del inventario: barco +
// producto + costo, con los kilos que quedaban a la fecha del embarque.

const numero = (valor) => {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
};

const redondear1 = (n) => Math.round(n * 10) / 10;

// Días que un lote ya agotado sigue apareciendo como opción.
export const DIAS_LOTE_AGOTADO = 20;

export function fechaYMD(valor) {
  if (!valor) return '';
  if (typeof valor === 'string') {
    const m = valor.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  }
  let d;
  if (typeof valor === 'object' && typeof valor.toDate === 'function') d = valor.toDate();
  else if (typeof valor === 'object' && valor.seconds) d = new Date(valor.seconds * 1000);
  else if (valor instanceof Date) d = valor;
  else d = new Date(valor);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function restarDias(ymd, dias) {
  const [y, m, d] = ymd.split('-').map(Number);
  const f = new Date(y, m - 1, d - dias);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
}

/** Texto comparable: minúsculas, sin acentos ni puntos, espacios colapsados. */
export function textoComparable(valor) {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[.,;:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Palabras que no distinguen nada al comparar.
const VACIAS = new Set(['y', 'de', 'del', 'la', 'el', 'c/c', 's/c', 'c/', 'con', 'sin', 'cc', 'sc']);

/** Palabras útiles de un texto ("Med-Esp c/c" → ['med', 'esp']). */
export function palabras(valor) {
  return textoComparable(valor)
    .replace(/[()]/g, ' ')
    .split(/[\s-]+/)
    .filter(p => p && !VACIAS.has(p));
}

function palabraCoincide(escrita, lista) {
  return lista.some(p => p === escrita || (escrita.length >= 3 && p.startsWith(escrita)) || (p.length >= 3 && escrita.startsWith(p)));
}

/**
 * Qué tanto el texto escrito nombra al barco: 3 todas sus palabras
 * ("rey mar"), 2 la primera ("maria" → Maria Guadalupe), 1 iniciales ("mg"), 0 nada.
 */
export function coincidenciaBarco(escrito, proveedor) {
  const escritas = palabras(escrito);
  const delBarco = palabras(proveedor);
  if (!escritas.length || !delBarco.length) return 0;
  const presentes = delBarco.filter(p => palabraCoincide(p, escritas));
  if (presentes.length === delBarco.length) return 3;
  if (presentes.includes(delBarco[0])) return 2;
  const iniciales = delBarco.map(p => p[0]).join('');
  if (iniciales.length >= 2 && escritas.includes(iniciales)) return 1;
  return 0;
}

/** Fracción (0..1) de las palabras del producto (sin el paréntesis) que aparecen en el texto. */
export function coincidenciaProducto(escrito, producto) {
  const escritas = palabras(escrito);
  const principal = palabras(String(producto || '').split('(')[0]);
  if (!escritas.length || !principal.length) return 0;
  const presentes = principal.filter(p => palabraCoincide(p, escritas)).length;
  return presentes / principal.length;
}

/** El paréntesis del producto nombra la talla del embarque ("Pac Gde (med esp)" ↔ "Med-Esp c/c"). */
export function productoMencionaTalla(producto, talla) {
  const m = String(producto || '').match(/\(([^)]*)\)/);
  const deTalla = palabras(talla);
  if (!m || !deTalla.length) return false;
  const enParentesis = palabras(m[1]);
  return deTalla.every(p => enParentesis.includes(p));
}

/**
 * Lotes del inventario a la fecha del embarque, agrupados por barco +
 * producto + costo. Entradas hasta ese día; salidas de días anteriores,
 * descontadas por orden de llegada. Las salidas del mismo día suelen ser las
 * del embarque y no se descuentan. Un lote agotado sigue apareciendo
 * DIAS_LOTE_AGOTADO días después de su última entrada.
 */
export function opcionesInventarioCrudos(registros, fechaEmbarque) {
  const limite = fechaYMD(fechaEmbarque) || '9999-12-31';
  const dias = (registros || [])
    .map(r => ({ ...r, ymd: fechaYMD(r && r.fecha) }))
    .filter(r => r.ymd && r.ymd <= limite)
    .sort((x, y) => (x.ymd < y.ymd ? -1 : x.ymd > y.ymd ? 1 : 0));

  const claveProducto = (proveedor, producto) => `${textoComparable(proveedor)}|${textoComparable(producto)}`;
  const lotes = [];
  dias.forEach(dia => {
    (dia.entradas || []).forEach(e => {
      const kilos = numero(e && e.kilos);
      if (!e || !e.proveedor || !e.producto || kilos <= 0) return;
      const precio = numero(e.precio) > 0 ? Math.round(numero(e.precio) * 100) / 100 : null;
      lotes.push({
        barco: String(e.proveedor).trim(),
        producto: String(e.producto).trim(),
        clave: claveProducto(e.proveedor, e.producto),
        precio, kilos, disponibles: kilos, fecha: dia.ymd
      });
    });
    if (dia.ymd >= limite) return;
    (dia.salidas || []).forEach(s => {
      let restante = numero(s && s.kilos);
      if (!s || !s.proveedor || !s.producto || restante <= 0) return;
      const clave = claveProducto(s.proveedor, s.producto);
      for (const lote of lotes) {
        if (restante <= 0) break;
        if (lote.disponibles <= 0 || lote.clave !== clave) continue;
        const toma = Math.min(restante, lote.disponibles);
        lote.disponibles -= toma;
        restante -= toma;
      }
    });
  });

  const grupos = new Map();
  lotes.forEach(lote => {
    const clave = `${lote.clave}|${lote.precio === null ? '' : lote.precio}`;
    if (!grupos.has(clave)) {
      grupos.set(clave, {
        barco: lote.barco, producto: lote.producto, precio: lote.precio,
        kilosEntrada: 0, kilosDisponibles: 0, primeraEntrada: lote.fecha, ultimaEntrada: lote.fecha
      });
    }
    const g = grupos.get(clave);
    g.kilosEntrada += lote.kilos;
    g.kilosDisponibles += lote.disponibles;
    if (lote.fecha < g.primeraEntrada) g.primeraEntrada = lote.fecha;
    if (lote.fecha > g.ultimaEntrada) g.ultimaEntrada = lote.fecha;
  });

  const desde = limite === '9999-12-31' ? '' : restarDias(limite, DIAS_LOTE_AGOTADO);
  return Array.from(grupos.values())
    .map(g => ({ ...g, kilosEntrada: redondear1(g.kilosEntrada), kilosDisponibles: redondear1(Math.max(0, g.kilosDisponibles)) }))
    .filter(g => g.kilosDisponibles > 0 || g.ultimaEntrada >= desde);
}

/** Puntaje de una opción contra el texto escrito en el embarque y la talla. */
export function puntuarOpcion(op, escrito, talla) {
  const barco = coincidenciaBarco(escrito, op.barco);
  const producto = coincidenciaProducto(escrito, op.producto);
  const talla2 = productoMencionaTalla(op.producto, talla) ? 1 : 0;
  // Sin producto reconocido el barco solo no basta (un barco trae varios productos).
  const total = producto > 0 ? barco * 10 + Math.round(producto * 5) + talla2 : 0;
  return { barco, producto, talla: talla2, total };
}

const ordenFifo = (x, y) =>
  ((y.kilosDisponibles > 0) - (x.kilosDisponibles > 0)) ||
  ((y.precio !== null) - (x.precio !== null)) ||
  (x.primeraEntrada < y.primeraEntrada ? -1 : x.primeraEntrada > y.primeraEntrada ? 1 : 0) ||
  numero(x.precio) - numero(y.precio);

/**
 * Ordena las opciones del inventario para una talla y marca la sugerida.
 * @param {Array} opciones resultado de opcionesInventarioCrudos
 * @param {Array<{barco:string, kilos:number}>} escritos texto "barco" de los renglones de la talla, con sus kilos
 * @param {string} talla talla del embarque
 * @returns {{opciones:Array, sugerida:object|null, promedio:object|null, motivo:string}}
 */
export function sugerirCostoCrudo(opciones, escritos = [], talla = '') {
  const textos = (escritos || []).filter(e => textoComparable(e.barco));
  const conPuntaje = (opciones || []).map(op => {
    let mejor = { total: 0, barco: 0, producto: 0, talla: 0 };
    let texto = '';
    textos.forEach(e => {
      const p = puntuarOpcion(op, e.barco, talla);
      if (p.total > mejor.total) { mejor = p; texto = e.barco; }
    });
    return { ...op, puntaje: mejor.total, coincideBarco: mejor.barco > 0, textoEmbarque: texto, sugerida: false };
  });
  conPuntaje.sort((x, y) => (y.puntaje - x.puntaje) || ordenFifo(x, y));

  // El mejor lote con costo para un texto escrito.
  const mejorPara = (texto) => {
    const lista = (opciones || [])
      .map(op => ({ op, p: puntuarOpcion(op, texto, talla) }))
      .filter(x => x.p.total > 0)
      .sort((a, b) => (b.p.total - a.p.total) || ordenFifo(a.op, b.op));
    if (!lista.length) return null;
    const empatados = lista.filter(x => x.p.total === lista[0].p.total);
    const barcos = new Set(empatados.map(x => textoComparable(x.op.barco)));
    return { op: lista[0].op, puntaje: lista[0].p, dudoso: lista[0].p.barco === 0 || barcos.size > 1 };
  };

  let sugerida = null;
  let motivo = '';
  if (!textos.length) {
    motivo = 'El embarque no tiene barco escrito en esta talla: elige el lote.';
  } else {
    const principal = textos.slice().sort((a, b) => numero(b.kilos) - numero(a.kilos))[0];
    const mejor = mejorPara(principal.barco);
    if (mejor) {
      sugerida = conPuntaje.find(op => op.barco === mejor.op.barco && op.producto === mejor.op.producto && op.precio === mejor.op.precio) || null;
      motivo = mejor.dudoso
        ? `"${principal.barco}" no dice el barco con claridad: revisa la sugerencia.`
        : `Por lo escrito en el embarque: "${principal.barco}".`;
      if (mejor.op.precio === null) motivo += ' Ese lote no tiene costo en el inventario: escríbelo abajo.';
    } else {
      motivo = `Nada del inventario coincide con "${textos.map(e => e.barco).join('", "')}": elige el lote.`;
    }
  }
  if (sugerida) {
    sugerida.sugerida = true;
    // La sugerida va primero.
    conPuntaje.splice(conPuntaje.indexOf(sugerida), 1);
    conPuntaje.unshift(sugerida);
  }

  // Varios textos en la talla, cada uno con su lote: promedio por kilos enviados.
  let promedio = null;
  const partes = [];
  textos.forEach(e => {
    const mejor = mejorPara(e.barco);
    if (!mejor || mejor.op.precio === null || !(numero(e.kilos) > 0)) return;
    const existente = partes.find(p => p.barco === mejor.op.barco && p.producto === mejor.op.producto && p.precio === mejor.op.precio);
    if (existente) existente.kilos += numero(e.kilos);
    else partes.push({ barco: mejor.op.barco, producto: mejor.op.producto, precio: mejor.op.precio, kilos: numero(e.kilos) });
  });
  if (partes.length > 1) {
    const kilos = partes.reduce((s, p) => s + p.kilos, 0);
    const precio = Math.round((partes.reduce((s, p) => s + p.precio * p.kilos, 0) / kilos) * 100) / 100;
    promedio = { precio, partes };
  }

  return { opciones: conPuntaje, sugerida, promedio, motivo };
}

/** Texto "barco" escrito en los renglones de una talla, con los kilos de cada uno. */
export function barcosDeTalla(clientes, talla, kilosDeItem = () => 0) {
  const objetivo = textoComparable(talla);
  const porTexto = new Map();
  (clientes || []).forEach(cliente => {
    (cliente && cliente.crudos || []).forEach(crudo => {
      (crudo && crudo.items || []).forEach(item => {
        if (!item || textoComparable(item.talla) !== objetivo) return;
        if (cliente.nombre === 'Ozuna' && !item.esVenta) return;
        const barco = String(item.barco || '').trim();
        if (!barco) return;
        const clave = textoComparable(barco);
        if (!porTexto.has(clave)) porTexto.set(clave, { barco, kilos: 0 });
        porTexto.get(clave).kilos += numero(kilosDeItem(item));
      });
    });
  });
  return Array.from(porTexto.values());
}

/** Filtra opciones por lo que se escribe en el buscador (barco o producto). */
export function filtrarOpciones(opciones, filtro) {
  const buscadas = palabras(filtro);
  if (!buscadas.length) return opciones || [];
  return (opciones || []).filter(op => {
    const propias = palabras(`${op.barco} ${op.producto}`);
    return buscadas.every(b => palabraCoincide(b, propias));
  });
}
