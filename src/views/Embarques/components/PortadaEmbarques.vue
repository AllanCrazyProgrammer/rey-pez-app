<template>
  <header class="portada">
    <div class="paisaje" :class="{ animado: animada }" aria-hidden="true">
      <img src="@/assets/embarques/puerto.webp" alt="" @load.once="iniciarAnimacion">
      <canvas v-if="animada" ref="puerto"></canvas>
    </div>
    <AmbienteTema />
    <div class="conexion" role="status" :class="{ 'sin-red': !conexion.online }">
      <i class="fas" :class="conexion.online ? 'fa-signal' : 'fa-cloud-arrow-down'" aria-hidden="true"></i>
      {{ conexion.online ? 'En línea' : 'Sin conexión' }}
    </div>
    <h1>
      <img v-if="clasico" src="@/assets/embarques/embarques.svg" alt="Embarques" width="555" height="105">
      <template v-else>Embarques</template>
    </h1>
    <div class="portada-acciones">
      <button type="button" class="btn-nuevo-embarque" @click="nuevoEmbarque">
        <i class="fas fa-plus" aria-hidden="true"></i> Nuevo embarque
      </button>
      <router-link v-if="mostrarMenu" :to="{ name: 'EmbarquesMenu' }" class="btn-menu">
        <i class="fas fa-grip" aria-hidden="true"></i> Menú
      </router-link>
    </div>
  </header>
</template>

<script>
import AmbienteTema from '@/components/layout/AmbienteTema.vue'
import { estadoOffline } from '@/services/EmbarquesSync'
import { useTemaStore } from '@/stores/tema'
import { animarPuerto } from './animarPuerto'

export default {
  name: 'PortadaEmbarques',
  components: { AmbienteTema },
  props: { mostrarMenu: Boolean, animada: Boolean },
  data: () => ({ conexion: estadoOffline }),
  computed: {
    clasico() { return useTemaStore().esPredeterminado }
  },
  methods: {
    nuevoEmbarque() {
      useTemaStore().sonar('apertura')
      this.$router.push({ name: 'NuevoEmbarque', params: { id: 'nuevo' } })
    },
    iniciarAnimacion({ target }) {
      if (this.animada) this.detenerAnimacion = animarPuerto(this.$refs.puerto, target)
    }
  },
  beforeDestroy() {
    if (this.detenerAnimacion) this.detenerAnimacion()
  }
}
</script>

<style scoped>
.portada {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  min-height: clamp(232px, 22.5vw, 302px);
  padding: 22px 4%;
  background: #0b123b;
  border: 1px solid #536294;
  border-radius: 12px;
  box-shadow: 0 4px 0 #060918;
}
.paisaje {
  --encuadre: right 48%;
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: 11px;
  overflow: hidden;
  pointer-events: none;
}
.paisaje img, .paisaje canvas {
  position: absolute;
  right: 0;
  top: 0;
  width: 84%;
  height: 100%;
  object-fit: cover;
  object-position: var(--encuadre);
}
.animado { --encuadre: right 43%; }
.paisaje::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, #0b123b 16%, #1118458a 30%, transparent 54%);
  box-shadow: inset 0 2px #d5eeff30;
  border-radius: inherit;
}
.conexion {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 5px 11px;
  color: #64fadb;
  background: #08102ce8;
  border: 1px solid #43edce80;
  border-radius: 5px;
  font: 1rem/1.1 'Share Tech Mono', monospace;
  text-transform: uppercase;
  letter-spacing: .08em;
}
.conexion i { font-size: .8rem; }
.sin-red { color: #ffdb75; border-color: #ffcf4999; }
h1 {
  width: 49%;
  margin: clamp(14px, 1.5vw, 22px) 0 clamp(16px, 1.6vw, 24px) -0.6%;
  line-height: 1;
}
h1 img { display: block; width: 100%; height: auto; }
.portada-acciones { display: flex; flex-wrap: wrap; gap: 10px; }
.portada-acciones > * {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 48px;
  padding: 9px 22px;
  background: #ffcf49;
  color: #151732;
  border: 2px solid #080e2b;
  border-radius: 8px;
  box-shadow: inset 0 3px #fff292, 0 3px #cf681b, 0 5px #070d24;
  font-size: 1.08rem;
  line-height: 1.25;
  font-weight: 800;
  text-decoration: none;
}
.btn-nuevo-embarque i { font-size: 1.15em; -webkit-text-stroke: 1px; }
.btn-nuevo-embarque:hover { background: #ffe382; }
.portada-acciones .btn-menu {
  background: #172346;
  color: #fff;
  box-shadow: inset 0 2px #566594, 0 3px #344474, 0 5px #070d24;
}
.portada-acciones .btn-menu:hover { background: #2e3c6b; }
.portada-acciones > :active { transform: translateY(3px); box-shadow: 0 2px #070d24; }
@media (max-width: 920px) {
  .paisaje img, .paisaje canvas { width: 100%; }
  .paisaje { --encuadre: 70% 50%; }
  .animado { --encuadre: 70% 36%; }
  .paisaje::after { background: linear-gradient(90deg, #0b1034b0, #0b103447 32%, transparent 62%); }
}
@media (max-width: 650px) {
  .portada {
    padding: 16px 4%;
    min-height: 204px;
  }
  .paisaje { --encuadre: 78% 50%; }
  .animado { --encuadre: 90% 50%; }
  .paisaje::after { background: linear-gradient(90deg, #0b1034cc, #0b103476 40%, transparent 80%); }
  .conexion { font-size: .875rem; }
  h1 { width: min(77%, 300px); }
  .portada-acciones > * { font-size: .94rem; min-height: 44px; padding: 8px 12px; gap: 7px; }
}
@media (max-width: 360px) {
  .portada-acciones > * { padding-inline: 9px; font-size: .88rem; }
}
</style>
