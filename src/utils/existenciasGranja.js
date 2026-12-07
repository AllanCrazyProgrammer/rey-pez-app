// Existencias de limpios marcadas como "granja".
//
// El usuario elige en un modal qué productos (proveedor + medida) de sus
// existencias son de granja. La selección vive en Firestore
// (`configuracion/existenciasGranja`, mapa `marcadas.{clave}`) y la pantalla
// suma los kilos actuales de lo marcado. La clave no depende del precio, del
// cuarto ni de la fecha: si entra otro lote del mismo producto, ya cuenta.

export const RUTA_DOC_GRANJA = ['configuracion', 'existenciasGranja'];

const normalizar = (valor) =>
  String(valor || '')
    .trim()
    .toLocaleLowerCase('es')
    .replace(/\s+/g, ' ');

const MAQUILAS = ['ozuna', 'joselito'];

// Mismo umbral que la pantalla: lotes de 1 kg o menos no se muestran.
const KILOS_MINIMOS_LOTE = 1;

export const claveGranja = (proveedor, medida) =>
  `${normalizar(proveedor)}::${normalizar(medida)}`;

const kilosDelRegistro = (datos) => {
  const lotes =
    Array.isArray(datos?.lotes) && datos.lotes.length > 0
      ? datos.lotes
      : [{ kilos: Number(datos?.kilos) || 0 }];
  return lotes
    .map((lote) => Number(lote?.kilos) || 0)
    .filter((kilos) => kilos > KILOS_MINIMOS_LOTE)
    .reduce((suma, kilos) => suma + kilos, 0);
};

const precioValido = (precio) => {
  const n = Number(precio);
  return precio !== null && precio !== undefined && precio !== '' && Number.isFinite(n) && n > 0 ? n : null;
};

// Precio promedio ponderado por kilos; solo cuentan los kilos con precio.
const promedio = (valor, kilosConPrecio) => (kilosConPrecio > 0 ? valor / kilosConPrecio : null);

const numeroInicial = (medida) => {
  const n = parseInt(String(medida || ''), 10);
  return Number.isFinite(n) ? n : Number.POSITIVE_INFINITY;
};

// Productos con existencia, uno por proveedor + medida (suma todos sus
// lotes, precios y cuartos). `existencias` es el mapa que arma la pantalla:
// { proveedor: { claveInterna: { medida, lotes: [{ kilos }] } } }.
export const opcionesGranja = (existencias) => {
  const porClave = new Map();
  Object.entries(existencias || {}).forEach(([proveedor, medidas]) => {
    Object.values(medidas || {}).forEach((datos) => {
      const medida = String(datos?.medida || '').trim();
      if (!medida) return;
      const kilos = kilosDelRegistro(datos);
      if (kilos <= 0) return;
      const clave = claveGranja(proveedor, medida);
      if (!porClave.has(clave)) {
        porClave.set(clave, {
          clave,
          proveedor: String(proveedor || '').trim(),
          medida,
          esMaquila: MAQUILAS.includes(normalizar(proveedor)),
          kilos: 0,
          valor: 0,
          kilosConPrecio: 0,
        });
      }
      const op = porClave.get(clave);
      op.kilos += kilos;
      const precio = precioValido(datos.precio);
      if (precio !== null) {
        op.valor += precio * kilos;
        op.kilosConPrecio += kilos;
      }
    });
  });
  return [...porClave.values()]
    .map((op) => ({ ...op, precioPromedio: promedio(op.valor, op.kilosConPrecio) }))
    .sort(
    (a, b) =>
      Number(a.esMaquila) - Number(b.esMaquila) ||
      numeroInicial(a.medida) - numeroInicial(b.medida) ||
      a.medida.localeCompare(b.medida, 'es', { numeric: true }) ||
      a.proveedor.localeCompare(b.proveedor, 'es')
  );
};

// Lee el documento guardado y devuelve { clave: { proveedor, medida } } solo
// con las marcas vigentes (ignora valores falsos o basura).
export const leerMarcasGranja = (data) => {
  const marcadas = (data && data.marcadas) || {};
  const resultado = {};
  Object.entries(marcadas).forEach(([clave, valor]) => {
    if (!valor) return;
    resultado[clave] = {
      proveedor: String(valor.proveedor || '').trim(),
      medida: String(valor.medida || '').trim(),
    };
  });
  return resultado;
};

// Kilos actuales de lo marcado como granja, su precio promedio ponderado
// (null si nada marcado tiene precio) y el desglose por producto.
export const resumenGranja = (existencias, marcadas) => {
  const marcas = marcadas || {};
  const renglones = opcionesGranja(existencias).filter((op) => !!marcas[op.clave]);
  const kilos = renglones.reduce((suma, op) => suma + op.kilos, 0);
  const valor = renglones.reduce((suma, op) => suma + op.valor, 0);
  const kilosConPrecio = renglones.reduce((suma, op) => suma + op.kilosConPrecio, 0);
  return { kilos, valor, kilosConPrecio, precioPromedio: promedio(valor, kilosConPrecio), renglones };
};
