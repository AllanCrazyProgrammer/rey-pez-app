<template>
  <section class="caja">
    <header>
      <h2>Caja de Allan</h2>
      <button type="button" :disabled="guardando" @click="$emit('nuevo', 'aporte')">+ Aportación</button>
      <button type="button" :disabled="guardando" @click="$emit('nuevo', 'retiro')">− Retiro</button>
    </header>
    <p>Incluye efectivo, transferencias y depósitos de estas cuentas. Si empezaste con dinero propio,
      regístralo como aportación inicial. Registra también los retiros que ya hiciste.</p>
    <div class="calculos">
      <dl>
        <div><dt>Aportaciones</dt><dd>{{ dinero(resumen.aportes) }}</dd></div>
        <div><dt>+ Cobros registrados</dt><dd>{{ dinero(resumen.cobrado) }}</dd></div>
        <div><dt>− Pagos a proveedores</dt><dd>{{ dinero(resumen.pagado) }}</dd></div>
        <div><dt>− Gastos pagados</dt><dd>{{ dinero(resumen.gastos) }}</dd></div>
        <div><dt>− Retiros</dt><dd>{{ dinero(resumen.retiros) }}</dd></div>
        <div><dt>{{ resumen.parcial ? 'Saldo parcial' : 'En caja' }}</dt><dd :class="{ negativo: resumen.saldoCaja < 0 }">{{ dinero(resumen.saldoCaja) }}</dd></div>
      </dl>
      <dl>
        <div><dt>Por pagar a proveedores</dt><dd>{{ dinero(resumen.deuda) }}</dd></div>
        <div><dt>Saldo tras reservar la deuda</dt><dd>{{ resumen.parcial ? '—' : dinero(resumen.libre) }}</dd></div>
        <div><dt>Utilidad neta menos retiros y saldos por cobrar</dt><dd>{{ resumen.parcial ? '—' : dinero(resumen.utilidadCobrada) }}</dd></div>
        <div><dt>Utilidad retirable</dt><dd>{{ resumen.parcial ? 'Por conciliar' : dinero(resumen.retirable) }}</dd></div>
        <p v-if="resumen.parcial">Faltan datos. Confirma las ventas y revisa los avisos para calcular el disponible.</p>
        <p v-else>Usamos el menor de los dos saldos anteriores, con un mínimo de cero.
          Depende de que hayas registrado todos los gastos y movimientos.</p>
      </dl>
    </div>
    <header>
      <h3>Movimientos</h3>
      <select v-model="tipo" aria-label="Filtrar movimientos de caja">
        <option value="">Todos los movimientos</option>
        <option value="cobro">Cobros</option>
        <option value="proveedor">Pagos a proveedores</option>
        <option value="gasto">Gastos</option>
        <option value="aporte">Aportaciones</option>
        <option value="retiro">Retiros</option>
      </select>
    </header>
    <p v-if="!filas.length">Sin movimientos para mostrar.</p>
    <ul>
      <li v-for="m in filas" :key="m.tipo + '-' + m.id">
        <time>{{ fecha(m.fecha) }}</time>
        <div>{{ m.concepto }}<small v-if="m.metodo || m.notas">{{ [m.metodo, m.notas].filter(Boolean).join(' · ') }}</small></div>
        <strong v-if="m.tipo === 'aporte' || m.tipo === 'cobro'">+{{ dinero(m.monto) }}</strong>
        <strong v-else class="negativo">−{{ dinero(m.monto) }}</strong>
        <button v-if="m.manual" type="button" :disabled="guardando" @click="$emit('quitar', m)">Quitar</button>
      </li>
    </ul>
  </section>
</template>

<script>
import { formatearFechaCorta, formatearMoneda } from '@/utils/formatters';

export default {
  name: 'CajaAllan',
  props: {
    resumen: { type: Object, required: true },
    movimientos: { type: Array, required: true },
    guardando: Boolean
  },
  data: () => ({ tipo: '' }),
  computed: {
    filas() {
      return this.movimientos.filter(m => !this.tipo || (this.tipo === 'proveedor'
        ? ['pago', 'abono'].includes(m.tipo) : m.tipo === this.tipo));
    }
  },
  methods: { dinero: formatearMoneda, fecha: formatearFechaCorta }
};
</script>

<style scoped>
header, dl div, li { display: flex; gap: 10px; align-items: center; }
header { flex-wrap: wrap; margin: 10px 0; }
h2, h3 { font-size: 1.25rem; margin: 0 auto 0 0; }
select, button { border: 1px solid var(--rp-linea); background: var(--rp-control); color: var(--rp-texto); padding: 8px 12px; min-height: 40px; border-radius: 6px; font-weight: 650; }
p, small, time { color: var(--rp-suave); font-size: .9rem; }
.calculos { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 14px; margin-bottom: 22px; }
dl, ul { margin: 0; background: var(--rp-panel); border: 1px solid var(--rp-borde); border-radius: 9px; padding: 12px 18px; }
dl div { justify-content: space-between; padding: 6px 0; }
dt { font-weight: 500; }
dd { font-weight: 750; margin: 0; text-align: right; }
dl div:last-of-type { border-top: 1px solid var(--rp-linea); color: var(--rp-menta); }
dl p { margin: 6px 0; }
ul { padding-block: 0; list-style: none; }
li { padding-block: 12px; }
li + li { border-top: 1px solid var(--rp-borde); }
li div { flex: 1; overflow-wrap: anywhere; }
li strong { color: var(--rp-menta); }
.negativo { color: var(--rp-rojo); }
small { display: block; }
@media (max-width: 760px) {
  .calculos { grid-template-columns: 1fr; }
  dl, ul { padding-inline: 12px; font-size: .9rem; }
  li { flex-wrap: wrap; gap: 5px; }
  time { width: 100%; }
  li button { padding-inline: 6px; }
}
</style>
