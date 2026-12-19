const { calcularLotesCrudos, tieneKilosVisibles } = require('./existenciasCrudosVista')

// Los movimientos guardan nombres, incluso para productos fuera del catálogo.
function inventarioCrudos(registros, catalogo = []) {
  const productos = new Map()
  function agregar(proveedor, producto, kilos) {
    const nombre = producto.trim()
    const id = JSON.stringify([proveedor, nombre])
    if (!productos.has(id)) productos.set(id, { id, proveedor, nombre, kilos: 0 })
    productos.get(id).kilos += kilos
  }
  for (const [proveedor, lotes] of Object.entries(calcularLotesCrudos(registros))) {
    for (const lote of Object.values(lotes)) {
      agregar(proveedor, lote.producto, tieneKilosVisibles(lote.kilos) ? lote.kilos : 0)
    }
  }
  for (const { proveedor, nombre } of catalogo) {
    if (proveedor && nombre) agregar(proveedor, nombre, 0)
  }
  return [...productos.values()].sort((a, b) =>
    a.proveedor.localeCompare(b.proveedor) || a.nombre.localeCompare(b.nombre))
}

function clave(nombre) {
  return nombre.trim().toLowerCase().replace(/\s*c\s*\/\s*c$/, '').trim().replace(/\s+/g, ' ')
}

function compararPedido(columnas, totales, inventario, asociaciones) {
  const disponibles = new Map()
  for (const { id, kilos } of inventario) {
    if (!asociaciones[id]) continue
    const destino = clave(asociaciones[id])
    disponibles.set(destino, (disponibles.get(destino) || 0) + kilos)
  }
  // Una asociación se conserva incluso cuando el producto ya no tiene movimientos.
  const vinculadas = new Set(Object.values(asociaciones).map(clave))
  const pedido = new Map()
  for (const columna of columnas) {
    const kilos = totales[columna.toLowerCase()].kilos
    if (kilos <= 0) continue
    const destino = clave(columna)
    if (!pedido.has(destino)) pedido.set(destino, { columna, kilos: 0 })
    pedido.get(destino).kilos += kilos
  }
  return [...pedido].map(([destino, fila]) => {
    const disponible = disponibles.get(destino) || 0
    const saldo = Number((disponible - fila.kilos).toFixed(6))
    return { ...fila, disponible, saldo, asociada: vinculadas.has(destino) }
  })
}

module.exports = { inventarioCrudos, compararPedido, claveMedida: clave }
