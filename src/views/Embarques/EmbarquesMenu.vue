<template>
  <main class="embarques-menu puerto-embarques">
    <div class="puerto-interior">
      <PortadaEmbarques animada />
      <nav class="menu-options" aria-label="Herramientas de embarques">
        <button
          type="button"
          class="btn-cuenta-fletes"
          :disabled="isNavigatingCuentaFletes"
          :aria-busy="isNavigatingCuentaFletes ? 'true' : 'false'"
          @mouseenter="preloadCuentaFletes"
          @focus="preloadCuentaFletes"
          @click="verCuentaFletes"
        >
          <img src="@/assets/embarques/fletes.svg" alt="">
          {{ isNavigatingCuentaFletes ? 'Abriendo fletes…' : 'Cuenta de fletes' }}
          <i class="fas fa-chevron-right" aria-hidden="true"></i>
        </button>
        <button type="button" class="btn-salidas-rendimientos" aria-haspopup="dialog" @click="abrirSalidasRendimientos">
          <img src="@/assets/embarques/rendimientos.svg" alt="">
          Salidas de rendimientos
          <i class="fas fa-chevron-right" aria-hidden="true"></i>
        </button>
        <button type="button" class="btn-buscar-salidas" aria-haspopup="dialog" @click="abrirBuscarSalidas">
          <img src="@/assets/embarques/buscar.svg" alt="">
          Buscar salidas
          <i class="fas fa-chevron-right" aria-hidden="true"></i>
        </button>
        <button type="button" class="btn-emergencia" @click="recuperacionEmergencia">
          <img src="@/assets/embarques/recuperar.svg" alt="">
          Recuperar datos
          <i class="fas fa-chevron-right" aria-hidden="true"></i>
        </button>
      </nav>
      <ListaEmbarques integrada />
    </div>

    <SalidasRendimientosModal
      :mostrar="mostrarSalidasRendimientos"
      @cerrar="mostrarSalidasRendimientos = false"
    />
    <BuscarSalidasProductosModal
      :mostrar="mostrarBuscarSalidas"
      @cerrar="mostrarBuscarSalidas = false"
    />
  </main>
</template>

<script>
import PortadaEmbarques from './components/PortadaEmbarques.vue'
import ListaEmbarques from './ListaEmbarques.vue'
import SalidasRendimientosModal from './components/SalidasRendimientosModal.vue'
import BuscarSalidasProductosModal from './components/BuscarSalidasProductosModal.vue'

export default {
  name: 'EmbarquesMenu',
  components: { PortadaEmbarques, ListaEmbarques, SalidasRendimientosModal, BuscarSalidasProductosModal },
  data() {
    return {
      mostrarSalidasRendimientos: false,
      mostrarBuscarSalidas: false,
      isNavigatingCuentaFletes: false,
      cuentaFletesComponentPreloaded: false
    }
  },
  methods: {
    async preloadCuentaFletes() {
      if (this.cuentaFletesComponentPreloaded) return;

      try {
        await import('./CuentaFletes.vue');
        this.cuentaFletesComponentPreloaded = true;
      } catch (error) {
        // Fallback silencioso: la navegación seguirá funcionando por router.
        console.error('No se pudo precargar CuentaFletes:', error);
      }
    },
    async verCuentaFletes() {
      if (this.isNavigatingCuentaFletes) return;

      this.isNavigatingCuentaFletes = true;

      try {
        await this.preloadCuentaFletes();
        await this.$router.push({ name: 'CuentaFletes' });
      } finally {
        this.isNavigatingCuentaFletes = false;
      }
    },
    abrirSalidasRendimientos() {
      this.mostrarSalidasRendimientos = true;
    },
    abrirBuscarSalidas() {
      this.mostrarBuscarSalidas = true;
    },
    recuperacionEmergencia() {
      this.$router.push('/embarques/recuperacion-emergencia');
    }
  }
}
</script>

<style scoped>
.menu-options {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-top: 18px;
}
.menu-options button {
  display: flex;
  align-items: center;
  gap: clamp(10px, 1vw, 16px);
  min-height: 76px;
  padding: 12px clamp(12px, 1.2vw, 20px);
  border: 1px solid #455686;
  border-radius: 9px;
  color: #f6f8ff;
  background: linear-gradient(#242f56, #1a2445);
  box-shadow: inset 0 2px #c9dcff1f, 0 3px #101733, 0 5px #05081a;
  font-size: clamp(.96rem, 1.18vw, 1.08rem);
  font-weight: 730;
  line-height: 1.25;
  text-align: left;
}
.menu-options img { width: clamp(34px, 3.3vw, 46px); flex: none; }
.menu-options i { margin-left: auto; color: #aab9e4; font-size: .85rem; }
.menu-options button:hover,
.menu-options button:focus-visible { background: #2a3965; border-color: #7a90c4; }
.menu-options button:hover i { color: var(--oro); }
.menu-options button:active { transform: translateY(3px); box-shadow: 0 2px #05081a; }
.menu-options button:disabled { cursor: progress; }
@media (max-width: 915px) {
  .menu-options { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .menu-options button { min-height: 64px; }
}
@media (max-width: 540px) {
  .menu-options { margin-top: 13px; gap: 11px 8px; }
  .menu-options button { padding: 9px 8px; gap: 7px; font-size: .88rem; }
  .menu-options img { width: 30px; }
  .menu-options i { display: none; }
}
@media (max-width: 360px) {
  .menu-options button { flex-direction: column; text-align: center; justify-content: center; }
}
</style>
