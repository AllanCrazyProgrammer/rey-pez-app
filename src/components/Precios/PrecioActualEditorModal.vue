<template>
  <div
    v-if="visible && precio"
    class="editor-overlay"
    :class="{ 'editor-overlay--con-panel-lateral': conPanelLateral }"
    @click.self="$emit('close')"
  >
    <div class="editor-modal" role="dialog" aria-modal="true" aria-label="Editar precio actual" :inert="conPanelLateral ? '' : null">
      <div class="editor-header">
        <div>
          <h3>Editar precio actual</h3>
          <p class="editor-subtitle">Actualiza el precio vigente de la medida seleccionada.</p>
        </div>
        <button class="close-btn" type="button" aria-label="Cerrar editor" @click="$emit('close')" :disabled="guardando">
          ✕
        </button>
      </div>

      <div class="editor-summary">
        <div class="summary-item">
          <span class="summary-label">Medida</span>
          <strong>{{ precio.producto }}</strong>
        </div>
        <div class="summary-item summary-item--alcance">
          <span class="summary-label">Aplica para</span>

          <div class="alcance-opciones">
            <label class="alcance-radio">
              <input
                v-model="alcanceModo"
                type="radio"
                value="todos"
                :disabled="guardando"
              >
              <span>Todos los clientes</span>
            </label>
            <label class="alcance-radio">
              <input
                v-model="alcanceModo"
                type="radio"
                value="especificos"
                :disabled="guardando"
              >
              <span>Clientes específicos</span>
            </label>
          </div>

          <div v-if="alcanceModo === 'especificos'" class="cliente-selector">
            <p class="cliente-selector-hint">Selecciona uno o más clientes:</p>
            <div class="cliente-botones">
              <button
                v-for="cliente in clientes"
                :key="cliente.id"
                type="button"
                class="cliente-btn rp-cliente rp-selector"
                :class="{ 'cliente-btn--activo': clientesSeleccionados.includes(cliente.id) }"
                v-color-cliente="cliente"
                :aria-pressed="clientesSeleccionados.includes(cliente.id) ? 'true' : 'false'"
                :disabled="guardando"
                @click="toggleCliente(cliente.id)"
              >
                {{ cliente.nombre }}
              </button>
            </div>
            <p v-if="clientesSeleccionados.length" class="alcance-resumen">
              {{ resumenClientesSeleccionados }}
            </p>
          </div>

          <strong v-else class="alcance-todos-label">Todos los clientes</strong>
        </div>
      </div>

      <form class="editor-form" @submit.prevent="emitirGuardado">
        <label class="form-field">
          <span>Precio actual</span>
          <input
            v-model.number="form.precio"
            type="number"
            min="0"
            step="0.01"
            placeholder="Ingresa el precio"
            required
          >
        </label>

        <label class="form-field">
          <span>Fecha actual</span>
          <input
            v-model="form.fecha"
            type="date"
            required
          >
        </label>

        <div class="editor-actions">
          <button type="button" class="secondary-btn" @click="$emit('close')" :disabled="guardando">
            Cancelar
          </button>
          <button type="submit" class="primary-btn" :disabled="guardando">
            {{ guardando ? 'Guardando...' : 'Guardar cambios' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script>
export default {
  name: 'PrecioActualEditorModal',
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    precio: {
      type: Object,
      default: null
    },
    clientes: {
      type: Array,
      default: () => []
    },
    guardando: {
      type: Boolean,
      default: false
    },
    conPanelLateral: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      form: {
        precio: null,
        fecha: ''
      },
      alcanceModo: 'todos',
      clientesSeleccionados: []
    };
  },
  computed: {
    resumenClientesSeleccionados() {
      if (!this.clientesSeleccionados.length) {
        return '';
      }

      const nombres = this.clientesSeleccionados
        .map((id) => this.clientes.find((c) => c.id === id)?.nombre)
        .filter(Boolean);

      return nombres.join(', ');
    }
  },
  watch: {
    visible: {
      immediate: true,
      handler(value) {
        if (value) {
          this.sincronizarFormulario();
        }
      }
    },
    precio: {
      deep: true,
      handler() {
        if (this.visible) {
          this.sincronizarFormulario();
        }
      }
    }
  },
  methods: {
    obtenerFechaActual() {
      return new Date().toISOString().split('T')[0];
    },
    sincronizarFormulario() {
      this.form = {
        precio: this.precio?.precio ?? null,
        fecha: this.obtenerFechaActual()
      };

      if (this.precio?.clienteId) {
        this.alcanceModo = 'especificos';
        this.clientesSeleccionados = [this.precio.clienteId];
      } else {
        this.alcanceModo = 'todos';
        this.clientesSeleccionados = [];
      }
    },
    toggleCliente(clienteId) {
      const idx = this.clientesSeleccionados.indexOf(clienteId);
      if (idx >= 0) {
        this.clientesSeleccionados = this.clientesSeleccionados.filter((id) => id !== clienteId);
      } else {
        this.clientesSeleccionados = [...this.clientesSeleccionados, clienteId];
      }
    },
    emitirGuardado() {
      if (this.alcanceModo === 'especificos' && !this.clientesSeleccionados.length) {
        alert('Selecciona al menos un cliente');
        return;
      }

      this.$emit('save', {
        id: this.precio?.id,
        producto: this.precio?.producto,
        clienteId: this.precio?.clienteId || '',
        precio: this.form.precio,
        fecha: this.form.fecha,
        alcanceModo: this.alcanceModo,
        clienteIds: this.alcanceModo === 'especificos' ? [...this.clientesSeleccionados] : []
      });
    }
  }
};
</script>

<style scoped>
.editor-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1003;
  padding: 20px;
  box-sizing: border-box;
}

.editor-overlay--con-panel-lateral {
  align-items: flex-start;
  justify-content: flex-start;
}

.editor-overlay--con-panel-lateral .editor-modal {
  width: min(calc(50% - 8px), 480px);
}

.editor-modal {
  width: min(100%, 480px);
  background: var(--rp-panel);
  color-scheme: dark;
  color: var(--rp-texto);
  border-radius: 16px;
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
  max-height: 100%;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.editor-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding: 20px 20px 16px;
  border-bottom: 1px solid #ececec;
}

.editor-header h3 {
  margin: 0;
  color: var(--rp-texto);
}

.editor-subtitle {
  margin: 6px 0 0;
  color: var(--rp-suave);
  font-size: 0.95rem;
}

.close-btn {
  border: none;
  background: transparent;
  color: var(--rp-suave);
  font-size: 1.4rem;
  cursor: pointer;
}

.editor-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding: 18px 20px 0;
}

.summary-item {
  padding: 14px;
  border-radius: 12px;
  background: var(--rp-alto);
  border: 1px solid #e4e8ed;
}

.summary-item strong {
  color: var(--rp-texto);
}

.summary-item--alcance {
  grid-column: 1 / -1;
}

.summary-label {
  display: block;
  color: var(--rp-suave);
  font-size: 0.85rem;
  margin-bottom: 6px;
}

.alcance-opciones {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 10px 0;
}

.alcance-radio {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9rem;
  color: var(--rp-texto);
  cursor: pointer;
}

.alcance-radio input {
  accent-color: #2196f3;
}

.alcance-todos-label {
  display: block;
  margin-top: 4px;
  color: var(--rp-texto);
}

.cliente-selector {
  margin-top: 12px;
}

.cliente-selector-hint {
  margin: 0 0 8px;
  font-size: 0.85rem;
  color: var(--rp-suave);
  font-weight: 500;
}

.cliente-botones {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.cliente-btn {
  padding: 8px 14px;
  border: 2px solid transparent;
  border-radius: 7px;
  cursor: pointer;
  color: #fff;
  font-weight: 600;
  font-size: 0.85rem;
}

.cliente-btn:hover:not(:disabled) {
  border-color: currentColor;
}

.cliente-btn:disabled {
  cursor: not-allowed;
}

.alcance-resumen {
  margin: 10px 0 0;
  font-size: 0.85rem;
  color: var(--rp-texto);
  font-weight: 600;
}

.editor-form {
  padding: 20px;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
  color: var(--rp-texto);
  font-weight: 600;
}

.form-field input {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--rp-linea);
  border-radius: 10px;
  background: var(--rp-tinta);
  font-size: 1rem;
  color: var(--rp-texto);
}

.form-field input:focus {
  outline: none;
  border-color: #2196F3;
  box-shadow: 0 0 0 3px rgba(33, 150, 243, 0.15);
}

.editor-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 20px;
}

.secondary-btn,
.primary-btn {
  border: none;
  border-radius: 10px;
  padding: 12px 18px;
  cursor: pointer;
  font-weight: 700;
  font-size: 0.95rem;
}

.secondary-btn {
  background: var(--rp-control);
  color: var(--rp-texto);
}

.primary-btn {
  background: var(--rp-oro);
  color: var(--rp-tinta);
  box-shadow: 0 8px 18px rgba(217, 119, 6, 0.25);
}

.secondary-btn:disabled,
.primary-btn:disabled,
.close-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

@media (max-width: 640px) {
  .editor-overlay {
    padding: 12px;
  }

  .editor-summary {
    grid-template-columns: 1fr;
  }

  .editor-actions {
    flex-direction: column-reverse;
  }

  .secondary-btn,
  .primary-btn {
    width: 100%;
  }
}

@media (max-width: 900px) {
  .editor-overlay--con-panel-lateral {
    justify-content: center;
  }

  .editor-overlay--con-panel-lateral .editor-modal {
    width: min(100%, 480px);
  }
}
</style>
