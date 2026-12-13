<template>
  <section aria-label="Resumen de todo el historial">
    <div class="balance">
      <button v-for="dato in tarjetas" :key="dato.titulo" type="button" :class="dato.color"
        @click="$emit('abrir', dato.vista)">
        <span><i :class="'fas fa-' + dato.icono" aria-hidden="true"></i>{{ dato.titulo }}</span>
        <strong>{{ dato.valor }}</strong>
        <small>{{ dato.detalle }}</small>
      </button>
    </div>
    <button v-if="resumen.sinConfirmar" class="aviso-cobros" type="button" @click="$emit('abrir', 'cobranza')">
      <i class="fas fa-clock" aria-hidden="true"></i>
      <span>Falta confirmar el cobro de {{ resumen.sinConfirmar }} {{ resumen.sinConfirmar === 1 ? 'venta' : 'ventas' }}
        por <b>{{ dinero(resumen.porConfirmar) }}</b>. Ese importe queda fuera de caja y del saldo por cobrar.</span>
      <b>Revisar <i class="fas fa-arrow-right" aria-hidden="true"></i></b>
    </button>
  </section>
</template>

<script>
import { formatearMoneda as dinero, formatearNumeroMx as numero } from '@/utils/formatters';

export default {
  name: 'CuentasAllanResumen',
  props: { resumen: { type: Object, required: true } },
  methods: { dinero },
  computed: {
    tarjetas() {
      const r = this.resumen;
      return [
        { titulo: 'En caja', valor: r.parcial ? 'Por conciliar' : dinero(r.saldoCaja),
          detalle: dinero(r.cobrado) + ' cobrados', vista: 'caja', color: r.saldoCaja < 0 && !r.parcial ? 'rojo' : 'lila', icono: 'wallet' },
        { titulo: 'Por cobrar', valor: dinero(r.porCobrar), detalle: 'Saldos confirmados',
          vista: 'cobranza', color: 'azul', icono: 'hand-holding-usd' },
        { titulo: 'Por pagar', valor: dinero(r.deuda), detalle: dinero(r.deudaAgotados) + ' en lotes agotados',
          vista: 'proveedores', color: 'oro', icono: 'truck' },
        { titulo: 'Utilidad retirable', valor: r.retirable === null ? 'Por conciliar' : dinero(r.retirable),
          detalle: 'Tras reservar la deuda', vista: 'caja', color: 'verde', icono: 'coins' },
        { titulo: 'Existencia', valor: numero(r.kilosInventario) + ' kg', detalle: dinero(r.valorInventario) + ' al costo',
          vista: 'lotes', color: 'lila', icono: 'boxes' },
        { titulo: 'Ventas', valor: dinero(r.totalVentas), detalle: numero(r.kilosVendidos) + ' kg vendidos',
          vista: 'cobranza', color: 'azul', icono: 'receipt' },
        { titulo: 'Utilidad bruta', valor: dinero(r.utilidad), detalle: 'Solo ventas con costo',
          vista: 'rentabilidad', color: r.utilidad < 0 ? 'rojo' : 'verde', icono: 'chart-line' },
        { titulo: 'Utilidad neta', valor: dinero(r.neta), detalle: dinero(r.gastos) + ' de gastos registrados',
          vista: 'rentabilidad', color: r.neta < 0 ? 'rojo' : 'verde', icono: 'chart-pie' }
      ];
    }
  }
};
</script>

<style scoped>
.balance { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 10px; }
.lila { --tono: var(--rp-lila); }
.azul { --tono: #9bdcff; }
.oro { --tono: var(--rp-oro); }
.verde { --tono: var(--rp-menta); }
.rojo { --tono: var(--rp-rojo); }
.balance button {
  min-width: 0; display: grid; align-content: start; gap: 4px; padding: 13px 16px;
  background: var(--rp-panel); color: var(--rp-texto); border: 1px solid var(--rp-borde);
  border-radius: 9px; font-variant-numeric: tabular-nums; text-align: left; overflow-wrap: anywhere;
}
.balance button:hover, .balance button:focus-visible { border-color: var(--tono); }
.balance span { font-size: .88rem; font-weight: 650; }
.balance i { margin-right: 8px; color: var(--tono); }
.balance strong { color: var(--tono); font-size: clamp(1.15rem, 2vw, 1.65rem); line-height: 1.25; }
.balance small { font-size: .82rem; color: var(--rp-suave); }
.aviso-cobros {
  width: 100%; margin-top: 12px; background: #332a28; color: #ffe4a6; text-align: left;
  border: 1px solid #947034; border-radius: 8px; padding: 12px 16px; font-size: .92rem;
  display: flex; gap: 12px; align-items: center;
}
.aviso-cobros > b { white-space: nowrap; margin-left: auto; }
@media (max-width: 850px) {
  .balance { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 7px; }
  .balance button { padding: 10px; }
}
@media (max-width: 510px) {
  .balance span, .balance small { font-size: .78rem; }
  .balance strong { font-size: clamp(.94rem, 4vw, 1.16rem); }
  .aviso-cobros { display: block; padding: 10px; font-size: .85rem; }
  .aviso-cobros > i { display: none; }
}
</style>
