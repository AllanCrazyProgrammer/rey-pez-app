<template>
  <dialog class="rp-dialogo" @cancel.prevent="solicitarCierre" @click.self="solicitarCierre">
    <slot />
  </dialog>
</template>

<script>
export default {
  name: 'DialogoMovimiento',
  mounted() {
    this.disparador = document.activeElement;
    this.$el.showModal();
  },
  beforeDestroy() {
    // Vue puede retirar el diálogo del DOM antes de que el navegador devuelva el foco.
    this.$el.close();
    const disparador = this.disparador;
    this.$nextTick(() => {
      if (disparador?.isConnected) disparador.focus({ preventScroll: true });
    });
  },
  methods: {
    solicitarCierre() {
      // El editor decide si hay cambios que requieren confirmación.
      this.$emit('solicitar-cierre');
    }
  }
};
</script>

<style scoped>
.rp-dialogo {
  background: transparent;
  color: var(--rp-texto);
  width: min(100%, 924px);
  max-width: 100%;
  max-height: 100%;
  padding: 12px;
  margin: auto;
  border: 0;
  overscroll-behavior: contain;
}
.rp-dialogo::backdrop { background: #050819d9; }
</style>
