import { claveReferenciaProducto, nombrePedidoOriginal, numeroPedido } from './embarquePedidoEstado';
import { claveCrudo, resumenCrudosCliente } from './embarqueCrudos';
import { calcularTotalesPesadas } from './embarquePesadas';

// Comparar cada renglón antes de sumar. Un excedente nunca puede cubrir otra
// presentación, otra talla ni otro cliente, aunque alcance el peso del camión.
function comparar(fila, pedido, cargado, unidad) {
  pedido = Number(pedido.toFixed(3));
  // Al capturar primero la tara, el neto puede ser temporalmente negativo.
  // No indicar que se debe cargar más que lo pedido.
  if (cargado < 0) fila.aviso = 'Revisar captura negativa';
  cargado = Math.max(0, Number(cargado.toFixed(3)));
  const diferencia = Number((cargado - pedido).toFixed(3));
  const estado = !pedido ? 'extra' : diferencia < 0 ? 'falta' : diferencia > 0 ? 'exceso' : 'exacto';
  return { ...fila, pedido, cargado, unidad, diferencia, estado };
}

function lineasLimpio(productos, indice, confirmado) {
  const grupos = new Map();
  const porMedida = new Map();
  // Partir del pedido completo, incluso antes de generar el esqueleto.
  for (const [clave, referencia] of Object.entries(indice?.porClave || {})) {
    const { medida, tipo } = indice.detallePorClave[clave];
    grupos.set(clave, { clave, medida, tipo, referencia, kilos: 0, taras: 0 });
    const nombre = medida.toLowerCase();
    porMedida.set(nombre, porMedida.has(nombre) ? null : clave);
  }
  for (const producto of productos) {
    const { totalKilos, totalTaras, hayValoresInvalidos } = calcularTotalesPesadas(producto);
    const medida = nombrePedidoOriginal(producto) || producto.nombreAlternativoPDF || producto.medida || '';
    const tipo = producto.tipo === 'otro' ? producto.tipoPersonalizado : producto.tipo;
    let clave = claveReferenciaProducto(producto, indice) || '';
    // El esqueleto puede asignar un tipo por defecto a un pedido sin tipo.
    // Solo resolver una omisión si no hay otra variante a la que se pueda referir.
    if (!grupos.has(clave)) {
      const unica = porMedida.get(String(medida).trim().toLowerCase());
      if (unica && (!tipo || !grupos.get(unica).tipo)) clave = unica;
    }
    if (!grupos.has(clave)) {
      grupos.set(clave, { clave, medida: medida || 'Sin medida', tipo, kilos: 0, taras: 0 });
    }
    const grupo = grupos.get(clave);
    // Abrir la pesada antes que una tarjeta vacía del esqueleto.
    const primeraPesada = !grupo.aviso && !grupo.kilos && !grupo.taras && (totalKilos || totalTaras);
    if (!grupo.productoId || hayValoresInvalidos || primeraPesada) grupo.productoId = producto.id;
    if (hayValoresInvalidos) grupo.aviso = 'Revisar valores no numéricos';
    // La marca verde «Reportado» cierra la tarjeta. Si se dividió la medida,
    // exigir la marca en cada pesada, sin contar tarjetas vacías del esqueleto.
    if (producto.completadoManual) grupo.marcado = true;
    else if (totalKilos || totalTaras || hayValoresInvalidos) grupo.pendiente = true;
    grupo.kilos += totalKilos;
    grupo.taras += totalTaras;
    // Sin pedido en caché, las tarjetas del esqueleto pueden conservar la
    // misma referencia repetida. Nunca revivirla tras una baja confirmada.
    if (!confirmado && !indice && producto.pedidoReferencia) {
      grupo.referencia = {
        kilos: Math.max(numeroPedido(grupo.referencia?.kilos), numeroPedido(producto.pedidoReferencia.kilos)),
        taras: Math.max(numeroPedido(grupo.referencia?.taras), numeroPedido(producto.pedidoReferencia.taras)),
      };
    }
  }

  const filas = [];
  for (const { clave, medida, tipo, referencia, kilos, taras, productoId, aviso, marcado, pendiente } of grupos.values()) {
    // Mismo criterio que estadoPedido en la tarjeta: kilos si se indicaron,
    // taras cuando se pidieron solo taras. No convertir una unidad en otra.
    const kg = numeroPedido(referencia?.kilos);
    const t = numeroPedido(referencia?.taras);
    const porKilos = kg > 0 || (!t && kilos > 0);
    if (!kg && !t && kilos <= 0 && taras <= 0) continue;
    const fila = { clase: 'limpio', clave, medida, tipo: tipo || '', productoId, aviso, tarasReferencia: kg && t ? t : 0 };
    const resultado = comparar(fila, porKilos ? kg : t, porKilos ? kilos : taras, porKilos ? 'kg' : 'taras');
    // Conservar el peso real, los excedentes y las capturas sin pedido.
    if (resultado.estado === 'falta' && marcado && !pendiente) resultado.estado = 'reportado';
    filas.push(resultado);
  }
  return filas;
}

export function revisarPedidoEmbarque(productosPorCliente, pedidoLimpio, clientesParaCrudos, confirmado, sinCliente = []) {
  const filas = [];
  function agregarCliente(cliente, productos, indice, resumen) {
    const crudosPorKilo = new Map();
    for (const fila of lineasLimpio(productos, indice, confirmado)) {
      // En los pedidos mixtos antiguos también puede aparecer crudo por kilo.
      // Usar lo pesado en la tabla, sin asumir una equivalencia por tara.
      if (String(fila.tipo).toLowerCase() === 'crudo' && fila.pedido && fila.unidad === 'kg') {
        const clave = claveCrudo(fila.medida);
        const grupo = crudosPorKilo.get(clave) || { medida: fila.medida, kilos: 0 };
        grupo.kilos += fila.pedido;
        crudosPorKilo.set(clave, grupo);
      } else {
        filas.push({ ...fila, cliente });
      }
    }
    // Llenar crudos ya agrupa barcos, aliases y sobrantes y aplica las
    // omisiones y los cambios de nombre de este camión.
    for (const { clave, talla, pedido, taras } of resumen.values()) {
      if (!pedido && (!taras || crudosPorKilo.has(clave))) continue;
      filas.push(comparar({ clase: 'crudo', clave, medida: talla || 'Sin talla', cliente }, pedido, taras, 'taras'));
    }
    for (const [clave, { medida, kilos }] of crudosPorKilo) {
      const celda = resumen.get(clave);
      filas.push(comparar({ clase: 'crudo', clave, medida: celda?.talla || medida, cliente }, kilos, celda?.kilos || 0, 'kg'));
    }
  }
  for (const { id, nombre, color, resumen } of Object.values(clientesParaCrudos)) {
    agregarCliente({ id, nombre, color }, productosPorCliente[id] || [], pedidoLimpio[id], resumen);
  }
  for (const { id, nombre, limpio, crudo } of sinCliente) {
    agregarCliente({ id, nombre, sinFicha: true }, [], limpio, resumenCrudosCliente([], crudo, true));
  }
  return filas;
}

export function resumenRevision(filas) {
  const faltantes = filas.filter(fila => fila.estado === 'falta');
  const excedentes = filas.filter(fila => fila.estado === 'exceso' || fila.estado === 'extra');
  const pedidas = filas.filter(fila => fila.pedido > 0).length;
  const cubiertas = pedidas - faltantes.length;
  const pedidoLimpio = filas.filter(f => f.clase === 'limpio' && f.pedido > 0).length;
  const limpio = pedidoLimpio - faltantes.filter(f => f.clase === 'limpio').length;
  // No redondear 199/200 a 100 % mientras quede una medida sin cubrir.
  const porcentaje = !pedidas ? 0 : !faltantes.length ? 100 : Math.min(99, Math.round(100 * cubiertas / pedidas));
  const avance = { limpio, crudo: cubiertas - limpio, pedidoLimpio, pedidoCrudo: pedidas - pedidoLimpio,
    total: pedidas, porcentaje };
  return { faltantes, excedentes, pedidas, cubiertas, avance };
}

export function agruparPorCliente(filas) {
  const grupos = new Map();
  for (const fila of filas) {
    const { cliente } = fila;
    if (!grupos.has(cliente.id)) grupos.set(cliente.id, { cliente, filas: [] });
    grupos.get(cliente.id).filas.push(fila);
  }
  return [...grupos.values()];
}

const formato = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 3 });

export function cantidadRevision(cantidad, unidad) {
  return formato.format(cantidad) + ' ' + (unidad === 'taras' && cantidad === 1 ? 'tara' : unidad);
}

// Una sola dirección a la vez. No compensar clientes ni convertir taras a kilos.
export function totalDiferencias(filas) {
  const totales = { limpio: { kg: 0, taras: 0 }, crudo: { kg: 0, taras: 0 } };
  for (const { clase, unidad, diferencia } of filas) {
    totales[clase][unidad] += Math.abs(diferencia);
  }
  return Object.entries(totales).map(([clase, cantidades]) => {
    const partes = Object.entries(cantidades).filter(([, n]) => n > 0)
      .map(([unidad, n]) => cantidadRevision(Number(n.toFixed(3)), unidad));
    if (!partes.length) return '';
    return (clase === 'limpio' ? 'Limpio ' : 'Crudo ') + partes.join(' y ');
  }).filter(Boolean).join(' · ');
}

export function avanceRevision(fila) {
  if (!fila.pedido) return cantidadRevision(fila.cargado, fila.unidad);
  return formato.format(fila.cargado) + ' de ' + cantidadRevision(fila.pedido, fila.unidad);
}

export function diferenciaRevision(fila) {
  if (fila.estado === 'reportado') return 'Completado';
  const cantidad = Math.abs(fila.diferencia);
  const texto = cantidadRevision(cantidad, fila.unidad);
  if (fila.estado === 'falta') return (cantidad === 1 ? 'Falta ' : 'Faltan ') + texto;
  if (fila.estado === 'exceso') return texto + ' de más';
  return fila.estado === 'extra' ? 'Sin pedido' : 'Completo';
}

export function textoRevision(grupos, titulo, fecha, camion, provisional, total) {
  const lineas = [titulo + ' · ' + fecha + ' · Camión ' + camion];
  if (provisional) lineas.push('Datos locales sin confirmar');
  if (total) lineas.push(total);
  for (const { cliente, filas } of grupos) {
    lineas.push('', cliente.nombre + (cliente.sinFicha ? ' · Sin ficha en el camión' : ''));
    for (const fila of filas) {
      const clase = fila.clase === 'crudo' ? 'Crudo' : 'Limpio';
      const tipo = fila.tipo ? ' · ' + fila.tipo : '';
      const aviso = fila.aviso ? ' · ' + fila.aviso : '';
      lineas.push('• ' + clase + ' · ' + fila.medida + tipo + ' — ' + diferenciaRevision(fila) + ' (' + avanceRevision(fila) + ')' + aviso);
    }
  }
  return lineas.join('\n');
}
