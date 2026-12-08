import { normalizarFechaValor } from './dateUtils';
import { obtenerSobrantesDeItem } from './sobrantesCrudos';
import { esClienteCatarro } from '../constants/clientesConfig';

export const FECHA_KILOS_DECIMALES_CATARRO = '2026-10-16';
// Desde este embarque los kilos de Catarro (nota y cuenta) llevan un solo decimal.
export const FECHA_KILOS_UN_DECIMAL_CATARRO = '2026-12-08';

export const usarKilosDecimalesCatarro = fecha => {
  const fechaISO = normalizarFechaValor(fecha);
  return !!fechaISO && fechaISO >= FECHA_KILOS_DECIMALES_CATARRO;
};

export const usarUnDecimalCatarro = fecha => {
  const fechaISO = normalizarFechaValor(fecha);
  return !!fechaISO && fechaISO >= FECHA_KILOS_UN_DECIMAL_CATARRO;
};

// Eliminar únicamente el ruido de coma flotante, sin redondear a kilos enteros.
export const normalizarKilosCatarro = kilos => Number(kilos.toFixed(10));

// Kilos de una partida según la fecha del embarque: un decimal (95.25 -> 95.3) desde
// FECHA_KILOS_UN_DECIMAL_CATARRO; antes, los decimales tal cual.
export const redondearKilosCatarro = (kilos, fecha) => {
  const limpio = normalizarKilosCatarro(kilos);
  if (!usarUnDecimalCatarro(fecha)) return limpio;
  return normalizarKilosCatarro(Math.round(Number((limpio * 10).toFixed(6))) / 10);
};
export const formatearKilosCatarro = kilos => Number.isInteger(kilos) ? kilos.toFixed(1) : String(kilos);

export function calcularKilosProductoCatarro(producto, sumarKg = true, fecha = null) {
  let kilos;
  if (producto.tipo === 'c/h20') {
    const bolsas = (producto.reporteTaras || []).reduce((total, taras, i) =>
      total + (parseInt(taras) || 0) * (parseInt((producto.reporteBolsas || [])[i]) || 0), 0);
    kilos = bolsas * (Number(producto.camaronNeto) || 0.65);
  } else {
    kilos = (producto.kilos || []).reduce((total, peso) => total + (parseFloat(peso) || 0), 0);
    const descuento = producto.tarasInfo
      ? producto.tarasInfo.reduce((total, tara) => total + (tara.restarTaras ? (Number(tara.valor) || 0) * 3 : 0), 0)
      : producto.restarTaras
        ? (producto.taras || []).reduce((total, tara) => total + (parseInt(tara) || 0) * 3, 0)
        : 0;
    kilos -= descuento;
    if (kilos > 0 && sumarKg && !producto.noSumarKilos && /s\/h2[o0]/i.test(producto.tipo || '')) {
      kilos += 1;
    }
  }
  return redondearKilosCatarro(kilos, fecha);
}

export function calcularKilosCrudoCatarro(item, fecha = null) {
  const taras = String(item.taras || '').trim();
  const formato = /^(\d+)-(\d+(?:\.\d+)?)$/.exec(taras);
  let kilos = formato ? Number(formato[1]) * 20 : (parseFloat(taras) || 0);
  const sobrantes = Array.isArray(item.sobrantes)
    ? obtenerSobrantesDeItem(item)
    : [
      item.mostrarSobrante !== false ? item.sobrante : null,
      item.mostrarSobrante2 !== false ? item.sobrante2 : null,
    ].filter(Boolean);
  sobrantes.forEach(sobrante => {
    const partes = String(sobrante).split('-');
    kilos += parseFloat(partes.length === 2 ? partes[1] : partes[0]) || 0;
  });
  return redondearKilosCatarro(kilos, fecha);
}

// Copias exclusivas del PDF: esta cantidad no se escribe en el embarque.
// Se calcula antes de juntar medidas para sumar los mismos renglones que la cuenta.
export function prepararKilosCatarroParaNota(embarque, clientes, sumarKgPorCliente = {}) {
  if (!usarKilosDecimalesCatarro(embarque?.fecha)) return embarque;
  const esCatarro = id => esClienteCatarro(id);
  return {
    ...embarque,
    productos: (embarque.productos || []).map(producto => esCatarro(producto.clienteId)
      ? { ...producto, kilosNotaCatarro: calcularKilosProductoCatarro(producto, sumarKgPorCliente[producto.clienteId] !== false, embarque.fecha) }
      : producto),
    clienteCrudos: Object.fromEntries(Object.entries(embarque.clienteCrudos || {}).map(([id, crudos]) => [
      id, esCatarro(id) ? (crudos || []).map(crudo => ({
        ...crudo,
        items: (crudo.items || []).map(item => ({ ...item, kilosNotaCatarro: calcularKilosCrudoCatarro(item, embarque.fecha) })),
      })) : crudos,
    ])),
  };
}
