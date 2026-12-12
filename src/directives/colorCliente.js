import { colorCliente, esNombreCliente, tintaCliente } from '../constants/coloresClientes';

// Las variables se heredan dentro de una fila o una ficha. Solo los elementos
// con la clase rp-cliente aplican el fondo, sin alterar estados ni medidas.
export function aplicarColorCliente(elemento, { value, modifiers }) {
  if (modifiers.proveedor) {
    const reconocido = esNombreCliente(value);
    elemento.classList.toggle('rp-cliente', reconocido);
    if (elemento.tagName === 'SPAN') elemento.classList.toggle('rp-etiqueta', reconocido);
    if (!reconocido) {
      elemento.style.removeProperty('--cliente-color');
      elemento.style.removeProperty('--cliente-tinta');
      return;
    }
  }

  const color = colorCliente(value);
  if (elemento.style.getPropertyValue('--cliente-color') === color) return;
  elemento.style.setProperty('--cliente-color', color);
  elemento.style.setProperty('--cliente-tinta', tintaCliente(color));
}
