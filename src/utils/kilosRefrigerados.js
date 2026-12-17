const redondearUnDecimal = (valor) => Math.round((Number(valor) || 0) * 10) / 10

export const normalizarClaveMedida = (valor) => (valor || '')
  .toString()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[()]/g, ' ')
  .trim()
  .toLowerCase()
  .replace(/\s+/g, ' ')

export const esMedidaMaquilaResumen = (valor) => {
  return normalizarClaveMedida(valor).split(' ').includes('maq')
}

const crearIndiceMedidasPedido = (medidasPedido = []) => {
  const porClave = new Map()

  medidasPedido.forEach((item) => {
    const medida = (item?.medida || '').toString().trim()
    const clave = normalizarClaveMedida(medida)
    if (clave) porClave.set(clave, medida)
  })

  return porClave
}

const quitarMarcaMaquila = (valor) => normalizarClaveMedida(valor)
  .split(' ')
  .filter((token) => token !== 'maq')
  .join(' ')

const resolverMedidaPedido = (
  indice,
  medida,
  detalle = '',
  destinoMaquila = esMedidaMaquilaResumen(`${medida || ''} ${detalle || ''}`)
) => {
  // Nunca se comparan entre sí las filas de clientes y las de maquila. Para
  // una maquila se quita únicamente el marcador "Maq" de la medida destino,
  // de modo que "41/50 selecta" se asigne a "41/50 Maq" sin tocar "41/50".
  const entradas = Array.from(indice.entries())
    .filter(([_, medidaPedido]) => esMedidaMaquilaResumen(medidaPedido) === destinoMaquila)
    .map(([clave, medidaPedido]) => [
      destinoMaquila ? quitarMarcaMaquila(clave) : clave,
      medidaPedido
    ])

  const normalizarFuente = destinoMaquila ? quitarMarcaMaquila : normalizarClaveMedida
  const claveMedida = normalizarFuente(medida)
  const claveConDetalle = normalizarFuente(`${medida || ''} ${detalle || ''}`)

  const exactaConDetalle = entradas.find(([clave]) => claveConDetalle && clave === claveConDetalle)
  if (exactaConDetalle) return exactaConDetalle[1]

  const exactaMedida = entradas.find(([clave]) => claveMedida && clave === claveMedida)
  if (exactaMedida) return exactaMedida[1]

  // Algunos embarques guardan la etiqueta o el proveedor dentro del nombre de
  // la medida. Si no existe coincidencia exacta, solo usamos una coincidencia
  // por prefijo cuando es inequívoca.
  const candidatasFuente = [claveConDetalle, claveMedida].filter(Boolean)
  for (const claveFuente of candidatasFuente) {
    const contenidas = entradas
      .filter(([clave]) => claveFuente.startsWith(`${clave} `))
      .sort((a, b) => b[0].length - a[0].length)
    if (contenidas.length) return contenidas[0][1]
  }

  if (claveMedida) {
    const variantes = entradas
      .filter(([clave]) => clave.startsWith(`${claveMedida} `))
    if (variantes.length === 1) return variantes[0][1]
  }

  return null
}

export const calcularKilosProductoEmbarque = (producto = {}) => {
  if (producto.noSumarKilos) return 0

  const kilosCapturados = (Array.isArray(producto.kilos) ? producto.kilos : [])
    .reduce((total, kilo) => total + (Number(kilo) || 0), 0)
  const tarasNormales = (Array.isArray(producto.taras) ? producto.taras : [])
    .reduce((total, tara) => total + (Number(tara) || 0), 0)

  if ((producto.tipo || '').toString().trim().toLowerCase() === 'c/h20') {
    const reporteTaras = Array.isArray(producto.reporteTaras) ? producto.reporteTaras : []
    const reporteBolsas = Array.isArray(producto.reporteBolsas) ? producto.reporteBolsas : []
    const kilosReporte = reporteTaras.reduce((total, taras, index) => {
      return total + (Number(taras) || 0) * (Number(reporteBolsas[index]) || 0)
    }, 0)
    const kilosBase = kilosReporte > 0 ? kilosReporte : kilosCapturados
    return Math.max(0, redondearUnDecimal(kilosBase * (Number(producto.camaronNeto) || 0.65)))
  }

  const descuentoTaras = producto.restarTaras ? tarasNormales * 3 : 0
  return Math.max(0, redondearUnDecimal(kilosCapturados - descuentoTaras))
}

const obtenerProductosRefri = (embarque = {}) => {
  const clientes = Array.isArray(embarque.clientes) ? embarque.clientes : []
  const clientesRefri = clientes.filter(
    (cliente) => normalizarClaveMedida(cliente?.nombre) === 'refri'
  )

  if (clientesRefri.length) {
    return clientesRefri.flatMap((cliente) => (
      Array.isArray(cliente.productos) ? cliente.productos : []
    ))
  }

  // Compatibilidad con embarques antiguos que guardaban los productos en un
  // arreglo plano y el catálogo de clientes por separado.
  const idsRefri = new Set(
    (Array.isArray(embarque.clientesPersonalizados) ? embarque.clientesPersonalizados : [])
      .filter((cliente) => normalizarClaveMedida(cliente?.nombre) === 'refri')
      .map((cliente) => (cliente?.id ?? '').toString())
  )

  return (Array.isArray(embarque.productos) ? embarque.productos : []).filter((producto) => {
    const nombreEsRefri = normalizarClaveMedida(producto?.nombreCliente) === 'refri'
    const idEsRefri = idsRefri.has((producto?.clienteId ?? '').toString())
    return nombreEsRefri || idEsRefri
  })
}

const detalleProductoRefri = (producto, kilos) => {
  const tipo = (producto.tipo || '').toString().trim()
  return {
    medida: producto.nombreAlternativoPDF || producto.medida || 'Sin medida',
    etiqueta: producto.etiqueta || '',
    proveedor: producto.proveedor || '',
    tipo: tipo === 'Otro' ? (producto.tipoPersonalizado || tipo) : tipo,
    agua: tipo.toLowerCase() === 'c/h20' ? (Number(producto.camaronNeto) || 0.65) : null,
    kilos
  }
}

export const desglosarKilosRefriPorMedida = (embarques = [], medidasPedido = []) => {
  const indice = crearIndiceMedidasPedido(medidasPedido)
  const kilosPorMedida = {}
  const filasPorMedida = {}

  embarques.forEach((embarque) => {
    obtenerProductosRefri(embarque).forEach((producto) => {
      const medidaFuente = producto?.nombreAlternativoPDF || producto?.medida
      const productoEsMaquila = esMedidaMaquilaResumen(
        `${producto?.nombreAlternativoPDF || ''} ${producto?.medida || ''}`
      )
      const medidaPedido = resolverMedidaPedido(indice, medidaFuente, '', productoEsMaquila)
      if (!medidaPedido) return

      const kilos = calcularKilosProductoEmbarque(producto)
      kilosPorMedida[medidaPedido] = (kilosPorMedida[medidaPedido] || 0) + kilos
      if (kilos > 0) {
        if (!filasPorMedida[medidaPedido]) filasPorMedida[medidaPedido] = []
        filasPorMedida[medidaPedido].push(detalleProductoRefri(producto, kilos))
      }
    })
  })

  Object.keys(kilosPorMedida).forEach((medida) => {
    kilosPorMedida[medida] = redondearUnDecimal(kilosPorMedida[medida])
  })

  return { kilosPorMedida, filasPorMedida }
}

export const sumarKilosRefriPorMedida = (embarques, medidasPedido) =>
  desglosarKilosRefriPorMedida(embarques, medidasPedido).kilosPorMedida

export const sumarLimpiosResumenDiaPorMedida = ({
  salidasClientes = [],
  salidasMaquilas = [],
  rendimientosClientes = {},
  rendimientosMaquilas = {},
  medidasPedido = []
} = {}) => {
  const indice = crearIndiceMedidasPedido(medidasPedido)
  const kilosPorMedida = {}
  const filasPorMedida = {}
  let filasSinRendimiento = 0

  const agregarFila = (fila, rendimiento, detalle = '', destinoMaquila = false) => {
    const rendimientoNumero = Number(rendimiento)
    const total = Number(fila?.total)
    if (!(rendimientoNumero > 0) || !(total > 0)) {
      if (total > 0 && !(rendimientoNumero > 0)) filasSinRendimiento += 1
      return
    }

    const medidaPedido = resolverMedidaPedido(
      indice,
      fila?.medida,
      detalle,
      destinoMaquila
    )
    if (!medidaPedido) return

    kilosPorMedida[medidaPedido] = (kilosPorMedida[medidaPedido] || 0)
      + (total / rendimientoNumero)
    if (!filasPorMedida[medidaPedido]) filasPorMedida[medidaPedido] = []
    filasPorMedida[medidaPedido].push({
      medida: fila.medida || '',
      proveedor: detalle || '',
      maquila: destinoMaquila,
      total,
      rendimiento: rendimientoNumero
    })
  }

  ;(Array.isArray(salidasClientes) ? salidasClientes : [])
    .filter((fila) => fila?.tipo !== 'maquila' && fila?.esMaquila !== true)
    .forEach((fila) => agregarFila(
      fila,
      rendimientosClientes[fila.key],
      fila.proveedor,
      false
    ))

  ;(Array.isArray(salidasMaquilas) ? salidasMaquilas : [])
    .forEach((fila) => agregarFila(
      fila,
      rendimientosMaquilas[fila.key],
      fila.maquila,
      true
    ))

  Object.keys(kilosPorMedida).forEach((medida) => {
    kilosPorMedida[medida] = redondearUnDecimal(kilosPorMedida[medida])
  })

  return { kilosPorMedida, filasPorMedida, filasSinRendimiento }
}

export const combinarKilosRefrigerados = (medidasPedido = [], ...fuentes) => {
  const resultado = {}

  medidasPedido.forEach((item) => {
    const medida = item?.medida
    if (!medida) return
    const total = fuentes.reduce((suma, fuente) => suma + (Number(fuente?.[medida]) || 0), 0)
    if (total > 0) resultado[medida] = redondearUnDecimal(total)
  })

  return resultado
}

export const fuenteRefrigerados = (calculo, medida, fecha) => {
  const kilos = calculo.kilosPorMedida[medida]
  return kilos > 0 ? { fecha, kilos, filas: calculo.filasPorMedida[medida] || [] } : null
}

// Cada registro del asistente incluye el mapa entero antes y después. Una
// edición de otra medida no debe aparecer como una captura nueva de esta.
export const ultimasCapturasRefrigerados = (registros) => {
  const capturas = {}
  registros.forEach(({ timestamp, before = {}, after = {} }) => {
    const fecha = timestamp?.toMillis?.()
    if (!fecha) return
    new Set([...Object.keys(before), ...Object.keys(after)]).forEach(medida => {
      const kilos = Number(after[medida]) || 0
      if (kilos === (Number(before[medida]) || 0)) return
      const clave = normalizarClaveMedida(medida)
      if (!capturas[clave] || fecha > capturas[clave].fecha) {
        capturas[clave] = { fecha, kilos }
      }
    })
  })
  return capturas
}

// El marcador de pedidos anteriores solo guardaba subtotales. Mostrar los
// productos actuales únicamente si coinciden con la fecha y los kilos aplicados.
const refriDelMarcador = (medida, marcador, anterior) => {
  const clave = normalizarClaveMedida(medida)
  const mapa = marcador?.kilosPorMedida || {}
  const origen = Object.keys(mapa).find(nombre => normalizarClaveMedida(nombre) === clave)
  const kilos = Number(mapa[origen])
  if (!(kilos > 0)) return null
  const filas = anterior?.fecha === marcador.fecha && Array.isArray(anterior.filas)
    ? anterior.filas.filter(fila => normalizarClaveMedida(fila.medida) === clave)
    : []
  const coincide = redondearUnDecimal(filas.reduce((suma, fila) => suma + fila.kilos, 0)) === kilos
  return { fecha: marcador.fecha, kilos, filas: coincide ? filas : [] }
}

// El total del pedido manda. Nunca se usan las sacadas actuales para atribuir
// un saldo histórico ni se suma una captura que ya incluía el refri anterior.
export const desglosarRefrigerados = ({ medida, total, guardado, marcador, anterior, captura }) => {
  if (!total) return { total: 0 }
  if (guardado?.total === total) {
    // El refri se puede haber aplicado antes de consultar el historial.
    if (guardado.sinDetalle > 0 && guardado.sinDetalle === captura?.kilos) {
      return { ...guardado, asistente: captura, sinDetalle: 0 }
    }
    return guardado
  }
  const refri = refriDelMarcador(medida, marcador, anterior)
  if (captura?.kilos === total) return { total, asistente: captura }
  const saldo = total - (refri?.kilos || 0)
  if (refri && captura?.kilos > 0 && redondearUnDecimal(captura.kilos + refri.kilos) === total) {
    return { total, asistente: captura, refri, redondeo: Number((saldo - captura.kilos).toFixed(6)) }
  }
  return { total, refri, sinDetalle: Number(saldo.toFixed(6)) }
}

// Desglose de solo lectura: no usa kilosRefrigerados guardados del pedido ni
// suma embarques históricos. Conserva las variantes tal como fueron capturadas.
export const desglosarRefriEmbarques = (embarques = []) => {
  const filas = []
  const vistos = new Set()
  embarques.forEach((embarque, indiceEmbarque) => {
    const embarqueId = embarque.id || `embarque-${indiceEmbarque}`
    obtenerProductosRefri(embarque).forEach((producto, indiceProducto) => {
      const id = `${embarqueId}:${producto.id || `producto-${indiceProducto}`}`
      if (vistos.has(id)) return
      vistos.add(id)
      const kilos = calcularKilosProductoEmbarque(producto)
      if (!(kilos > 0) || !Number.isFinite(kilos)) return
      filas.push({ id, ...detalleProductoRefri(producto, kilos) })
    })
  })
  return filas
}
