<template>
  <svg v-if="pulso" :key="pulso.id" aria-hidden="true" focusable="false"
    class="pulso-tema" :class="'pulso-' + pulso.tema" viewBox="-60 -46 120 92"
    :style="{ left: pulso.x + 'px', top: pulso.y + 'px' }" @animationend.self="limpiar">
    <g v-if="pulso.tema === 'default'" fill="none" stroke-linecap="round">
      <ellipse class="onda" rx="41" ry="27" stroke="#71ffec" stroke-width="2"/>
      <ellipse class="onda interior" rx="31" ry="19" stroke="white" stroke-width="1.5"/>
      <path class="gotas" stroke="#ffdd69" stroke-width="4" d="M-15-19v-5M25-15l3-5M4-24v-5"/>
    </g>
    <g v-else-if="pulso.tema === 'manga'">
      <g class="tinta" fill="#15100f" stroke="#fff7dc" stroke-width="1.1">
        <path d="M-55 26-22 5-30 5 11-9-6-8 52-29 23-12 34-14-16 10-8 10Z"/>
        <path d="M-31 22 14 3 1 12ZM-37 5-18-9-22-3ZM12-16 35-29 23-19Z"/>
        <path fill="#eb4929" stroke="none" d="M-40 19 5-4-11 1 42-21 17-7 24-9Z"/>
      </g>
      <g class="salpicar" fill="#190f0f" stroke="#fff3d9" stroke-width=".7">
        <circle cx="-31" cy="-10" r="2.5"/><circle cx="36" cy="4" r="2.4"/>
        <circle cx="-14" cy="-9" r="1.5"/><circle cx="24" cy="12" r="1.4"/>
        <circle cx="16" cy="17" r="2.1"/><circle cx="-39" cy="-5" r="1.4"/>
      </g>
    </g>
    <g v-else-if="pulso.tema === 'minimalista'" class="anillo" fill="none">
      <circle r="18" stroke="white" stroke-width="4"/>
      <circle r="18" stroke="#121212" stroke-width="2"/>
    </g>
    <g v-else fill="none" stroke-linejoin="round">
      <path class="prisma" d="M0-29 36 0 0 29-36 0Z" stroke="#ff8adf" stroke-width="2.5"/>
      <path class="prisma segundo" d="M0-23 29 0 0 23-29 0Z" stroke="#64fff5" stroke-width="2"/>
      <path class="estrellas" fill="#fff6b3" d="M-32-27l2 9 7 2-7 2-2 9-2-9-7-2 7-2ZM33 5l2 11 9 2-9 2-2 11-2-11-9-2 9-2Z"/>
    </g>
  </svg>
</template>

<script>
import { useTemaStore } from '@/stores/tema';

// Escuchar la activación, no pointerdown: desplazar una lista en el teléfono
// no deja rastros. Las pulsaciones de teclado nacen en el centro del control.
const CONTROLES = 'button, a[href], summary, [role="button"], [role="tab"], input[type="submit"], input[type="button"]';
const EXCLUIDOS = 'dialog, [inert], :disabled, [aria-disabled="true"], [data-sin-efectos]';

export default {
  name: 'EfectoPulsacion',
  data: () => ({ pulso: null }),
  mounted() {
    this._secuencia = 0;
    document.addEventListener('click', this.activar, true);
  },
  beforeDestroy() {
    document.removeEventListener('click', this.activar, true);
    clearTimeout(this._fin);
  },
  methods: {
    activar(evento) {
      if (!evento.isTrusted || evento.button !== 0) return;
      const control = evento.target.closest?.(CONTROLES);
      if (!control || control.closest(EXCLUIDOS)) return;
      let { clientX: x, clientY: y } = evento;
      if (!evento.detail) {
        const caja = control.getBoundingClientRect();
        x = caja.left + caja.width / 2;
        y = caja.top + caja.height / 2;
      }
      this.pulso = { x, y, tema: useTemaStore().actual, id: ++this._secuencia };
      // Solo un efecto a la vez. El respaldo cubre animaciones canceladas.
      clearTimeout(this._fin);
      this._fin = setTimeout(this.limpiar, 650);
    },
    limpiar() {
      clearTimeout(this._fin);
      this.pulso = null;
    }
  }
};
</script>

<style scoped>
.pulso-tema {
  position: fixed; z-index: 2147483646; pointer-events: none; user-select: none;
  width: 112px; height: 86px; margin: -43px 0 0 -56px;
  filter: drop-shadow(0 1px 2px #080f307a);
  animation: disipar .48s ease-out both;
}
/* El viewBox está centrado en (0, 0), también al rotar o expandir las formas. */
.pulso-tema * { pointer-events: none; transform-origin: 0 0; }
@keyframes disipar { 0%, 36% { opacity: .95; } 100% { opacity: 0; } }
.onda { animation: expandir .46s ease-out both; }
.interior { animation-delay: .065s; }
.gotas { animation: saltar .44s ease-out both; }
@keyframes expandir { from { transform: scale(.1); } }
@keyframes saltar {
  0% { transform: translateY(14px) scale(.3); }
  62% { transform: translateY(-6px); }
  100% { transform: translateY(18px) scaleX(1.6); }
}
.pulso-manga { animation-duration: .34s; }
.pulso-minimalista { animation-duration: .24s; filter: none; }
.anillo { animation: expandir .24s ease-out both; }
.tinta { animation: pincelada .3s steps(5) both; }
.salpicar { animation: expandir .28s ease-out both; }
@keyframes pincelada {
  0% { transform: translate(-18px, 10px) scale(.25); }
  38% { transform: translate(0, 0) scale(1.02); }
  100% { transform: translate(10px, -6px) scale(.95, .6); }
}
.prisma { animation: girar .46s cubic-bezier(.13,.72,.32,1) both; }
.segundo { animation-direction: reverse; animation-timing-function: ease-in; }
.estrellas { animation: expandir .37s ease-out both; }
@keyframes girar {
  0% { transform: scale(.22) rotate(-48deg); }
  100% { transform: scale(1.14) rotate(21deg); }
}
@media print, (prefers-reduced-motion: reduce) { .pulso-tema { display: none; } }
</style>
