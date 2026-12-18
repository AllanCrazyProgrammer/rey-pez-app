<template>
  <section class="acomodo" role="status" aria-label="Resultado de acomodar según sacadas">
    <header class="acomodo-cabecera">
      <div>
        <h3>Acomodado según sacadas · sin guardar</h3>
        <p>
          {{ llenadas === 1 ? 'Se llenó 1 medida (marcada en azul).' : `Se llenaron ${llenadas} medidas (marcadas en azul).` }}
          Revisa y ajusta; nada de esto se guarda hasta que pulses Guardar.
        </p>
      </div>
      <div class="acomodo-acciones">
        <button type="button" class="acomodo-btn" @click="$emit('deshacer')">Deshacer</button>
        <button type="button" class="acomodo-btn acomodo-btn-guardar" @click="$emit('guardar')">Guardar</button>
      </div>
    </header>

    <p v-if="!hayAvisos" class="acomodo-ok">Todo cuadró: no hay avisos.</p>

    <div v-if="avisos.dudas.length" class="acomodo-grupo">
      <h4>Dudas</h4>
      <ul>
        <li v-for="(duda, i) in avisos.dudas" :key="'duda-' + i">{{ duda }}</li>
      </ul>
    </div>
    <div v-if="avisos.sinRespaldo.length" class="acomodo-grupo">
      <h4>Embarcadas sin salida que las respalde</h4>
      <ul>
        <li v-for="item in avisos.sinRespaldo" :key="'sin-' + item.medida">
          <strong>{{ item.medida }}</strong>: {{ formatearKg(item.embarcado) }} kg embarcados,
          {{ item.kilos > 0 ? `se dejó en ${formatearKg(item.kilos)} kg en crudo` : 'quedó en 0 kg en crudo' }}
        </li>
      </ul>
    </div>
    <div v-if="avisos.salidasSinMedida.length" class="acomodo-grupo">
      <h4>Salidas que no están en el embarque</h4>
      <ul>
        <li v-for="item in avisos.salidasSinMedida" :key="'sal-' + item.medida">
          <strong>{{ item.medida }}</strong>: {{ formatearKg(item.kilos) }} kg
        </li>
      </ul>
    </div>
    <div v-if="avisos.cambiosGrandes.length" class="acomodo-grupo">
      <h4>Cambiaron mucho contra lo guardado</h4>
      <ul>
        <li v-for="item in avisos.cambiosGrandes" :key="'cam-' + item.medida">
          <strong>{{ item.medida }}</strong>: {{ formatearKg(item.antes) }} → {{ formatearKg(item.despues) }} kg
        </li>
      </ul>
    </div>
  </section>
</template>

<script>
import { formatearKg } from '@/utils/rendimientosCalculos';

// Resumen del botón "Acomodar según sacadas del día". Solo presenta: el padre
// (Rendimientos.vue) calcula, guarda o deshace.
export default {
  name: 'AvisosAcomodo',
  props: {
    // { dudas, sinRespaldo, salidasSinMedida, cambiosGrandes } de acomodarRendimientos
    avisos: { type: Object, required: true },
    llenadas: { type: Number, default: 0 }
  },
  computed: {
    hayAvisos() {
      return Object.values(this.avisos).some(grupo => grupo.length > 0);
    }
  },
  methods: { formatearKg }
};
</script>

<style scoped>
.acomodo {
  margin: 12px 0;
  padding: 14px 16px;
  border: 2px solid #2563eb;
  border-radius: 14px;
  background: #eff6ff;
  color: #172033;
}
.acomodo-cabecera { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 10px 16px; }
.acomodo-cabecera > div:first-child { flex: 1 1 260px; }
.acomodo h3 { margin: 0; color: #1e3a8a; font-size: 1.15rem; font-weight: 800; }
.acomodo h4 { margin: 0 0 4px; color: #1e3a8a; font-size: 1rem; font-weight: 800; }
.acomodo p { margin: 4px 0 0; color: #334155; font-size: 1rem; line-height: 1.35; }
.acomodo-grupo { margin-top: 12px; }
.acomodo ul { margin: 0; padding-left: 20px; }
.acomodo li { margin: 3px 0; color: #172033; font-size: 1rem; line-height: 1.35; }
.acomodo-acciones { display: flex; gap: 8px; }
.acomodo-btn {
  min-height: 42px;
  padding: 8px 18px;
  border: 1px solid #1d4ed8;
  border-radius: 10px;
  background: #fff;
  color: #1d4ed8;
  font-size: 1rem;
  font-weight: 800;
  cursor: pointer;
}
.acomodo-btn-guardar { background: #1d4ed8; color: #fff; }
@media (max-width: 640px) {
  .acomodo-acciones { flex: 1 1 100%; }
  .acomodo-btn { flex: 1; }
}
</style>
