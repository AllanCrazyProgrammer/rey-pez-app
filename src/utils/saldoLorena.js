// Las notas de Lorena descuentan fletes y abonos. Un excedente no se
// arrastra a la nota siguiente. El orden es el de las notas por fecha.
const suma = filas => (filas || []).reduce((total, fila) => total + (parseFloat(fila.monto) || 0), 0);

export function movimientoLorena(data) {
  const totalCobros = suma(data.cobros);
  const totalAbonos = suma(data.abonos);
  const ajusteManual = parseFloat(data.ajusteManual) || 0;
  const totalDia = (data.totalGeneralVenta || 0) - totalCobros - totalAbonos + ajusteManual;
  return { totalCobros, totalAbonos, ajusteManual, totalDia };
}

export function acumularSaldoLorena(anterior, totalDia) {
  const saldo = anterior + totalDia;
  return saldo <= 0.01 ? 0 : saldo;
}
