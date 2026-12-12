<template>
  <div v-if="visible" class="notificacion-respaldo" :class="tipo" :role="tipo === 'error' ? 'alert' : 'status'">
    <div class="notificacion-content">
      <div class="notificacion-text">
        <h4>{{ titulo }}</h4>
        <p>{{ mensaje }}</p>
      </div>
      <button type="button" aria-label="Cerrar notificación" @click="cerrar" class="notificacion-close">
        <span>✕</span>
      </button>
    </div>
  </div>
</template>

<script>
export default {
  name: 'NotificacionRespaldo',
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    tipo: {
      type: String,
      default: 'info', // success, error, warning, info
      validator: value => ['success', 'error', 'warning', 'info'].includes(value)
    },
    titulo: {
      type: String,
      default: 'Respaldo automático'
    },
    mensaje: {
      type: String,
      default: 'Se ha creado un respaldo de seguridad'
    },
    autoClose: {
      type: Number,
      default: 5000 // 5 segundos
    }
  },
  data() {
    return {
      timeout: null
    };
  },
  watch: {
    visible(newVal) {
      if (newVal && this.autoClose > 0) {
        this.timeout = setTimeout(() => {
          this.cerrar();
        }, this.autoClose);
      }
    }
  },
  methods: {
    cerrar() {
      if (this.timeout) {
        clearTimeout(this.timeout);
        this.timeout = null;
      }
      this.$emit('close');
    }
  },
  beforeDestroy() {
    if (this.timeout) {
      clearTimeout(this.timeout);
    }
  }
};
</script>

<style scoped>
.notificacion-respaldo {
  --estado: #9fc4ff;
  position: fixed;
  top: max(16px, env(safe-area-inset-top));
  right: 12px;
  z-index: 10000;
  width: min(400px, calc(100% - 24px));
}
.success { --estado: #43edce; }
.warning { --estado: #ffcf49; }
.error { --estado: #ff8d9b; }
.notificacion-content {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border: 1px solid #52618d;
  border-left: 5px solid var(--estado);
  border-radius: 8px;
  background: #171f3c;
  color: #f4f7ff;
  font: .95rem/1.45 system-ui, sans-serif;
  text-align: left;
  box-shadow: 0 4px #080c1a, 0 10px 30px #030510b3;
}
.notificacion-text { flex: 1; overflow-wrap: anywhere; }
.notificacion-text h4 { margin: 0 0 4px; color: var(--estado); font-size: 1.08rem; font-weight: 750; }
.notificacion-text p { margin: 0; }
.notificacion-close {
  min-width: 44px;
  min-height: 44px;
  color: inherit;
  background: #222d50;
  border: 1px solid #52618d;
  border-radius: 6px;
}
.notificacion-close:is(:hover, :focus-visible) { outline: 2px solid var(--estado); }
</style>
