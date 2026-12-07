<template>
<div class="sin-precio-venta">
  <p class="aviso-sin-precio">⚠️ No se encontró precio de venta para {{ medidaAsignada ? medidaAsignada + ' (asignada)' : 'esta medida' }}</p>
  <div v-if="asignacion" class="asignar-medida-precio">
    <label :for="'asignar-medida-' + medida">Tomar el precio de la medida:</label>
    <select :id="'asignar-medida-' + medida" v-model="valorAsignacion" class="asignar-medida-select">
      <option value="">Elegir medida…</option>
      <option v-for="op in opcionesMedida" :key="op.clave" :value="op.clave">{{ op.nombre }}</option>
    </select>
    <div class="asignar-medida-botones">
      <button type="button" class="macuil-btn macuil-btn-guardar" :disabled="asignacion.guardando || !asignacion.valor" @click="$emit('guardar-medida-precio', asignacion.valor)">Guardar</button>
      <button type="button" class="macuil-btn" :disabled="asignacion.guardando" @click="$emit('cancelar-asignacion')">Cancelar</button>
    </div>
    <p v-if="asignacion.error" class="macuil-aviso">{{ asignacion.error }}</p>
  </div>
  <div v-else class="asignar-medida-acciones">
    <button type="button" class="btn-asignar-medida" @click="$emit('abrir-asignacion')">🔗 {{ medidaAsignada ? 'Cambiar medida del precio' : 'Asignar medida para el precio' }}</button>
    <button v-if="medidaAsignada" type="button" class="btn-link-macuil" @click="$emit('guardar-medida-precio', null)">quitar</button>
  </div>
</div>
</template>

<script>
// Aviso cuando una medida analizada no tiene precio de venta, con el formulario
// para tomar el precio de otra medida del catálogo. Solo presenta.
export default {
  name: 'SinPrecioVenta',
  props: {
    medida: { type: String, required: true },
    medidaAsignada: { type: String, default: null },
    asignacion: { type: Object, default: null },
    opcionesMedida: { type: Array, default: () => [] }
  },
  computed: {
    valorAsignacion: {
      get() { return this.asignacion.valor; },
      set(valor) { this.$emit('cambiar-asignacion', valor); }
    }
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
.resultados p {
  margin: 8px 0;
  font-size: 1.1em;
}
.mix-input label {
  font-size: 0.9em;
}
.config-item label {
  font-weight: bold;
  color: #2c3e50;
  margin-bottom: 5px;
}
.ocultar-control label {
  cursor: pointer;
  user-select: none;
}
.analizar-ganancia-control label {
  cursor: pointer;
  user-select: none;
}
.maquila-ganancia-control label {
  cursor: pointer;
  user-select: none;
}
.sin-precio-venta {
  margin-top: 10px;
  padding: 10px;
  background-color: #fff3cd;
  border: 1px solid #ffeeba;
  border-radius: 5px;
  color: #856404;
  font-weight: bold;
  text-align: center;
}
.aviso-sin-precio {
  margin: 0;
  padding: 0;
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
.sin-precio-venta,
.sin-datos-crudo {
  border-color: rgba(245, 158, 11, .3);
  border-radius: 10px;
  background: rgba(254, 243, 199, .75);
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
.macuil-btn {
  min-height: 36px; padding: 6px 12px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; color: #334155; font-weight: 800; cursor: pointer;
}
.macuil-btn-guardar {
  border-color: #15803d; background: #16a34a; color: #fff;
}
.macuil-btn:disabled {
  opacity: .6; cursor: wait;
}
.asignar-medida-acciones {
  display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: center; margin-top: 10px;
}
.btn-asignar-medida {
  min-height: 40px; padding: 8px 14px; border: 1px solid #b7860b; border-radius: 10px; background: #fff; color: #7c5a05; font-size: .95rem; font-weight: 800; cursor: pointer;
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
.modal-content h3,
.config-item label {
  color: #f3f8ff;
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
