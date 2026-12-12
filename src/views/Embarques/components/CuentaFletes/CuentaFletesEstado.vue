<template>
  <div v-if="visible" class="fletes-panel estado-panel" :class="tipo" :role="tipo === 'error' ? 'alert' : 'status'">
    <i class="fas" :class="tipo === 'error' ? 'fa-triangle-exclamation' : tipo === 'empty' ? 'fa-inbox' : 'fa-hourglass-half'" aria-hidden="true"></i>
    {{ mensaje }}
  </div>
</template>

<script>
export default {
  name: 'CuentaFletesEstado',
  props: {
    visible: { type: Boolean, default: false },
    tipo: { type: String, default: 'info' },
    mensaje: { type: String, required: true }
  }
}
</script>

<style scoped>
.estado-panel { color: var(--suave); text-align: center; }
.estado-panel i { margin-right: 6px; color: var(--oro); }
.estado-panel.error, .estado-panel.error i { color: var(--coral); }
</style>
