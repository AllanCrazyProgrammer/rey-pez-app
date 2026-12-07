<template>
<div class="macuil-costo">
  <div class="macuil-costo-titulo">Costo del macuil</div>
  <div class="macuil-fila">
    <span class="macuil-fila-cuenta">
      Crudo: {{ formatearNumero(macuil.kilosCrudo) }} kg × ${{ formatearPrecioVenta(macuil.costoCrudoKg) }}
      <small v-if="!(macuil.kilosCrudo > 0)" class="macuil-aviso">escribe los kilos en crudo arriba</small>
    </span>
    <span class="macuil-fila-monto">{{ dineroConSigno(macuil.costoCrudo) }}</span>
  </div>
  <button
    type="button"
    class="btn-barco-costo"
    :class="{ elegido: barco, 'sin-ligar': !barco }"
    title="Elegir el crudo del inventario del que salió el macuil y su costo"
    @click="$emit('elegir-barco')"
  >🚢 {{ barco
    ? `Barco: ${barco.barco}${barco.producto ? ' · ' + barco.producto : ''}`
    : (macuil.costoCrudoKg > 0 ? 'Sin ligar a tu inventario · ligar barco y costo' : 'Sin costo de crudo · elegir barco y costo') }}</button>

  <div class="macuil-fila">
    <span class="macuil-fila-cuenta">
      Gastos: {{ formatearNumero(macuil.kilosDespicados) }} kg × ${{ formatearPrecioVenta(macuil.precioDespiqueKg) }}
    </span>
    <span class="macuil-fila-monto">{{ dineroConSigno(macuil.costoDespique) }}</span>
  </div>
  <div v-if="edicion" class="macuil-editar">
    <input
      ref="inputDespicados"
      :value="edicion.valor"
      type="number"
      min="0"
      step="0.1"
      inputmode="decimal"
      class="macuil-editar-input"
      placeholder="kg despicados"
      @input="$emit('cambiar-valor', $event.target.value)"
      @keydown.enter.prevent="$emit('guardar-despicados', edicion.valor)"
    >
    <button type="button" class="macuil-btn macuil-btn-guardar" :disabled="edicion.guardando" @click="$emit('guardar-despicados', edicion.valor)">Guardar</button>
    <button type="button" class="macuil-btn" :disabled="edicion.guardando" @click="$emit('cancelar-edicion')">Cancelar</button>
    <p v-if="edicion.error" class="macuil-aviso">{{ edicion.error }}</p>
  </div>
  <p v-else class="macuil-fuente">
    <template v-if="macuil.fuenteDespicados === 'manual'">
      ✋ Escrito a mano<template v-if="macuil.kilosPesadas !== null"> (pesadas del día: {{ formatearNumero(macuil.kilosPesadas) }} kg)</template>
    </template>
    <template v-else-if="macuil.fuenteDespicados === 'pesadas'">⚖️ De las pesadas de despique del día</template>
    <template v-else>⚠️ {{ macuil.errorPesadas || 'Sin pesadas de macuil' }}</template>
    · <button type="button" class="btn-link-macuil" @click="$emit('editar-despicados')">editar</button>
    <template v-if="macuil.fuenteDespicados === 'manual'">
      · <button type="button" class="btn-link-macuil" @click="$emit('guardar-despicados', null)">usar pesadas</button>
    </template>
  </p>

  <div class="macuil-fila">
    <span class="macuil-fila-cuenta">Taras: {{ formatearNumero(macuil.taras) }} × ${{ formatearPrecioVenta(macuil.cargoTara) }}</span>
    <span class="macuil-fila-monto">{{ dineroConSigno(macuil.costoTaras) }}</span>
  </div>
  <div class="macuil-fila macuil-fila-total">
    <span class="macuil-fila-cuenta">Costo total</span>
    <span class="macuil-fila-monto">{{ dineroConSigno(macuil.total) }}</span>
  </div>
  <div class="macuil-fila">
    <span class="macuil-fila-cuenta">÷ {{ formatearNumero(macuil.kilosVendidos) }} kg vendidos = costo por kg</span>
    <span class="macuil-fila-monto">${{ formatearPrecioConDecimales(macuil.costoKg) }}</span>
  </div>
</div>
</template>

<script>
import { formatearNumero, formatearPrecioConDecimales } from '@/utils/rendimientosCalculos';
import { formatearPrecioVenta, dineroConSigno } from './formatoRendimientos';

// Costo del macuil de una medida: crudo (barco del inventario) + gastos de
// despique + taras. Solo presenta; el padre calcula y guarda.
export default {
  name: 'CostoMacuil',
  props: {
    macuil: { type: Object, required: true },
    // Crudo del inventario ligado al costo ({ barco, producto }) o null
    barco: { type: Object, default: null },
    // Edición de los kg despicados ({ valor, guardando, error }) o null
    edicion: { type: Object, default: null }
  },
  watch: {
    // Al abrir la edición, enfoca y selecciona el campo
    edicion(nueva, vieja) {
      if (!nueva || vieja) return;
      this.$nextTick(() => {
        const el = this.$refs.inputDespicados;
        if (el && typeof el.focus === 'function') { el.focus(); if (el.select) el.select(); }
      });
    }
  },
  methods: {
    formatearNumero,
    formatearPrecioConDecimales,
    formatearPrecioVenta,
    dineroConSigno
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
input {
  width: 100%;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
}
.resultados p {
  margin: 8px 0;
  font-size: 1.1em;
}
.rendimiento span {
  font-size: 1.2em;
  font-weight: bold;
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
.analizar-ganancia-control input[type="checkbox"] {
  width: auto;
  margin: 0;
}
.maquila-ganancia-control input[type="checkbox"] {
  width: auto;
  margin: 0;
}
.checkbox-container input[type="checkbox"] {
  width: auto;
  margin: 0;
  cursor: pointer;
}
.rendimiento-card input[type='checkbox'] {
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  margin: 0;
  accent-color: var(--card-accent);
  cursor: pointer;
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
.modal-editar-precio .editar-precio-opcion span,
.modal-editar-precio .inventario-crudo-barcos,
.modal-editar-precio .inventario-crudo-motivo,
.modal-editar-precio .editar-precio-nota {
  overflow-wrap: anywhere;
}
.modal-editar-precio .editar-precio-opcion span {
  display: flex; flex-direction: column; gap: 3px; min-width: 0;
}
.modal-editar-precio .editar-precio-opcion small {
  color: #9fb3cc; line-height: 1.35;
}
.btn-barco-costo {
  display: block; width: 100%; margin-top: 6px; padding: 6px 10px; border: 1px dashed #5b8db8; border-radius: 8px; background: #f3f8fd; color: #1f4e79; font-size: .82rem; font-weight: 700; text-align: left; cursor: pointer;
}
.btn-barco-costo:hover {
  background: #e3effa;
}
.btn-barco-costo.elegido {
  border-style: solid; border-color: #2e7d32; background: #edf7ee; color: #1b5e20;
}
.btn-barco-costo.sin-ligar {
  border-color: #d97706; background: #fff7e6; color: #92400e;
}
.macuil-costo {
  margin: 6px 0 10px; padding: 10px 12px; border: 1px solid #f0c27a; border-radius: 12px; background: #fffaf0; color: #2c3e50;
}
.macuil-costo-titulo {
  margin-bottom: 6px; color: #b45309; font-size: .78rem; font-weight: 900; letter-spacing: .06em; text-transform: uppercase;
}
.macuil-fila {
  display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: baseline; padding: 3px 0; font-size: .9rem;
}
.macuil-fila-cuenta {
  min-width: 0; overflow-wrap: anywhere;
}
.macuil-fila-monto {
  font-weight: 700; text-align: right; white-space: nowrap;
}
.macuil-fila-total {
  margin-top: 4px; padding-top: 6px; border-top: 2px solid #1f2a44; font-weight: 800;
}
.resultados .macuil-costo .macuil-fuente {
  margin: 0 0 6px; padding: 0; border: 0; background: none; color: #64748b; font-size: .78rem; font-weight: 600; line-height: 1.35;
}
.resultados .macuil-costo .macuil-aviso {
  margin: 0; padding: 0; background: none;
}
.macuil-aviso {
  display: block; color: #b45309; font-size: .76rem; font-weight: 700;
}
.btn-link-macuil {
  padding: 0; border: 0; background: none; color: #1d4ed8; font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer;
}
.macuil-editar {
  display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin: 2px 0 8px;
}
.macuil-editar-input {
  flex: 1 1 90px; min-width: 0; padding: 6px 8px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 16px;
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
.btn-barco-costo.sin-ligar:hover {
  background: #ffedcc;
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
.recordar-costo span {
  display: flex; flex-direction: column; gap: 3px;
}
.recordar-costo small {
  color: #9fb3cc; line-height: 1.35;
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
.rendimiento-ganancia-ref small {
  display: block; color: #5b7088;
}
.crudo-ganancia-total span {
  color: #4a5a6a; font-weight: 700;
}
.rendimiento-card .toggle-costo-extra input[type='checkbox'] {
  width: 16px;
  height: 16px;
  min-height: 0;
  margin: 0;
  padding: 0;
  accent-color: #f59e0b;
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
</style>
