<template>
  <BaseModal
    :mostrar="mostrar"
    titulo="Generar nota PDF"
    textoBotonConfirmar="Generar PDF"
    :deshabilitarConfirmar="botonDeshabilitado"
    @cerrar="$emit('cerrar')"
    @confirmar="emitirConfirmacion"
  >
    <div class="campos-grid">
      <div class="form-group">
        <label for="fecha-embarque">Fecha del embarque</label>
        <input
          id="fecha-embarque"
          type="date"
          class="form-control"
          :value="fechaNormalizada"
          @input="onFechaChange($event.target.value)"
          :disabled="cargando"
        />
        <small class="ayuda">Elige la fecha del embarque que contiene al cliente.</small>
      </div>

      <div class="form-group">
        <label for="embarque-select">Embarque</label>
        <select
          id="embarque-select"
          class="form-control"
          :value="embarqueSeleccionadoId"
          @change="onEmbarqueChange($event.target.value)"
          :disabled="cargando || !embarques?.length"
        >
          <option value="" disabled>Selecciona un embarque</option>
          <option
            v-for="embarque in embarques"
            :key="embarque.id"
            :value="embarque.id"
          >
            {{ formatearEtiquetaEmbarque(embarque) }}
          </option>
        </select>
        <small v-if="!cargando && !error && !embarques?.length && fechaNormalizada" class="ayuda ayuda-alerta">
          No se encontraron embarques para la fecha seleccionada.
        </small>
      </div>

      <div class="form-group">
        <label for="cliente-select">Cliente</label>
        <select
          id="cliente-select"
          v-color-cliente="clientes.find(c => String(c.id) === clienteSeleccionadoId)"
          :class="{ 'rp-cliente': clienteSeleccionadoId }"
          class="form-control"
          :value="clienteSeleccionadoId"
          @change="onClienteChange($event.target.value)"
          :disabled="cargando || !clientes?.length"
        >
          <option value="" disabled>Selecciona un cliente</option>
          <option
            v-for="cliente in clientes"
            v-color-cliente="cliente"
            class="rp-cliente"
            :key="cliente.id"
            :value="cliente.id"
          >
            {{ cliente.nombre || `Cliente ${cliente.id}` }}
          </option>
        </select>
        <small v-if="!clientes?.length && embarqueSeleccionadoId" class="ayuda ayuda-alerta">
          Este embarque no tiene clientes guardados.
        </small>
      </div>
    </div>

    <div class="estado" v-if="cargando" role="status">
      <span class="loader-inline"></span>
      <span>Buscando embarques...</span>
    </div>

    <div v-if="error" class="alerta-error" role="alert">
      {{ error }}
    </div>
  </BaseModal>
</template>

<script>
import BaseModal from '../BaseModal.vue';
import { normalizarFechaISO } from '@/utils/dateUtils';

export default {
  name: 'GenerarPdfClienteModal',
  components: {
    BaseModal,
  },
  props: {
    mostrar: {
      type: Boolean,
      required: true,
    },
    fecha: {
      type: String,
      default: '',
    },
    embarques: {
      type: Array,
      default: () => [],
    },
    embarqueId: {
      type: [String, Number],
      default: '',
    },
    clienteId: {
      type: [String, Number],
      default: '',
    },
    clientes: {
      type: Array,
      default: () => [],
    },
    cargando: {
      type: Boolean,
      default: false,
    },
    error: {
      type: String,
      default: '',
    },
  },
  emits: [
    'cerrar',
    'update:fecha',
    'update:embarque-id',
    'update:cliente-id',
    'buscar',
    'confirmar',
  ],
  computed: {
    fechaNormalizada() {
      return this.fecha ? normalizarFechaISO(this.fecha) : '';
    },
    embarqueSeleccionadoId() {
      return this.embarqueId ? this.embarqueId.toString() : '';
    },
    clienteSeleccionadoId() {
      return this.clienteId ? this.clienteId.toString() : '';
    },
    botonDeshabilitado() {
      return (
        this.cargando ||
        !this.fechaNormalizada ||
        !this.embarqueSeleccionadoId ||
        !this.clienteSeleccionadoId
      );
    },
  },
  methods: {
    onFechaChange(value) {
      const fecha = value ? normalizarFechaISO(value) : '';
      this.$emit('update:fecha', fecha);
      this.$emit('buscar');
    },
    onEmbarqueChange(value) {
      this.$emit('update:embarque-id', value);
    },
    onClienteChange(value) {
      this.$emit('update:cliente-id', value);
    },
    emitirConfirmacion() {
      if (this.botonDeshabilitado) return;
      this.$emit('confirmar');
    },
    formatearEtiquetaEmbarque(embarque) {
      const fecha = embarque.fecha
        ? normalizarFechaISO(embarque.fecha)
        : 'Sin fecha';
      const carga = embarque.cargaCon || 'Sin carga';
      const camion = embarque.camionNumero ? `Camión ${embarque.camionNumero}` : 'Camión 1';
      return `${fecha} · ${carga} · ${camion}`;
    },
  },
};
</script>

<style scoped>
.campos-grid {
  display: grid;
  gap: 18px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.form-group { display: flex; flex-direction: column; gap: 7px; }
.form-group:first-child { grid-column: 1 / -1; }
label { font-size: .95rem; font-weight: 680; }
.ayuda { color: #c2cfea; font-size: .9rem; }
.ayuda-alerta { color: #ffdc76; }
.estado { color: #73f4dc; margin-top: 12px; }
.alerta-error {
  margin-top: 15px;
  padding: 12px;
  background: #412339;
  color: #ffafbb;
  border: 1px solid #92445d;
  border-radius: 6px;
}
@media (max-width: 600px) {
  .campos-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
