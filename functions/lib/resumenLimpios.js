// Resumen del pedido de limpio de un día para el conector de Claude. Repite `agregarLimpios` de
// src/utils/inicio.js y las reglas de src/utils/calculosPedidoLimpio.js y factorAgua.js (functions/
// no puede importar src/): si cambia una, cambia la otra. tests/conector-limpios.test.cjs las compara.
const CLIENTES = [['otilio', 'Otilio'], ['catarro', 'Catarro'], ['joselito', 'Joselito'], ['lorena', 'Lorena'], ['ozuna', 'Ozuna']];
const CLIENTES_TARA_25 = ['ozuna', 'joselito', 'lorena'];
const FACTORES = {
  '1.4': 1.4, '1.5': 1.5, '1.35 y .15': 1.35, '1.3 y .2': 1.3, '1.5 y .3': 1.5, '.7 y .3': 0.7, '.9 y .1': 0.9, '.9': 0.9
};
const KILOS_BASE_TARA = { '1.4': 20, '1.5': 20 };

const positivo = valor => (Number.isFinite(Number(valor)) && Number(valor) > 0 ? Number(valor) : 0);
const factorAgua = item => positivo(item.agua) || 0.65;

function kilosYTaras(item, clienteId) {
  const cantidad = positivo(item?.kilos);
  if (!cantidad) return { kilos: 0, taras: 0 };
  const tipo = String(item.tipo || '').trim();
  const conAgua = tipo === 'C/H20';
  const tara25 = CLIENTES_TARA_25.includes(clienteId);
  if (item.esTara) {
    if (KILOS_BASE_TARA[tipo]) return { kilos: cantidad * KILOS_BASE_TARA[tipo] * FACTORES[tipo], taras: cantidad };
    if (conAgua) return { kilos: cantidad * 30 * factorAgua(item), taras: cantidad };
    const empacado = ['sellado', 'kileado'].includes(String(item.nota || '').trim().toLowerCase());
    return { kilos: cantidad * (empacado || tara25 ? 25 : 30), taras: cantidad };
  }
  if (conAgua) return { kilos: cantidad * factorAgua(item), taras: 0 };
  const kilosPorTara = (tipo === 'S/H20' || !tipo) && !tara25 ? 27 : 25;
  return { kilos: cantidad * (FACTORES[tipo] || 1), taras: cantidad / kilosPorTara };
}

const normalizar = nombre => String(nombre || '')
  .trim()
  .toLocaleLowerCase('es')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/(\d)\s*-\s*(\d)/g, '$1/$2')
  .replace(/\s+/g, ' ');

function sumar(grupos, nombre, { kilos, taras }) {
  const clave = normalizar(nombre);
  if (!grupos.has(clave)) grupos.set(clave, { nombre, kilos: 0, taras: 0, medidas: new Map() });
  const grupo = grupos.get(clave);
  grupo.kilos += kilos;
  grupo.taras += taras;
  return grupo;
}

function* renglonesPorCliente(pedido) {
  for (const [id, nombre] of CLIENTES) yield { id, nombre, items: pedido[id] };
  for (const [id, cliente] of Object.entries(pedido.clientesTemporales || {})) {
    yield Array.isArray(cliente)
      ? { id: 'temporal', nombre: id, items: cliente }
      : { id: 'temporal', nombre: cliente?.nombre || id, items: cliente?.pedidos };
  }
}

const dosDecimales = n => Math.round(n * 100) / 100;
const listarMedidas = medidas => [...medidas.values()]
  .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
  .map(m => ({ medida: m.nombre, taras: dosDecimales(m.taras), kilos: dosDecimales(m.kilos) }));

function resumirLimpios(documentos) {
  const limpios = documentos.filter(d => d.tipo === 'limpio');
  const medidas = new Map();
  const clientes = new Map();
  for (const pedido of limpios) {
    const delPedido = new Map();
    for (const { id, nombre, items } of renglonesPorCliente(pedido)) {
      for (const item of Array.isArray(items) ? items : []) {
        const cantidad = kilosYTaras(item, id);
        if (!cantidad.kilos && !cantidad.taras) continue;
        const medida = String(item.medida || '').trim() || 'Sin medida';
        sumar(medidas, medida, cantidad);
        sumar(sumar(delPedido, nombre, cantidad).medidas, medida, cantidad);
      }
    }
    // Como en Pedidos: se redondea por cliente en cada pedido; el detalle por medida conserva fracciones.
    for (const c of delPedido.values()) {
      const cliente = sumar(clientes, c.nombre, { kilos: Math.round(c.kilos), taras: Math.round(c.taras) });
      for (const m of c.medidas.values()) sumar(cliente.medidas, m.nombre, m);
    }
  }
  const filas = [...clientes.values()].sort((a, b) => b.kilos - a.kilos || a.nombre.localeCompare(b.nombre, 'es'));
  return {
    pedidos: limpios.length,
    taras: filas.reduce((suma, c) => suma + c.taras, 0),
    kilos: filas.reduce((suma, c) => suma + c.kilos, 0),
    medidas: listarMedidas(medidas),
    clientes: filas.map(c => ({ cliente: c.nombre, taras: c.taras, kilos: c.kilos, medidas: listarMedidas(c.medidas) }))
  };
}

module.exports = { resumirLimpios, CAMPOS_LIMPIO: [...CLIENTES.map(([id]) => id), 'clientesTemporales'] };
