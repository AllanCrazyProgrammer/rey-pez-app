<template>
  <article class="lot-card" :class="{ exhausted: lote.agotado, 'with-debt': lote.agotado && lote.deuda }">
    <header class="lot-header">
      <div class="supplier-block">
        <div class="lot-meta">{{ fecha(lote.fecha) }} · Lote #{{ lote.folio }}</div>
        <h3>{{ lote.proveedor }}</h3>
        <p>{{ lote.producto }}</p>
      </div>
      <span class="status-badge">{{ estadoLote }}</span>
    </header>

    <div class="purchase-strip">
      <span>Compra de <strong>{{ numero(lote.kilos) }} kg</strong>
        <template v-if="!lote.sinPrecio"> a <strong>{{ dinero(lote.precio) }}/kg</strong></template>
      </span>
      <strong>{{ lote.sinPrecio ? 'Falta precio' : dinero(lote.totalCompra) }}</strong>
    </div>

    <div class="stock-block">
      <div class="stock-heading">
        <span>Existencia del lote</span>
        <strong>{{ numero(lote.kilosInventario) }} de {{ numero(lote.kilos) }} kg</strong>
      </div>
      <div class="progress-track" aria-hidden="true">
        <span :style="{ width: lote.porcentajeExistencia + '%' }"></span>
      </div>
      <small>{{ numero(lote.kilosCrudoUtilizados) }} kg de crudo utilizados · {{ numero(lote.kilosVendidos) }} kg vendidos</small>
    </div>

    <dl class="metrics-grid">
      <div><dt>Ventas</dt><dd>{{ dinero(lote.ingresos) }}</dd></div>
      <div><dt>Costo vendido</dt><dd>{{ dinero(lote.costoVendido) }}</dd></div>
      <div><dt>Por pagar</dt><dd :class="{ debt: lote.deuda }">{{ dinero(lote.deuda) }}</dd></div>
      <div><dt>Utilidad bruta</dt><dd :class="{ negative: lote.utilidad < 0 }">{{ dinero(lote.utilidad) }}</dd></div>
      <div><dt>Gastos pagados</dt><dd>{{ dinero(lote.totalGastos) }}</dd></div>
      <div><dt>Utilidad neta</dt><dd :class="lote.neta < 0 ? 'negative' : 'profit'">{{ dinero(lote.neta) }}</dd></div>
    </dl>

    <p v-if="lote.notas" class="lot-notes"><i class="fas fa-sticky-note" aria-hidden="true"></i> {{ lote.notas }}</p>

    <div class="primary-actions">
      <button type="button" class="sale" :disabled="guardando || lote.agotado || lote.sinPrecio" @click="$emit('registrar-venta', lote)">
        <i class="fas fa-plus" aria-hidden="true"></i> Registrar venta
      </button>
      <button type="button" class="payment" :disabled="guardando || lote.deuda <= 0" @click="$emit('registrar-abono', lote)">
        <i class="fas fa-wallet" aria-hidden="true"></i> Registrar abono
      </button>
      <button type="button" class="expense" :disabled="guardando" @click="$emit('registrar-gasto', lote)">
        <i class="fas fa-receipt" aria-hidden="true"></i> Registrar gasto
      </button>
      <button type="button" class="details" :aria-expanded="expanded ? 'true' : 'false'" @click="expanded = !expanded">
        {{ expanded ? 'Ocultar movimientos' : 'Ver movimientos' }}
        <span class="movement-count">{{ lote.ventas.length + pagos + lote.gastos.length }}</span>
        <i :class="expanded ? 'fas fa-chevron-up' : 'fas fa-chevron-down'" aria-hidden="true"></i>
      </button>
    </div>

    <div v-if="expanded" class="movements-panel">
      <section class="movement-section">
        <h4>Ventas de este lote ({{ lote.ventas.length }})</h4>
        <p v-if="!lote.ventas.length">Todavía no hay ventas.</p>
        <div v-for="venta in lote.ventas" :key="venta.segmentoId || venta.id" class="movement-row">
          <div class="movement-heading">
            <strong v-color-cliente="venta.cliente" class="rp-cliente rp-etiqueta">{{ venta.cliente }}</strong>
            <strong>{{ dinero(venta.importe) }}</strong>
          </div>
          <small>{{ fecha(venta.fecha) }} · {{ numero(venta.kilosCrudo) }} kg de crudo → {{ numero(venta.kilos) }} kg vendidos a {{ dinero(venta.totalVenta) }}/kg</small>
          <small v-if="venta.notas">{{ venta.notas }}</small>
          <span v-if="venta.asignacionHistorica" class="legacy">Asignación histórica. Consulta la venta completa en Cobranza.</span>
          <template v-else>
            <span v-if="!venta.cobranzaConfirmada" class="legacy">Cobro por confirmar</span>
            <span v-else-if="venta.saldo < 0" class="negative">Cobro en exceso de {{ dinero(-venta.saldo) }}</span>
            <span v-else-if="venta.saldo > 0" class="debt">
              <template v-if="venta.cobrado">Cobrado {{ dinero(venta.cobrado) }} · </template>Por cobrar {{ dinero(venta.saldo) }}
            </span>
            <span v-else class="profit">{{ venta.importe ? 'Cobrada' : 'Sin importe' }}</span>
            <div class="movement-actions">
              <button v-if="venta.saldo > 0" type="button" class="sale" :disabled="guardando" @click="$emit('cobrar', venta)">
                {{ venta.cobranzaConfirmada ? 'Registrar cobro' : 'Revisar cobro' }}
              </button>
              <button type="button" class="edit-movement" :disabled="guardando" @click="$emit('editar-venta', { venta, lote })">
                Editar venta
              </button>
              <button type="button" class="remove" :disabled="guardando" @click="$emit('eliminar-movimiento', { tipo: 'venta', id: venta.id })">
                Eliminar venta
              </button>
            </div>
          </template>
        </div>
      </section>

      <section class="movement-section payments-section">
        <h4>Pagos de esta compra ({{ pagos }})</h4>
        <p v-if="!pagos">Todavía no hay pagos.</p>
        <div v-if="lote.pagadoInicial > 0" class="movement-row initial-payment">
          <div class="movement-heading">
            <strong>Pago al comprar</strong>
            <strong>{{ dinero(lote.pagadoInicial) }}</strong>
          </div>
          <small>{{ fecha(lote.fecha) }}</small>
        </div>
        <div v-for="abono in lote.abonos" :key="abono.id" class="movement-row">
          <div class="movement-heading">
            <strong>{{ abono.metodo || 'Abono' }}</strong>
            <strong>{{ dinero(abono.monto) }}</strong>
          </div>
          <div class="movement-footer">
            <small>{{ fecha(abono.fecha) }}<template v-if="abono.notas"> · {{ abono.notas }}</template></small>
            <button type="button" class="remove" :disabled="guardando" @click="$emit('eliminar-movimiento', { tipo: 'abono', id: abono.id })">
              Eliminar abono
            </button>
          </div>
        </div>
      </section>

      <section class="movement-section expenses-section">
        <h4>Gastos pagados ({{ lote.gastos.length }})</h4>
        <p v-if="!lote.gastos.length">Todavía no hay gastos.</p>
        <div v-for="gasto in lote.gastos" :key="gasto.id" class="movement-row">
          <div class="movement-heading">
            <strong>{{ gasto.concepto }}</strong>
            <strong>{{ dinero(gasto.monto) }}</strong>
          </div>
          <div class="movement-footer">
            <small>{{ [fecha(gasto.fecha), gasto.metodo, gasto.notas].filter(Boolean).join(' · ') }}</small>
            <button type="button" class="remove" :disabled="guardando" @click="$emit('quitar-gasto', { lote, gasto })">
              Quitar gasto
            </button>
          </div>
        </div>
      </section>

      <div class="danger-zone">
        <button type="button" class="edit-lot" :disabled="guardando" @click="$emit('editar-lote', lote)">Editar compra</button>
        <button type="button" class="remove" :disabled="guardando" @click="$emit('eliminar-lote', lote)">Eliminar compra</button>
      </div>
    </div>
  </article>
</template>

<script>
import { formatearFechaCorta, formatearMoneda, formatearNumeroMx } from '@/utils/formatters';

export default {
  name: 'LoteCompraCard',
  props: {
    lote: { type: Object, required: true },
    guardando: Boolean
  },
  data() {
    return { expanded: false };
  },
  computed: {
    pagos() {
      return this.lote.abonos.length + (this.lote.pagadoInicial > 0 ? 1 : 0);
    },
    estadoLote() {
      if (!this.lote.agotado) return 'Con existencia';
      return this.lote.deuda > 0 ? 'Agotado con deuda' : 'Agotado';
    }
  },
  methods: {
    dinero: formatearMoneda,
    numero: formatearNumeroMx,
    fecha: valor => formatearFechaCorta(valor) || 'Sin fecha'
  }
};
</script>

<style scoped>
.lot-card {
  --estado: var(--rp-menta);
  --espacio: 16px;
  align-self: start;
  min-width: 0;
  border: 1px solid var(--rp-borde);
  border-left: 4px solid var(--estado);
  border-radius: 9px;
  background: var(--rp-panel);
  color: var(--rp-suave);
  font: .94rem/1.4 var(--rp-fuente);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.lot-card.exhausted { --estado: var(--rp-suave); }
.lot-card.with-debt { --estado: var(--rp-rojo); }
h3, h4, p, dl, dd { margin: 0; }
h3, h4, dd, strong:not(.rp-cliente) { color: var(--rp-texto); }
h3 { font-size: 1.26rem; }
h4 { font-size: 1rem; margin-bottom: 8px; }
small, .lot-meta, dt { font-size: .89rem; }
.lot-header, .purchase-strip, .stock-heading, .movement-heading, .movement-actions, .movement-footer, .danger-zone {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 6px 10px;
}
.lot-header { padding: var(--espacio); background: var(--rp-alto); border-radius: 8px 8px 0 0; }
.supplier-block { min-width: 0; }
.status-badge { color: var(--estado); border: 1px solid; border-radius: 6px; padding: 4px 8px; font-weight: 700; }
.purchase-strip { padding: 10px var(--espacio); border-block: 1px solid var(--rp-borde); }
.stock-block { padding: 12px var(--espacio); }
.stock-heading strong, .legacy { color: var(--rp-lila); }
.progress-track { margin: 6px 0; height: 7px; background: var(--rp-control); border-radius: 6px; }
.progress-track span { display: block; height: 100%; border-radius: inherit; background: var(--rp-lila); }
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  padding: 0 var(--espacio) var(--espacio);
}
dd { font-size: 1.08rem; font-weight: 750; }
.profit { color: var(--rp-menta); }
.debt { color: var(--rp-oro); }
.negative, .remove { color: var(--rp-rojo); }
.lot-notes { margin: 0 var(--espacio) 12px; }
.primary-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  padding: var(--espacio);
  border-top: 1px solid var(--rp-borde);
  gap: 8px;
}
button {
  min-width: 0; min-height: 42px; padding: 8px 10px;
  border: 1px solid var(--rp-linea); border-radius: 6px;
  background: var(--rp-control); color: var(--rp-texto);
  font: 700 .91rem/1.35 var(--rp-fuente); cursor: pointer;
}
button:disabled { opacity: .55; cursor: not-allowed; }
button:enabled:hover, button:focus-visible { outline: 2px solid var(--rp-texto); outline-offset: 2px; }
.sale { color: var(--rp-panel); background: var(--rp-menta); }
.payment { color: var(--rp-oro); }
.expense { color: var(--rp-lila); }
.movement-count { margin-inline: 4px; color: var(--rp-menta); }
.movements-panel { padding: 0 var(--espacio) var(--espacio); border-top: 1px solid var(--rp-borde); }
.movement-section { margin-top: 16px; }
.movement-row { display: grid; gap: 6px; padding: 12px; border-radius: 6px; background: var(--rp-tinta); }
.movement-row + .movement-row { margin-top: 8px; }
.movement-actions { justify-content: flex-start; }
.movement-footer small { flex: 1 1 9rem; }
.danger-zone { margin-top: 16px; padding-top: 16px; border-top: 1px solid var(--rp-linea); }
.remove { background: transparent; }
@media (max-width: 600px) {
  .lot-card { --espacio: 12px; }
  .metrics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .movement-actions button { flex: 1 1 8rem; }
}
@media (max-width: 420px) {
  .primary-actions, .metrics-grid { grid-template-columns: minmax(0, 1fr); }
  .metrics-grid { gap: 5px; }
  .metrics-grid > div { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 2px 6px; }
  .metrics-grid dd { font-size: 1rem; }
  .danger-zone button { flex: 1 1 8rem; }
}
</style>
