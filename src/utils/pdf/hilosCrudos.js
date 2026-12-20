import { collection, getDocs, getFirestore, query, where } from 'firebase/firestore';
import { claveCrudo, tallaDeEmbarque } from '../embarqueCrudos';
import { idClientePedido, numeroPedido } from '../embarquePedidoEstado';

// El editor ya escucha los pedidos del día. Las notas del historial se pueden
// generar sin abrir el editor y necesitan la misma consulta (también en caché).
export async function hilosCrudosParaNota(embarque, clientes, pedidos) {
  const hilos = new Map();
  const crudos = embarque.clienteCrudos || {};
  if (!Object.values(crudos).some(grupos => grupos?.length)) {
    return hilos;
  }
  if (embarque.fecha && !pedidos) {
    try {
      const consulta = query(collection(getFirestore(), 'pedidos'), where('fecha', '==', embarque.fecha));
      const snapshot = await getDocs(consulta);
      pedidos = snapshot.docs.map(doc => doc.data());
    } catch (error) {
      console.warn('No se pudieron consultar los hilos del pedido para la nota.', error);
    }
  }

  for (const pedido of pedidos || []) {
    if (!embarque.fecha || pedido.fecha !== embarque.fecha || String(pedido.tipo).trim().toLowerCase() !== 'crudo') continue;
    for (const [nombre, medidas] of Object.entries(pedido.hilosPorPedido || {})) {
      const id = idClientePedido(nombre, clientes);
      if (!id || !crudos[id]?.length) continue;
      for (const [medida, color] of Object.entries(medidas || {})) {
        if (typeof color !== 'string' || !color.trim() || numeroPedido(pedido.pedidos?.[nombre]?.[medida]) <= 0) continue;
        const clave = claveCrudo(tallaDeEmbarque(medida, embarque.columnasCrudos));
        if (!clave) continue;
        // Varios pedidos del día pueden compartir la misma talla de embarque.
        if (!hilos.has(id)) hilos.set(id, new Map());
        const porTalla = hilos.get(id);
        if (!porTalla.has(clave)) porTalla.set(clave, new Set());
        porTalla.get(clave).add(color.trim());
      }
    }
  }

  // Las capturas manuales viajan en el propio embarque, también en el historial
  // y sin conexión. Un color del pedido del día tiene prioridad para esa talla.
  for (const [id, grupos] of Object.entries(crudos)) {
    if (!Array.isArray(grupos)) continue;
    for (const grupo of grupos) {
      if (!Array.isArray(grupo?.items)) continue;
      for (const item of grupo.items) {
        const color = item?.hiloCrudo?.trim();
        if (!color) continue;
        const clave = claveCrudo(item.talla || item.medida);
        if (!clave || hilos.get(id)?.has(clave)) continue;
        if (!hilos.has(id)) hilos.set(id, new Map());
        hilos.get(id).set(clave, new Set([color]));
      }
    }
  }
  return hilos;
}
