<template>
  <div class="captura-fila" :class="{ 'captura-fila-pendiente': pendiente, 'captura-fila-oculta': oculta, 'captura-fila-acomodada': acomodada }">
    <div class="cf-cabecera">
      <div class="cf-nombre">
        <input
          v-if="editandoNombre"
          ref="editorNombre"
          class="cf-input cf-input-nombre"
          type="text"
          aria-label="Nuevo nombre de medida"
          :value="edicionNombre.nombre"
          @input="$emit('cambiar-nombre', $event.target.value)"
          @keydown.enter.prevent="$emit('guardar-nombre')"
          @keydown.esc.prevent="$emit('cancelar-nombre')"
          @blur="$emit('guardar-nombre')"
        >
        <button
          v-else
          type="button"
          class="cf-nombre-btn"
          title="Tocar para renombrar la medida"
          @click="$emit('editar-nombre')"
        >{{ nombre }} <span class="cf-lapiz" aria-hidden="true">✏️</span></button>
        <span v-if="esMaquila" class="cf-maquila">Maquila</span>
        <span v-if="acomodada" class="cf-acomodada">De sacadas · sin guardar</span>
        <span v-if="pendiente" class="cf-pendiente">⚠ Completar</span>
      </div>
      <button
        type="button"
        class="cf-pdf"
        :class="{ 'cf-pdf-oculta': oculta }"
        role="switch"
        :aria-checked="oculta ? 'false' : 'true'"
        :title="oculta ? 'Oculta en el PDF: tocar para mostrarla' : 'Visible en el PDF: tocar para ocultarla'"
        @click="$emit('alternar-oculta', !oculta)"
      >{{ oculta ? '🙈' : '👁' }} PDF</button>
    </div>

    <div class="cf-captura" :class="{ 'cf-captura-mix': tipo === 'mix' }">
      <template v-if="tipo === 'mix'">
        <div v-for="campo in camposMix" :key="campo" class="cf-campo">
          <input
            v-if="editandoEtiqueta(campo)"
            ref="editorEtiqueta"
            class="cf-input cf-input-nombre"
            type="text"
            aria-label="Nuevo nombre de medida"
            :value="edicionNombre.nombre"
            @input="$emit('cambiar-nombre', $event.target.value)"
            @keydown.enter.prevent="$emit('guardar-nombre')"
            @keydown.esc.prevent="$emit('cancelar-nombre')"
            @blur="$emit('guardar-nombre')"
          >
          <button
            v-else
            type="button"
            class="cf-etiqueta"
            title="Tocar para renombrar"
            @click="$emit('editar-etiqueta', campo)"
          >{{ mix[campo === 'medida1' ? 'etiqueta1' : 'etiqueta2'] }}</button>
          <input
            class="cf-input"
            :class="{ 'cf-alerta': alertasMix[campo] }"
            type="number"
            :value="mix[campo]"
            :placeholder="campo === 'medida1' ? 'Kilos medida 1' : 'Kilos medida 2'"
            @input="$emit('cambiar-kilos', { campo, valor: $event.target.value })"
          >
        </div>
      </template>

      <template v-else-if="tipo === 'refri'">
        <label v-if="rendimientoManualVisible" class="cf-campo">
          <span class="cf-etiqueta-fija">Rendimiento manual</span>
          <input
            class="cf-input"
            :class="{ 'cf-alerta': alertaRendimiento }"
            type="number"
            step="0.01"
            min="0"
            :value="rendimientoManual === null || rendimientoManual === undefined ? '' : rendimientoManual"
            placeholder="Ej: 1.18"
            @input="$emit('cambiar-rendimiento-manual', $event.target.value)"
          >
        </label>
        <p v-else class="cf-nota">{{ notaRefri }}</p>
        <p v-if="acomodada" class="cf-nota">Kilos en crudo (refri anterior): <strong>{{ formatearNumero(kilosRefri) }} kg</strong></p>
      </template>

      <label v-else class="cf-campo">
        <span class="cf-etiqueta-fija">Kilos en crudo</span>
        <input
          class="cf-input"
          :class="{ 'cf-input-acomodado': acomodada, 'cf-alerta': alertaKilos }"
          type="number"
          :value="kilos"
          placeholder="0"
          @input="$emit('cambiar-kilos', { campo: null, valor: $event.target.value })"
        >
      </label>
    </div>

    <div class="cf-cifras">
      <div class="cf-dato">
        <span class="cf-etq">Embarcado</span>
        <strong :class="{ 'cf-alerta-texto': alertaTotal }">{{ formatearNumero(totalEmbarcado) }} kg</strong>
      </div>
      <div class="cf-dato">
        <span class="cf-etq">Rendimiento</span>
        <strong :class="{ 'cf-alerta-texto': alertaRendimiento, 'cf-alto': rendimiento > 1 }">{{ rendimiento.toFixed(2) }}</strong>
      </div>
    </div>

    <div class="cf-extra">
      <label class="cf-check" title="La medida es maquila: solo cuenta el cobro de maquila, sin ganancia de limpio">
        <input type="checkbox" :checked="esMaquila" @change="$emit('cambiar-es-maquila', $event.target.checked)">
        Es maquila
      </label>
      <template v-if="esRezaga">
        <button type="button" class="cf-link" @click="$emit('ver-proporcion')">Ver proporción</button>
        <label class="cf-check">
          <input type="checkbox" :checked="proporcionEnPdf" @change="$emit('cambiar-proporcion-pdf', $event.target.checked)">
          Proporción en PDF
        </label>
      </template>
    </div>
  </div>
</template>

<script>
import { formatearNumero } from '@/utils/rendimientosCalculos';

// Tarjeta de captura de una medida limpia (kilos en crudo, embarcado y
// rendimiento). Solo presenta: el padre (Rendimientos.vue) guarda los cambios.
export default {
  name: 'CapturaMedidaFila',
  props: {
    nombre: { type: String, required: true },
    // 'normal' | 'mix' (dos medidas de crudo) | 'refri' (rendimiento manual)
    tipo: { type: String, default: 'normal' },
    kilos: { type: [Number, String], default: '' },
    // Mix: { medida1, medida2, etiqueta1, etiqueta2 }
    mix: { type: Object, default: null },
    rendimientoManual: { type: [Number, String], default: null },
    rendimientoManualVisible: { type: Boolean, default: false },
    notaRefri: { type: String, default: '' },
    // Llenada por "Acomodar según sacadas del día" y aún sin guardar
    acomodada: { type: Boolean, default: false },
    kilosRefri: { type: Number, default: 0 },
    totalEmbarcado: { type: Number, default: 0 },
    rendimiento: { type: Number, default: 0 },
    pendiente: { type: Boolean, default: false },
    oculta: { type: Boolean, default: false },
    alertaKilos: { type: Boolean, default: false },
    alertasMix: { type: Object, default: () => ({}) },
    alertaTotal: { type: Boolean, default: false },
    alertaRendimiento: { type: Boolean, default: false },
    esRezaga: { type: Boolean, default: false },
    // La medida es maquila (solo cobro de maquila, sin ganancia de limpio)
    esMaquila: { type: Boolean, default: false },
    proporcionEnPdf: { type: Boolean, default: false },
    // Edición de nombre en curso para ESTA medida: { campo, nombre } o null
    edicionNombre: { type: Object, default: null }
  },
  data() {
    return { camposMix: ['medida1', 'medida2'] };
  },
  computed: {
    editandoNombre() {
      return Boolean(this.edicionNombre && !this.edicionNombre.campo);
    }
  },
  watch: {
    // Al abrir una edición de nombre, enfoca y selecciona el campo
    edicionNombre(nueva, vieja) {
      if (!nueva || vieja) return;
      this.$nextTick(() => {
        const refs = this.$refs.editorNombre || this.$refs.editorEtiqueta;
        const el = Array.isArray(refs) ? refs[0] : refs;
        if (el && typeof el.focus === 'function') { el.focus(); if (el.select) el.select(); }
      });
    }
  },
  methods: {
    formatearNumero,
    editandoEtiqueta(campo) {
      return Boolean(this.edicionNombre && this.edicionNombre.campo === campo);
    }
  }
};
</script>

<style scoped>
.captura-fila {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px 16px;
  background: #fff;
  border: 1px solid #dbe5ef;
  border-radius: 14px;
  color: #172033;
}
.captura-fila-pendiente { border-color: rgba(244, 63, 94, .65); box-shadow: 0 0 0 2px rgba(244, 63, 94, .14); }
.captura-fila-acomodada { border-color: #2563eb; box-shadow: 0 0 0 2px rgba(37, 99, 235, .25); }
.captura-fila-oculta { opacity: .6; }

.cf-cabecera { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.cf-nombre { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; min-width: 0; }
.cf-nombre-btn {
  padding: 5px 12px;
  border: 0;
  border-radius: 10px;
  background: linear-gradient(135deg, #0b5f78, #07364d);
  color: #ecfbff;
  font-size: 1.45rem;
  font-weight: 800;
  line-height: 1.2;
  cursor: pointer;
  text-align: left;
}
.cf-lapiz { font-size: .8rem; opacity: .7; }
.cf-pendiente { font-size: .95rem; font-weight: 800; color: #be123c; }
.cf-maquila { padding: 2px 10px; border-radius: 999px; background: #ede9fe; color: #6d28d9; font-size: .85rem; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; }

.cf-pdf {
  flex: none;
  padding: 7px 13px;
  border: 1px solid #cbd5e1;
  border-radius: 999px;
  background: #f8fafc;
  color: #334155;
  font-size: .95rem;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
}
.cf-pdf-oculta { background: #fef3c7; border-color: #f59e0b; color: #92400e; }

.cf-captura { display: grid; grid-template-columns: 1fr; gap: 10px; }
.cf-captura-mix { grid-template-columns: 1fr 1fr; }
.cf-campo { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.cf-etiqueta, .cf-etiqueta-fija {
  padding: 0;
  border: 0;
  background: none;
  color: #475569;
  font-size: .95rem;
  font-weight: 700;
  text-align: left;
}
.cf-etiqueta { cursor: pointer; }
.cf-input {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: 8px 12px;
  border: 2px solid #cbd5e1;
  border-radius: 10px;
  background: #fff;
  color: #0f172a;
  font-size: 1.7rem;
  font-weight: 800;
  line-height: 1.2;
}
.cf-input:focus { outline: none; border-color: #3b82f6; box-shadow: 0 0 0 3px rgba(59, 130, 246, .2); }
.cf-input-nombre { font-size: 1.3rem; }
.cf-acomodada { padding: 2px 10px; border-radius: 999px; background: #dbeafe; color: #1e40af; font-size: .85rem; font-weight: 800; }
.cf-input-acomodado { border-color: #2563eb; background: #dbeafe; }
.cf-alerta { border-color: #e11d48; background: #fff1f2; }
.cf-nota { margin: 0; color: #64748b; font-size: 1rem; }

.cf-cifras { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.cf-dato { display: flex; flex-direction: column; gap: 2px; padding: 8px 12px; background: #f1f5f9; border-radius: 10px; }
.cf-etq { font-size: .78rem; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; color: #64748b; }
.cf-dato strong { font-size: 1.9rem; line-height: 1.1; font-variant-numeric: tabular-nums; }
.cf-alerta-texto { color: #be123c; }
.cf-alto { color: #15803d; }

.cf-extra { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
.cf-link { padding: 0; border: 0; background: none; color: #2563eb; font-size: 1rem; font-weight: 700; text-decoration: underline; cursor: pointer; }
.cf-check { display: flex; align-items: center; gap: 6px; font-size: .95rem; font-weight: 600; color: #475569; }
.cf-check input { width: 18px; height: 18px; }
</style>
