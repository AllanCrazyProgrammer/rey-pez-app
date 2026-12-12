<template>
  <div
    v-if="tieneReferencia"
    class="pedido-referencia"
    :class="[`pedido-${claseCumplimiento}`, { 'pedido-compacto': compacto }]"
  >
    <i class="fas" :class="claseCumplimiento === 'cumple' ? 'fa-check' : 'fa-triangle-exclamation'"
      role="img" :aria-label="claseCumplimiento === 'cumple' ? 'Completo' : 'Pendiente'"></i>
    <span class="pedido-label">Pedido</span>
    <span class="pedido-valor" :class="claseCumplimiento">{{ textoReferencia }}</span>
  </div>
</template>

<script>
import { estadoPedido, numeroPedido } from '@/utils/embarquePedidoEstado';
export default {
  name: 'PedidoReferencia',
  props: {
    compacto: {
      type: Boolean,
      default: false
    },
    pedidoReferencia: {
      type: Object,
      default: () => ({})
    },
    totalKilos: {
      type: Number,
      default: 0
    },
    totalTaras: {
      type: Number,
      default: 0
    }
  },
  computed: {
    kilos() {
      return this.normalizarNumero(this.pedidoReferencia?.kilos);
    },
    taras() {
      return this.normalizarNumero(this.pedidoReferencia?.taras);
    },
    tieneReferencia() {
      return this.kilos > 0 || this.taras > 0;
    },
    claseCumplimiento() {
      const estado = estadoPedido({ kilos: this.kilos, taras: this.taras }, this);
      return !estado.tieneReferencia ? 'neutro' : estado.cubierto ? 'cumple' : 'falta';
    },
    textoReferencia() {
      if (this.kilos > 0 && this.taras > 0) {
        return `${this.formatearCantidad(this.taras)} T / ${this.formatearCantidad(this.kilos)} kg`;
      }
      if (this.taras > 0) {
        return `${this.formatearCantidad(this.taras)} T`;
      }
      if (this.kilos > 0) {
        return `${this.formatearCantidad(this.kilos)} kg`;
      }
      return '';
    }
  },
  methods: {
    normalizarNumero: numeroPedido,
    formatearCantidad(valor) {
      const redondeado = Number.isInteger(valor) ? valor : Number(valor.toFixed(1));
      return redondeado;
    }
  }
};
</script>

<style scoped>
.pedido-referencia {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px 5px;
  padding: 5px 7px;
  max-width: 100%;
  border-radius: 5px;
  background: var(--campo);
  color: var(--texto);
  font-size: 13px;
  font-weight: 700;
  line-height: 1.25;
  overflow-wrap: anywhere;
}
.pedido-cumple { background: #123d37; color: var(--listo); }
.pedido-falta { background: #482339; color: #ffadba; }
.pedido-valor { font-size: 16px; font-weight: 800; }
.pedido-compacto {
  align-self: flex-start;
  padding: 3px;
  font-size: 12px;
}
.pedido-compacto .pedido-valor { font-size: 13px; }
</style>
