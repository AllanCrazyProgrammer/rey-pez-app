<template>
  <nav class="fletes-toolbar" aria-label="Acciones de cuenta de fletes">
    <button type="button" class="fletes-btn" @click="$emit('volver')">
      <i class="fas fa-arrow-left" aria-hidden="true"></i> Menú
    </button>
    <button
      type="button"
      class="fletes-btn"
      :disabled="cargando"
      :aria-busy="cargando ? 'true' : 'false'"
      @click="$emit('refrescar')"
    >
      <i class="fas fa-rotate" aria-hidden="true"></i>
      {{ cargando ? 'Cargando…' : 'Actualizar' }}
    </button>
    <button
      type="button"
      class="fletes-btn principal"
      :disabled="imprimiendo || cargando"
      :aria-busy="imprimiendo ? 'true' : 'false'"
      title="Generar PDF de pendientes hasta ayer"
      @click="$emit('imprimir')"
    >
      <i class="fas fa-file-pdf" aria-hidden="true"></i>
      {{ imprimiendo ? 'Generando PDF…' : 'PDF de pendientes' }}
    </button>
  </nav>
</template>

<script>
export default {
  name: 'CuentaFletesToolbar',
  props: {
    cargando: {
      type: Boolean,
      default: false
    },
    imprimiendo: {
      type: Boolean,
      default: false
    }
  }
}
</script>

<style scoped>
.fletes-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
@media (max-width: 960px) {
  .fletes-toolbar button { flex: 1 1 auto; }
}
@media (max-width: 520px) {
  .fletes-toolbar button { padding-inline: 8px; }
  .fletes-toolbar .principal { flex-basis: 100%; }
}
</style>
