import { colorFichaCliente, tintaCliente } from '../../constants/coloresClientes';
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { esClienteRefri } from '../gananciasRendimientos';
import { tienePrecioVenta } from '../preciosHistoricos';
import { generarResumenLimpios, desglosarTarasLimpios } from '../resumenLimpios';
import { obtenerBufferPdf } from './delivery';
import { useUIStore } from '@/stores/ui';
import { nombreArchivoResumen, periodoNota } from './filename';

// Verificar y asignar vfs de manera segura
if (typeof pdfFonts === 'object' && pdfFonts.hasOwnProperty('default')) {
  pdfMake.vfs = pdfFonts.default;
} else if (typeof pdfFonts === 'object' && pdfFonts.pdfMake && pdfFonts.pdfMake.vfs) {
  pdfMake.vfs = pdfFonts.pdfMake.vfs;
} else {
}

pdfMake.fonts = {
  Roboto: {
    normal: 'Roboto-Regular.ttf',
    bold: 'Roboto-Medium.ttf',
    italics: 'Roboto-Italic.ttf',
    bolditalics: 'Roboto-MediumItalic.ttf'
  }
};

// Definir el orden específico de las medidas
const ordenMedidas = [
  'Med',
  'Med-Esp',
  'Med-Gde',
  'Gde',
  'Extra',
  'Jumbo'
];

// Función auxiliar para ordenar medidas según el orden específico
const ordenarMedidas = (medidas) => {
  return medidas.sort((a, b) => {
    // Convertir a mayúsculas para la comparación
    const aUpper = a.toUpperCase();
    const bUpper = b.toUpperCase();

    const indexA = ordenMedidas.findIndex(m => m.toUpperCase() === aUpper);
    const indexB = ordenMedidas.findIndex(m => m.toUpperCase() === bUpper);

    // Si ambas medidas están en la lista de orden específico
    if (indexA !== -1 && indexB !== -1) {
      return indexA - indexB;
    }
    // Si solo una medida está en la lista, ponerla primero
    if (indexA !== -1) return -1;
    if (indexB !== -1) return 1;
    // Para medidas que no están en la lista, ordenar alfabéticamente
    return a.localeCompare(b);
  });
};

// Función auxiliar para ordenar taras
const ordenarTaras = (taras) => {
  if (!Array.isArray(taras) || taras.length === 0) return [];

  // Función para extraer la medida de una tara
  const obtenerMedida = (tara) => {
    if (typeof tara === 'string') {
      const partes = tara.split('-');
      return partes.length > 1 ? Number(partes[1]) : 0;
    }
    return 0;
  };

  // Agrupar por medida
  const tarasPorMedida = {};
  taras.forEach(tara => {
    if (!tara) return; // Ignorar valores nulos o undefined

    const medida = obtenerMedida(tara);
    if (!tarasPorMedida[medida]) {
      tarasPorMedida[medida] = [];
    }
    tarasPorMedida[medida].push(tara);
  });

  // Ordenar las medidas (19 primero, luego el resto)
  const medidas = Object.keys(tarasPorMedida)
    .map(Number)
    .sort((a, b) => {
      if (a === 19) return -1;
      if (b === 19) return 1;
      return a - b;
    });

  // Construir el resultado final
  return medidas.reduce((resultado, medida) => {
    return resultado.concat(tarasPorMedida[medida]);
  }, []);
};

// Una misma medida puede venir de varios barcos o tener distintos precios.
function agruparPartidas(crudos) {
  const partidas = new Map();
  for (const crudo of crudos) {
    const barco = String(crudo.barco ?? '').trim();
    const precio = tienePrecioVenta(crudo.precio) ? Number(crudo.precio) : null;
    const clave = JSON.stringify([barco, precio]);
    if (!partidas.has(clave)) partidas.set(clave, { barco, precio, taras: [] });
    if (Array.isArray(crudo.taras)) partidas.get(clave).taras.push(...crudo.taras.filter(Boolean));
  }
  return partidas.values();
}

function etiquetaBarco(barco, fontSize) {
  return {
    margin: [0, 2, 0, 0],
    table: {
      widths: ['100%'],
      body: [
        [{
          text: barco, alignment: 'center', bold: true, fontSize,
          fillColor: '#000000', color: '#FFFFFF'
        }],
        // Dejar una pequeña separación blanca entre el fondo y el subrayado.
        [{ stack: [] }]
      ]
    },
    layout: {
      hLineWidth: i => i === 2 ? 1 : 0,
      hLineColor: () => '#000000',
      vLineWidth: () => 0,
      paddingLeft: () => 2,
      paddingRight: () => 2,
      paddingTop: () => 1,
      paddingBottom: () => 1
    }
  };
}

export const generarResumenEmbarquePDF = async (embarque, productosPorCliente, obtenerNombreCliente, clientesPersonalizados = [], escala = 100, options = {}) => {
  function identificacion(clienteId, nombre) {
    const fillColor = colorFichaCliente(clienteId, nombre, clientesPersonalizados);
    return { fillColor, color: tintaCliente(fillColor) };
  }

  const name = nombreArchivoResumen(embarque);
  const period = periodoNota(embarque);
  // Obtener y ordenar las medidas de los crudos del embarque
  let medidasCrudos = [];
  if (embarque.medidasCrudos && Array.isArray(embarque.medidasCrudos)) {
    medidasCrudos = embarque.medidasCrudos
      .map(medida => medida.replace('c/c', '').trim());

    // Aplicar el ordenamiento específico
    medidasCrudos = ordenarMedidas([...new Set(medidasCrudos)]);
  }

  console.log('Medidas de crudos encontradas:', medidasCrudos);

  // Configuración de la página en tamaño carta vertical
  const scaleFactor = escala / 100;
  const docDefinition = {
    pageSize: 'LETTER',
    pageOrientation: 'portrait',
    content: [
      {
        table: {
          widths: ['*', 'auto', '*'],
          body: [
            [
              { text: `Carga: ${embarque.cargaCon}`, alignment: 'left', fontSize: 20 * scaleFactor, border: [false, false, false, true] },
              { text: 'Embarque', alignment: 'center', fontSize: 25 * scaleFactor, bold: true, border: [false, false, false, true] },
              { text: `${new Date(Date.UTC(period.year, period.month - 1, period.day)).toLocaleDateString('es-MX', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                timeZone: 'UTC'
              })}`, alignment: 'right', fontSize: 20 * scaleFactor, border: [false, false, false, true] }
            ]
          ]
        },
        margin: [0, 0, 0, 20 * scaleFactor]
      }
    ],
    styles: {
      tableHeader: {
        bold: true,
        fontSize: 19 * scaleFactor,
        fillColor: '#eeeeee',
        alignment: 'center'
      },
      clienteHeader: {
        fontSize: 18 * scaleFactor,
        bold: true,
        color: 'white',
      },
      clienteCell: {
        bold: true,
        fontSize: 17 * scaleFactor,
        alignment: 'left',
        color: 'white'
      },
      dataCell: {
        fontSize: 19 * scaleFactor,
        alignment: 'center'
      },
      total: {
        fontSize: 18 * scaleFactor,
        bold: true,
        color: 'white'
      }
    }
  };

  // Crear encabezados de la tabla
  const anchoMedida = Math.min(100, 395 / Math.max(1, medidasCrudos.length));
  const letraBarco = Math.max(8, 13 * scaleFactor);
  const letraPrecio = Math.max(10, 16 * scaleFactor);
  const tableHeaders = [
    { text: 'Cliente', style: 'tableHeader' },
    ...medidasCrudos.map(medida => {
      // Buscar si algún crudo con esta medida tiene textoAlternativo
      const crudoConAlt = embarque.crudos.find(c =>
        c.medida.replace('c/c', '').trim() === medida && c.textoAlternativo
      );

      // Usar el textoAlternativo si existe
      const textoMostrado = crudoConAlt ? crudoConAlt.textoAlternativo : medida;

      return {
        text: textoMostrado,
        style: 'tableHeader',
        fontSize: Math.min(19 * scaleFactor, anchoMedida / 3.3)
      };
    })
  ];

  // Preparar datos de la tabla
  const tableData = [];
  const clienteIds = new Set(embarque.crudos.map(c => c.clienteId));
  const totalesPorMedida = medidasCrudos.map(() => 0);
  let crudosRefrigerados = 0;
  // En carta, 20 renglones a tamaño completo dejan espacio para encabezados y márgenes.
  // pdfmake descarta el excedente de un bloque indivisible de más de una hoja.
  const maxLineasJuntas = 20;
  const caracteresPorLinea = Math.max(1, Math.floor((anchoMedida - 4) / letraBarco));
  let filasCortas = true;

  clienteIds.forEach(clienteId => {
    const nombreCliente = obtenerNombreCliente(clienteId);
    const nombreMostrado = nombreCliente === 'Joselito' ? '8A' : nombreCliente;
    const clienteRefri = esClienteRefri(nombreCliente);

    const row = [{
      text: nombreMostrado,
      style: 'clienteCell',
      ...identificacion(clienteId, nombreCliente)
    }];

    // Llenar datos para cada medida
    medidasCrudos.forEach((medida, indice) => {
      const crudosCliente = embarque.crudos.filter(c =>
        c.clienteId === clienteId &&
        c.medida.replace('c/c', '').trim() === medida
      );

      const contenido = [];
      let lineasCelda = 0;
      for (const { barco, precio, taras } of agruparPartidas(crudosCliente)) {
        const tarasOrdenadas = ordenarTaras(taras);
        // Contar antes de juntar clientes para distinguir las taras de Refri.
        for (const tara of tarasOrdenadas) {
          const cantidad = typeof tara === 'number' ? tara : parseInt(String(tara).split('-')[0], 10) || 0;
          totalesPorMedida[indice] += cantidad;
          if (clienteRefri) crudosRefrigerados += cantidad;
        }

        const partida = [];
        if (tarasOrdenadas.length) partida.push({ text: tarasOrdenadas.join('\n') });
        if (precio !== null) {
          partida.push({
            text: '$' + precio.toLocaleString('en-US'),
            color: 'red',
            bold: true,
            fontSize: letraPrecio
          });
        }
        if (barco) partida.push(etiquetaBarco(barco, letraBarco));
        if (partida.length) {
          const lineasBarco = barco ? Math.ceil(barco.length / caracteresPorLinea) + 1 : 0;
          const lineasPartida = tarasOrdenadas.length + Number(precio !== null) + lineasBarco;
          lineasCelda += lineasPartida;
          if (lineasCelda > maxLineasJuntas) filasCortas = false;
          contenido.push({
            stack: partida,
            unbreakable: lineasPartida <= maxLineasJuntas,
            margin: [0, contenido.length ? 4 * scaleFactor : 0, 0, 0]
          });
        }
      }
      row.push({ stack: contenido, style: 'dataCell' });
    });

    tableData.push(row);
  });

  // Calcular totales por medida
  const totalesRow = [{
    text: 'TOTAL',
    style: 'total',
    fillColor: '#7f8c8d',
    alignment: 'center'
  }];

  totalesPorMedida.forEach(totalTaras => {
    totalesRow.push({
      text: totalTaras > 0 ? totalTaras.toString() : '',
      style: 'total',
      fillColor: '#7f8c8d',
      alignment: 'center'
    });
  });

  // Agregar la fila de totales
  tableData.push(totalesRow);

  // Fila de kilos reales por medida: cada tara "N-K" son N taras de K kg
  // (incluye sobrantes; se usa el peso real anotado, sin redondear 19 a 20)
  const kilosRow = [{
    text: 'KG',
    style: 'total',
    fillColor: '#95a5a6',
    alignment: 'center'
  }];

  medidasCrudos.forEach(medida => {
    let kilos = 0;
    embarque.crudos.forEach(crudo => {
      if (crudo.medida.replace('c/c', '').trim() !== medida || !Array.isArray(crudo.taras)) return;
      crudo.taras.forEach(tara => {
        const partes = String(tara || '').split('-');
        if (partes.length < 2) return;
        const cantidad = parseFloat(partes[0]);
        const peso = parseFloat(partes[1]);
        if (!isNaN(cantidad) && !isNaN(peso)) kilos += cantidad * peso;
      });
    });

    kilosRow.push({
      text: kilos > 0 ? kilos.toLocaleString('en-US', { maximumFractionDigits: 1 }) : '',
      style: 'total',
      fontSize: 15 * scaleFactor,
      fillColor: '#95a5a6',
      alignment: 'center'
    });
  });

  tableData.push(kilosRow);

  // Agregar la tabla al documento
  docDefinition.content.push({
    table: {
      headerRows: 1,
      dontBreakRows: filasCortas,
      widths: [60, ...medidasCrudos.map(() => anchoMedida)],
      body: [tableHeaders, ...tableData]
    },
    layout: {
      hLineWidth: function(i, node) {
        return 1;
      },
      vLineWidth: function(i, node) {
        return 1;
      },
      hLineColor: function(i, node) {
        return '#000000';
      },
      vLineColor: function(i, node) {
        return '#000000';
      },
      paddingLeft: function(i) { return 4; },
      paddingRight: function(i) { return 4; },
      paddingTop: function(i) { return 4; },
      paddingBottom: function(i) { return 4; }
    }
  });

  // Los subtotales incluyen todo el desglose. Solo se envía lo que no queda en frío.
  const totalCrudos = totalesPorMedida.reduce((suma, cantidad) => suma + cantidad, 0);
  const limpios = desglosarTarasLimpios(productosPorCliente, clientesPersonalizados, obtenerNombreCliente);
  const refrigeradas = crudosRefrigerados + limpios.refrigeradas;
  const granTotal = totalCrudos + limpios.total - refrigeradas;

  const filaTotal = (etiqueta, valor, fontSize, conLinea = false) => [
    {
      text: etiqueta,
      bold: true,
      fontSize: fontSize * scaleFactor,
      alignment: 'right',
      margin: [0, conLinea ? 4 : 0, 10, 0],
      border: [false, conLinea, false, false]
    },
    {
      text: valor.toString(),
      bold: true,
      fontSize: fontSize * scaleFactor,
      alignment: 'right',
      margin: [0, conLinea ? 4 : 0, 0, 0],
      border: [false, conLinea, false, false]
    }
  ];

  docDefinition.content.push({
    unbreakable: true,
    columns: [
      {
        width: '*',
        text: ''
      },
      {
        width: 'auto',
        table: {
          body: [
            filaTotal('TOTAL CRUDOS:', totalCrudos, 18),
            filaTotal('TOTAL LIMPIOS:', limpios.total, 18),
            filaTotal('MENOS TARAS REFRIGERADAS:', refrigeradas, 18),
            filaTotal('GRAN TOTAL:', granTotal, 22, true)
          ]
        },
        layout: {
          hLineWidth: () => 1.5,
          vLineWidth: () => 0,
          hLineColor: () => '#000000',
          paddingLeft: () => 4,
          paddingRight: () => 4,
          paddingTop: () => 2,
          paddingBottom: () => 2
        }
      },
      {
        width: '*',
        text: ''
      }
    ],
    margin: [0, 15, 0, 15]
  });

  // Agregar el contenido del resumen de productos limpios
  docDefinition.content.push(
    ...generarResumenLimpios(productosPorCliente, undefined, escala, clientesPersonalizados)
  );

  const pdf = pdfMake.createPdf(docDefinition);
  const data = new Uint8Array(await obtenerBufferPdf(pdf));
  if (options.returnForDrive) return { pdf, data, name, period };
  useUIStore().showPdfPreview(data, name);
  return { name };
};

// Función auxiliar para calcular kilos
const calcularKilosProducto = (producto) => {
  if (!producto.taras || producto.taras.length === 0) return 0;
  return producto.taras.reduce((sum, tara) => sum + (tara || 0), 0);
};
