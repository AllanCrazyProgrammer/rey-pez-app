// Los pedidos usan nombres y los embarques usan IDs, incluso si la ficha cambia de nombre.
const clientesPedido = new Map([
  ['joselito', '1'], ['8a', '1'], ['catarro', '2'], ['otilio', '3'],
  ['ozuna', '4'], ['veronica', '5'], ['verónica', '5'], ['lorena', '5'],
]);

export function idClientePedido(nombre, clientes = []) {
  const clave = String(nombre || '').trim().toLowerCase();
  if (clientesPedido.has(clave)) return clientesPedido.get(clave);
  const cliente = clientes.find(c => String(c?.nombre || '').trim().toLowerCase() === clave);
  return cliente?.id?.toString() || null;
}

export function numeroPedido(valor) {
  const numero = Number(typeof valor === 'string' ? valor.replace(',', '.') : valor);
  return Number.isFinite(numero) ? numero : 0;
}

export function estadoPedido(referencia, totales) {
  const kilos = numeroPedido(referencia?.kilos);
  const taras = numeroPedido(referencia?.taras);
  const tieneReferencia = kilos > 0 || taras > 0;
  return {
    tieneReferencia,
    // Mismo criterio que las tarjetas: kilos si el pedido los especifica;
    // en los pedidos expresados solamente en taras se comparan las taras.
    cubierto: tieneReferencia && (kilos > 0
      ? totales.totalKilos >= kilos : totales.totalTaras >= taras),
  };
}

export function totalTarasReportadas(producto) {
  return (producto.reporteTaras || []).reduce((total, tara) => total + (parseInt(tara, 10) || 0), 0);
}

// El contorno de ProductoItem prioriza el reporte de taras; su indicador de
// pedido conserva por separado el cumplimiento de la cantidad solicitada.
export function estadoMedidaProducto(producto, individuales, agrupados, referencia = producto.pedidoReferencia) {
  const pedido = estadoPedido(referencia, agrupados);
  // Marcado manual como completo (desde el menú del chip): el chip se muestra
  // en verde como si el pedido estuviera cubierto y reportado, sin tocar los
  // kilos ni el pedido. Solo afecta al chip; el resto del embarque no cambia.
  if (producto.completadoManual) {
    return { ...pedido, sinPesar: individuales.totalTaras === 0, pedidoCubierto: true, cubierto: true, etiqueta: 'Reportado', completadoManual: true };
  }
  // En 0, sin nada pesado: el chip va en rojo (grupo 'pendiente').
  const sinPesar = individuales.totalTaras === 0;
  if (individuales.totalTaras > 0) {
    const reportado = individuales.totalTaras === totalTarasReportadas(producto);
    if (reportado) {
      // Todo lo pesado hasta ahora ya está reportado.
      if (pedido.cubierto) {
        return { ...pedido, sinPesar, pedidoCubierto: true, cubierto: true, etiqueta: 'Reportado' };
      }
      // Pedido aún incompleto: sigue pendiente, pero lo pesado ya está reportado.
      return { ...pedido, sinPesar, pedidoCubierto: false, cubierto: false, etiqueta: 'Pendiente · Reportado' };
    }
    return { ...pedido, sinPesar, pedidoCubierto: pedido.cubierto, cubierto: false, etiqueta: 'Falta reportar' };
  }
  return { ...pedido, sinPesar, etiqueta: pedido.cubierto ? 'Completo' : pedido.tieneReferencia ? 'Pendiente' : 'Sin referencia' };
}

export function normalizarMedidaReferencia(valor) {
  let medida = String(valor || '').toLowerCase(), tipoDetectado = '';
  if (/s\/h2[o0]/.test(medida)) { tipoDetectado = 's/h20'; medida = medida.replace(/s\/h2[o0]/g, ' '); }
  if (/c\/h2[o0]/.test(medida)) { tipoDetectado = 'c/h20'; medida = medida.replace(/c\/h2[o0]/g, ' '); }
  return { medida: medida.replace(/\s+/g, ' ').trim(), tipoDetectado };
}

export function medidaSinAnotaciones(valor) {
  return String(valor || '').replace(/\([^()]*\)/g, ' ')
    .replace(/\s+hacer\s+\d+(?:[.,]\d+)?\s*(?:kg|kilos?|t|taras?)?\s*$/i, '')
    .replace(/\s+/g, ' ').trim();
}

function datosPorNombre(producto, nombre) {
  const { medida, tipoDetectado } = normalizarMedidaReferencia(nombre);
  if (!medida) return null;
  const tipo = String(producto.tipo || tipoDetectado || '').trim().toLowerCase().replace(/h2o$/, 'h20');
  const personalizado = tipo === 'otro' ? String(producto.tipoPersonalizado || '').trim().toLowerCase() : '';
  const sufijo = `__${tipo}__${personalizado}`;
  return { nombre, medida, tipo, sufijo, clave: medida + sufijo, sinNota: medidaSinAnotaciones(medida) };
}

// La medida de captura puede cambiar de verdad. Un cambio del texto del PDF,
// en cambio, conserva la variante del pedido (incluidos proveedor y sellado).
export function nombrePedidoOriginal(producto) {
  const origen = producto.origenPedido;
  return origen && origen.medida === producto.medida ? origen.nombre : null;
}

function resolverPedidoProducto(producto, indice) {
  const origen = nombrePedidoOriginal(producto);
  const pdf = producto.nombreAlternativoPDF;
  const medida = producto.medida;
  // En embarques anteriores, acortar "51/60 ahumada" a "51/60" no debe
  // transferir la partida del esqueleto al pedido sin etiqueta.
  const acortado = producto.pedidoReferencia && pdf && String(medida || '').toLowerCase()
    .startsWith(String(pdf).trim().toLowerCase() + ' ');
  const nombres = origen ? [origen] : acortado ? [medida, pdf] : [pdf, medida];
  const opciones = [...new Set(nombres)].map(n => datosPorNombre(producto, n)).filter(Boolean);
  let porTalla;
  for (const { nombre, clave, medida, tipo, sufijo, sinNota } of opciones) {
    if (!indice) return { nombre, clave, referencia: producto.pedidoReferencia || null };
    if (!tipo) {
      const referencia = indice.porMedida?.[medida];
      if (referencia) return { nombre, clave, referencia };
      continue;
    }

    // El esqueleto representa «.7 y .3» como C/H20 con neto 0.7. Buscar
    // primero esa presentación, aunque solo ella tenga etiqueta en el pedido.
    const esEspecial = tipo === 'c/h20' && numeroPedido(producto.camaronNeto) === 0.7;
    const variantes = esEspecial ? ['__otro__.7 y .3', '__otro__0.7 y 0.3', sufijo] : [sufijo];
    for (const variante of variantes) {
      const exacta = medida + variante;
      const original = indice.porClave?.[exacta] ? exacta : indice.porClaveSinAnotaciones?.[sinNota + variante];
      if (original && indice.porClave?.[original]) {
        return { nombre, clave: original, referencia: indice.porClave[original] };
      }

      // Una captura sin etiqueta puede cubrir «51/60 ahumada hacer 180».
      // Respetar cualquier variante indicada en la captura o en el PDF.
      const unica = indice.porTallaTipo?.[sinNota + variante];
      if (!unica || opciones.some(o => o.sinNota.startsWith(sinNota + ' '))) continue;
      const coincidencia = { nombre, clave: unica, referencia: indice.porClave[unica] };
      if (variante !== sufijo) return coincidencia;
      if (!porTalla) porTalla = coincidencia;
    }
  }
  if (porTalla) return porTalla;
  return { nombre: null, clave: opciones[0]?.clave || null,
    referencia: indice ? null : producto.pedidoReferencia || null };
}

export function claveReferenciaProducto(producto, indice) {
  return resolverPedidoProducto(producto, indice).clave;
}

export function referenciaPedidoProducto(producto, indice) {
  return resolverPedidoProducto(producto, indice).referencia;
}

// Guardar únicamente la identidad. Las cantidades siguen viniendo del pedido del día.
export function origenAntesDeEditarPDF(producto, indice) {
  if (nombrePedidoOriginal(producto) || !producto.medida) return null;
  const { nombre, referencia } = resolverPedidoProducto(producto, indice);
  return referencia && nombre ? { medida: producto.medida, nombre } : null;
}

export function tarasCrudoPorTalla(items) {
  const mapa = {};
  const cantidad = valor => Number(String(valor || '').match(/^(\d+)/)?.[1]) || 0;
  (items || []).forEach(item => {
    const talla = String(item.talla || item.medida || '').trim();
    if (talla) mapa[talla] = (mapa[talla] || 0) + cantidad(item.taras) + cantidad(item.sobrante) + cantidad(item.sobrante2);
  });
  return mapa;
}
