<template>
  <dialog
    ref="dialogo"
    class="modal-overlay"
    :aria-label="titulo"
    @cancel.prevent="cerrar"
    @click.self="!conservarAlPulsarFondo && cerrar()"
  >
    <div v-if="mostrar" class="modal-contenido">
      <header class="modal-header">
        <h2>{{ titulo }}</h2>
        <button type="button" class="btn-cerrar-modal" aria-label="Cerrar" @click.stop="cerrar">
          <i class="fas fa-times" aria-hidden="true"></i>
        </button>
      </header>
      <div class="modal-body">
        <slot></slot>
      </div>
      <footer class="modal-footer">
        <button type="button" class="btn btn-secondary" @click.stop="cerrar">Cancelar</button>
        <button type="button" class="btn btn-primary" :disabled="deshabilitarConfirmar" @click.stop="confirmar">
          {{ textoBotonConfirmar }}
        </button>
      </footer>
    </div>
  </dialog>
</template>

<script>
export default {
  name: 'BaseModal',
  props: {
    mostrar: { type: Boolean, required: true },
    titulo: { type: String, default: 'Modal' },
    textoBotonConfirmar: { type: String, default: 'Guardar' },
    conservarAlPulsarFondo: Boolean,
    deshabilitarConfirmar: Boolean
  },
  watch: {
    mostrar: {
      immediate: true,
      handler(visible) {
        if (!visible) {
          this.$refs.dialogo?.close();
          return;
        }
        this.$nextTick(() => {
          const dialogo = this.$refs.dialogo;
          if (!this.mostrar || !dialogo || dialogo.open) return;
          dialogo.showModal();
          // Al abrirlo el navegador enfoca el primer botón. La captura empieza en el campo.
          dialogo.querySelector('.form-control:enabled')?.focus();
        });
      }
    }
  },
  methods: {
    cerrar() { this.$emit('cerrar'); },
    confirmar() { this.$emit('confirmar'); }
  }
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom));
  background: transparent;
  border: 0;
  color: #f5f8ff;
  color-scheme: dark;
  font: 1rem/1.45 system-ui, sans-serif;
  text-align: left;
  overscroll-behavior: contain;
}
.modal-overlay:not([open]) { display: none; }
.modal-overlay[open] { display: grid; grid-template-columns: minmax(0, 1fr); place-items: center; grid-template-rows: minmax(0, 1fr); }
.modal-overlay::backdrop { background: #05091bd6; }
.modal-contenido {
  display: flex;
  flex-direction: column;
  width: min(100%, 660px);
  max-height: 100%;
  border: 2px solid #3b4971;
  border-radius: 10px;
  box-shadow: 0 5px #040719, 0 14px 60px #05091b85;
  background: #171f3c;
  overflow-y: auto;
  overflow-wrap: anywhere;
}
.modal-header, .modal-footer {
  display: flex;
  padding: 13px clamp(12px, 3vw, 22px);
  align-items: center;
  flex-shrink: 0;
  gap: 12px;
  border-color: #3b4971;
}
.modal-header {
  justify-content: space-between;
  background: #222d50;
  box-shadow: inset 0 2px #455984;
}
.modal-header h2 {
  margin: 0;
  font-size: clamp(1.1rem, 3.4vw, 1.45rem);
  font-style: italic;
  font-weight: 900;
  text-transform: uppercase;
  text-shadow: 0 3px #0b1024;
}
.modal-header h2::before {
  content: '';
  display: inline-block;
  vertical-align: -.04em;
  width: 17px;
  height: .84em;
  margin: 0 11px 0 3px;
  transform: skew(-16deg);
  background: repeating-linear-gradient(90deg, #ffcf49 0 4px, transparent 4px 6px);
}
.modal-body {
  min-height: min(115px, 35vh);
  overflow-y: auto;
  padding: clamp(14px, 3.5vw, 24px);
}
.modal-body ::v-deep .form-control {
  min-width: 0;
  width: 100%;
  min-height: 46px;
  padding: 10px;
  border-radius: 6px;
  border: 1px solid #687caa;
  background: #0b1024;
  color: #f6f8ff;
  box-shadow: none;
  font: 1rem/1.35 system-ui, sans-serif;
}
.modal-body ::v-deep .form-control::placeholder { color: #a0b2da; }
.modal-body ::v-deep select.form-control { appearance: auto; }
.modal-body ::v-deep .form-control:disabled { background: #222d50; color: #aebdd8; }
.modal-body ::v-deep .form-control:focus { border-color: #43edce; outline: 2px solid #43edce; outline-offset: 2px; }
.modal-footer { background: #131b36; flex-wrap: wrap; justify-content: flex-end; }
.modal-contenido > :is(.modal-header, .modal-footer) > button {
  margin: 0;
  min-height: 44px;
  font-size: .95rem;
  font-weight: 680;
  padding: 8px 16px;
  border: 1px solid #52618d;
  border-radius: 6px;
  color: #f2f6ff;
  background: #273559;
  box-shadow: inset 0 1px #d1ebff26, 0 2px #080d20;
}
.modal-contenido .modal-header > .btn-cerrar-modal { flex: none; width: 44px; padding-inline: 0; font-size: 1.15rem; }
.modal-contenido .modal-footer > button.btn-primary {
  color: #10162b;
  background: #ffcf49;
  border-color: #ffdc66;
  box-shadow: inset 0 2px #ffef9d, 0 3px #c57124;
}
.modal-contenido > :is(.modal-header, .modal-footer) > button:enabled:hover { filter: brightness(1.15); }
.modal-contenido > :is(.modal-header, .modal-footer) > button:focus-visible { outline: 3px solid #fff4a9; outline-offset: 3px; }
.modal-contenido > :is(.modal-header, .modal-footer) > button:disabled { background: #364365; color: #ccd6f4; border-color: #495b81; box-shadow: none; }
@media (max-width: 480px) {
  .modal-contenido > .modal-footer > button { flex: 1 1 auto; padding-inline: 10px; }
}
</style>
