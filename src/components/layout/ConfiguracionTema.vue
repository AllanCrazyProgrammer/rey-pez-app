<template>
  <dialog id="configuracion-tema" ref="dialogo" class="configuracion-tema"
    aria-labelledby="titulo-temas" @click.self="cerrar" @close="alCerrar" @keydown.stop>
    <div class="contenido-temas" :class="{ animado: preferencia.efectosActivos }">
      <header>
        <div>
          <p class="seccion"><i class="fas fa-gear" aria-hidden="true"></i> Configuración</p>
          <h2 id="titulo-temas">Tema de la aplicación</h2>
        </div>
        <button type="button" class="cerrar" aria-label="Cerrar configuración" @click="cerrar">
          <i class="fas fa-xmark" aria-hidden="true"></i>
        </button>
      </header>

      <fieldset aria-labelledby="titulo-temas">
        <label v-for="tema in temas" :key="tema.id" class="opcion">
          <input type="radio" name="tema-app" :value="tema.id" :checked="preferencia.actual === tema.id"
            @change="preferencia.elegir(tema.id)">
          <span class="tarjeta-tema" :class="'muestra-' + tema.id">
            <span class="ilustracion" aria-hidden="true">
              <AmbienteTema v-if="abierto && preferencia.actual === tema.id" :tema="tema.id" />
            </span>
            <span class="nombre">
              {{ tema.nombre }}
              <span class="marca" aria-hidden="true"><i class="fas fa-check"></i></span>
            </span>
          </span>
        </label>
      </fieldset>

      <section class="preferencias" aria-label="Opciones del tema">
        <div v-if="preferencia.actual === 'minimalista'" class="ajuste apariencia">
          <i class="icono-ajuste fas fa-circle-half-stroke" aria-hidden="true"></i>
          <strong class="etiqueta">Apariencia</strong>
          <div class="modos" role="radiogroup" aria-label="Apariencia de Minimalista">
            <label class="opcion" v-for="modo in modos" :key="modo.id">
              <input type="radio" name="modo-minimalista" :value="modo.id"
                :checked="preferencia.modoMinimalista === modo.id" @change="preferencia.elegirModoMinimalista(modo.id)">
              <span><i class="fas" :class="modo.icono" aria-hidden="true"></i>{{ modo.nombre }}</span>
            </label>
          </div>
        </div>
        <div class="ajuste">
          <i class="icono-ajuste fas fa-wand-magic-sparkles" aria-hidden="true"></i>
          <div class="etiqueta">
            <strong id="titulo-efectos">Efectos visuales</strong>
            <small id="detalle-efectos">{{ preferencia.movimientoReducido ? 'Movimiento reducido por el dispositivo' : preferencia.tema.efecto }}</small>
          </div>
          <button type="button" class="interruptor" role="switch" aria-labelledby="titulo-efectos"
            aria-describedby="detalle-efectos" :aria-checked="String(preferencia.efectosActivos)"
            :disabled="preferencia.movimientoReducido" @click="preferencia.alternarEfectos()"></button>
        </div>
        <div class="ajuste">
          <i class="icono-ajuste fas" :class="preferencia.sonidos ? 'fa-volume-high' : 'fa-volume-xmark'" aria-hidden="true"></i>
          <div class="etiqueta">
            <strong id="titulo-sonidos">Sonidos del embarque</strong>
            <small id="detalle-sonidos">{{ preferencia.tema.sonido }}</small>
          </div>
          <button type="button" class="interruptor" role="switch" aria-labelledby="titulo-sonidos"
            aria-describedby="detalle-sonidos" :aria-checked="String(preferencia.sonidos)"
            @click="preferencia.alternarSonidos()"></button>
        </div>
        <div class="reproductor">
          <button type="button" class="prueba" :class="{ sonando: preferencia.probando }"
            :disabled="!preferencia.sonidos" @click="probar">
            <i class="fas" :class="preferencia.probando ? 'fa-stop' : 'fa-play'" aria-hidden="true"></i>
            {{ preferencia.probando ? 'Detener' : 'Probar sonido' }}
            <span class="niveles" aria-hidden="true"><i v-for="i in 5" :key="i"></i></span>
          </button>
          <label class="volumen">
            <span>Volumen</span>
            <input type="range" min="5" max="100" step="5" aria-label="Volumen del embarque"
              :disabled="!preferencia.sonidos" :value="preferencia.volumen"
              :aria-valuetext="preferencia.volumen + '%'" @input="preferencia.ajustarVolumen($event.target.value)">
            <b>{{ preferencia.sonidos ? preferencia.volumen : 0 }}%</b>
          </label>
        </div>
        <p v-if="sinAudio" role="alert">El dispositivo no pudo reproducir la muestra.</p>
      </section>
      <footer>
        <p role="status">
          <i class="fas" :class="preferencia.soloSesion ? 'fa-circle-info' : 'fa-check'" aria-hidden="true"></i>
          {{ preferencia.soloSesion ? 'Los ajustes solo se aplicarán durante esta sesión.' : 'Tus ajustes se guardan en este dispositivo.' }}
        </p>
        <button type="button" class="rp-boton rp-principal" @click="cerrar">Listo</button>
      </footer>
    </div>
  </dialog>
</template>

<script>
import AmbienteTema from './AmbienteTema.vue';
import { TEMAS, useTemaStore } from '@/stores/tema';

export default {
  name: 'ConfiguracionTema',
  components: { AmbienteTema },
  data: () => ({
    temas: TEMAS, abierto: false, sinAudio: false,
    modos: [{ id: 'claro', nombre: 'Claro', icono: 'fa-sun' }, { id: 'oscuro', nombre: 'Oscuro', icono: 'fa-moon' }]
  }),
  computed: {
    preferencia() { return useTemaStore(); }
  },
  watch: {
    $route() { this.cerrar(); }
  },
  methods: {
    abrir() {
      const dialogo = this.$refs.dialogo;
      this.abierto = true;
      dialogo.showModal();
      dialogo.querySelector('input:checked').focus();
    },
    cerrar() { this.$refs.dialogo.close(); },
    alCerrar() {
      this.abierto = false;
      this.sinAudio = false;
      if (this.preferencia.probando) this.preferencia.detenerSonidos();
    },
    probar() {
      if (this.preferencia.probando) this.preferencia.detenerSonidos();
      else this.sinAudio = !this.preferencia.sonar('muestra');
    }
  }
};
</script>

<style scoped>
.configuracion-tema {
  width: min(940px, 94vw);
  max-width: none;
  max-height: 92vh;
  max-height: 92dvh;
  margin: auto;
  padding: 0;
  overflow: auto;
  overscroll-behavior: contain;
  border: 1px solid var(--rp-linea);
  border-radius: var(--rp-radio, 16px);
  background: var(--rp-panel);
  color: var(--rp-texto);
  font-family: var(--rp-fuente);
  box-shadow: var(--rp-sombra), 0 18px 70px #0009;
}
.configuracion-tema::backdrop { background: #030312bf; }
.contenido-temas {
  padding: clamp(18px, 3.4vw, 30px);
  container: temas / inline-size;
  overflow-wrap: anywhere;
}
header, footer, .nombre, p { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
header { align-items: flex-start; }
p { justify-content: flex-start; margin: 0; color: var(--rp-suave); font-size: .91rem; }
p i { color: var(--rp-menta); }
.seccion { font: 1rem/1.2 var(--rp-mono); color: var(--rp-menta); letter-spacing: .07em; text-transform: uppercase; }
.seccion i { font-size: .88em; }
h2 { color: inherit; font: 800 clamp(1.25rem, 4vw, 1.65rem)/1.25 var(--rp-fuente); margin: 7px 0 0; }
.cerrar {
  width: 44px; height: 44px; flex: none; border-radius: var(--rp-radio, 8px);
  display: grid; place-items: center; line-height: 1; padding: 0; font-size: min(1.22rem, 24px);
  color: var(--rp-texto); border: 1px solid var(--rp-borde); background: var(--rp-alto);
}
.cerrar:hover { background: var(--rp-control); }
fieldset {
  min-width: 0; padding: 0; margin: 24px 0; border: 0; display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px;
}
.opcion { position: relative; display: block; margin: 0; cursor: pointer; }
.opcion input { position: absolute; z-index: 1; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.tarjeta-tema {
  display: block; border: 2px solid var(--rp-borde); border-radius: var(--rp-radio, 11px);
  overflow: hidden; background: var(--rp-tinta); color: var(--rp-texto);
}
.ilustracion { display: block; position: relative; isolation: isolate; overflow: hidden; height: 142px; background: center / cover; }
.muestra-default .ilustracion { background-image: url('~@/assets/embarques/puerto.webp'); background-position: 91% 50%; }
.muestra-manga .ilustracion { background-image: var(--rp-arte-manga); background-position: 75% 50%; }
.muestra-vaporwave .ilustracion { background-image: var(--rp-arte-vaporwave); background-position: 82% 50%; }
.muestra-minimalista .ilustracion::before {
  content: ''; position: absolute; inset: 0; z-index: -2;
  background: #fff url('~@/assets/temas/minimalista.svg') center / auto 52% no-repeat;
  filter: invert(var(--rp-invertir-iconos, 0));
}
.nombre { font-size: 1rem; font-weight: 750; padding: 15px 12px; text-align: center; }
.marca {
  flex: none; display: grid; place-items: center; width: 22px; height: 22px;
  border-radius: 50%; border: 2px solid var(--rp-linea); font-size: min(.75rem, 14px);
}
.marca i { visibility: hidden; }
.opcion:hover .tarjeta-tema { border-color: var(--rp-suave); }
.opcion input:checked + .tarjeta-tema { border-color: var(--rp-oro); color: var(--rp-oro); background: var(--rp-alto); }
input:checked + .tarjeta-tema .marca { color: var(--rp-tinta); background: var(--rp-oro); border-color: var(--rp-oro); }
input:checked + .tarjeta-tema .marca i { visibility: visible; }
input:focus-visible + .tarjeta-tema, button:focus-visible, .volumen input:focus-visible { outline: 3px solid var(--rp-menta); outline-offset: 4px; }
footer .rp-boton { min-width: 104px; }
.preferencias {
  padding: 0 16px 14px; margin-bottom: 20px; border: 1px solid var(--rp-borde);
  border-radius: var(--rp-radio, 11px); background: var(--rp-tinta);
}
.ajuste, .reproductor, .volumen, .prueba, .niveles { display: flex; align-items: center; }
.ajuste { gap: 14px; padding: 12px 0; }
.ajuste + .ajuste { border-top: 1px solid var(--rp-borde); }
.modos {
  display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px; padding: 3px;
  border: 1px solid var(--rp-borde); border-radius: var(--rp-radio); background: var(--rp-alto);
}
.modos span {
  display: flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 38px; padding: 4px 16px; font-size: .92rem; font-weight: 650; border-radius: 6px;
}
.modos input:checked + span { background: var(--rp-principal); color: var(--rp-sobre-principal); }
.modos input:focus-visible + span { outline: 2px solid var(--rp-principal); outline-offset: 2px; }
@media (forced-colors: active) {
  .modos input:checked + span { border: 2px solid Highlight; }
}
.icono-ajuste { width: 24px; text-align: center; color: var(--rp-menta); }
.etiqueta { flex: 1; line-height: 1.28; font-size: .95rem; }
.etiqueta small { display: block; margin-top: 3px; font-size: .86rem; color: var(--rp-suave); }
.interruptor {
  position: relative; display: grid; align-items: center; flex: none;
  width: 48px; height: 44px; padding: 0; background: transparent; border: 0;
}
.interruptor::before, .interruptor::after { content: ''; border-radius: 20px; }
.interruptor::before { height: 26px; background: var(--rp-control); border: 1px solid var(--rp-linea); }
.interruptor::after { position: absolute; left: 4px; height: 18px; width: 18px; background: var(--rp-texto); }
.interruptor[aria-checked="true"]::before { background: var(--rp-menta); border-color: transparent; }
.interruptor[aria-checked="true"]::after { transform: translateX(22px); background: var(--rp-tinta); }
.animado .interruptor::after { transition: transform .16s ease; }
.preferencias button:enabled, .volumen input:enabled { cursor: pointer; }
.preferencias :disabled { opacity: .52; }
.reproductor { gap: clamp(14px, 4vw, 34px); padding-inline-start: 38px; }
.prueba {
  flex: none; justify-content: center; gap: 10px; min-height: 44px; width: 174px;
  padding: 6px 10px; font-weight: 700; font-size: .88rem;
  border-radius: var(--rp-radio, 7px); background: var(--rp-alto);
  border: 1px solid var(--rp-linea); color: var(--rp-texto);
}
.prueba:hover:enabled, .prueba.sonando { border-color: var(--rp-menta); color: var(--rp-menta); }
.prueba .fas { font-size: .78rem; color: var(--rp-menta); }
.niveles { gap: 2px; height: 20px; }
.niveles i { width: 2px; height: 16px; background: var(--rp-menta); transform: scaleY(.35); }
.niveles i:nth-child(2n) { transform: scaleY(.67); }
.niveles i:nth-child(3) { transform: none; }
.animado .sonando .niveles i { animation: amplitud .38s ease-in-out infinite alternate; }
.animado .sonando .niveles i:nth-child(2n) { animation-delay: -.22s; }
.animado .sonando .niveles i:nth-child(3n) { animation-delay: -.47s; }
@keyframes amplitud { from { transform: scaleY(.24); } to { transform: scaleY(1.2); } }
.volumen { flex: 1; min-width: 0; gap: 12px; color: var(--rp-suave); font-size: .87rem; margin: 0; }
.volumen input { accent-color: var(--rp-menta); height: 44px; flex: 1; min-width: 0; width: 100%; }
.volumen b { min-width: 4ch; text-align: end; font-variant-numeric: tabular-nums; color: var(--rp-texto); }
.preferencias p { margin-top: 8px; color: var(--rp-rojo); }
@media (max-width: 560px) {
  .preferencias { margin-bottom: 14px; padding: 0 12px 10px; }
  .ajuste { gap: 10px; padding: 9px 0; }
  .etiqueta { font-size: .89rem; }
  .etiqueta small { font-size: .8rem; }
  .icono-ajuste, .niveles, .volumen span { display: none; }
  .reproductor { gap: 12px; padding: 0; }
  .prueba { width: 132px; gap: 7px; font-size: .81rem; padding-inline: 5px; }
  .volumen { gap: 5px; }
}
@media (max-width: 950px) {
  fieldset { gap: 10px; margin: 20px 0; }
  .ilustracion { height: clamp(70px, 16vw, 112px); }
  .nombre { justify-content: center; padding: 9px 2px; font-size: .94rem; }
  .marca { position: absolute; right: 7px; top: 7px; background: var(--rp-tinta); box-shadow: 0 0 0 1px var(--rp-tinta); }
}
@media (max-width: 730px) {
  fieldset { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ilustracion { height: clamp(68px, 20vw, 100px); }
  .nombre { font-size: .9rem; }
}
@media (max-width: 440px) {
  footer { flex-direction: column; align-items: stretch; gap: 16px; }
  footer p { font-size: .84rem; }
}
@media (max-width: 360px) {
  .nombre { font-size: .84rem; }
  .contenido-temas { padding: 12px; }
  h2 { font-size: 1.1rem; }
  .reproductor { gap: 8px; }
  .preferencias { padding-inline: 9px; }
}
@media (max-width: 730px) and (max-height: 740px) {
  .contenido-temas { padding-block: 12px; }
  fieldset { gap: 7px; margin-block: 12px; }
  .ilustracion { height: clamp(48px, 8.6dvh, 65px); }
  .nombre { padding-block: 6px; line-height: 1.25; }
  .ajuste { padding-block: 5px; }
  .preferencias { margin-bottom: 12px; padding-bottom: 6px; }
  footer { flex-direction: row; align-items: center; gap: 10px; }
  footer p { font-size: .8rem; line-height: 1.35; }
  footer p i { display: none; }
  footer .rp-boton { min-width: 86px; }
}
@media (min-width: 600px) and (max-height: 480px) {
  .contenido-temas { padding: 14px; }
  fieldset { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; margin: 15px 0; }
  .ilustracion { height: clamp(48px, 17vh, 80px); }
  .nombre { justify-content: center; font-size: .85rem; padding: 8px 2px; }
  .marca { position: absolute; right: 7px; top: 7px; background: var(--rp-tinta); }
  footer p { font-size: .83rem; }
}
/* Con texto ampliado, reducir las columnas antes de cortar el nombre de un tema. */
@container temas (max-width: 36em) {
  fieldset { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container temas (max-width: 24em) {
  .apariencia > .etiqueta, .apariencia > .icono-ajuste { display: none; }
  .modos { width: 100%; }
  .modos span { padding-inline: 4px; }
}
@container temas (max-width: 17em) {
  fieldset { grid-template-columns: 1fr; }
  .tarjeta-tema { display: flex; align-items: center; }
  .ilustracion { flex: none; width: 22%; height: 52px; }
  .nombre { flex: 1; padding: 6px 8px; gap: 6px; justify-content: space-between; }
  .marca { position: static; }
  .reproductor, footer { flex-direction: column; align-items: stretch; gap: 8px; }
  .prueba { width: 100%; }
}
@container temas (max-width: 12em) {
  .seccion, .ilustracion { display: none; }
  .ajuste { flex-direction: column; align-items: flex-start; gap: 0; }
  .modos { grid-template-columns: 1fr; }
}
@media (max-width: 730px) and (max-height: 620px) {
  [data-tema="minimalista"] .seccion { display: none; }
  [data-tema="minimalista"] header { align-items: center; }
  [data-tema="minimalista"] h2 { margin-top: 0; }
  [data-tema="minimalista"] .ajuste { padding-block: 2px; }
  [data-tema="minimalista"] .ilustracion { height: 39px; }
}
@media print { .configuracion-tema { display: none; } }
</style>
