<template>
  <section class="fletes-panel abono-panel" aria-labelledby="abono-title">
    <div class="panel-heading">
      <h2 id="abono-title">Registrar abono</h2>
      <span class="hint"><i class="fas fa-user" aria-hidden="true"></i> {{ chofer }}</span>
    </div>

    <form class="abono-form" @submit.prevent="$emit('agregar-abono')">
      <label>
        <span>Monto (MXN)</span>
        <input
          :value="value.monto"
          type="number"
          inputmode="decimal"
          min="1"
          step="0.01"
          placeholder="0.00"
          @input="actualizarCampo('monto', $event.target.value)"
        >
      </label>

      <label>
        <span>Fecha</span>
        <input
          :value="value.fecha"
          type="date"
          @input="actualizarCampo('fecha', $event.target.value)"
        >
      </label>

      <label class="descripcion">
        <span>Descripción</span>
        <input
          :value="value.descripcion"
          type="text"
          placeholder="Abono realizado"
          @input="actualizarCampo('descripcion', $event.target.value)"
        >
      </label>

      <button
        type="submit"
        class="fletes-btn principal"
        :disabled="!puedeAgregar || guardando"
        :aria-busy="guardando ? 'true' : 'false'"
      >
        <i class="fas fa-plus" aria-hidden="true"></i>
        {{ guardando ? 'Guardando…' : 'Agregar abono' }}
      </button>
    </form>
  </section>
</template>

<script>
export default {
  name: 'CuentaFletesAbonoForm',
  props: {
    value: {
      type: Object,
      required: true
    },
    puedeAgregar: {
      type: Boolean,
      default: false
    },
    guardando: {
      type: Boolean,
      default: false
    },
    chofer: {
      type: String,
      required: true
    }
  },
  methods: {
    actualizarCampo(campo, valor) {
      this.$emit('input', {
        ...this.value,
        [campo]: valor
      });
    }
  }
}
</script>

<style scoped>
.panel-heading {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  align-items: center;
  margin-bottom: 14px;
}
.hint { color: var(--menta); font-size: .95rem; font-weight: 700; }
.hint i { font-size: .9em; margin-right: 3px; }
.abono-form {
  display: grid;
  grid-template-columns: minmax(140px, 1fr) minmax(160px, 1fr) minmax(0, 2fr) auto;
  align-items: end;
  gap: 14px;
}
.abono-form label {
  display: grid;
  gap: 6px;
  min-width: 0;
  margin: 0;
  color: var(--suave);
  font-size: .925rem;
  font-weight: 600;
}
.abono-form input {
  width: 100%;
  min-width: 0;
  min-height: 46px;
  padding: 8px 12px;
  border: 1px solid #7486b3;
  border-radius: 6px;
  background: var(--marino);
  color: #f6f8ff;
  font: 1rem/1.3 system-ui, sans-serif;
}
.abono-form input::placeholder { color: #a2b0d1; }
.abono-form button { min-height: 46px; }
@media (max-width: 800px) {
  .abono-form { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 540px) {
  .abono-form { gap: 10px; }
  .abono-form input { padding-inline: 6px; }
  .descripcion, .abono-form button { grid-column: 1 / -1; }
}
@media (max-width: 375px) {
  .abono-form { grid-template-columns: minmax(0, 1fr); }
}
</style>
