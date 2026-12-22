import { marcarEmbarquesPendientes } from './cuentasPorEmbarque';
import { normalizarFechaValor } from './dateUtils';
import { esClienteCatarro, ID_CLIENTE_CATARRO } from '../constants/clientesConfig';

export const INICIO_CUENTAS_PENDIENTES_CATARRO = '2026-10-15';

const esCatarro = esClienteCatarro;
const tieneProducto = producto => producto && (producto.medida ||
  (producto.kilos || []).some(kilos => Number(kilos) > 0));
const tieneCrudo = crudo => crudo && Array.isArray(crudo.items) &&
  crudo.items.some(item => item && (item.talla || item.taras || item.sobrante));

// Los embarques actuales guardan clientes[]. Los antiguos pueden guardar
// productos y clienteCrudos en la raíz. No sumar ambas representaciones.
export function datosCuentaCatarroDesdeEmbarque(embarque) {
  const clientes = (embarque.clientes || []).filter(esCatarro);
  const productosCliente = clientes.flatMap(cliente => cliente.productos || []);
  const crudosCliente = clientes.flatMap(cliente => cliente.crudos || []);
  const productos = productosCliente.length ? productosCliente :
    (embarque.productos || []).filter(producto => esCatarro(producto.clienteId ?? producto.cliente));
  const crudos = crudosCliente.length ? crudosCliente :
    (embarque.clienteCrudos || embarque.clientesCrudos || {})[ID_CLIENTE_CATARRO] || [];
  if (!productos.some(tieneProducto) && !crudos.some(tieneCrudo)) return null;
  return {
    ...embarque,
    fecha: normalizarFechaValor(embarque.fecha),
    productos: productos.filter(tieneProducto),
    clienteCrudos: { [ID_CLIENTE_CATARRO]: crudos.filter(tieneCrudo) },
  };
}

export function cuentasPendientesCatarro(cuentas, embarques) {
  const fuentes = embarques.map(embarque => {
    const datos = datosCuentaCatarroDesdeEmbarque(embarque);
    return datos && { fecha: datos.fecha, embarqueId: embarque.id };
  }).filter(d => d && d.fecha >= INICIO_CUENTAS_PENDIENTES_CATARRO);
  const fechas = marcarEmbarquesPendientes(cuentas, fuentes);
  return fechas.map(fecha => ({ id: `missing-${fecha}`, fecha, missingNota: true, estadoPagado: false }));
}

export function combinarEmbarquesCatarro(embarques, fecha) {
  const datos = embarques.map(datosCuentaCatarroDesdeEmbarque).filter(data => data && data.fecha === fecha);
  if (!datos.length) throw new Error('El embarque ya no tiene productos de Catarro para esta fecha.');
  if (datos.length === 1) return datos[0];
  return {
    ...datos[0],
    productos: datos.flatMap(data => data.productos.map(producto => ({
      ...producto,
      noSumarKilos: producto.noSumarKilos || data.clientesSumarKgCatarro?.[ID_CLIENTE_CATARRO] === false,
    }))),
    clienteCrudos: { [ID_CLIENTE_CATARRO]: datos.flatMap(data => data.clienteCrudos[ID_CLIENTE_CATARRO]) },
    clientesSumarKgCatarro: { ...datos[0].clientesSumarKgCatarro, [ID_CLIENTE_CATARRO]: true },
  };
}
