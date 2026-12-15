<template>
  <dialog id="configuracion-tema" ref="dialogo" class="configuracion-tema"
    aria-labelledby="titulo-temas" @click.self="cerrar" @keydown.stop>
    <div class="contenido-temas">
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
            <span class="ilustracion" aria-hidden="true"></span>
            <span class="nombre">
              {{ tema.nombre }}
              <span class="marca" aria-hidden="true"><i class="fas fa-check"></i></span>
            </span>
          </span>
        </label>
      </fieldset>

      <footer>
        <p role="status">
          <i class="fas" :class="preferencia.soloSesion ? 'fa-circle-info' : 'fa-check'" aria-hidden="true"></i>
          {{ preferencia.soloSesion ? 'El tema solo se aplicará durante esta sesión.' : 'El tema se guarda en este dispositivo.' }}
        </p>
        <button type="button" class="rp-boton rp-principal" @click="cerrar">Listo</button>
      </footer>
    </div>
  </dialog>
</template>

<script>
import { TEMAS, useTemaStore } from '@/stores/tema';

export default {
  name: 'ConfiguracionTema',
  data: () => ({ temas: TEMAS }),
  computed: {
    preferencia() { return useTemaStore(); }
  },
  watch: {
    $route() { this.cerrar(); }
  },
  methods: {
    abrir() {
      const dialogo = this.$refs.dialogo;
      dialogo.showModal();
      dialogo.querySelector('input:checked').focus();
    },
    cerrar() { this.$refs.dialogo.close(); }
  }
};
</script>

<style scoped>
.configuracion-tema {
  width: min(780px, 94vw);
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
.contenido-temas { padding: clamp(18px, 3.4vw, 30px); }
header, footer, .nombre, p { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
header { align-items: flex-start; }
p { justify-content: flex-start; margin: 0; color: var(--rp-suave); font-size: .91rem; }
p i { color: var(--rp-menta); }
.seccion { font: 1rem/1.2 var(--rp-mono); color: var(--rp-menta); letter-spacing: .07em; text-transform: uppercase; }
.seccion i { font-size: .88em; }
h2 { color: inherit; font: 800 clamp(1.25rem, 4vw, 1.65rem)/1.25 var(--rp-fuente); margin: 7px 0 0; }
.cerrar {
  width: 44px; height: 44px; flex: none; border-radius: var(--rp-radio, 8px);
  font-size: 1.22rem; color: var(--rp-texto); border: 1px solid var(--rp-borde); background: var(--rp-alto);
}
.cerrar:hover { background: var(--rp-control); }
fieldset {
  min-width: 0; padding: 0; margin: 24px 0; border: 0; display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px;
}
.opcion { position: relative; display: block; margin: 0; cursor: pointer; }
.opcion input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.tarjeta-tema {
  display: block; border: 2px solid var(--rp-borde); border-radius: var(--rp-radio, 11px);
  overflow: hidden; background: var(--rp-tinta); color: var(--rp-texto);
}
.ilustracion { display: block; height: 142px; background: center / cover; }
.muestra-default .ilustracion { background-image: url('~@/assets/embarques/puerto.webp'); background-position: 91% 50%; }
.muestra-manga .ilustracion { background-image: var(--rp-arte-manga); background-position: 75% 50%; }
.muestra-vaporwave .ilustracion { background-image: var(--rp-arte-vaporwave); background-position: 82% 50%; }
.nombre { font-size: 1rem; font-weight: 750; padding: 15px 12px; }
.marca {
  flex: none; display: grid; place-items: center; width: 22px; height: 22px;
  border-radius: 50%; border: 2px solid var(--rp-linea); font-size: .75rem;
}
.marca i { visibility: hidden; }
.opcion:hover .tarjeta-tema { border-color: var(--rp-suave); }
.opcion input:checked + .tarjeta-tema { border-color: var(--rp-oro); color: var(--rp-oro); background: var(--rp-alto); }
input:checked + .tarjeta-tema .marca { color: var(--rp-tinta); background: var(--rp-oro); border-color: var(--rp-oro); }
input:checked + .tarjeta-tema .marca i { visibility: visible; }
input:focus-visible + .tarjeta-tema, button:focus-visible { outline: 3px solid var(--rp-menta); outline-offset: 4px; }
footer .rp-boton { min-width: 104px; }
@media (max-width: 710px) {
  fieldset { grid-template-columns: 1fr; gap: 10px; margin: 20px 0; }
  .tarjeta-tema { display: flex; align-items: center; }
  .ilustracion { width: 34%; height: clamp(66px, 19vw, 98px); flex: none; }
  .nombre { flex: 1; padding: 10px; gap: 5px; font-size: .94rem; }
}
@media (max-width: 440px) {
  footer { flex-direction: column; align-items: stretch; gap: 16px; }
  footer p { font-size: .84rem; }
}
@media (max-width: 360px) {
  .ilustracion { width: 29%; }
  .nombre { font-size: .85rem; padding-inline: 7px; }
}
@media (min-width: 480px) and (max-height: 480px) {
  .contenido-temas { padding: 14px; }
  fieldset { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 9px; margin: 15px 0; }
  .tarjeta-tema { display: block; }
  .ilustracion { width: 100%; height: clamp(66px, 22vh, 100px); }
  .nombre { justify-content: center; font-size: .85rem; padding: 8px 2px; }
  .marca { position: absolute; right: 7px; top: 7px; background: var(--rp-tinta); }
  footer p { font-size: .83rem; }
}
@media print { .configuracion-tema { display: none; } }
</style>
