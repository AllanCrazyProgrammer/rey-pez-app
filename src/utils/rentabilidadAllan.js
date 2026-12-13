import { numero } from './cuentasAllan';

const centesimas = valor => Math.round(numero(valor) * 100);
const nombre = valor => String(valor || '').trim().replace(/\s+/g, ' ');
const mes = fecha => (String(fecha || '').match(/^\d{4}-(?:0[1-9]|1[0-2])\b/) || [''])[0];

function acumulador(clave, etiqueta) {
  return { clave, etiqueta, kilos: 0, kilosCrudo: 0, ventas: 0, costo: 0, gastos: 0 };
}

function resultado(fila) {
  const bruta = fila.ventas - fila.costo;
  const neta = bruta - fila.gastos;
  return {
    ...fila,
    kilos: fila.kilos / 100,
    kilosCrudo: fila.kilosCrudo / 100,
    ventas: fila.ventas / 100,
    costo: fila.costo / 100,
    gastos: fila.gastos / 100,
    utilidadBruta: bruta / 100,
    utilidadNeta: neta / 100,
    margenNeto: fila.ventas ? neta * 100 / fila.ventas : null
  };
}

// Un reparto por lote y cliente, aunque tenga varias ventas. Los centavos
// restantes se asignan a las fracciones mayores, con desempate por nombre.
function repartirGastos(gastos, crudoPorCliente) {
  const total = [...crudoPorCliente.values()].reduce((suma, kilos) => suma + kilos, 0);
  const cuotas = Array.from(crudoPorCliente, ([fila, kilos]) => {
    const numerador = gastos * kilos;
    const parte = Math.floor(numerador / total);
    return { fila, parte, resto: numerador - parte * total };
  });
  cuotas.sort((a, b) => b.resto - a.resto || a.fila.clave.localeCompare(b.fila.clave, 'es'));
  const faltan = gastos - cuotas.reduce((suma, cuota) => suma + cuota.parte, 0);
  cuotas.forEach(({ fila, parte }, i) => {
    fila.gastos += parte + (i < faltan ? 1 : 0);
  });
}

// Los segmentos ya traen importe y costo en pesos. Se suman en centavos y
// se calcula el margen del total sobre sus ventas, sin promediar porcentajes.
export function calcularRentabilidadAllan(lotes, por = 'cliente') {
  const grupos = new Map();
  function grupo(lote, movimiento) {
    let etiqueta;
    if (por === 'mes') etiqueta = mes(movimiento.fecha);
    else if (por === 'cliente') etiqueta = movimiento && (nombre(movimiento.cliente) || 'Sin cliente');
    else etiqueta = nombre(lote[por]) || `Sin ${por}`;

    const clave = etiqueta ? etiqueta.toLocaleLowerCase('es') : '';
    if (!grupos.has(clave)) {
      const sinGrupo = por === 'mes' ? 'Sin fecha' : 'Lotes sin ventas costeadas';
      grupos.set(clave, acumulador(clave, etiqueta || sinGrupo));
    }
    return grupos.get(clave);
  }

  for (const lote of lotes) {
    const crudoPorCliente = new Map();
    for (const venta of lote.ventas || []) {
      if (venta.costo == null || !String(venta.costo).trim() || !Number.isFinite(Number(venta.costo))) continue;
      const fila = grupo(lote, venta);
      const crudo = centesimas(venta.kilosCrudo);
      fila.kilos += centesimas(venta.kilos);
      fila.kilosCrudo += crudo;
      fila.ventas += centesimas(venta.importe);
      fila.costo += centesimas(venta.costo);
      if (por === 'cliente' && crudo > 0) {
        crudoPorCliente.set(fila, (crudoPorCliente.get(fila) || 0) + crudo);
      }
    }

    let gastosLote = 0;
    for (const gasto of lote.gastos || []) {
      if (por === 'cliente') gastosLote += centesimas(gasto.monto);
      else grupo(lote, gasto).gastos += centesimas(gasto.monto);
    }
    if (gastosLote) {
      if (crudoPorCliente.size) repartirGastos(gastosLote, crudoPorCliente);
      else grupo(lote, null).gastos += gastosLote;
    }
  }

  const total = acumulador('total', 'Total');
  const filas = Array.from(grupos.values(), fila => {
    total.kilos += fila.kilos;
    total.kilosCrudo += fila.kilosCrudo;
    total.ventas += fila.ventas;
    total.costo += fila.costo;
    total.gastos += fila.gastos;
    return resultado(fila);
  });
  filas.sort((a, b) => por === 'mes'
    ? b.clave.localeCompare(a.clave)
    : b.utilidadNeta - a.utilidadNeta || a.clave.localeCompare(b.clave, 'es'));
  return { filas, totales: resultado(total) };
}
