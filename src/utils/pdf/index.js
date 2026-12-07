import { nombreArchivoReporte, periodoNota } from './filename';
import { obtenerBufferPdf } from './delivery';
import { useUIStore } from '@/stores/ui';
import pdfMake, { configurarPdfMake, estilosPdf, configuracionDocumento, layoutTablaConTotal } from './config';
import { loadImageAsBase64, formatearFecha } from './formatters';
import { generarTablaRendimientos } from './generators/rendimientos';
import { generarHojaGanancias } from './generators/hojaGanancias';
import {
  buildResumenMedidasSacadaContent,
  estilosResumenMedidasSacada,
  normalizarGruposListaMedidasParaPdf,
  TITULO_RESUMEN_MEDIDAS_DESDE_RENDIMIENTOS
} from './sacadas';

// Configurar pdfMake al importar
configurarPdfMake();

export const generarPDFRendimientos = async (
  datosRendimientos, 
  embarqueData, 
  gananciasCalculadas, 
  // Ya no se usan (eran de la tabla vieja de crudos); se conservan para no
  // mover el orden de los argumentos que pasan la pantalla y el reporte.
  // eslint-disable-next-line no-unused-vars
  tarasCrudosPorMedida = {}, 
  gananciasVisiblesCrudos = {}, 
  // eslint-disable-next-line no-unused-vars
  costosCrudos = {}, 
  // eslint-disable-next-line no-unused-vars
  configuracionPesos = {}, 
  gananciasVisiblesMaquila = {},
  gruposListaMedidasDiaEmbarque = null,
  destinoLocal = null,
  // Desglose de proporción de rezaga ({ filas: [{ nombre, kilos, proporcion }], total })
  // para la primera página; solo se incluye cuando la pantalla lo pasa
  // (casilla "Mostrar en PDF" de la tarjeta de rezaga).
  proporcionRezaga = null
) => {
  try {
    const destino = destinoLocal || {};
    if (destino.canceled) return destino;
    // Rendimientos debe poder generarse con los datos locales, aunque no haya internet.
    let logoBase64 = '';
    try {
      logoBase64 = await loadImageAsBase64(`${process.env.BASE_URL}pdf/rey-pez.png`);
    } catch (logoError) {
      console.warn('[Rendimientos PDF] Logo remoto no disponible; se generará sin logo.', logoError);
    }
    
    const nombresMedidasPersonalizados = embarqueData?.nombresMedidasPersonalizados || {};

    const gruposResumenSacada = Array.isArray(gruposListaMedidasDiaEmbarque)
      ? normalizarGruposListaMedidasParaPdf(gruposListaMedidasDiaEmbarque)
      : [];
    const incluirPaginaResumenSacada = gruposResumenSacada.length > 0;
    const fechaTextoEmbarque = formatearFecha(embarqueData?.fecha);

    const contenidoTrasRendimientos = incluirPaginaResumenSacada
      ? [
          { text: '', pageBreak: 'after' },
          ...buildResumenMedidasSacadaContent({
            fecha: fechaTextoEmbarque,
            grupos: gruposResumenSacada,
            tituloPrincipal: TITULO_RESUMEN_MEDIDAS_DESDE_RENDIMIENTOS
          }),
          { text: '', pageBreak: 'after' }
        ]
      : [{ text: '', pageBreak: 'after' }];

    // Proporción de rezaga (mismo desglose del modal "Ver proporción"):
    // solo cuando la pantalla la pasa, con kilos netos a 2 decimales.
    const seccionProporcionRezaga = proporcionRezaga
      && Array.isArray(proporcionRezaga.filas)
      && proporcionRezaga.filas.length > 0
      ? [
          {
            text: 'Proporción de rezaga',
            bold: true,
            fontSize: 16,
            color: '#3760b0',
            margin: [0, 12, 0, 6]
          },
          {
            table: {
              headerRows: 1,
              widths: ['50%', '25%', '25%'],
              body: [
                [
                  { text: 'Medida (en la nota)', style: 'tableHeader' },
                  { text: 'Kilos', style: 'tableHeader', alignment: 'right' },
                  { text: 'Proporción', style: 'tableHeader', alignment: 'right' }
                ],
                ...proporcionRezaga.filas.map(fila => [
                  fila.nombre,
                  { text: Number(fila.kilos).toFixed(2), alignment: 'right' },
                  { text: `${Number(fila.proporcion).toFixed(1)}%`, alignment: 'right' }
                ]),
                [
                  { text: 'Total', bold: true },
                  { text: Number(proporcionRezaga.total).toFixed(2), bold: true, alignment: 'right' },
                  { text: '100%', bold: true, alignment: 'right' }
                ]
              ]
            },
            layout: layoutTablaConTotal
          }
        ]
      : [];

    const docDefinition = {
      content: [
        // PRIMERA PÁGINA - RENDIMIENTOS
        {
          columns: [
            ...(logoBase64 ? [{
              image: logoBase64,
              width: 80,
              alignment: 'left',
              margin: [0, 0, 0, 5]
            }] : []),
            {
              text: 'Reporte de Rendimientos',
              style: 'header',
              alignment: 'center',
              margin: [0, 10, 0, 0]
            },
            {
              stack: [
                {
                  text: `Fecha: ${fechaTextoEmbarque}`,
                  alignment: 'right',
                  margin: [0, 10, 0, 0]
                },
              ]
            }
          ]
        },
        { text: '\n', height: 5 },
        generarTablaRendimientos(datosRendimientos, nombresMedidasPersonalizados, embarqueData),
        ...seccionProporcionRezaga,
        ...contenidoTrasRendimientos,
        // Hoja de análisis de ganancia: un recuadro por medida, como el cuaderno
        generarHojaGanancias({
          gananciasLimpios: gananciasCalculadas,
          gananciasMaquila: gananciasVisiblesMaquila,
          gananciasCrudos: gananciasVisiblesCrudos,
          nombresMedidas: nombresMedidasPersonalizados,
          embarqueData
        })
      ],
      styles: { ...estilosPdf, ...estilosResumenMedidasSacada },
      ...configuracionDocumento
    };

    // Después de agregar toda la información de rendimientos, agregar la nota
    if (embarqueData.notaRendimientos) {
      docDefinition.content.push({
        text: '\n',
        height: 5
      });
      docDefinition.content.push({
        text: 'Nota:',
        style: 'header',
        color: 'red',
        alignment: 'center',
        margin: [0, 10, 0, 0]
      });
      docDefinition.content.push({
        text: ' ' + embarqueData.notaRendimientos,
        style: 'header',
        alignment: 'center',
        color: 'black',
        margin: [0, 10, 0, 0]
      });
    }

    const data = await obtenerBufferPdf(pdfMake.createPdf(docDefinition));
    if (destino.returnForDrive) return { name: nombreArchivoReporte('rendimientos', embarqueData), period: periodoNota(embarqueData), data };
    const name = nombreArchivoReporte('rendimientos', embarqueData);
    useUIStore().showPdfPreview(data, name);
    return { name, period: periodoNota(embarqueData), data };
  } catch (error) {
    console.error('Error al generar el PDF de rendimientos:', error);
    throw error;
  }
};
