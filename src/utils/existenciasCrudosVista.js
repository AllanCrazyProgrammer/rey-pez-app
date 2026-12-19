// Lógica pura del resumen de "Existencias de Crudos" (pruebas: tests/existenciasCrudosVista.test.cjs).

const normalizarTexto = (texto) => String(texto || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[.]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

/** El crudo pertenece a Otilio: cualquier medida cuyo nombre lo mencione. */
function esCrudoDeOtilio(nombre) {
  return normalizarTexto(nombre).includes('otilio');
}

/**
 * Une los lotes (calculados por medida + precio + cuarto + piezas) en un renglón
 * por medida, con desglose por cuarto. Los lotes del mismo cuarto se suman.
 */
function agruparLotesPorMedida(lotes) {
  const grupos = new Map();
  lotes.forEach(lote => {
    const clave = String(lote.producto).trim();
    if (!grupos.has(clave)) {
      grupos.set(clave, { ...lote, clave, kilos: 0, valor: 0, cuartos: new Map() });
    }
    const grupo = grupos.get(clave);
    const valorLote = lote.kilos * (lote.ultimoPrecio || 0);
    grupo.kilos += lote.kilos;
    grupo.valor += valorLote;
    const sub = grupo.cuartos.get(lote.cuarto);
    if (!sub) {
      grupo.cuartos.set(lote.cuarto, { ...lote, valor: valorLote });
    } else {
      sub.kilos += lote.kilos;
      sub.valor += valorLote;
      if (sub.piezas !== lote.piezas) sub.piezas = '';
      sub.ultimoPrecio = sub.kilos > 0 ? sub.valor / sub.kilos : 0;
    }
  });

  return [...grupos.values()].map(grupo => {
    const cuartos = [...grupo.cuartos.values()].sort((a, b) => a.cuarto.localeCompare(b.cuarto));
    const piezasDistintas = new Set(cuartos.map(c => c.piezas));
    return {
      ...grupo,
      cuartos,
      piezas: piezasDistintas.size === 1 ? cuartos[0].piezas : '',
      ultimoPrecio: grupo.kilos > 0 ? grupo.valor / grupo.kilos : 0,
      cuarto: cuartos.length === 1 ? cuartos[0].cuarto : `${cuartos.length} cuartos`
    };
  });
}

function tieneKilosVisibles(kilos) {
  return Math.round(Number(kilos) || 0) > 0;
}

function calcularLotesCrudos(registros) {
  const existencias = Object.create(null);
  const normalizeCuarto = (c) => {
    const valor = (c && c.trim()) ? c.trim() : 's/c';
    return valor.toLowerCase() === 'sin cuarto designado' ? 's/c' : valor;
  };

  // Procesar todos los registros para calcular existencias actuales
  const registrosOrdenados = [...registros]
    .sort((a, b) => {
      const fechaA = a.fecha instanceof Date ? a.fecha : a.fecha.toDate();
      const fechaB = b.fecha instanceof Date ? b.fecha : b.fecha.toDate();
      return fechaA - fechaB;
    });

  registrosOrdenados.forEach(registro => {
    // Procesar entradas
    if (registro.entradas) {
      registro.entradas.forEach(entrada => {
        if (!existencias[entrada.proveedor]) {
          existencias[entrada.proveedor] = {};
        }

        // Crear clave única usando producto + precio (si existe)
        const precioKey = entrada.precio ? entrada.precio.toString() : 'sin_precio';
        const cuarto = normalizeCuarto(entrada.cuartoFrio);
        const piezas = entrada.piezas == null ? '' : String(entrada.piezas).trim();
        const claveProducto = JSON.stringify([entrada.producto, precioKey, cuarto, piezas]);

        if (!existencias[entrada.proveedor][claveProducto]) {
          existencias[entrada.proveedor][claveProducto] = {
            nombre: entrada.producto,
            piezas,
            kilos: 0,
            ultimoPrecio: entrada.precio || 0,
            proveedor: entrada.proveedor,
            producto: entrada.producto,
            cuarto: cuarto,
            precioKey
          };
        }
        existencias[entrada.proveedor][claveProducto].kilos += Number(entrada.kilos) || 0;
        if (entrada.precio) {
          existencias[entrada.proveedor][claveProducto].ultimoPrecio = entrada.precio;
        }
      });
    }

    // Procesar salidas
    if (registro.salidas) {
      registro.salidas.forEach(salida => {
        if (!existencias[salida.proveedor]) {
          existencias[salida.proveedor] = {};
        }
        const cuartoSalida = normalizeCuarto(salida.cuartoFrio);
        const usarTodosLosCuartos = cuartoSalida === 'Todos los cuartos';

        // Cuando una salida aplica a todos los cuartos, debe descontarse del total combinado
        // para no inflar la existencia visible en el resumen.
        const productosConMismoNombre = Object.keys(existencias[salida.proveedor])
          .filter(key => {
            const prod = existencias[salida.proveedor][key];
            const piezasSalida = salida.piezas == null ? '' : String(salida.piezas).trim();
            return prod.producto === salida.producto &&
              (!piezasSalida || prod.piezas === piezasSalida) &&
              (usarTodosLosCuartos || prod.cuarto === cuartoSalida);
          })
          .sort((a, b) => {
            const precioA = existencias[salida.proveedor][a].ultimoPrecio;
            const precioB = existencias[salida.proveedor][b].ultimoPrecio;
            return precioA - precioB;
          });

        let kilosRestantes = Number(salida.kilos) || 0;

        // Distribuir la salida entre los diferentes precios usando FIFO
        for (const claveProducto of productosConMismoNombre) {
          if (kilosRestantes <= 0) break;

          const producto = existencias[salida.proveedor][claveProducto];
          if (producto.kilos > 0) {
            const kilosARestar = Math.min(kilosRestantes, producto.kilos);
            producto.kilos -= kilosARestar;
            kilosRestantes -= kilosARestar;
          }
        }
      });
    }
  });

  return existencias;
}

module.exports = { esCrudoDeOtilio, agruparLotesPorMedida, calcularLotesCrudos, tieneKilosVisibles };
