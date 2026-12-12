// Colores de los encabezados del pedido limpio y de las cuentas de Allan.
// Las claves de pedidos, notas y embarques son distintas para el mismo cliente.
export const CLIENTE_COLORS = Object.freeze({
  JOSELITO: '#2196f3',
  CATARRO: '#ff5252',
  OTILIO: '#ffeb3b',
  OZUNA: '#4caf50',
  VERONICA: '#e67e22',
  ALLAN: '#b388ff',
  CANELO: '#9b59b6',
  ELIZABETH: '#9b59b6',
  DEFAULT: '#95a5a6'
});

const alias = new Map([
  ['1', 'JOSELITO'], ['8A', 'JOSELITO'],
  ['2', 'CATARRO'],
  ['3', 'OTILIO'], ['OTILIOINDEPENDIENTE', 'OTILIO'], ['OTILIO INDEPENDIENTE', 'OTILIO'],
  ['4', 'OZUNA'],
  ['5', 'VERONICA'], ['LORENA', 'VERONICA'], ['VERÓNICA', 'VERONICA'], ['LORENA-D22', 'VERONICA']
]);

function colorConocido(valor) {
  const clave = String(valor ?? '').trim().toUpperCase();
  return CLIENTE_COLORS[alias.get(clave) || clave];
}

// Los proveedores pueden coincidir con clientes. No asignar sus claves
// numéricas a los IDs propios de un embarque.
export function esNombreCliente(nombre) {
  return typeof nombre === 'string' && !/^\d+$/.test(nombre.trim()) && Boolean(colorConocido(nombre));
}

export function colorCliente(cliente) {
  if (cliente && typeof cliente === 'object') {
    // Un cliente fijo puede estar renombrado en un embarque. Los demás
    // conservan el color elegido en su ficha, incluso al imprimir.
    const fijo = colorConocido(cliente.id) || colorConocido(cliente.clienteId)
      || colorConocido(cliente.nombre || cliente.nombreCliente || cliente.name);
    if (fijo) return fijo;
    return typeof cliente.color === 'string' && /^#[0-9a-f]{6}$/i.test(cliente.color)
      ? cliente.color : CLIENTE_COLORS.DEFAULT;
  }
  return colorConocido(cliente) || CLIENTE_COLORS.DEFAULT;
}

// En embarques la ficha puede usar el ID local o el campo clienteId.
export function colorFichaCliente(id, nombre, clientes) {
  const clave = String(id);
  const ficha = Array.isArray(clientes) && clientes.find(c =>
    c?.id?.toString() === clave || c?.clienteId?.toString() === clave
  );
  return colorCliente({ id, nombre, color: ficha?.color });
}

// Elegir la tinta de mayor contraste también para colores personalizados.
export function tintaCliente(fondo) {
  const [r, g, b] = fondo.slice(1).match(/../g).map(hex => {
    const canal = parseInt(hex, 16) / 255;
    return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
  });
  const luminancia = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const contrasteNegro = (luminancia + 0.05) / 0.05;
  const contrasteBlanco = 1.05 / (luminancia + 0.05);
  return contrasteNegro >= contrasteBlanco ? '#000000' : '#ffffff';
}

// pdfmake colorea el texto con background y la celda con fillColor.
export function textoClientePDF(cliente) {
  const background = colorCliente(cliente);
  return { background, color: tintaCliente(background) };
}

// Formato de estilos de celda de jsPDF AutoTable.
export function celdaCliente(cliente) {
  const fillColor = colorCliente(cliente);
  return { fillColor, textColor: tintaCliente(fillColor), fontStyle: 'bold' };
}
