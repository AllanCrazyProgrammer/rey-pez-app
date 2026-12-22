import { normalizarFechaValor } from './dateUtils';
import { embarqueTieneContenidoOperativoEstado } from './embarqueContenido';

// La primera versión de la nota PDF de Ozuna solo guardaba embarqueId.
export function idsDeCuenta(cuenta) {
  const ids = cuenta?.embarqueIds || [cuenta?.embarqueId];
  return ids.filter(id => id && id !== 'nuevo').map(String);
}

export function origenDeCuenta(cuenta) {
  const embarqueIds = idsDeCuenta(cuenta);
  const tienePartidas = Boolean(cuenta.items?.length || cuenta.itemsVenta?.length ||
    Number(cuenta.totalGeneral) || Number(cuenta.totalGeneralVenta));
  return { embarqueIds, origenIncompleto: Boolean(cuenta.origenIncompleto || (!embarqueIds.length && tienePartidas)) };
}

export function puedeAgregarEmbarque(cuenta, id) {
  if (!id || id === 'nuevo') return false;
  // Una nota antigua con partidas puede incluir ya el embarque. No adivinar.
  const { embarqueIds, origenIncompleto } = origenDeCuenta(cuenta);
  return !origenIncompleto && !embarqueIds.includes(String(id));
}

export function faltaEmbarqueEnCuenta(cuenta, datos) {
  return puedeAgregarEmbarque(cuenta, datos.embarqueId) &&
    embarqueTieneContenidoOperativoEstado({ productos: datos.productos, clienteCrudos: datos.clienteCrudos });
}

const nombres = { '1': /joselito/, '3': /otilio/, '4': /o[sz]una/, '5': /ver[oó]nica|lorena/ };

// Los documentos actuales guardan clientes[]. Los antiguos usaban los campos
// de raíz. Cada embarque conserva su propio rendimiento y sus costos.
export function datosClienteEmbarque(documento, clienteId) {
  const data = documento.data();
  const fecha = normalizarFechaValor(data.fecha);
  if (!fecha) return null;
  const clientes = data.clientes || [];
  const seleccion = clientes.filter(cliente => {
    const id = String(cliente.id ?? cliente.clienteId ?? '');
    return id ? id === clienteId : nombres[clienteId]?.test((cliente.nombre || '').toLowerCase());
  });
  const productosCliente = seleccion.flatMap(c => c.productos || []);
  const crudosCliente = seleccion.flatMap(c => c.crudos || []);
  const crudosRaiz = data.clienteCrudos || data.clientesCrudos || {};
  let productos = productosCliente.length ? productosCliente :
    (data.productos || []).filter(p => String(p.clienteId ?? p.cliente) === clienteId);
  const clienteCrudos = { [clienteId]: crudosCliente.length ? crudosCliente : crudosRaiz[clienteId] || [] };
  if (!embarqueTieneContenidoOperativoEstado({ productos, clienteCrudos })) return null;
  if (clienteId === '1' || clienteId === '4') {
    productos = productos.map(p => {
      const medida = p.nombreAlternativoPDF ?? p.nombreAlternativo ?? p.medidaMostrar ?? p.displayMedida ?? p.medida;
      return { ...p, medida, medidaOriginal: medida };
    });
  }
  return {
    ...data, fecha, embarqueId: documento.id, productos, clienteCrudos,
    productosTotales: data.productos?.length ? data.productos : clientes.flatMap(c => c.productos || []),
    clienteCrudosTotales: Object.keys(crudosRaiz).length ? crudosRaiz :
      Object.fromEntries(clientes.map(c => [c.id ?? c.clienteId, c.crudos || []])),
  };
}

export function embarquesDeCliente(documentos, clienteId, fecha) {
  const datos = documentos.map(doc => datosClienteEmbarque(doc, clienteId)).filter(Boolean);
  if (!fecha) return datos.map(({ fecha, embarqueId }) => ({ fecha, embarqueId }));
  const dia = datos.filter(d => d.fecha === fecha);
  if (!dia.length) throw new Error('No se encontraron productos de este cliente para la fecha seleccionada.');
  return dia;
}

// Una fecha se muestra una sola vez. Si ya hay cuenta, ofrecer completar
// esa misma fila en vez de mostrar una segunda nota pendiente.
export function marcarEmbarquesPendientes(cuentas, embarques) {
  const porFecha = new Map(cuentas.map(c => [normalizarFechaValor(c.fecha), c]));
  const faltantes = new Set();
  for (const { fecha, embarqueId } of embarques) {
    const cuenta = porFecha.get(fecha);
    if (!cuenta) faltantes.add(fecha);
    else if (puedeAgregarEmbarque(cuenta, embarqueId)) cuenta.faltanEmbarques = true;
  }
  return [...faltantes];
}
