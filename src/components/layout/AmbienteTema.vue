<template>
  <span v-if="activo" class="ambiente-tema" :class="'ambiente-' + estilo" aria-hidden="true">
    <!-- El barrido pasa por tres ecos, como en la pantalla de un sonar. -->
    <span v-if="estilo === 'default'" class="sonar">
      <svg viewBox="0 0 108 108" fill="none" stroke="currentColor">
        <circle cx="54" cy="54" r="52" stroke-dasharray="1 5.8" stroke-width="3"/>
        <circle cx="54" cy="54" r="47"/>
        <circle cx="54" cy="54" r="31" opacity=".75"/>
        <circle cx="54" cy="54" r="15" opacity=".75"/>
        <path d="M7 54H101M54 7V101" opacity=".7"/>
        <g stroke="#062c49" fill="#ffef85">
          <circle class="eco" cx="73" cy="32" r="3.1"/>
          <circle class="eco" cx="45" cy="68" r="2.8"/>
          <circle class="eco" cx="29" cy="40" r="2.5"/>
        </g>
      </svg>
    </span>

    <span v-else-if="estilo === 'minimalista'" class="subrayado"></span>
    <template v-else-if="estilo === 'manga'">
      <svg class="trazos" viewBox="0 0 640 180" preserveAspectRatio="none">
        <path fill="#0e0a09" d="M441 0H582L393 34 551 2 402 13ZM640 3 501 48 640 12ZM640 22 536 41 640 27ZM640 143 494 116 640 135ZM640 180H486L381 134 543 178 466 149 621 179 539 144 640 170ZM0 180H170L334 143 128 178 202 157 0 173ZM0 0H127L293 34 116 4 151 17 0 4Z"/>
        <path fill="#fff5df" d="M640 0H585L426 36 603 2 507 30ZM640 9 497 52 640 13ZM640 35 563 51 640 37ZM640 148 487 114 640 145ZM640 180H615L476 130 628 178 530 136 640 174ZM0 158 199 139 0 164ZM0 180H57L247 126 19 179 127 150ZM0 0H61L223 37 53 3 128 23ZM0 9 161 45 0 12Z"/>
        <path fill="#ef4228" d="M640 180H569L453 137 587 176 527 154ZM0 0H93L259 37 98 7 131 18Z"/>
      </svg>
      <span class="bandada">
        <svg v-for="i in 4" :key="i" viewBox="0 0 52 27" class="ave">
          <path d="M19 18 26 13 32 12 37 14 31 15 25 19 17 22Z"/>
          <g class="alas">
            <path d="M27 16 18 6 3 3 8 6 0 5 7 8 3 8 16 11 23 17Z"/>
            <path d="M25 15 31 6 40 3 51 1 46 4 51 4 44 7 48 7 33 10 28 16Z"/>
          </g>
        </svg>
      </span>
      <i v-for="i in 5" :key="'brasa' + i" class="brasa"></i>
    </template>

    <template v-else-if="estilo === 'vaporwave'">
      <svg class="rejilla" viewBox="0 0 600 48" preserveAspectRatio="none" fill="none" stroke-width=".85">
        <path stroke="#8effff" d="M300 0 0 21M300 0 0 38M300 0 52 48M300 0 140 48M300 0 208 48M300 0 258 48M300 0V48M300 0 342 48M300 0 392 48M300 0 460 48M300 0 548 48M300 0 600 38M300 0 600 21"/>
        <path class="horizonte" stroke="#ffabea" d="M0 2H600M0 3H600M0 4.5H600M0 6.75H600M0 10.125H600M0 15.188H600M0 22.78H600M0 34.17H600"/>
      </svg>
      <i class="fugaz"></i>
      <i v-for="i in 6" :key="'luz' + i" class="destello"></i>
    </template>
  </span>
</template>

<script>
import { useTemaStore } from '@/stores/tema';

export default {
  name: 'AmbienteTema',
  props: { tema: String },
  computed: {
    activo() { return useTemaStore().efectosActivos; },
    estilo() { return this.tema || useTemaStore().actual; }
  }
};
</script>

<style scoped>
.ambiente-tema {
  position: absolute; inset: 0; z-index: -1; pointer-events: none;
  overflow: hidden; border-radius: inherit; contain: strict;
}
.subrayado {
  position: absolute; inset: auto 0 0; height: 2px;
  background: var(--rp-principal); transform-origin: left;
  animation: subrayar .34s ease-out both;
}
@keyframes subrayar { from { transform: scaleX(0); } }
.sonar {
  position: absolute; height: 58%; aspect-ratio: 1; right: 4%; top: 7%;
  color: #70fff0; filter: drop-shadow(0 1px 3px #071533);
}
.sonar svg { height: 100%; width: 100%; opacity: .8; }
.sonar::before {
  content: ''; position: absolute; inset: 6%; border-radius: 50%;
  background: conic-gradient(transparent 73%, #43ffe30a 77%, #43ffe371 99%, #beffed 99.7%);
  animation: barrido 5s linear infinite;
}
.eco { animation: pulso 5s ease-out infinite; animation-delay: -4.45s; }
.eco:nth-child(2) { animation-delay: -2.05s; }
.eco:nth-child(3) { animation-delay: -.84s; }
@keyframes barrido { to { transform: rotate(1turn); } }
@keyframes pulso { 0% { opacity: 1; } 40%, 97% { opacity: .16; } }

.trazos { width: 100%; height: 100%; opacity: .9; animation: entintar .54s steps(7) both; }
@keyframes entintar { from { transform: scale(1.24); opacity: 0; } }
.bandada {
  position: absolute; left: 42%; top: 13%; width: 16%; height: 23%;
  animation: viento 13s linear -3s infinite;
}
.ave { position: absolute; width: 17%; fill: #100e0d; overflow: visible; }
.ave:nth-child(2) { left: 27%; top: 45%; width: 24%; }
.ave:nth-child(3) { left: 58%; top: 4%; width: 19%; }
.ave:nth-child(4) { left: 76%; top: 68%; width: 13%; }
.alas { transform-origin: 26px 15px; animation: aleteo 1.28s ease-in-out infinite; }
.ave:nth-child(2) .alas { animation-delay: -.32s; animation-duration: 1.43s; }
.ave:nth-child(3) .alas { animation-delay: -.75s; }
.ave:nth-child(4) .alas { animation-duration: 1.05s; }
@keyframes aleteo {
  0%, 76%, 100% { transform: scaleY(.96); }
  34% { transform: scaleY(-.55); }
}
@keyframes viento {
  0%, 92%, 100% { opacity: 0; }
  0% { transform: translate(-62%, 80%); }
  18%, 74% { opacity: .92; }
  60% { transform: translate(76%, -5%); }
  100% { transform: translate(158%, -124%); }
}
.brasa { position: absolute; top: 100%; left: 16%; width: 5px; height: 12px; background: #f95227;
  clip-path: polygon(22% 8%, 100% 0, 45% 77%, 0 100%); animation: ceniza 5.6s linear -2s infinite; }
.brasa:nth-of-type(2) { left: 25%; animation-delay: -4s; }
.brasa:nth-of-type(3) { left: 60%; animation-delay: -.5s; }
.brasa:nth-of-type(4) { left: 85%; animation-delay: -1.5s; }
.brasa:nth-of-type(5) { left: 74%; animation-delay: -3.3s; }
@keyframes ceniza {
  0%, 95%, 100% { opacity: 0; }
  25%, 67% { opacity: .88; }
  0% { transform: translate(-18px, 0) rotate(16deg) scale(.48); }
  45% { transform: translate(5px, -85px) rotate(77deg) scale(.85); }
  100% { transform: translate(57px, -208px) rotate(170deg) scale(.4); }
}

.rejilla {
  position: absolute; width: 100%; height: 28%; left: 0; bottom: -2%;
  background: linear-gradient(transparent, #50186fd6);
  mask-image: linear-gradient(transparent, black 52%);
}
.horizonte { animation: avance 1.9s linear infinite; }
@keyframes avance { to { transform: scaleY(1.5); } }
.destello {
  position: absolute; left: 36%; top: 18%; width: clamp(14px, 2vw, 32px);
  aspect-ratio: 1; background: #fff; animation: brillo 4.3s ease-in-out infinite;
  clip-path: polygon(50% 0, 58% 39%, 100% 50%, 58% 58%, 50% 100%, 42% 58%, 0 50%, 42% 39%);
}
.destello:nth-of-type(3) { left: 64%; top: 11%; animation-delay: -.9s; }
.destello:nth-of-type(4) { left: 22%; top: 73%; animation-delay: -1.75s; background: #80fff9; }
.destello:nth-of-type(5) { left: 78%; top: 42%; animation-delay: -2.55s; }
.destello:nth-of-type(6) { left: 92%; top: 22%; animation-delay: -3.5s; background: #fffbb4; }
.destello:nth-of-type(7) { left: 55%; top: 68%; animation-delay: -2.3s; }
@keyframes brillo {
  0%, 65%, 100% { opacity: .18; transform: scale(.23); }
  82% { opacity: 1; transform: scale(1); }
}
.fugaz {
  position: absolute; top: 5%; left: 45%; height: 2px; width: 18%;
  background: linear-gradient(90deg, white, #baffff8a, transparent);
  animation: cruce 8s ease-out -1s infinite;
}
@keyframes cruce {
  0%, 25%, 100% { opacity: 0; }
  0% { transform: rotate(-18deg) translateX(170%) scaleX(.4); }
  10% { opacity: .96; }
  25%, 100% { transform: rotate(-18deg) translateX(-150%); }
}
@media print, (prefers-reduced-motion: reduce) { .ambiente-tema { display: none; } }
</style>
