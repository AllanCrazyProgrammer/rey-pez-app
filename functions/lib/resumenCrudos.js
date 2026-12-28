// Resumen del pedido de crudos de un día para el conector de Claude. Repite la regla
// `agregarCrudos` de src/utils/inicio.js (functions/ no puede importar src/): si cambia una,
// cambia la otra. tests/conector-resumen.test.cjs compara los dos resultados.
const KILOS_POR_TARA = 19;

const FORMATO_DIA = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit'
});
const fechaMexico = fecha => FORMATO_DIA.format(fecha);

const normalizar = nombre => String(nombre || '')
  .trim()
  .toLocaleLowerCase('es')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/(\d)\s*-\s*(\d)/g, '$1/$2')
  .replace(/\s+/g, ' ');

function nombreMedida(medida) {
  const nombre = medida.trim();
  return /[cs]\s*\/\s*c$/i.test(nombre) ? nombre : `${nombre} c/c`;
}

function leerTaras(valor) {
  const numero = typeof valor === 'number' || typeof valor === 'string' ? Number(valor) : 0;
  return Number.isFinite(numero) ? numero : 0;
}

function sumar(grupos, nombre, taras, orden = 0) {
  const clave = normalizar(nombre);
  if (!grupos.has(clave)) grupos.set(clave, { nombre, taras: 0, orden, medidas: new Map() });
  const grupo = grupos.get(clave);
  grupo.taras += taras;
  grupo.orden = Math.min(grupo.orden, orden);
  return grupo;
}

const kilos = taras => taras * KILOS_POR_TARA;
// En el orden de las columnas del pedido (por tamaño); las demás, al final.
const listarMedidas = medidas => [...medidas.values()]
  .sort((a, b) => a.orden - b.orden)
  .map(({ nombre, taras }) => ({ medida: nombre, taras, kilos: kilos(taras) }));

function resumirCrudos(documentos) {
  const crudos = documentos.filter(d => d.tipo === 'crudo');
  const medidas = new Map();
  const clientes = new Map();
  for (const { columnas, pedidos } of crudos) {
    const nombres = (Array.isArray(columnas) ? columnas : []).filter(c => typeof c === 'string');
    const claves = nombres.map(c => c.toLowerCase());
    for (const [cliente, cantidades] of Object.entries(pedidos || {})) {
      const fila = Object.fromEntries(Object.entries(cantidades || {}).map(([k, v]) => [k.toLowerCase(), v]));
      for (const [clave, valor] of Object.entries(fila)) {
        const taras = leerTaras(valor);
        if (!taras) continue;
        const columna = claves.lastIndexOf(clave);
        const medida = nombreMedida(columna < 0 ? clave : nombres[columna]);
        const orden = columna < 0 ? 1000 : columna;
        sumar(medidas, medida, taras, orden);
        sumar(sumar(clientes, cliente, taras).medidas, medida, taras, orden);
      }
    }
  }
  const total = [...clientes.values()].reduce((suma, c) => suma + c.taras, 0);
  return {
    pedidos: crudos.length,
    taras: total,
    kilos: kilos(total),
    medidas: listarMedidas(medidas),
    clientes: [...clientes.values()]
      .sort((a, b) => b.taras - a.taras || a.nombre.localeCompare(b.nombre, 'es'))
      .map(c => ({ cliente: c.nombre, taras: c.taras, kilos: kilos(c.taras), medidas: listarMedidas(c.medidas) }))
  };
}

module.exports = { resumirCrudos, fechaMexico };
