import { extraerFilasPedidoLimpio } from '@/utils/analisisPedidosLimpio'
import { calcularKilosItemPedidoLimpio } from '@/utils/calculosPedidoLimpio'
import { desglosarRefrigerados, normalizarClaveMedida } from '@/utils/kilosRefrigerados'

export function pedidoDeVista(vista) {
  return {
    tipo: 'limpio',
    otilio: vista.pedidoOtilio,
    catarro: vista.pedidoCatarro,
    joselito: vista.pedidoJoselito,
    lorena: vista.pedidoLorena,
    ozuna: vista.pedidoOzuna,
    clientesTemporales: vista.clientesTemporales,
    kilosRefrigerados: vista.kilosRefrigerados
  }
}

// La tarjeta y el cambio de nombre usan las mismas filas. La etiqueta y
// la marca de maquila son atributos de la fila, no parte del nombre editable.
export function agruparMedidasPedidoLimpio(pedido) {
  const grupos = new Map()
  for (const fila of extraerFilasPedidoLimpio(pedido)) {
    const { clienteId, item } = fila
    if (!item?.medida) continue
    const base = item.medida
    const maquila = clienteId === 'ozuna' && !!item.esMaquila
    const etiqueta = item.etiqueta || (item.esSelecta ? 'Selecta' : item.esHonduras ? 'Honduras' : '')
    const clave = JSON.stringify([base.toLowerCase().trim(), maquila, etiqueta.toLowerCase().trim().replace(/\s+/g, ' ')])
    if (!grupos.has(clave)) {
      const sufijo = (maquila ? ' Maq' : '') + (etiqueta ? ' ' + etiqueta : '')
      grupos.set(clave, { clave, medida: base + sufijo, base, sufijo, maquila, etiqueta, filas: [] })
    }
    grupos.get(clave).filas.push(fila)
  }

  const tarjetas = Array.from(grupos.values())
  const delPedido = new Set(tarjetas.map(t => normalizarClaveMedida(t.medida)))
  for (const [medida, kilos] of Object.entries(pedido.kilosRefrigerados || {})) {
    if (Number(kilos) > 0 && !delPedido.has(normalizarClaveMedida(medida))) {
      tarjetas.push({ clave: 'refri:' + medida, medida, base: medida, sufijo: '', filas: [], soloRefri: true })
    }
  }
  return tarjetas.sort((a, b) => a.base.localeCompare(b.base) || a.medida.length - b.medida.length)
}

export function ordenarPedidosPorMedida(pedidos) {
  const completos = pedidos.filter(p => p.medida && p.tipo)
  const incompletos = pedidos.filter(p => !p.medida || !p.tipo)
  completos.sort((a, b) => a.medida === b.medida ? a.tipo.localeCompare(b.tipo) : a.medida.localeCompare(b.medida))
  return [...incompletos, ...completos]
}

export function kilosGrupoMedida(grupo) {
  return grupo.filas.reduce((suma, { item, clienteId }) => suma + calcularKilosItemPedidoLimpio(item, clienteId), 0)
}

export class ErrorNombreMedida extends Error {
  constructor(mensaje, union = null) {
    super(mensaje)
    this.union = union
  }
}

function claveEn(mapa, nombre) {
  const normalizada = normalizarClaveMedida(nombre)
  const claves = Object.keys(mapa || {}).filter(k => normalizarClaveMedida(k) === normalizada)
  if (claves.length > 1) throw new ErrorNombreMedida('Hay varias medidas con ese nombre. Revisa el pedido antes de juntarlas.')
  return claves[0]
}

function moverClave(mapa, anterior, nuevo, combinar) {
  const origen = claveEn(mapa, anterior)
  const destino = claveEn(mapa, nuevo)
  if (destino && destino !== origen && !combinar) {
    throw new ErrorNombreMedida('Hay datos de otra medida con ese nombre. Elige uno distinto.')
  }
  if (!origen && !destino) return null
  const copia = { ...mapa }
  if (origen) delete copia[origen]
  if (destino) delete copia[destino]
  copia[nuevo] = combinar ? combinar(origen && mapa[origen], destino && mapa[destino]) : mapa[origen]
  return copia
}

// Los refrigerados y sus ajustes admiten hasta seis decimales. Los kilos de
// pedido se calculan desde las filas para redondear solo al mostrar la tarjeta.
const sumar = (a, b) => Number(((Number(a) || 0) + (Number(b) || 0)).toFixed(6))
const preferirDestino = (origen, destino) => destino || origen || null

function datosParaUnion(pedido, grupo) {
  const valor = mapa => {
    const clave = claveEn(mapa, grupo.medida)
    return clave ? mapa[clave] : null
  }
  return {
    clave: grupo.clave,
    medida: grupo.medida,
    filas: grupo.filas.length,
    pedido: kilosGrupoMedida(grupo),
    refrigerados: Number(valor(pedido.kilosRefrigerados)) || 0,
    rendimiento: valor(pedido.rendimientos),
    divisor: valor(pedido.divisores)
  }
}

function proponerUnion(pedido, grupo, otra, base) {
  if (!grupo.soloRefri && !otra.soloRefri &&
      (grupo.maquila !== otra.maquila || normalizarClaveMedida(grupo.etiqueta) !== normalizarClaveMedida(otra.etiqueta))) {
    throw new ErrorNombreMedida('Para juntar dos medidas del pedido deben coincidir la etiqueta y la marca de maquila.')
  }
  const origen = datosParaUnion(pedido, grupo)
  const destino = datosParaUnion(pedido, otra)
  // Una tarjeta solo refrigerada tiene el nombre completo, sin atributos de fila.
  const conservarSufijo = otra.soloRefri && grupo.sufijo
  return {
    origen, destino,
    base: conservarSufijo ? base : otra.base,
    nombre: conservarSufijo ? base + grupo.sufijo : otra.medida,
    etiqueta: otra.etiqueta || '',
    pedido: sumar(origen.pedido, destino.pedido),
    refrigerados: sumar(origen.refrigerados, destino.refrigerados),
    rendimiento: preferirDestino(origen.rendimiento, destino.rendimiento),
    divisor: preferirDestino(origen.divisor, destino.divisor)
  }
}

function juntarRefrigerados(pedido, union, { anterior, captura, capturaDestino }) {
  const detalle = (parte, historial) => {
    const guardado = pedido.desgloseRefrigerados?.[claveEn(pedido.desgloseRefrigerados, parte.medida)]
    return desglosarRefrigerados({
      medida: parte.medida, total: parte.refrigerados, guardado,
      marcador: pedido.refriAnteriorAplicado, anterior, captura: historial
    })
  }
  const a = detalle(union.destino, capturaDestino)
  const b = detalle(union.origen, captura)
  if (!a.total || !b.total) return a.total ? a : b
  const resultado = { total: union.refrigerados }
  for (const campo of ['manual', 'sinDetalle', 'redondeo']) {
    const valor = sumar(a[campo], b[campo])
    if (valor) resultado[campo] = valor
  }
  for (const campo of ['refri', 'resumen', 'asistente']) {
    const x = a[campo]
    const y = b[campo]
    if (!x && !y) continue
    if (!x || !y) {
      resultado[campo] = x || y
      continue
    }
    const fuente = { kilos: sumar(x.kilos, y.kilos), fecha: x.fecha && x.fecha === y.fecha ? x.fecha : null }
    if (campo !== 'asistente') fuente.filas = [...(x.filas || []), ...(y.filas || [])]
    if (!fuente.fecha) fuente.partes = [...(x.partes || [x]), ...(y.partes || [y])]
    resultado[campo] = fuente
  }
  return resultado
}

function juntarMapas(pedido, union, opciones) {
  const cambios = {}
  const juntar = (mapa, combinar) => moverClave(mapa, union.origen.medida, union.nombre, combinar)
  const combinaciones = {
    rendimientos: preferirDestino,
    divisores: preferirDestino,
    kilosRefrigerados: sumar,
    kilosRefrigeradosDesglose: (a, b) => [...(b || []), ...(a || [])]
  }
  for (const [campo, combinar] of Object.entries(combinaciones)) {
    const mapa = juntar(pedido[campo], combinar)
    if (mapa) cambios[campo] = mapa
  }
  if (union.refrigerados) {
    const detalle = juntarRefrigerados(pedido, union, opciones)
    cambios.desgloseRefrigerados = juntar(pedido.desgloseRefrigerados, () => detalle) ||
      { ...pedido.desgloseRefrigerados, [union.nombre]: detalle }
  }
  const kilosPorMedida = juntar(pedido.refriAnteriorAplicado?.kilosPorMedida, sumar)
  if (kilosPorMedida) cambios.refriAnteriorAplicado = { ...pedido.refriAnteriorAplicado, kilosPorMedida }
  return cambios
}

// Produce solo los campos del pedido que cambian. No se reescriben las
// filas históricas dentro del desglose ni el embarque del que provienen.
export function cambiosNombreMedida(pedido, original, nombre, opciones = {}) {
  const { anterior, captura, confirmacion } = opciones
  let base = nombre.trim()
  const nuevo = base + original.sufijo
  if (!normalizarClaveMedida(base) || /^__.*__$/.test(nuevo) || nuevo in Object.prototype) {
    throw new ErrorNombreMedida('Escribe un nombre de medida válido.')
  }
  const tarjetas = agruparMedidasPedidoLimpio(pedido)
  const grupo = tarjetas.find(t => t.clave === original.clave && t.medida === original.medida)
  if (!grupo || grupo.filas.length !== original.filas.length) {
    throw new ErrorNombreMedida('La medida cambió en otro dispositivo. Vuelve a abrir el pedido.')
  }
  const otras = tarjetas.filter(t => t !== grupo)
  const destinos = otras.filter(t => normalizarClaveMedida(t.medida) === normalizarClaveMedida(nuevo))
  if (destinos.length > 1 || otras.some(t => normalizarClaveMedida(t.medida) === normalizarClaveMedida(grupo.medida))) {
    throw new ErrorNombreMedida('Hay varias medidas con ese nombre. Revisa el pedido antes de juntarlas.')
  }
  const union = destinos.length ? proponerUnion(pedido, grupo, destinos[0], base) : null
  // La confirmación se compara con una nueva lectura de la transacción. No
  // aplicar otra suma si un segundo dispositivo modificó una de las medidas.
  if (union && JSON.stringify(union) !== JSON.stringify(confirmacion)) {
    throw new ErrorNombreMedida(confirmacion
      ? 'El pedido cambió. Revisa los nuevos valores antes de juntar las medidas.'
      : 'Ya hay otra medida con ese nombre en el pedido.', union)
  }
  if (confirmacion && !union) throw new ErrorNombreMedida('La otra medida cambió. Vuelve a revisar el nombre.')
  if (union) base = union.base

  const cambios = {}
  const filas = new Set(grupo.filas.map(fila => fila.item))
  const renombrar = items => items.map(item => {
    if (!filas.has(item)) return item
    const fila = { ...item, medida: base }
    if (union?.etiqueta && grupo.etiqueta !== union.etiqueta) fila.etiqueta = union.etiqueta
    return fila
  })
  for (const cliente of new Set(grupo.filas.map(fila => fila.clienteId))) {
    if (cliente === 'temporal') {
      cambios.clientesTemporales = { ...pedido.clientesTemporales }
      for (const [id, temporal] of Object.entries(pedido.clientesTemporales)) {
        const items = Array.isArray(temporal) ? temporal : temporal?.pedidos
        if (!items?.some(item => filas.has(item))) continue
        cambios.clientesTemporales[id] = Array.isArray(temporal)
          ? renombrar(items)
          : { ...temporal, pedidos: renombrar(items) }
      }
      continue
    }
    const items = renombrar(pedido[cliente])
    const ordenados = ordenarPedidosPorMedida(items)
    cambios[cliente] = ordenados
    // El editor ordena por medida y las marcas de preparado se guardan por índice.
    const estados = pedido.completados?.[cliente]
    if (estados && ordenados.some((item, i) => item !== items[i])) {
      const porFila = new Map(items.map((item, i) => [item, estados[i]]))
      const nuevos = {}
      ordenados.forEach((item, i) => {
        if (porFila.get(item) !== undefined) nuevos[i] = porFila.get(item)
      })
      cambios.completados = { ...(cambios.completados || pedido.completados), [cliente]: nuevos }
    }
  }

  if (union) return { ...cambios, ...juntarMapas(pedido, union, opciones) }

  for (const campo of ['rendimientos', 'divisores', 'kilosRefrigerados', 'desgloseRefrigerados', 'kilosRefrigeradosDesglose']) {
    const mapa = moverClave(pedido[campo], grupo.medida, nuevo)
    if (mapa) cambios[campo] = mapa
  }
  const marcador = pedido.refriAnteriorAplicado
  const kilosPorMedida = moverClave(marcador?.kilosPorMedida, grupo.medida, nuevo)
  if (kilosPorMedida) cambios.refriAnteriorAplicado = { ...marcador, kilosPorMedida }
  // En pedidos antiguos, el historial y el embarque aún se consultan por
  // el nombre original. Conservar el detalle comprobado antes de cambiarlo.
  if (cambios.kilosRefrigerados && (captura || (kilosPorMedida && anterior))) {
    const guardado = cambios.desgloseRefrigerados?.[nuevo]
    const detalle = desglosarRefrigerados({
      medida: grupo.medida, total: Number(cambios.kilosRefrigerados[nuevo]), guardado, marcador, anterior, captura
    })
    if (detalle !== guardado && (detalle.asistente || detalle.refri?.filas.length)) {
      cambios.desgloseRefrigerados = { ...(cambios.desgloseRefrigerados || pedido.desgloseRefrigerados), [nuevo]: detalle }
    }
  }
  return cambios
}
