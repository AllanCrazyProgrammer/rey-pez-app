<template>
  <div class="gf" :class="['gf-' + estado, { 'gf-abierta': expandida && expandible, 'gf-oculta': oculta }]">
    <div
      class="gf-resumen"
      :class="{ 'gf-clicable': expandible }"
      :role="expandible ? 'button' : null"
      :tabindex="expandible ? 0 : null"
      :aria-expanded="expandible ? (expandida ? 'true' : 'false') : null"
      @click="expandible && $emit('alternar-detalle')"
      @keydown.enter.prevent="expandible && $emit('alternar-detalle')"
    >
      <div class="gf-cabecera">
        <span class="gf-nombre">
          <span class="gf-tipo" :class="'gf-tipo-' + tipo">{{ textoTipo }}</span>
          <span class="gf-nombre-texto">{{ nombre }}</span>
        </span>
        <span class="gf-controles">
          <label v-if="analizable" class="gf-switch" :title="analizar ? 'Dejar de analizar la ganancia' : 'Analizar la ganancia'" @click.stop>
            <input type="checkbox" :checked="analizar" @change="$emit('cambiar-analizar', $event.target.checked)">
            <span class="gf-pista"><span class="gf-perilla"></span></span>
            <span class="gf-sr">Analizar ganancia de {{ nombre }}</span>
          </label>
          <span v-if="expandible" class="gf-flecha" aria-hidden="true">{{ expandida ? '▾' : '▸' }}</span>
        </span>
      </div>

      <p v-if="motivo" class="gf-motivo" :class="{ 'gf-motivo-alerta': estado === 'pendiente' }">{{ motivo }}</p>
      <template v-else>
        <div class="gf-ganancia" :class="signo(ganancia)">{{ ganancia === null ? '—' : dineroConSigno(ganancia) }}</div>
        <div class="gf-cifras">
          <div v-if="kilos !== null" class="gf-cifra">
            <span class="gf-etq">Kilos</span>
            <strong>{{ formatearNumero(kilos) }} kg</strong>
          </div>
          <div v-if="precio !== null" class="gf-cifra">
            <span class="gf-etq">Precio</span>
            <strong>${{ formatearPrecioVenta(precio) }}</strong>
          </div>
          <div v-if="costo !== null" class="gf-cifra">
            <span class="gf-etq">Costo</span>
            <strong>${{ formatearPrecio(costo) }}</strong>
          </div>
          <div v-if="gananciaKg !== null" class="gf-cifra">
            <span class="gf-etq">Gan./kg</span>
            <strong :class="signo(gananciaKg)">${{ formatearPrecio(gananciaKg) }}</strong>
          </div>
        </div>
      </template>
    </div>

    <div v-if="expandida && expandible" class="gf-detalle">
      <slot name="detalle"></slot>
    </div>
  </div>
</template>

<script>
import { formatearNumero, formatearPrecio } from '@/utils/rendimientosCalculos';
import { formatearPrecioVenta, dineroConSigno } from './formatoRendimientos';

// Mosaico de la pestaña "Ganancia": nombre, ganancia grande y cifras clave, con
// un detalle desplegable (slot "detalle") que ocupa todo el ancho al abrirse.
export default {
  name: 'GananciaFila',
  props: {
    nombre: { type: String, default: '' },
    // 'limpio' | 'crudo' | 'maquila'
    tipo: { type: String, default: 'limpio' },
    // 'ok' | 'perdida' | 'pendiente' (falta algo) | 'sin-analizar'
    estado: { type: String, default: 'ok' },
    // Texto que reemplaza a las cifras cuando falta algo o no se analiza
    motivo: { type: String, default: '' },
    kilos: { type: Number, default: null },
    precio: { type: Number, default: null },
    costo: { type: Number, default: null },
    gananciaKg: { type: Number, default: null },
    ganancia: { type: Number, default: null },
    analizable: { type: Boolean, default: true },
    analizar: { type: Boolean, default: false },
    expandible: { type: Boolean, default: true },
    expandida: { type: Boolean, default: false },
    oculta: { type: Boolean, default: false }
  },
  computed: {
    textoTipo() {
      return { limpio: 'Limpio', crudo: 'Crudo', maquila: 'Maquila' }[this.tipo] || this.tipo;
    }
  },
  methods: {
    formatearNumero,
    formatearPrecio,
    formatearPrecioVenta,
    dineroConSigno,
    signo(valor) {
      if (valor === null || valor === undefined) return '';
      return valor > 0 ? 'gf-positivo' : (valor < 0 ? 'gf-negativo' : '');
    }
  }
};
</script>

<style scoped>
.gf {
  display: flex;
  flex-direction: column;
  background: #fff;
  border: 1px solid #dbe5ef;
  border-top: 5px solid #94a3b8;
  border-radius: 14px;
  color: #172033;
  overflow: hidden;
}
.gf-ok { border-top-color: #16a34a; }
.gf-perdida { border-top-color: #dc2626; }
.gf-pendiente { border-top-color: #f59e0b; }
.gf-sin-analizar { background: #f1f5f9; border-top-color: #cbd5e1; color: #64748b; }
.gf-oculta { opacity: .6; }
/* Abierto: el mosaico ocupa todo el renglón para que el detalle respire */
.gf-abierta { grid-column: 1 / -1; }
/* Abierto: las cifras ya salen en el detalle */
.gf-abierta .gf-cifras { display: none; }

.gf-resumen { display: flex; flex-direction: column; flex: 1; gap: 8px; padding: 12px 16px 14px; }
.gf-clicable { cursor: pointer; }
.gf-clicable:hover { background: #f8fafc; }
.gf-clicable:focus-visible { outline: 3px solid #3b82f6; outline-offset: -3px; }

.gf-cabecera { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.gf-nombre { display: flex; align-items: center; gap: 9px; min-width: 0; }
.gf-nombre-texto { font-size: 1.4rem; font-weight: 800; line-height: 1.2; overflow-wrap: anywhere; }
.gf-tipo {
  flex: none;
  padding: 2px 9px;
  border-radius: 999px;
  background: #e2e8f0;
  color: #475569;
  font-size: .72rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: .05em;
}
.gf-tipo-limpio { background: #dbeafe; color: #1d4ed8; }
.gf-tipo-crudo { background: #fce7f3; color: #be185d; }
.gf-tipo-maquila { background: #ede9fe; color: #6d28d9; }

.gf-controles { display: flex; align-items: center; gap: 10px; flex: none; }
.gf-flecha { color: #64748b; font-size: 1.1rem; }
.gf-switch { display: flex; cursor: pointer; }
.gf-switch input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.gf-pista { position: relative; width: 46px; height: 26px; border-radius: 999px; background: #cbd5e1; transition: background .15s; }
.gf-perilla { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: transform .15s; box-shadow: 0 1px 2px rgba(0, 0, 0, .25); }
.gf-switch input:checked + .gf-pista { background: #16a34a; }
.gf-switch input:checked + .gf-pista .gf-perilla { transform: translateX(20px); }
.gf-switch input:focus-visible + .gf-pista { outline: 3px solid #3b82f6; outline-offset: 2px; }
.gf-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

.gf-motivo { margin: 2px 0 4px; font-size: 1.2rem; font-weight: 700; color: #64748b; }
.gf-motivo-alerta { color: #b45309; }

.gf-ganancia { font-size: 2.3rem; font-weight: 900; line-height: 1.05; font-variant-numeric: tabular-nums; }
.gf-positivo { color: #15803d; }
.gf-negativo { color: #dc2626; }

.gf-cifras { margin-top: auto; display: grid; grid-template-columns: repeat(auto-fit, minmax(64px, 1fr)); gap: 6px 10px; padding-top: 8px; border-top: 1px solid #e2e8f0; }
.gf-cifra { display: flex; flex-direction: column; min-width: 0; }
.gf-etq { font-size: .72rem; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; color: #64748b; }
.gf-cifra strong { font-size: 1.25rem; white-space: nowrap; line-height: 1.2; font-variant-numeric: tabular-nums; }

.gf-detalle { padding: 6px 16px 16px; border-top: 1px solid #e2e8f0; background: #fbfdff; }
</style>
