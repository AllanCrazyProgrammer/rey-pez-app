import { normalizarNombreProductoPrecio } from './preciosHistoricos';

/**
 * Compara el nombre completo sin distinguir mayúsculas y conserva los alias
 * históricos también en cachés anteriores al cambio de nombre. Conserva el orden de entrada en empates y nunca modifica los arrays.
 */
export const obtenerGrupoPreciosPorNombre = (catalogo, medida) => {
  const nombreCanonico = normalizarNombreProductoPrecio(medida);
  if (!nombreCanonico) return null;
  const clave = nombreCanonico.toLowerCase().trim();

  const grupos = Object.entries(catalogo).filter(([producto, precios]) =>
    normalizarNombreProductoPrecio(producto).toLowerCase().trim() === clave && precios.length > 0
  );
  if (grupos.length === 0) return null;

  const precios = grupos.length === 1
    ? grupos[0][1]
    : grupos.flatMap(([, registros]) => registros)
      .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

  return { medidaEncontrada: nombreCanonico, precios };
};

// Compatibilidad para consumidores que solo necesitan los dos alias históricos.
export const obtenerGrupoPreciosPorAlias = (catalogo, medida) => {
  const nombre = normalizarNombreProductoPrecio(medida);
  return nombre === 'Med-Esp c/c' || nombre === 'Med-Gde c/c'
    ? obtenerGrupoPreciosPorNombre(catalogo, medida)
    : null;
};

/**
 * Clave para comparar nombres de medida escritos un poco distinto: sin
 * acentos, sin mayúsculas, sin el "c/c" (con cabeza) y sin espacios, guiones,
 * diagonales ni puntos. "med ch", "Med Ch c/c" y "MED-CH" dan "medch"; "51/60"
 * y "51 - 60" dan "5160". Medidas que difieren en palabras ("Med" y "Med-Esp",
 * "71/90" y "71/90 61 selecta") siguen siendo distintas.
 */
export const claveTolerante = (nombre) => String(nombre || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/\bc\s*[/.]\s*c\b/g, ' ')
  .replace(/[^a-z0-9]+/g, '');

/**
 * Último recurso para encontrar el catálogo de precios de una medida cuando el
 * nombre no coincide exacto: compara con `claveTolerante`. Si varios productos
 * coinciden, junta sus precios (el más reciente primero).
 */
export const obtenerGrupoPreciosTolerante = (catalogo, medida) => {
  const clave = claveTolerante(medida);
  if (!clave) return null;
  const grupos = Object.entries(catalogo || {}).filter(([producto, precios]) =>
    Array.isArray(precios) && precios.length > 0 && claveTolerante(producto) === clave
  );
  if (grupos.length === 0) return null;
  const precios = grupos.length === 1
    ? grupos[0][1]
    : grupos.flatMap(([, registros]) => registros)
      .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  return { medidaEncontrada: grupos[0][0], precios };
};
