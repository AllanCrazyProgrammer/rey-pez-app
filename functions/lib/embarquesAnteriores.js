// Elegir el día antes de revisar sus productos: si no hubo Refri en
// el último embarque, no se deben recuperar sobrantes más antiguos.
function embarquesAnteriores(documentos, fechaPedido, normalizarFecha) {
  let fecha = null;
  const embarques = [];
  for (const documento of documentos) {
    const embarque = documento.data();
    if (embarque.borrador === true) continue;
    const dia = normalizarFecha(embarque.fecha);
    if (!dia || dia >= fechaPedido || (fecha && dia < fecha)) continue;
    if (dia !== fecha) {
      fecha = dia;
      embarques.length = 0;
    }
    embarques.push({ id: documento.id, ...embarque });
  }
  return { fecha, embarques };
}

module.exports = { embarquesAnteriores };
