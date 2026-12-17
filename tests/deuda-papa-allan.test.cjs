const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');

const { analizarDeudaPapa } = loadSource('src/utils/cuentasAllan.js');

test('sin movimientos, la deuda con su papá es cero', () => {
  const deuda = analizarDeudaPapa([]);
  assert.equal(deuda.saldo, 0);
  assert.equal(deuda.abonado, 0);
  assert.deepEqual(deuda.movimientos, []);
});

test('saldo inicial de $47,200 menos abonos', () => {
  const deuda = analizarDeudaPapa([
    { id: 'cargo-1', tipo: 'cargo', fecha: '2026-12-16', monto: 47200 },
    { id: 'abono-1', tipo: 'abono', fecha: '2026-12-20', monto: 10000 },
    { id: 'abono-2', tipo: 'abono', fecha: '2026-12-27', monto: 7200.50 }
  ]);
  assert.equal(deuda.cargos, 47200);
  assert.equal(deuda.abonado, 17200.50);
  assert.equal(deuda.saldo, 29999.50);
  assert.equal(deuda.movimientos[0].id, 'abono-2');
});

test('liquidar todo deja el saldo en cero y redondea centavos', () => {
  const deuda = analizarDeudaPapa([
    { id: 'cargo-1', tipo: 'cargo', fecha: '2026-12-16', monto: '47200' },
    { id: 'abono-1', tipo: 'abono', fecha: '2027-01-05', monto: 47200.004 }
  ]);
  assert.equal(deuda.saldo, 0);
});
