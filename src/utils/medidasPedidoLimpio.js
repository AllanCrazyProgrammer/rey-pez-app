import { extraerFilasPedidoLimpio } from '@/utils/analisisPedidosLimpio'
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
      grupos.set(clave, { clave, medida: base + sufijo, base, sufijo, filas: [] })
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

export class ErrorNombreMedida extends Error {}

function moverClave(mapa, anterior, nuevo) {
  const claves = Object.keys(mapa || {})
  const de = normalizarClaveMedida(anterior)
  const a = normalizarClaveMedida(nuevo)
  const origen = claves.filter(k => normalizarClaveMedida(k) === de)
  if (origen.length > 1 || claves.some(k => k !== origen[0] && normalizarClaveMedida(k) === a)) {
    throw new ErrorNombreMedida('Hay datos de otra medida con ese nombre. Elige uno distinto.')
  }
  if (!origen.length) return null
  const copia = { ...mapa }
  delete copia[origen[0]]
  copia[nuevo] = mapa[origen[0]]
  return copia
}

// Produce solo los campos del pedido que cambian. No se reescriben las
// filas históricas dentro del desglose ni el embarque del que provienen.
export function cambiosNombreMedida(pedido, original, nombre, { anterior, captura } = {}) {
  const base = nombre.trim()
  const nuevo = base + original.sufijo
  if (!normalizarClaveMedida(base) || /^__.*__$/.test(nuevo) || nuevo in Object.prototype) {
    throw new ErrorNombreMedida('Escribe un nombre de medida válido.')
  }
  const tarjetas = agruparMedidasPedidoLimpio(pedido)
  const grupo = tarjetas.find(t => t.clave === original.clave && t.medida === original.medida)
  if (!grupo || grupo.filas.length !== original.filas.length) {
    throw new ErrorNombreMedida('La medida cambió en otro dispositivo. Vuelve a abrir el pedido.')
  }
  const claves = new Set([normalizarClaveMedida(original.medida), normalizarClaveMedida(nuevo)])
  if (tarjetas.some(t => t !== grupo && claves.has(normalizarClaveMedida(t.medida)))) {
    throw new ErrorNombreMedida('Ya hay otra medida con ese nombre en el pedido. Elige uno distinto.')
  }

  const cambios = {}
  const filas = new Set(grupo.filas.map(fila => fila.item))
  const renombrar = items => items.map(item => filas.has(item) ? { ...item, medida: base } : item)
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
