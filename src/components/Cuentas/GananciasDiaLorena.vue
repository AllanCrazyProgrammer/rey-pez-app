<template>
  <section class="ganancias-dia-lorena" aria-live="polite">
    <div class="ganancias-dia-encabezado">
      <h2>Ganancias del día</h2>
      <button type="button" class="ganancias-recargar" :disabled="cargando" @click="cargar">
        {{ cargando ? 'Cargando…' : '↻ Actualizar' }}
      </button>
    </div>
    <p class="ganancias-ayuda">
      De lo que se le vendió a Lorena, con el análisis de ganancia de Rendimientos del embarque.
    </p>

    <p v-if="error" class="ganancias-aviso error">{{ error }}</p>
    <p v-else-if="cargando && !datos" class="ganancias-aviso">Cargando ganancias…</p>
    <template v-else-if="datos">
      <p v-if="!datos.embarques.length" class="ganancias-aviso">No hay embarque con producto de Lorena este día.</p>
      <template v-else>
        <p v-if="datos.sinResumen" class="ganancias-aviso">
          El embarque todavía no tiene el análisis de ganancia guardado: ábrelo en Rendimientos una vez y vuelve aquí.
        </p>
        <div v-if="datos.filas.length" class="ganancias-tabla-wrap">
          <table class="ganancias-tabla">
            <thead>
              <tr><th>Medida</th><th>Kilos</th><th>Precio</th><th title="Costo por kilo">Costo</th><th>Ganancia</th></tr>
            </thead>
            <tbody>
              <tr v-for="fila in datos.filas" :key="fila.tipo + fila.medida + fila.precio + fila.costoKg" :class="{ negativa: fila.ganancia < 0 }">
                <td>
                  {{ fila.medida }}
                  <small v-if="fila.tipo !== 'limpio'" class="ganancias-tipo">{{ fila.tipo === 'crudo' ? 'crudo' : 'macuil' }}</small>
                  <small v-if="fila.sinCosto" class="ganancias-tipo sin-costo">sin costo</small>
                </td>
                <td>{{ kg(fila.kilos) }}</td>
                <td>${{ precio(fila.precio) }}</td>
                <td>${{ precio(fila.costoKg) }}</td>
                <td class="ganancia">{{ dinero(fila.ganancia) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                <td>{{ kg(datos.kilos) }}</td>
                <td colspan="2"></td>
                <td class="ganancia">{{ dinero(datos.total) }}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p v-if="datos.filas.length" class="ganancias-venta">Venta {{ dinero(datos.venta) }} · ganancia {{ dinero(datos.total) }}</p>
        <p v-if="datos.sinAnalisis.length && !datos.sinResumen" class="ganancias-aviso">
          Sin análisis de ganancia en Rendimientos: {{ datos.sinAnalisis.join(', ') }}. Prende "Analizar ganancia" en esas medidas para que cuenten.
        </p>
        <p class="ganancias-links">
          <router-link v-for="(e, i) in datos.embarques" :key="e.id" :to="`/embarques/${e.id}/rendimientos`">
            Abrir Rendimientos{{ datos.embarques.length > 1 ? ` (${i + 1})` : '' }}
          </router-link>
        </p>
      </template>
    </template>
  </section>
</template>

<script>
import { cargarGananciasLorenaDelDia } from '@/services/gananciasCuentaService';

export default {
  name: 'GananciasDiaLorena',
  props: {
    fecha: { type: String, required: true }
  },
  data() {
    return { cargando: false, error: '', datos: null };
  },
  watch: {
    fecha: { immediate: true, handler: 'cargar' }
  },
  methods: {
    kg(valor) {
      return (Number(valor) || 0).toLocaleString('en-US', { maximumFractionDigits: 1 });
    },
    precio(valor) {
      return (Number(valor) || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
    },
    dinero(valor) {
      const n = Math.round(Number(valor) || 0);
      return `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US')}`;
    },
    async cargar() {
      this.ticketCarga = (this.ticketCarga || 0) + 1;
      const ticket = this.ticketCarga;
      this.cargando = true;
      this.error = '';
      try {
        const datos = await cargarGananciasLorenaDelDia(this.fecha);
        if (ticket !== this.ticketCarga) return;
        this.datos = datos;
      } catch (error) {
        if (ticket !== this.ticketCarga) return;
        console.error('[GananciasDiaLorena] No se pudieron leer las ganancias:', error);
        this.error = 'No se pudieron leer las ganancias del día.' + (navigator.onLine ? '' : ' Sin internet.');
      } finally {
        if (ticket === this.ticketCarga) this.cargando = false;
      }
    }
  }
};
</script>

<style scoped>
.ganancias-dia-lorena { margin: 0 0 24px; padding: 16px; border: 1px solid var(--cuenta-acento, #a41021); border-radius: 10px; background: #fff; color: #202b3c; text-align: left; }
.ganancias-dia-encabezado { display: flex; gap: 10px; align-items: center; justify-content: space-between; }
.ganancias-dia-encabezado h2 { margin: 0; }
.ganancias-recargar { min-height: 36px; padding: 6px 12px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; color: #334155; font-weight: 700; cursor: pointer; }
.ganancias-ayuda { margin: 6px 0 12px; color: #64748b; font-size: .85rem; }
.ganancias-aviso { margin: 10px 0; padding: 10px 12px; border-radius: 8px; background: #fff7e6; color: #92400e; font-size: .9rem; }
.ganancias-aviso.error { background: #fef2f2; color: #b91c1c; }
.ganancias-tabla-wrap { overflow-x: auto; }
.ganancias-tabla { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.ganancias-tabla th { padding: 10px 8px; background: var(--cuenta-acento, #a41021); color: #fff; font-size: .85rem; text-align: right; white-space: nowrap; }
.ganancias-tabla td { padding: 9px 8px; border-bottom: 1px solid #e2e8f0; text-align: right; white-space: nowrap; }
.ganancias-tabla th:first-child, .ganancias-tabla td:first-child { text-align: left; white-space: normal; }
.ganancias-tabla td.ganancia { color: #15803d; font-weight: 800; }
.ganancias-tabla tr.negativa td.ganancia { color: #b91c1c; }
.ganancias-tabla tfoot td { background: var(--cuenta-oscuro, #831122); color: #fff; font-weight: 800; }
.ganancias-tabla tfoot td.ganancia { color: #fff; }
.ganancias-tipo { display: inline-block; margin-left: 4px; padding: 0 6px; border-radius: 999px; background: #e0f2fe; color: #0369a1; font-size: .7rem; font-weight: 800; }
.ganancias-tipo.sin-costo { background: #fee2e2; color: #b91c1c; }
.ganancias-venta { margin: 10px 0 0; color: #334155; font-weight: 700; text-align: right; }
.ganancias-links { display: flex; flex-wrap: wrap; gap: 12px; margin: 12px 0 0; font-size: .9rem; font-weight: 700; }
@media (max-width: 600px) {
  .ganancias-dia-lorena { padding: 10px; }
  .ganancias-tabla th, .ganancias-tabla td { padding: 8px 3px; font-size: .76rem; }
  .ganancias-tabla th:first-child, .ganancias-tabla td:first-child { padding-left: 6px; }
  .ganancias-dia-encabezado h2 { font-size: 1.25rem; }
}
</style>
