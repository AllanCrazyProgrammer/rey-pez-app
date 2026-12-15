import { obtenerDetallePrecioParaMedida, normalizarMedida } from './preciosHistoricos';
import { normalizarFechaISO, obtenerFechaActualISO } from './dateUtils';

const clientes = new Set(['catarro', 'joselito', 'otilio', 'ozuna', 'veronica']);

// Resolver antes de insertar o mover un barco para que el historial incluya
// el precio automático en la misma acción que las taras y la talla.
export function aplicarPrecioCrudo(item, nombreCliente, fecha, precios, set, quitar) {
  const medida = item.medida || item.talla;
  if (!medida || item.precioBorradoManualmente) return;
  if (item.precioOrigen === 'manual' && normalizarMedida(item.precioMedidaBase) === normalizarMedida(medida)) return;
  const nombre = (nombreCliente || '').trim().toLowerCase();
  const cliente = nombre === 'lorena' ? 'veronica' : clientes.has(nombre) ? nombre : null;
  const detalle = obtenerDetallePrecioParaMedida(precios, medida,
    fecha ? normalizarFechaISO(fecha) : obtenerFechaActualISO(), cliente);
  if (detalle?.precio != null) {
    set(item, 'precio', detalle.precio);
    set(item, 'precioOrigen', detalle.origen);
    set(item, 'precioFecha', detalle.fecha);
    set(item, 'precioClienteId', detalle.clienteId);
    set(item, 'precioMedidaBase', medida);
  } else if (item.precio != null || item.precioOrigen) {
    set(item, 'precio', null);
    for (const campo of ['precioOrigen', 'precioFecha', 'precioClienteId', 'precioMedidaBase']) quitar(item, campo);
  }
}
