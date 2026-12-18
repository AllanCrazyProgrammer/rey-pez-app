// Botón "Acomodar según sacadas del día" de Rendimientos: calcula los kilosCrudos
// de cada medida del embarque con las salidas del día. Función pura, no guarda nada.
// Pruebas: node --test tests/acomodar-rendimientos.test.cjs
export { desglosarRefriEmbarques as filasRefriAnterior } from './kilosRefrigerados';

// Un cambio "grande" contra lo guardado: al menos 10% y al menos 20 kg.
export const CAMBIO_GRANDE_PORCENTAJE = 0.1;
export const CAMBIO_GRANDE_KILOS = 20;

const CLAVE_61_70 = '71/90 61 selecta';
const SUFIJO_OZUNA = / maquila ozuna$/;

const numero = (valor) => {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
};
const redondear = (valor) => Math.round(numero(valor) * 10) / 10;
const lista = (valor) => (Array.isArray(valor) ? valor : []).filter(Boolean);
const kg = (valor) => `${redondear(valor).toLocaleString('en-US')} kg`;
const mismosKilos = (a, b) => Math.abs(a - b) < 0.11;

// Minúsculas, sin acentos ni paréntesis; "s/c" → "sc" y "51 / 60" → "51/60".
const normalizar = (valor) => String(valor || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[().,]/g, ' ')
  .replace(/\bs\s*\/\s*c\b/g, 'sc')
  .replace(/(\d)\s*\/\s*(\d)/g, '$1/$2')
  .replace(/\s+/g, ' ')
  .trim();

const tallaDe = (texto) => (texto.match(/\b\d{1,3}\/\d{1,3}\b/) || [''])[0];

// Valor capturado de una medida (mix: suma de sus dos partes).
const kilosCapturados = (valor) => (valor && typeof valor === 'object'
  ? numero(valor.medida1) + numero(valor.medida2)
  : numero(valor));

/**
 * Clave de la lista que corresponde a una medida: nombre exacto, luego la talla
 * base y luego su única variante. Si hay varias y ninguna se distingue, null.
 */
function buscarClave(claves, medida, proveedor = '') {
  const exacta = claves.find(c => c.nombre === medida);
  if (exacta) return exacta;

  const talla = tallaDe(medida);
  if (!talla) {
    if (!medida) return null;
    const parecidas = claves.filter(c => c.nombre
      && (medida.startsWith(`${c.nombre} `) || c.nombre.startsWith(`${medida} `)));
    return parecidas.length === 1 ? parecidas[0] : null;
  }

  // Talla corta: "71" o "41 nacional" (pero no "41 y 51", que son dos tallas).
  const corta = talla.split('/')[0];
  const base = claves.find(c => c.nombre === talla) || claves.find(c => c.nombre === corta);
  if (base) return base;

  const variantes = claves.filter(c => c.nombre.startsWith(`${talla} `)
    || (c.nombre.startsWith(`${corta} `) && !c.nombre.startsWith(`${corta} y `)));
  if (variantes.length <= 1) return variantes[0] || null;

  const palabras = new Set(`${medida} ${proveedor}`.split(' '));
  const puntos = variantes.map(c => c.nombre.split(' ').slice(1).filter(p => palabras.has(p)).length);
  const mejor = Math.max(...puntos);
  return mejor > 0 && puntos.filter(p => p === mejor).length === 1 ? variantes[puntos.indexOf(mejor)] : null;
}

function clasificarClaves(medidas) {
  const grupos = { normales: [], ozuna: [], macuil: [], refri: [] };
  medidas.forEach(({ medida }) => {
    const nombre = normalizar(medida);
    if (/\bmix\b/.test(nombre)) return; // Dos crudos en una medida: se captura a mano.
    if (nombre.includes('refri')) {
      const base = nombre.replace(SUFIJO_OZUNA, '').replace(/refri\w*/g, ' ').replace(/\s+/g, ' ').trim();
      grupos.refri.push({ clave: medida, nombre: base });
    } else if (SUFIJO_OZUNA.test(nombre)) {
      grupos.ozuna.push({ clave: medida, nombre: nombre.replace(SUFIJO_OZUNA, '') });
    } else if (nombre.includes('macuil')) {
      grupos.macuil.push({ clave: medida, nombre });
    } else if (!/\bmaq(uila)?\b/.test(nombre)) {
      grupos.normales.push({ clave: medida, nombre });
    }
  });
  return grupos;
}

function leerSalida(salida) {
  const medida = normalizar(salida.medida);
  const proveedor = normalizar(salida.proveedor);
  // El asistente guarda tipo 'proveedor' también en maquilas: cuenta el nombre.
  const texto = `${medida} ${proveedor}`;
  const esOzuna = /\bozuna\b/.test(texto);
  const esJoselito = /\bjoselito\b/.test(texto);
  return {
    medida,
    proveedor,
    esOzuna,
    esJoselito,
    esOtraMaquila: !esOzuna && !esJoselito && salida.tipo === 'maquila',
    talla: tallaDe(medida),
    esAhumada: medida.includes('ahumada'),
    esProveedorAhumada: proveedor.includes('ahumada'),
    kilos: numero(salida.kilos),
    etiqueta: [salida.medida || 'Sin medida', salida.proveedor].filter(Boolean).join(' · ')
  };
}

/** Clave del embarque a la que va una salida de limpios, o null. */
function destinoLimpio(s, grupos) {
  const porNombre = (claves, patron) => claves.find(c => patron.test(c.nombre)) || null;

  if (s.esJoselito) {
    return /\b(granja|cam|camaron)\b.*\b(sc|desc)\b/.test(s.medida)
      ? porNombre(grupos.normales, /^granja desc\b/) : null;
  }
  if (s.esOtraMaquila) return null;

  const claves = s.esOzuna ? grupos.ozuna : grupos.normales;
  if (s.esAhumada) return porNombre(claves, /ahumada/);
  if (s.esProveedorAhumada) {
    const ahumada = porNombre(claves, /ahumada/);
    if (ahumada) return ahumada;
  }
  if (s.medida.includes('rezaga')) return porNombre(claves, /rezaga/);
  if (/\bgolfo\b|\bpac ?sc\b/.test(s.medida)) return porNombre(claves, /\bgolfo\b/);
  if (s.talla === '61/70' || s.medida === CLAVE_61_70) {
    return claves.find(c => c.nombre === CLAVE_61_70) || claves.find(c => c.nombre === '61/70') || null;
  }
  return buscarClave(
    claves.filter(c => !c.nombre.includes('ahumada') && c.nombre !== CLAVE_61_70),
    s.medida,
    s.proveedor
  );
}

/**
 * Combinada "41 y 51": sale en partes iguales de 41/50 Prime y 51/60 1ra nacional.
 * Solo se reconoce por kilos iguales (renglón con renglón, o renglón contra total).
 * Devuelve las salidas de 41/50 que van combinadas y si quedó la duda.
 */
function separarCombinada(salidas) {
  const propias = salidas.filter(s => !s.esOzuna && !s.esJoselito && !s.esOtraMaquila
    && !s.esAhumada && !s.esProveedorAhumada);
  const preferir = (talla, palabra) => {
    const todas = propias.filter(s => s.talla === talla);
    const conNombre = todas.filter(s => `${s.medida} ${s.proveedor}`.includes(palabra));
    return conNombre.length ? conNombre : todas;
  };
  const de41 = preferir('41/50', 'prime');
  const de51 = preferir('51/60', 'nacional');
  const pares = new Map();
  if (!de41.length || !de51.length) return { pares, duda: null };

  const total = (salidasTalla) => salidasTalla.reduce((suma, s) => suma + s.kilos, 0);
  const total41 = total(de41);
  const total51 = total(de51);

  if (mismosKilos(total41, total51) || de51.some(s => mismosKilos(s.kilos, total41))) {
    const pareja = de51.find(s => mismosKilos(s.kilos, total41)) || de51[0];
    de41.forEach(s => pares.set(s, pareja));
    return { pares, duda: null };
  }

  const libres = [...de51];
  de41.forEach(s => {
    const i = libres.findIndex(otra => mismosKilos(otra.kilos, s.kilos));
    if (i >= 0) pares.set(s, libres.splice(i, 1)[0]);
  });
  if (!pares.size) {
    const contraTotal = de41.find(s => mismosKilos(s.kilos, total51));
    if (contraTotal) pares.set(contraTotal, de51[0]);
  }
  return { pares, duda: pares.size ? null : { total41, total51 } };
}

// Etiqueta de macuil según el lote de crudo (barco + producto).
function etiquetaMacuil(texto) {
  const pacCh = /\bpac ch\b/.test(texto);
  const reyMar = /\brey ?mar\b/.test(texto);
  if (pacCh && /\botilio\b/.test(texto)) return 'macuil pac maria';
  if (reyMar && /\bm ?-?3\b/.test(texto)) return 'macuil especial';
  if (reyMar && pacCh) return 'macuil pac rm';
  return null;
}

/**
 * @param {Object} datos
 * @param {Array} datos.salidas salidas de limpios del día ({ tipo, proveedor, medida, kilos })
 * @param {Array} datos.entradas entradas de limpios del día (para la rezaga gde)
 * @param {Array} datos.salidasCrudos salidas de crudos del día ({ proveedor, producto, kilos, destino })
 * @param {Array} datos.medidas medidas del embarque: { medida (clave de kilosCrudos), embarcado }
 * @param {Array|null} datos.refriAnterior filas { medida, kilos } del cliente Refri del
 *   embarque anterior; null si no se pudo leer
 * @param {Object} datos.kilosActuales kilosCrudos en pantalla
 * @param {Object} datos.kilosGuardados kilosCrudos guardados (para comparar antes → después)
 * @returns {{ kilosCrudos: Object, avisos: Object }} kilosCrudos solo trae las claves con
 *   respaldo; lo demás se queda como está.
 */
export function acomodarRendimientos({
  salidas = [],
  entradas = [],
  salidasCrudos = [],
  medidas = [],
  refriAnterior = null,
  kilosActuales = {},
  kilosGuardados = kilosActuales
} = {}) {
  const grupos = clasificarClaves(medidas);
  const kilosCrudos = {};
  const sinMedida = new Map();
  const dudas = [];

  const sumar = (destino, kilos) => {
    kilosCrudos[destino.clave] = (kilosCrudos[destino.clave] || 0) + kilos;
  };
  const sinDestino = (medida, kilos) => {
    sinMedida.set(medida, (sinMedida.get(medida) || 0) + kilos);
  };

  // Limpios
  const limpias = lista(salidas).map(leerSalida).filter(s => s.kilos > 0);
  const { pares, duda } = separarCombinada(limpias);
  const proveedorAhumada = new Set();
  limpias.forEach(s => {
    const pareja = pares.get(s);
    const destino = destinoLimpio(pareja || s, grupos);
    if (!destino) {
      sinDestino(pareja ? `${s.etiqueta} (combinada con 51/60)` : s.etiqueta, s.kilos);
      return;
    }
    sumar(destino, s.kilos);
    if (!s.esAhumada && s.esProveedorAhumada && destino.nombre.includes('ahumada')) {
      proveedorAhumada.add(`"${s.etiqueta}" se sumó a ${destino.clave} porque el proveedor es Ahumada. Revisa que no sea de la medida normal.`);
    }
  });
  dudas.push(...proveedorAhumada);
  if (duda) {
    dudas.push(`Combinada 41 y 51: salieron ${kg(duda.total41)} de 41/50 y ${kg(duda.total51)} de 51/60, sin partes iguales. `
      + 'Cada una se dejó en su medida; si una parte iba combinada, pásala a mano de 41/50 a 51/60.');
  }

  // Rezaga: salida menos la entrada de rezaga gde del día.
  const rezaga = grupos.normales.find(c => c.nombre.includes('rezaga') && kilosCrudos[c.clave] !== undefined);
  if (rezaga) {
    const entradaGde = lista(entradas).map(leerSalida)
      .filter(e => !e.esOzuna && !e.esJoselito && !e.esOtraMaquila
        && e.medida.includes('rezaga') && /\b(gde|grande)\b/.test(e.medida))
      .reduce((suma, e) => suma + e.kilos, 0);
    const salida = kilosCrudos[rezaga.clave];
    if (entradaGde > salida) {
      dudas.push(`Rezaga: entró más rezaga gde (${kg(entradaGde)}) que la rezaga que salió (${kg(salida)}); se puso 0.`);
    }
    kilosCrudos[rezaga.clave] = Math.max(0, salida - entradaGde);
  }

  // Macuil: solo salidas de crudos con destino macuil.
  lista(salidasCrudos).filter(s => s.destino === 'macuil' && numero(s.kilos) > 0).forEach(s => {
    const lote = [s.producto || 'Sin producto', s.proveedor].filter(Boolean).join(' · ');
    const kilos = numero(s.kilos);
    const etiqueta = etiquetaMacuil(normalizar(`${s.producto || ''} ${s.proveedor || ''}`));
    const exacta = etiqueta && grupos.macuil.find(c => c.nombre === etiqueta);
    if (exacta) {
      sumar(exacta, kilos);
      return;
    }
    const motivo = etiqueta ? `le toca "${etiqueta}", que no está en el embarque` : 'no tiene etiqueta conocida';
    if (grupos.macuil.length === 1) {
      sumar(grupos.macuil[0], kilos);
      dudas.push(`Macuil: ${lote} (${kg(kilos)}) ${motivo}; se sumó a ${grupos.macuil[0].clave}.`);
      return;
    }
    sinDestino(`Crudo a macuil: ${lote}`, kilos);
    if (grupos.macuil.length > 1) {
      dudas.push(`Macuil: ${lote} (${kg(kilos)}) ${motivo} y hay varias medidas de macuil; no se sumó a ninguna.`);
    }
  });

  // Refri: lo que quedó en el cliente Refri del embarque anterior.
  lista(refriAnterior).forEach(fila => {
    const nombre = normalizar(fila.medida).replace(/refri\w*/g, ' ').replace(/\s+/g, ' ').trim();
    const destino = buscarClave(grupos.refri, nombre);
    if (destino && numero(fila.kilos) > 0) sumar(destino, numero(fila.kilos));
  });
  const refriSinDato = grupos.refri.filter(c => kilosCrudos[c.clave] === undefined).map(c => c.clave);
  if (refriSinDato.length) {
    dudas.push(`Refri: ${refriAnterior === null
      ? 'no se pudo leer el embarque del día anterior'
      : 'el embarque del día anterior no tiene refri de esa medida'}; se dejó como estaba: ${refriSinDato.join(', ')}.`);
  }

  Object.keys(kilosCrudos).forEach(clave => { kilosCrudos[clave] = redondear(kilosCrudos[clave]); });

  const sinRespaldo = medidas
    .filter(m => numero(m.embarcado) > 0 && !(kilosCrudos[m.medida] > 0))
    .map(m => ({
      medida: m.medida,
      embarcado: redondear(m.embarcado),
      kilos: kilosCrudos[m.medida] !== undefined
        ? kilosCrudos[m.medida]
        : redondear(kilosCapturados((kilosActuales || {})[m.medida]))
    }));

  const cambiosGrandes = Object.entries(kilosCrudos)
    .map(([medida, despues]) => ({
      medida,
      antes: redondear(kilosCapturados((kilosGuardados || {})[medida])),
      despues
    }))
    .filter(({ antes, despues }) => {
      const cambio = Math.abs(despues - antes);
      return antes > 0 && cambio >= CAMBIO_GRANDE_KILOS && cambio >= antes * CAMBIO_GRANDE_PORCENTAJE;
    });

  return {
    kilosCrudos,
    avisos: {
      sinRespaldo,
      salidasSinMedida: [...sinMedida].map(([medida, kilos]) => ({ medida, kilos: redondear(kilos) })),
      cambiosGrandes,
      dudas
    }
  };
}
