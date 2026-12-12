<template>
<div class="ganancia-info" :class="{ 'gld-ancho': ancho }">
  <div class="ganancia-header">
    <h4>💰 Análisis de Ganancia</h4>
  </div>
  <div class="ganancia-detalles">
    <div class="ganancia-item">
      <span class="label">Precio de Venta:</span>
      <div class="precio-venta-container">
        <span class="valor precio-venta">${{ formatearPrecioVenta(ganancia.precioVenta) }}</span>

        <!-- Precio promedio de múltiples clientes -->
        <span v-if="ganancia.esPromedio"
              class="precio-promedio-badge"
              title="Precio promedio ponderado por kilos. Cada cliente usa su propio precio (ver desglose).">
          📊 Promedio
        </span>

        <!-- Precio específico de un cliente -->
        <span v-else-if="ganancia.esEspecifico" v-color-cliente="ganancia.clienteEspecifico"
              class="precio-especifico-badge rp-cliente"
              :title="`Precio propio de ${ganancia.clienteEspecifico}`">
          📌 {{ ganancia.clienteEspecifico }}
        </span>

      </div>
    </div>
    <!-- Macuil: costo = crudo (barco del inventario) + gastos ($12/kg) + taras -->
    <CostoMacuil
      v-if="ganancia.macuil"
      :macuil="ganancia.macuil"
      :barco="barco"
      :edicion="edicionDespicados"
      @elegir-barco="$emit('elegir-barco')"
      @editar-despicados="$emit('editar-despicados')"
      @guardar-despicados="$emit('guardar-despicados', $event)"
      @cambiar-valor="$emit('cambiar-despicados', $event)"
      @cancelar-edicion="$emit('cancelar-despicados')"
    />
    <div v-if="!ganancia.macuil" class="ganancia-item">
      <span class="label">Costo medida:</span>
      <div class="costo-final-container">
        <span class="valor costo-medida">${{ formatearPrecio(ganancia.costoBase) }}</span>
        <button
          type="button"
          class="costo-fuente-badge costo-fuente-btn"
          :class="'costo-fuente-' + (ganancia.costoFuente || 'ninguno')"
          :title="`${ganancia.costoFuenteTexto} · tocar para cambiar el costo`"
          @click="$emit('editar-costo', 'limpio')"
        >{{ ganancia.costoFuente ? ganancia.costoFuenteTexto : 'Sin costo · agregar' }} ✏️</button>
      </div>
    </div>
    <div v-if="!ganancia.macuil" class="ganancia-item">
      <span class="label">Costo Final:</span>
      <div class="costo-final-container">
        <span v-if="ganancia.sinRendimiento" class="valor costo-final costo-pendiente" title="Falta capturar kilos en crudo (o rendimiento) para calcular el costo final">pendiente (sin rendimiento)</span>
        <span v-else class="valor costo-final">${{ formatearPrecio(ganancia.costoFinal) }}</span>
        <label class="toggle-costo-extra" :class="{ activo: costoExtraActivo }">
          <input
            type="checkbox"
            :checked="costoExtraActivo"
            @change="$emit('cambiar-costo-extra', $event.target.checked)"
          >
          + ${{ costoExtra }} costo extra
        </label>
      </div>
    </div>
    <div class="ganancia-item">
      <span class="label">Ganancia/kg:</span>
      <span v-if="ganancia.sinRendimiento" class="valor costo-pendiente">{{ ganancia.macuil ? 'pendiente (faltan kilos en crudo)' : 'pendiente' }}</span>
      <span v-else class="valor ganancia-unitaria"
            :class="{
              'ganancia-positiva': ganancia.gananciaUnitaria > 0,
              'ganancia-negativa': ganancia.gananciaUnitaria < 0
            }">
        ${{ formatearPrecio(ganancia.gananciaUnitaria) }}
      </span>
    </div>
    <div class="ganancia-item ganancia-total-item">
      <span class="label">Ganancia Total:</span>
      <span class="valor ganancia-total"
            :class="{
              'ganancia-positiva': ganancia.gananciaTotal > 0,
              'ganancia-negativa': ganancia.gananciaTotal < 0
            }">
        ${{ formatearPrecio(ganancia.gananciaTotal) }}
      </span>
    </div>
    <PrecioPorClienteLista
      v-if="ganancia.detallesPorCliente.length"
      :detalles="ganancia.detallesPorCliente"
      :grande="ancho"
      :editable="editable"
      :precio-promedio="ganancia.precioVenta"
      :ganancia-total="ganancia.gananciaTotal"
      :kilos-refri="ganancia.kilosRefri"
      @editar-precio="$emit('editar-precio', $event)"
      @alternar-exclusion="$emit('alternar-exclusion', $event)"
    />
    <p v-if="ganancia.kilosSinPrecio > 0" class="aviso-sin-precio aviso-kilos-sin-precio">
      ⚠️ {{ formatearNumero(ganancia.kilosSinPrecio) }} kg sin precio no entran en la ganancia:
      <template v-for="clienteSinPrecio in ganancia.clientesSinPrecio">
        <button
          v-if="editable"
          :key="'sp-' + clienteSinPrecio"
          type="button"
          v-color-cliente="clienteSinPrecio" class="btn-cliente-sin-precio rp-cliente"
          @click="$emit('editar-precio', { cliente: clienteSinPrecio, precioVenta: null, origen: null })"
        >✏️ {{ clienteSinPrecio }}</button>
        <span v-else :key="'sp-' + clienteSinPrecio" v-color-cliente="clienteSinPrecio" class="rp-cliente rp-etiqueta">{{ clienteSinPrecio }} </span>
      </template>
    </p>
    <p v-if="medidaAsignada" class="nota-medida-precio">
      🔗 Precio de la medida {{ medidaAsignada }}
      · <button type="button" class="btn-link-macuil" @click="$emit('abrir-asignacion')">cambiar</button>
      · <button type="button" class="btn-link-macuil" @click="$emit('guardar-medida-precio', null)">quitar</button>
    </p>
    <div v-if="asignacion && ganancia.precioVenta" class="asignar-medida-precio">
      <select v-model="valorAsignacion" class="asignar-medida-select" aria-label="Medida del precio">
        <option value="">Elegir medida…</option>
        <option v-for="op in opcionesMedida" :key="op.clave" :value="op.clave">{{ op.nombre }}</option>
      </select>
      <div class="asignar-medida-botones">
        <button type="button" class="macuil-btn macuil-btn-guardar" :disabled="asignacion.guardando || !asignacion.valor" @click="$emit('guardar-medida-precio', asignacion.valor)">Guardar</button>
        <button type="button" class="macuil-btn" :disabled="asignacion.guardando" @click="$emit('cancelar-asignacion')">Cancelar</button>
      </div>
    </div>
    <div v-if="ganancia.fechaPrecio" class="ganancia-fecha">
      <span class="fecha-precio">Precio del: {{ formatearFecha(ganancia.fechaPrecio) }}</span>
    </div>
  </div>
</div>
</template>

<script>
import { formatearNumero, formatearPrecio } from '@/utils/rendimientosCalculos';
import { formatearFecha } from '@/utils/formatters';
import { formatearPrecioVenta } from './formatoRendimientos';
import PrecioPorClienteLista from './PrecioPorClienteLista.vue';
import CostoMacuil from './CostoMacuil.vue';

// Tarjeta "Análisis de Ganancia" de una medida limpia. Solo presenta: el padre
// (Rendimientos.vue) calcula la ganancia, abre los editores y guarda.
export default {
  name: 'GananciaLimpioDetalle',
  components: { PrecioPorClienteLista, CostoMacuil },
  props: {
    ganancia: { type: Object, required: true },
    editable: { type: Boolean, default: false },
    // Vista nueva: usa todo el ancho en varias columnas y letra grande
    ancho: { type: Boolean, default: false },
    costoExtraActivo: { type: Boolean, default: false },
    costoExtra: { type: [Number, String], default: 0 },
    // Medida del catálogo de la que se toma el precio (o null)
    medidaAsignada: { type: String, default: null },
    // Formulario "asignar medida del precio" abierto para esta medida, o null
    asignacion: { type: Object, default: null },
    opcionesMedida: { type: Array, default: () => [] },
    // Macuil: barco ligado y edición de kg despicados
    barco: { type: Object, default: null },
    edicionDespicados: { type: Object, default: null }
  },
  computed: {
    valorAsignacion: {
      get() { return this.asignacion.valor; },
      set(valor) { this.$emit('cambiar-asignacion', valor); }
    }
  },
  methods: {
    formatearNumero,
    formatearPrecio,
    formatearFecha,
    formatearPrecioVenta
  }
};
</script>

<style scoped>
.aviso-conflicto p {
  margin: 0;
  flex: 1 1 220px;
  line-height: 1.35;
}
.aviso-conflicto button {
  border: 1px solid #c4923a;
  background: #fff;
  color: #6a4b12;
  border-radius: 6px;
  padding: 8px 12px;
  cursor: pointer;
}
@media (max-width: 640px) {
  .aviso-conflicto button {
    flex: 1 1 calc(50% - 8px);
  }
}
.input-group label {
  display: block;
  margin-bottom: 5px;
  color: #666;
}
.rendimiento-manual-group label {
  color: #2c3e50;
  font-weight: 600;
}
input {
  width: 100%;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
}
.resumen-tab-button.activo {
  background: #343a40;
  color: #fff;
  border-color: #343a40;
  box-shadow: 0 2px 6px rgba(52, 58, 64, 0.25);
}
.resultados p {
  margin: 8px 0;
  font-size: 1.1em;
}
.rendimiento span {
  font-size: 1.2em;
  font-weight: bold;
}
.mix-input label {
  font-size: 0.9em;
}
.ganancia-toggle-general.activo {
  color: #fff;
  border-color: #38a169;
}
.ganancia-toggle-general.activo .ganancia-toggle-pista {
  background: #38a169;
}
.ganancia-toggle-general.activo .ganancia-toggle-perilla {
  transform: translateX(14px);
}
.config-item label {
  font-weight: bold;
  color: #2c3e50;
  margin-bottom: 5px;
}
.config-item input {
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 16px;
}
.ocultar-control input[type="checkbox"] {
  width: auto;
  margin: 0;
}
.ocultar-control label {
  cursor: pointer;
  user-select: none;
}
.analizar-ganancia-control input[type="checkbox"] {
  width: auto;
  margin: 0;
}
.analizar-ganancia-control label {
  cursor: pointer;
  user-select: none;
}
.maquila-ganancia-control input[type="checkbox"] {
  width: auto;
  margin: 0;
}
.maquila-ganancia-control label {
  cursor: pointer;
  user-select: none;
}
.ganancia-info {
  margin-top: 15px;
  padding: 12px;
  background-color: #f8fafc;
  border: 1px solid #dfe7ef;
  border-radius: 10px;
}
.ganancia-header h4 {
  margin-top: 0;
  margin-bottom: 8px;
  color: #34495e;
  font-size: 1em;
}
.ganancia-detalles {
  display: grid;
  grid-template-columns: 1fr;
  gap: 5px;
}
.ganancia-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  padding: 6px 9px;
  background: #fff;
  border: 1px solid #edf1f5;
  border-radius: 8px;
}
.ganancia-item .label {
  font-weight: bold;
  color: #607080;
  font-size: 0.86em;
}
.ganancia-item .valor {
  font-weight: bold;
  font-size: 1em;
  color: #2c3e50;
  text-align: right;
}
.costo-medida {
  color: #2980b9;
}
.ganancia-positiva {
  color: #27ae60;
}
.ganancia-negativa {
  color: #e74c3c;
}
.ganancia-total-item {
  margin-top: 4px;
  border-color: #d8efe1;
  background: #f3fbf6;
}
.ganancia-fecha {
  margin-top: 4px;
  padding: 0 2px;
  font-size: 0.9em;
  color: #777;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.aviso-sin-precio {
  margin: 0;
  padding: 0;
}
.precio-venta-container {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  min-width: 0;
}
.precio-especifico-badge, .precio-general-badge, .precio-promedio-badge {
  font-size: 0.75em;
  padding: 2px 6px;
  border-radius: 8px;
  font-weight: bold;
  white-space: nowrap;
}
.precio-especifico-badge {
  background-color: #e8f5e8;
  color: #2d5a2d;
  border: 1px solid #a5d6a7;
}
.precio-promedio-badge {
  background-color: #fff3e0;
  color: #e65100;
  border: 1px solid #ffcc80;
}
.crudo-ganancia-header h4 {
  margin: 0;
  color: #2c3e50;
  font-size: 1.2em;
  font-weight: bold;
}
.checkbox-container input[type="checkbox"] {
  width: auto;
  margin: 0;
  cursor: pointer;
}
.maquila-ganancia-header h4 {
  margin-top: 0;
  margin-bottom: 10px;
  color: #2c5282;
  font-size: 1.1em;
}
.costo-final-container {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  min-width: 0;
}
@media (max-width: 768px) {
  .ganancia-detalles {
    grid-template-columns: 1fr;
    gap: 8px;
  }
  .precio-venta-container {
    align-items: flex-start;
  }
  .costo-final-container {
    align-items: flex-start;
  }
}
.resumen-tab-button.activo {
  color: #06101c;
  border-color: rgba(184, 244, 255, .7);
  background: linear-gradient(135deg, #b8f4ff, var(--rend-cyan));
  box-shadow: 0 0 22px rgba(56, 217, 255, .2);
}
.rendimiento-card input[type='checkbox'] {
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  margin: 0;
  accent-color: var(--card-accent);
  cursor: pointer;
}
.ocultar-control label,
.analizar-ganancia-control label,
.maquila-ganancia-control label {
  margin: 0;
  cursor: pointer;
}
.input-group label,
.rendimiento-manual-group label,
.mix-input label {
  margin-bottom: 4px;
  color: #607087;
  font-size: .68rem;
  font-weight: 800;
  letter-spacing: .04em;
  text-transform: uppercase;
}
.rendimiento-card input:not([type='checkbox']),
.modal-content input,
.modal-content textarea {
  min-height: 38px;
  padding: 7px 9px;
  color: #172033;
  border: 1px solid #d3deeb;
  border-radius: 9px;
  outline: none;
  background: rgba(255, 255, 255, .94);
  box-shadow: inset 0 1px 2px rgba(15, 23, 42, .04);
  font-weight: 700;
  transition: border-color .18s ease, box-shadow .18s ease;
}
.rendimiento-card input:not([type='checkbox']):focus,
.modal-content input:focus,
.modal-content textarea:focus {
  border-color: #22b8dc;
  box-shadow: 0 0 0 3px rgba(34, 184, 220, .13), 0 5px 14px rgba(15, 23, 42, .07);
}
.resultados > p {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin: 0 0 7px;
  padding: 8px 10px;
  color: #53647b;
  border: 1px solid #dce4ef;
  border-radius: 10px;
  background: rgba(241, 245, 249, .86);
  font-size: .76rem;
  font-weight: 750;
}
.resultados .rendimiento.rendimiento-cero-alerta span {
  color: #fff;
  text-shadow: 0 0 16px rgba(255, 228, 230, .65);
}
.rendimiento span {
  color: #fff;
  font-size: 1.45rem;
  font-weight: 950;
  letter-spacing: -.035em;
  text-shadow: 0 0 17px rgba(56, 217, 255, .55);
}
.ganancia-info,
.maquila-ganancia-info {
  margin-top: 9px;
  padding: 9px;
  border: 1px solid #dbe5ef;
  border-radius: 12px;
  background: rgba(247, 250, 252, .9);
}
.ganancia-header h4,
.maquila-ganancia-header h4 {
  margin: 0 0 7px;
  color: #26364b;
  font-size: .82rem;
  font-weight: 850;
}
.ganancia-detalles,
.maquila-ganancia-detalles {
  gap: 5px;
}
.ganancia-item {
  min-height: 34px;
  padding: 6px 8px;
  border-color: #e4ebf2;
  border-radius: 8px;
  background: #fff;
}
.ganancia-item .label {
  color: #6b7b90; font-size: .7rem;
}
.ganancia-item .valor {
  color: #243247; font-size: .82rem;
}
.ganancia-total-item {
  border-color: rgba(16, 185, 129, .28);
  background: linear-gradient(90deg, rgba(16, 185, 129, .08), rgba(255, 255, 255, .94));
}
.ganancia-total-item .ganancia-total {
  font-size: 1.08rem;
  font-weight: 950;
}
.ganancia-positiva {
  color: #059669 !important;
}
.ganancia-negativa {
  color: #e11d48 !important;
}
.crudo-ganancia-header h4 {
  padding: 6px 9px;
  color: #eafaff;
  border-radius: 9px;
  background: linear-gradient(135deg, #0b5f78, #07364d);
  font-size: .95rem;
}
.costo-fuente-badge {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: .72rem;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  vertical-align: middle;
  color: #36506b;
  background: #e6edf5;
}
.costo-fuente-manual {
  color: #7a4b00; background: #fff1d6;
}
.costo-fuente-catalogo {
  color: #1d5c3a; background: #e1f4e8;
}
.costo-fuente-embarque {
  color: #36506b; background: #e6edf5;
}
.costo-fuente-ninguno {
  color: #9b1c1c; background: #fde2e2;
}
.ganancia-info .detalles-clientes-limpio h5 {
  font-size: .85rem; margin-bottom: 6px;
}
.ganancia-info .detalles-clientes-limpio .leyenda-origen-precio {
  margin: 4px 0 0;
  font-size: .7rem;
  line-height: 1.4;
  color: #6c7a89;
}
.btn-cliente-sin-precio {
  margin: 4px 4px 0 0;
  padding: 3px 9px;
  border: 1px solid #f0b429;
  border-radius: 999px;
  background: #fff8e6;
  color: #7a4b00;
  font-size: .8rem;
  font-weight: 600;
  cursor: pointer;
}
.modal-editar-precio .editar-precio-opcion span,
.modal-editar-precio .inventario-crudo-barcos,
.modal-editar-precio .inventario-crudo-motivo,
.modal-editar-precio .editar-precio-nota {
  overflow-wrap: anywhere;
}
.modal-editar-precio .editar-precio-opcion span {
  display: flex; flex-direction: column; gap: 3px; min-width: 0;
}
.btn-link-macuil {
  padding: 0; border: 0; background: none; color: #1d4ed8; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer;
}
.macuil-btn {
  min-height: 36px; padding: 6px 12px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; color: #334155; font-weight: 800; cursor: pointer;
}
.macuil-btn-guardar {
  border-color: #15803d; background: #16a34a; color: #fff;
}
.macuil-btn:disabled {
  opacity: .6; cursor: wait;
}
.modal-content.modal-editar-precio input[type='radio'],
.modal-content.modal-editar-precio input[type='checkbox'] {
  flex: 0 0 18px;
  width: 18px;
  height: 18px;
  min-height: 0;
  margin: 2px 0 0;
  padding: 0;
  border: 0;
  box-shadow: none;
  background: none;
  accent-color: #38bdf8;
}
button.costo-fuente-btn {
  border: 1px solid transparent;
  cursor: pointer;
  font-family: inherit;
}
button.costo-fuente-btn:hover,
button.costo-fuente-btn:focus-visible {
  border-color: currentColor; outline: none;
}
.recordar-costo span {
  display: flex; flex-direction: column; gap: 3px;
}
.modal-content .recordar-costo input[type='checkbox'] {
  flex: 0 0 18px;
  width: 18px;
  height: 18px;
  min-height: 0;
  margin: 2px 0 0;
  padding: 0;
  border: 0;
  box-shadow: none;
  background: none;
  accent-color: #38bdf8;
}
.costo-pendiente {
  color: #b45309; font-size: .85rem; font-weight: 700; font-style: italic;
}
.asignar-medida-precio {
  display: flex; flex-direction: column; gap: 8px; margin-top: 10px; text-align: left;
}
.asignar-medida-precio label {
  color: #4a5a6a; font-size: .85rem; font-weight: 700;
}
.asignar-medida-select {
  width: 100%; min-height: 42px; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; color: #1f2a44; font-size: 1rem;
}
.asignar-medida-botones {
  display: flex; gap: 8px;
}
.nota-medida-precio {
  margin: 6px 0 0; color: #4a5a6a !important; font-size: .82rem !important; font-weight: 600;
}
.crudo-ganancia-total span {
  color: #4a5a6a; font-weight: 700;
}
.toggle-costo-extra {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  padding: 3px 9px;
  border: 1px solid #d8e0ea;
  border-radius: 999px;
  color: #6c7a89;
  font-size: .8rem;
  font-weight: 600;
  cursor: pointer;
  user-select: none;
}
.toggle-costo-extra.activo {
  color: #b45309; border-color: #f59e0b; background: #fff7e6;
}
.rendimiento-card .toggle-costo-extra input[type='checkbox'] {
  width: 16px;
  height: 16px;
  min-height: 0;
  margin: 0;
  padding: 0;
  accent-color: #f59e0b;
}
.aviso-kilos-sin-precio {
  margin: 8px 0 0;
  font-size: .82rem;
}
.resumen-dia-panel h4 {
  color: #c8d8eb;
}
.modal-content h3,
.config-item label {
  color: #f3f8ff;
}
.modal-content textarea,
.modal-content input {
  color: #e8eef9;
  border-color: rgba(148, 163, 184, .24);
  background: rgba(3, 8, 18, .55);
}
@media (max-width: 900px) {
  .header-actions button {
    flex: 1 1 105px; justify-content: center;
  }
}
@media (max-width: 768px) {
  .modal-editar-precio .modal-buttons button {
    flex: 1 1 0; min-height: 44px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .rendimientos-container,
  .rendimientos-container * {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}

/* Vista nueva (prop "ancho"): varias columnas y letra grande */
.gld-ancho .ganancia-header h4 { font-size: 1.3rem; }
.gld-ancho .ganancia-detalles { grid-template-columns: repeat(auto-fit, minmax(270px, 1fr)); gap: 10px 14px; }
.gld-ancho .ganancia-item { align-items: center; min-height: 52px; padding: 8px 14px; }
.gld-ancho .ganancia-item .label { font-size: 1.1rem; font-weight: 700; }
.gld-ancho .ganancia-item .valor { font-size: 1.45rem; }
.gld-ancho .ganancia-total-item .ganancia-total { font-size: 1.8rem; }
.gld-ancho .toggle-costo-extra { font-size: 1rem; }
.gld-ancho .costo-fuente-badge { font-size: .95rem; }
.gld-ancho .precio-promedio-badge, .gld-ancho .precio-especifico-badge { font-size: .9rem; }
.gld-ancho .detalles-clientes,
.gld-ancho .macuil-costo,
.gld-ancho .aviso-sin-precio,
.gld-ancho .nota-medida-precio,
.gld-ancho .asignar-medida-precio,
.gld-ancho .ganancia-fecha { grid-column: 1 / -1; }
.gld-ancho .aviso-sin-precio, .gld-ancho .nota-medida-precio, .gld-ancho .fecha-precio { font-size: 1.05rem; }
.gld-ancho .btn-cliente-sin-precio { font-size: 1rem; padding: 6px 12px; }
</style>
