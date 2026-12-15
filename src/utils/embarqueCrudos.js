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

function nuevaCelda(talla) {
  const clave = claveCrudo(talla);
  return {
    clave, talla: catalogo.get(clave) || normalizarMedidaCrudoEmbarque(talla),
    items: [], pedido: 0, taras: 0, kilos: 0, cubierto: false
  };
}

// Una sola celda por talla, incluso si viene de varios barcos o bloques.
// Los items siguen siendo los del embarque para conservar sus IDs de edición.
export function resumenCrudosCliente(grupos = [], referencias = {}) {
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
      obtener(item.talla || item.medida).items.push(item);
    }
  }
  for (const celda of celdas.values()) {
    if (!celda.pedido) {
      for (const item of celda.items) {
        celda.pedido = Math.max(celda.pedido, numeroPedido(item.pedidoReferencia?.taras));
      }
    }
    Object.assign(celda, totalesCrudo([celda]));
    celda.cubierto = celda.pedido > 0 && celda.taras >= celda.pedido;
  }
  return celdas;
}

export function tablaCrudos(clientes) {
  const tallas = new Map();
  let hayPedido = false;
  for (const cliente of clientes) {
    for (const { clave, talla, pedido } of cliente.resumen.values()) {
      tallas.set(clave, talla);
      if (pedido > 0) hayPedido = true;
    }
  }
  if (!hayPedido) {
    for (const talla of TALLAS_PEDIDO) tallas.set(claveCrudo(talla), talla);
  }
  const orden = new Set([...catalogo.keys(), ...tallas.keys()]);
  const columnas = [...orden].filter(clave => tallas.has(clave))
    .map(clave => ({ clave, talla: tallas.get(clave), pedido: 0, taras: 0, kilos: 0 }));
  const total = { pedido: 0, taras: 0, kilos: 0 };
  const filas = clientes.map(cliente => {
    const celdas = columnas.map(columna => {
      const celda = cliente.resumen.get(columna.clave) || nuevaCelda(columna.talla);
      for (const campo of ['pedido', 'taras', 'kilos']) {
        columna[campo] += celda[campo];
        total[campo] += celda[campo];
      }
      const barcos = [...new Set(celda.items.map(item => item.barco).filter(Boolean))].join(' · ');
      return { ...celda, barcos };
    });
    return { ...cliente, celdas };
  });
  return { columnas, filas, total };
}
