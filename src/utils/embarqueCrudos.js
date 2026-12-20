import { normalizarMedidaCrudoEmbarque } from './medidasPedidoCrudo';
import { numeroPedido } from './embarquePedidoEstado';
import { totalesCrudo } from './embarqueTotales';

// Primero las siete columnas habituales de la hoja de pedido.
const TALLAS_PEDIDO = [
  'Med c/c', 'Med-Esp c/c', 'Med-Gde c/c', 'Gde c/c', 'Extra c/c', 'Jumbo c/c', 'Cam s/c'
];
export const TALLAS_CRUDO = [
  ...TALLAS_PEDIDO, 'Lag gde c/c', 'Chico c/c', 'Gde c/ Extra', 'Linea', 'Acamaya', 'Rechazo'
];

export function claveCrudo(talla) {
  return normalizarMedidaCrudoEmbarque(talla).toLowerCase().replace(/\s+/g, ' ');
}

const catalogo = new Map(TALLAS_CRUDO.map(talla => [claveCrudo(talla), normalizarMedidaCrudoEmbarque(talla)]));

function totalesVacios() {
  return { pedido: 0, taras: 0, kilos: 0, faltan: 0 };
}

export function textoFaltantes(cantidad, conUnidad = false) {
  const texto = cantidad === 1 ? 'Falta 1' : `Faltan ${cantidad}`;
  return conUnidad ? texto + (cantidad === 1 ? ' tara' : ' taras') : texto;
}

function claveBarco(texto) {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
}

export function sugerirBarco(filas, clave, texto) {
  const prefijo = claveBarco(String(texto || '').trimStart());
  if (!prefijo) return '';
  for (const fila of filas) {
    for (const item of fila.resumen.get(clave)?.items || []) {
      const barco = String(item.barco || '').trim();
      const nombre = claveBarco(barco);
      if (nombre.length > prefijo.length && nombre.startsWith(prefijo)) return barco;
    }
  }
  return '';
}

function nuevaCelda(talla) {
  const clave = claveCrudo(talla);
  return {
    clave, talla: catalogo.get(clave) || normalizarMedidaCrudoEmbarque(talla),
    items: [], hiloManual: '', ...totalesVacios(), cubierto: false
  };
}

// Una sola celda por talla, incluso si viene de varios barcos o bloques.
// Los items siguen siendo los del embarque para conservar sus IDs de edición.
export function resumenCrudosCliente(grupos = [], referencias = {}, pedidoConfirmado = false) {
  const celdas = new Map();
  function obtener(talla) {
    const clave = claveCrudo(talla);
    if (!celdas.has(clave)) celdas.set(clave, nuevaCelda(talla));
    return celdas.get(clave);
  }
  for (const [talla, referencia] of Object.entries(referencias)) {
    const pedido = numeroPedido(referencia?.taras);
    if (pedido <= 0) continue;
    // El índice incluye tanto el alias original como el total normalizado.
    const celda = obtener(talla);
    celda.pedido = Math.max(celda.pedido, pedido);
  }
  for (const grupo of grupos) {
    for (const item of grupo.items || []) {
      const celda = obtener(item.talla || item.medida);
      celda.items.push(item);
      if (!celda.hiloManual && item.hiloCrudo) celda.hiloManual = item.hiloCrudo.trim();
    }
  }
  for (const celda of celdas.values()) {
    // Una ausencia confirmada también es un cambio: se quitó o se puso en cero.
    if (!pedidoConfirmado && !celda.pedido) {
      for (const item of celda.items) {
        celda.pedido = Math.max(celda.pedido, numeroPedido(item.pedidoReferencia?.taras));
      }
    }
    Object.assign(celda, totalesCrudo([celda]));
    // Las taras extra de un cliente o talla no cubren el pedido de otra celda.
    celda.faltan = Math.max(0, celda.pedido - celda.taras);
    celda.cubierto = celda.pedido > 0 && !celda.faltan;
  }
  return celdas;
}

export function omitirCrudo(omisiones, id, clave) {
  return Boolean(omisiones?.[JSON.stringify([null, clave])] || omisiones?.[JSON.stringify([id, clave])]);
}

export function tallasParaAgregar(columnas) {
  const visibles = new Set(columnas.map(c => c.clave));
  return [...catalogo].filter(([clave]) => !visibles.has(clave)).map(([, talla]) => talla);
}

// Una talla cambiada conserva el vínculo con el pedido del día sin editarlo.
export function tallaDeEmbarque(talla, columnas) {
  const clave = claveCrudo(talla);
  const cambio = Object.values(columnas || {}).find(c => c.origen === clave);
  if (cambio) return cambio.talla;
  // El destino pudo haberse eliminado antes del cambio.
  if (columnas?.[JSON.stringify(clave)]?.origen != null) return null;
  return talla;
}

export function tablaCrudos(clientes, omisiones = {}, adicionales = {}) {
  const tallas = new Map();
  let hayPedido = false;
  for (const cliente of clientes) {
    for (const { clave, talla, pedido } of cliente.resumen.values()) {
      tallas.set(clave, talla);
      if (pedido > 0) hayPedido = true;
    }
  }
  if (!hayPedido) {
    for (const talla of TALLAS_PEDIDO) {
      const clave = claveCrudo(talla);
      if (!omitirCrudo(omisiones, null, clave)) tallas.set(clave, talla);
    }
  }
  const orden = new Set([...catalogo.keys(), ...tallas.keys()]);
  // Las columnas manuales existen antes de la primera captura y se muestran al final.
  for (const nombre of Object.values(adicionales)) {
    const { clave, talla } = nuevaCelda(typeof nombre === 'string' ? nombre : nombre.talla);
    if (!clave || omitirCrudo(omisiones, null, clave)) continue;
    tallas.set(clave, talla);
    orden.delete(clave);
    orden.add(clave);
  }
  const columnas = [...orden].filter(clave => tallas.has(clave))
    .map(clave => ({ clave, talla: tallas.get(clave), ...totalesVacios() }));
  const total = totalesVacios();
  const filas = clientes.map(cliente => {
    const subtotal = totalesVacios();
    const celdas = columnas.map(columna => {
      const celda = cliente.resumen.get(columna.clave) || nuevaCelda(columna.talla);
      for (const campo of ['pedido', 'taras', 'kilos', 'faltan']) {
        subtotal[campo] += celda[campo];
        columna[campo] += celda[campo];
        total[campo] += celda[campo];
      }
      const barcos = [...new Set(celda.items.map(item => item.barco).filter(Boolean))].join(' · ');
      return { ...celda, barcos };
    });
    return { ...cliente, celdas, subtotal };
  });
  return { columnas, filas, total };
}
