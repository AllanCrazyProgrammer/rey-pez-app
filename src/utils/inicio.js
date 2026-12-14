import { analizarCuentasAllan, agruparProveedoresAllan } from './cuentasAllan';
import { movimientoLorena, acumularSaldoLorena } from './saldoLorena';
import { normalizarFechaValor } from './dateUtils';
import { netoDiaCuentaOzuna } from './ozunaCuentasSaldo';
import { esAbonoAutomaticoOzuna } from './ozunaCuentaNota';
import { fechaDeAbonoOzuna } from './ozunaAbonosFecha';
import { sumarMontos, redondearCentavos } from './dinero';
import { extraerFilasPedidoLimpio, normalizarClaveMedida } from './analisisPedidosLimpio';
import { calcularKilosItemPedidoLimpio, calcularTarasItemPedidoLimpio } from './calculosPedidoLimpio';
import { calcularTotalesPedidosCrudo } from './pedidosCrudoTotales';
import { formatearMedidaPedidoCrudo } from './medidasPedidoCrudo';
import { resumenPesadas } from './pesadas';

export function deudaProveedores(entradas, abonos) {
  const { lotes, resumen } = analizarCuentasAllan({ entradas, abonos });
  return { total: resumen.deuda, filas: agruparProveedoresAllan(lotes).map(({ nombre, deuda }) => ({ nombre, deuda })) };
}

// Una fecha de depósito explícita manda sobre la fecha de captura y la de
// la nota. Las notas manuales antiguas de Lorena pueden no tener otra fecha.
function fechaRecibido(abono, fechaNota) {
  return normalizarFechaValor(abono.fechaAbono || abono.fechaOriginalStash || abono.fecha)
    || fechaDeAbonoOzuna(abono)
    || normalizarFechaValor(abono.fechaAplicacion)
    || fechaNota;
}

function detalleAbono(abono) {
  const metodo = abono.metodoPago === 'Otro' ? abono.metodoPagoOtro : abono.metodoPago;
  return metodo || abono.metodo || (abono.esEfectivo && 'Efectivo') || String(abono.descripcion || '').trim() || 'Sin detalle';
}

export function cuentaInicio(cuentas, cliente, hoy) {
  const ozuna = cliente === 'Ozuna';
  const notas = cuentas.map(data => ({ data, fecha: normalizarFechaValor(data.fecha) }))
    .filter(nota => nota.fecha)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  let saldo = 0;
  const pagos = new Map();
  for (const { data, fecha } of notas) {
    saldo = ozuna ? saldo + netoDiaCuentaOzuna(data) : acumularSaldoLorena(saldo, movimientoLorena(data).totalDia);
    for (const abono of data.abonos || []) {
      if (ozuna && esAbonoAutomaticoOzuna(abono)) continue;
      if (!(Number(abono.monto) > 0) || fechaRecibido(abono, fecha) !== hoy) continue;
      // Un mismo depósito puede repartirse entre varias notas.
      const clave = abono.stashItemId || abono;
      const pago = pagos.get(clave) || { cliente, detalle: detalleAbono(abono), monto: 0 };
      pago.monto = sumarMontos([pago.monto, abono.monto]);
      pagos.set(clave, pago);
    }
  }
  return { saldo: redondearCentavos(saldo), abonos: [...pagos.values()] };
}

export function despiqueHoy(jornada) {
  const { kilos, kilosPorMedida } = resumenPesadas(jornada && !jornada.eliminado ? jornada : {});
  return { kilos, medidas: kilosPorMedida.filter(m => m.kilos !== 0) };
}

function agregar(grupos, nombre, kilos, taras) {
  const clave = normalizarClaveMedida(nombre);
  const fila = grupos.get(clave) || { nombre, kilos: 0, taras: 0 };
  fila.kilos += kilos;
  fila.taras += taras;
  grupos.set(clave, fila);
}

function agregarLimpios(pedido, clientes, medidas, lineas) {
  const porCliente = new Map();
  for (const { clienteNombre, clienteId, item } of extraerFilasPedidoLimpio(pedido)) {
    const kilos = calcularKilosItemPedidoLimpio(item, clienteId);
    const taras = calcularTarasItemPedidoLimpio(item, clienteId);
    if (!kilos && !taras) continue;
    agregar(porCliente, clienteNombre, kilos, taras);
    const medida = String(item.medida || '').trim() || 'Sin medida';
    agregar(medidas, medida, kilos, taras);
    const detalle = [item.tipo, item.esMaquila && 'Maquila', item.nota].filter(Boolean).join(' · ');
    lineas.push({ cliente: clienteNombre, medida, kilos, taras, detalle,
      pedido: item.kilos, unidad: item.esTara ? 'taras' : 'kg' });
  }
  // Pedidos redondea por cliente en cada documento. El detalle por
  // medida conserva las fracciones (agua, tipos y taras estimadas).
  for (const fila of porCliente.values()) {
    agregar(clientes, fila.nombre, Math.round(fila.kilos), Math.round(fila.taras));
  }
}

function agregarCrudos(pedido, clientes, medidas, lineas) {
  const nombres = new Map((pedido.columnas || []).map(nombre => [nombre.toLowerCase(), nombre]));
  for (const [cliente, cantidades] of Object.entries(pedido.pedidos || {})) {
    const fila = Object.fromEntries(Object.entries(cantidades || {}).map(([k, v]) => [k.toLowerCase(), v]));
    const totales = calcularTotalesPedidosCrudo({ cliente: fila }, Object.keys(fila));
    for (const [clave, { kilos, taras }] of Object.entries(totales)) {
      if (!taras) continue;
      agregar(clientes, cliente, kilos, taras);
      const medida = formatearMedidaPedidoCrudo(nombres.get(clave) || clave);
      agregar(medidas, medida, kilos, taras);
      lineas.push({ cliente, medida, kilos, taras });
    }
  }
}

export function pedidosHoy(pedidos) {
  return ['limpio', 'crudo'].map(tipo => {
    const clientes = new Map();
    const medidas = new Map();
    const lineas = [];
    const sumarPedido = tipo === 'limpio' ? agregarLimpios : agregarCrudos;
    for (const pedido of pedidos) {
      if (pedido.tipo === tipo) sumarPedido(pedido, clientes, medidas, lineas);
    }
    const filas = [...clientes.values()];
    return {
      tipo, lineas,
      kilos: filas.reduce((total, f) => total + f.kilos, 0),
      taras: filas.reduce((total, f) => total + f.taras, 0),
      clientes: filas.sort((a, b) => b.kilos - a.kilos),
      medidas: [...medidas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
    };
  });
}

// Indexar las líneas una vez por selección. Las cantidades originales se
// conservan incluso cuando dos renglones de la misma talla llevan tipos distintos.
export function desglosePedido(pedido, vista, nombre) {
  const campo = vista === 'clientes' ? 'cliente' : 'medida';
  const grupos = new Map();
  for (const linea of pedido.lineas) {
    const clave = normalizarClaveMedida(linea[campo]);
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(linea);
  }
  return pedido[vista]
    .filter(fila => !nombre || normalizarClaveMedida(fila.nombre) === normalizarClaveMedida(nombre))
    .map(fila => ({ ...fila, lineas: grupos.get(normalizarClaveMedida(fila.nombre)) }));
}
