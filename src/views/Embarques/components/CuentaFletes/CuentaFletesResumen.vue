<template>
  <section class="fletes-panel resumen-panel" aria-labelledby="resumen-cuenta-title">
    <h2 id="resumen-cuenta-title">Estado de cuenta</h2>

    <div class="kpi-grid">
      <article class="kpi-card">
        <span class="label">Deuda total</span>
        <strong>{{ formatearMonto(resumen.deudaTotal) }}</strong>
      </article>
      <article class="kpi-card success">
        <span class="label">Monto pagado</span>
        <strong>{{ formatearMonto(resumen.montoPagado) }}</strong>
      </article>
      <article class="kpi-card info">
        <span class="label">Total de abonos</span>
        <strong>{{ formatearMonto(resumen.totalAbonos) }}</strong>
      </article>
      <article class="kpi-card danger">
        <span class="label">Saldo pendiente</span>
        <strong>{{ formatearMonto(resumen.saldoPendiente) }}</strong>
      </article>
    </div>

    <div class="clientes-grid">
      <article class="cliente-card">
        <h3 v-color-cliente="'joselito'" class="rp-cliente rp-etiqueta">Joselito</h3>
        <p><span>Limpio</span><strong>{{ resumen.totalTarasLimpioJoselito }}</strong></p>
        <p><span>Crudo</span><strong>{{ resumen.totalTarasCrudoJoselito }}</strong></p>
        <p><span>Total de taras</span><strong>{{ resumen.totalTarasLimpioJoselito + resumen.totalTarasCrudoJoselito }}</strong></p>
      </article>
      <article class="cliente-card">
        <h3 v-color-cliente="'lorena'" class="rp-cliente rp-etiqueta">Lorena</h3>
        <p><span>Limpio</span><strong>{{ resumen.totalTarasLimpioVeronica }}</strong></p>
        <p><span>Crudo</span><strong>{{ resumen.totalTarasCrudoVeronica }}</strong></p>
        <p><span>Total de taras</span><strong>{{ resumen.totalTarasLimpioVeronica + resumen.totalTarasCrudoVeronica }}</strong></p>
      </article>
    </div>
  </section>
</template>

<script>
export default {
  name: 'CuentaFletesResumen',
  props: {
    resumen: {
      type: Object,
      required: true
    },
    formatearMonto: {
      type: Function,
      required: true
    }
  }
}
</script>

<style scoped>
.kpi-grid, .clientes-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
  margin-top: 14px;
}
.kpi-card {
  padding: 12px;
  color: #f6f8ff;
  background: var(--marino);
  border-left: 4px solid currentColor;
  border-radius: 6px;
}
.kpi-card.success { color: var(--menta); }
.kpi-card.info { color: #9bd1ff; }
.kpi-card.danger { color: var(--oro); }
.kpi-card strong { display: block; font: clamp(1.2rem, 2.1vw, 1.8rem)/1.3 'Share Tech Mono', monospace; }
.kpi-card .label, .cliente-card p span { color: var(--suave); font-size: .9rem; font-weight: 600; }
.clientes-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.cliente-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 12px;
  background: #222d50;
  border-radius: 6px;
}
.cliente-card h3 { font-weight: 800; font-size: 1.05rem; margin: 0; }
.cliente-card p { margin: 0; display: grid; }
@media (max-width: 870px) {
  .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cliente-card h3 { flex-basis: 100%; }
}
@media (max-width: 640px) {
  .clientes-grid { grid-template-columns: minmax(0, 1fr); }
  .kpi-grid { gap: 8px; }
  .kpi-card { padding: 8px; }
}
@media (max-width: 375px) {
  .kpi-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
