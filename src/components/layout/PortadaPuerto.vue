<template>
  <header class="rp-portada" :class="['rp-' + fondo, { 'rp-compacta': compacta }]">
    <slot name="paisaje" />
    <AmbienteTema />
    <div v-if="detalle" class="rp-detalle">{{ detalle }}</div>
    <h1 :aria-label="titulo" :style="clasico ? { maxWidth: ancho + 'px' } : null">
      <svg v-if="clasico && trazos" preserveAspectRatio="xMinYMid meet" aria-hidden="true" :viewBox="'0 0 ' + ancho / 4 + ' 24'">
        <defs>
          <linearGradient :id="id + '-oro'" x2="0" y2="1">
            <stop stop-color="#fffdec"/><stop offset=".39" stop-color="#fff6af"/>
            <stop offset=".4" stop-color="#ffdf53"/><stop offset=".70" stop-color="#ffbd27"/>
            <stop offset=".71" stop-color="#ff9d22"/><stop offset="1" stop-color="#ff7842"/>
          </linearGradient>
          <g :id="id">
            <path v-for="(trazo, i) in trazos" :key="i" :transform="'translate(' + trazo.x + ',0)'"
              :d="trazo.d" fill-rule="evenodd" />
          </g>
        </defs>
        <g transform="translate(4.5 5) skewX(-11)">
          <use :href="'#' + id" y="2" stroke="#070c26" stroke-width="2.3"/>
          <use :href="'#' + id" stroke="#070c26" stroke-width="2.1"/>
          <use :href="'#' + id" y="1.3" fill="#bf3545"/>
          <use :href="'#' + id" :fill="'url(#' + id + '-oro)'" stroke="#fff7b2" stroke-width=".15"/>
        </g>
      </svg>
      <template v-else>{{ titulo }}</template>
    </h1>
    <div v-if="$slots.default" class="rp-portada-acciones"><slot /></div>
  </header>
</template>

<script>
import AmbienteTema from './AmbienteTema.vue';
import { useTemaStore } from '@/stores/tema';

// Letras de la marquesina de embarques, en una cuadrícula de 11 × 14.
const letras = {
  A: 'M0 2h1V1h1V0h7v1h1v1h1v12H7v-4H4v4H0Z M4 3v4h3V3Z',
  B: 'M0 0h9v1h1v1h1v4h-1v2h1v4h-1v1h-1v1H0Z M4 3v2h3V3Z M4 8v3h3V8Z',
  C: 'M0 2h1V1h1V0h9v3H4v8h7v3H2v-1H1v-1H0Z',
  D: 'M0 0h9v1h1v1h1v10h-1v1H9v1H0Z M4 3v8h3V3Z',
  E: 'M0 0h10v3H4v2h5v3H4v3h6v3H0Z',
  F: 'M0 0h10v3H4v3h5v3H4v5H0Z',
  G: 'M0 2h1V1h1V0h9v3H4v8h3V8H5V5h6v9H2v-1H1v-1H0Z',
  H: 'M0 0h4v5h3V0h4v14H7V8H4v6H0Z',
  I: 'M0 0h5v14H0Z',
  J: 'M0 8h4v3h3V0h4v12h-1v1H9v1H2v-1H1v-1H0Z',
  L: 'M0 0h4v11h6v3H0Z',
  M: 'M0 0h4v2h1v2h1V2h1V0h4v14H8V6H7v3H4V6H3v8H0Z',
  N: 'M0 0h4v2h1v2h1v2h1V0h4v14H7v-2H6v-2H5V8H4v6H0Z',
  O: 'M0 2h1V1h1V0h7v1h1v1h1v10h-1v1H9v1H2v-1H1v-1H0Z M4 3v8h3V3Z',
  P: 'M0 0h9v1h1v1h1v6h-1v1H9v1H4v4H0Z M4 3v4h3V3Z',
  Q: 'M0 2h1V1h1V0h7v1h1v1h1v9h-1v1h1v2H7v-1H2v-1H1v-1H0Z M4 3v7h2V8h1V3Z',
  R: 'M0 0h9v1h1v1h1v6H9v2h1v2h1v2H7v-2H6v-2H5V9H4v5H0Z M4 3v3h3V3Z',
  S: 'M0 2h1V1h1V0h9v3H4v2h5v1h1v1h1v5h-1v1H9v1H0v-3h7V8H2V7H1V6H0Z',
  T: 'M0 0h11v3H7v11H4V3H0Z',
  U: 'M0 0h4v11h3V0h4v12h-1v1H9v1H2v-1H1v-1H0Z',
  V: 'M0 0h4v8h1v2h1V8h1V0h4v8h-1v2H9v2H8v2H3v-2H2v-2H1V8H0Z',
  X: 'M0 0h4v2h1v2h1V2h1V0h4v4h-1v2H9v2h1v2h1v4H7v-2H6v-2H5v2H4v2H0v-4h1V8h1V6H1V4H0Z',
  Y: 'M0 0h4v4h1v2h1V4h1V0h4v5h-1v2H9v1H8v1H7v5H4V9H3V8H2V7H1V5H0Z',
  Z: 'M0 0h11v4h-1v1H9v1H8v1H7v1H6v1H5v2h6v3H0v-4h1V9h1V8h1V7h1V6h1V5h1V3H0Z'
};
export default {
  name: 'PortadaPuerto',
  components: { AmbienteTema },
  props: {
    titulo: { type: String, required: true },
    detalle: String,
    fondo: { type: String, default: 'mar' },
    compacta: Boolean
  },
  computed: {
    clasico() { return useTemaStore().esPredeterminado; },
    id() { return 'letras-' + this._uid; },
    trazos() {
      const trazos = [];
      let x = 0;
      for (const letra of this.titulo.toUpperCase().normalize('NFD')) {
        if (letra === ' ') { x += 5; continue; }
        if (letra === '\u0301') { trazos.push({ x: x - 11, d: 'M4 -1v-1h1v-1h1v-1h5v1h-1v1H9v1Z' }); continue; }
        if (!letras[letra]) return null;
        trazos.push({ x, d: letras[letra] });
        x += letra === 'I' ? 6 : 'EFL'.includes(letra) ? 11 : 12;
      }
      return trazos;
    },
    ancho() { return this.trazos?.length ? (this.trazos[this.trazos.length - 1].x + 18) * 4 : 640; }
  }
};
</script>

<style scoped>
.rp-portada {
  position: relative;
  isolation: isolate;
  --escena: url('~@/assets/embarques/puerto.webp');
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  gap: 8px;
  min-height: clamp(200px, 20vw, 270px);
  padding: 22px 4%;
  border: 1px solid #526597;
  border-radius: 12px;
  background: linear-gradient(90deg, #0b123b 17%, #0b123ba8 33%, transparent 62%),
    var(--escena) right 48% / 84% auto no-repeat, #0b123b;
  box-shadow: inset 0 2px #ffffff20, 0 4px #050819;
}
.rp-almacen { --escena: url('~@/assets/puerto/almacen.webp'); background-position: center, right 63%; }
.rp-sacadas { --escena: url('~@/assets/puerto/sacadas.webp'); background-position: center, right 55%; }
.rp-compacta { min-height: clamp(135px, 12vw, 165px); padding-block: 16px; }
@media (min-width: 961px) {
  .rp-compacta {
    background-size: auto, 69% auto;
    background-image: linear-gradient(90deg, #0b123b 32%, #0b123ba8 44%, transparent 64%), var(--escena);
  }
}
.rp-portada h1 {
  margin: -6px 0 2px -.4%;
  width: 53%;
  font: italic 950 clamp(1.55rem, 4vw, 3.6rem)/1.1 system-ui, sans-serif;
  text-align: left;
  color: #ffdc65;
  text-transform: uppercase;
  text-shadow: 0 4px #8f222e, 0 6px #0b1024;
}
.rp-portada h1 svg { width: 100%; max-height: 100px; display: block; }
.rp-compacta h1 svg { max-height: 76px; }
.rp-compacta h1 { width: 40%; }
.rp-detalle {
  background: #08102de8;
  color: #71f8dd;
  padding: 5px 10px;
  border: 1px solid #52ceb5a3;
  border-radius: 5px;
  font: .94rem/1.2 'Share Tech Mono', monospace;
  letter-spacing: .06em;
  text-transform: uppercase;
}
.rp-portada-acciones { display: flex; flex-wrap: wrap; gap: 10px; }
@media (max-width: 960px) {
  .rp-portada { background-size: auto, cover; background-position: center, 70% 54%; }
  .rp-portada h1 { width: 59%; }
}
@media (max-width: 600px) {
  .rp-portada { padding: 16px 4%; min-height: 176px; background-position: center, 77% 50%; }
  .rp-compacta { min-height: 124px; }
  .rp-detalle { font-size: .78rem; }
  .rp-portada h1 { width: 75%; }
  .rp-compacta h1 { width: 69%; }
}
@media print {
  .rp-portada { min-height: 0; background: none; border: none; box-shadow: none; }
  .rp-portada-acciones { display: none; }
}
</style>
