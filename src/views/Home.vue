<template>
  <main id="home" class="home-container rp-pagina">
    <div class="portada-inicio">
      <PortadaPuerto titulo="Rey Pez" :detalle="fechaTexto" compacta>
        <template #paisaje>
          <div class="escena" aria-hidden="true">
            <img src="@/assets/embarques/puerto.webp" alt="" @load.once="animar">
            <canvas ref="puerto"></canvas>
          </div>
        </template>
      </PortadaPuerto>
      <div class="acciones-inicio">
        <router-link v-if="menuRapido && sesion" class="rp-boton" to="/menu-rapido">
          <i class="fas fa-bolt" aria-hidden="true"></i> Menú rápido
        </router-link>
        <button type="button" class="rp-boton" aria-haspopup="dialog" @click="abrirCalculadora">
          <i class="fas fa-calculator" aria-hidden="true"></i> Calculadora
        </button>
      </div>
    </div>

    <ResumenInicio v-if="sesion" :key="uid + hoy" :hoy="hoy" />
    <p v-else-if="verificando && autenticado" class="acceso-inicio" role="status">Verificando sesión…</p>
    <div v-else class="acceso-inicio">
      <span>Inicia sesión para ver tus cuentas, pedidos y despique de hoy.</span>
      <button type="button" class="rp-boton rp-principal" @click="iniciarSesion">Iniciar sesión</button>
    </div>

    <nav class="rp-acciones" aria-label="Accesos rápidos">
      <router-link to="/procesos/pedidos"><img src="@/assets/puerto/pedidos.svg" alt="">Pedidos</router-link>
      <router-link to="/existencias"><img src="@/assets/puerto/cajas.svg" alt="">Existencias</router-link>
      <router-link to="/sacadas"><img src="@/assets/embarques/fletes.svg" alt="">Sacadas</router-link>
      <router-link to="/embarques-menu"><img src="@/assets/embarques/barco.svg" alt="">Embarques</router-link>
    </nav>

    <dialog ref="calculadora" class="calculadora-inicio" aria-label="Calculadora de pagos"
      @click.self="$refs.calculadora.close()">
      <div class="interior-calculadora">
        <button class="cerrar" type="button" aria-label="Cerrar calculadora" @click="$refs.calculadora.close()">
          <i class="fas fa-xmark" aria-hidden="true"></i>
        </button>
        <Datos v-if="calculadoraUsada" />
      </div>
    </dialog>
  </main>
</template>

<script>
import { animarPuerto } from './Embarques/components/animarPuerto';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/firebase';
import { useAuthStore } from '@/stores/auth';
import { menuRapido } from '@/utils/appIphone';
import { fechaISOEnMexico } from '@/utils/fechaAbonoCatarro';
import PortadaPuerto from '@/components/layout/PortadaPuerto.vue';
import ResumenInicio from '@/components/Home/ResumenInicio.vue';
import Datos from '@/components/Home/Datos.vue';

export default {
  name: 'home',
  components: { PortadaPuerto, ResumenInicio, Datos },
  data: () => ({
    hoy: fechaISOEnMexico(), menuRapido,
    verificando: true, uid: null, calculadoraUsada: false
  }),
  computed: {
    autenticado() { return useAuthStore().isLoggedIn; },
    sesion() { return this.autenticado && !!this.uid; },
    fechaTexto() {
      return new Date(this.hoy + 'T12:00:00').toLocaleDateString('es-MX', {
        weekday: 'long', day: 'numeric', month: 'long'
      });
    }
  },
  mounted() {
    // Inicio también es público. Nunca abrir lecturas privadas con solo la sesión local.
    this.dejarAuth = onAuthStateChanged(auth, usuario => {
      this.uid = usuario?.uid;
      this.verificando = false;
    });
    this.reloj = setInterval(this.actualizarDia, 30000);
    document.addEventListener('visibilitychange', this.actualizarDia);
  },
  beforeDestroy() {
    this.detenerPuerto?.();
    this.dejarAuth();
    clearInterval(this.reloj);
    document.removeEventListener('visibilitychange', this.actualizarDia);
  },
  methods: {
    animar({ target }) { this.detenerPuerto = animarPuerto(this.$refs.puerto, target); },
    actualizarDia() { this.hoy = fechaISOEnMexico(); },
    iniciarSesion() {
      // Una sesión local caducada haría que el router volviera de /login a Inicio.
      if (this.autenticado && !this.uid) useAuthStore().logout();
      this.$router.push('/login');
    },
    async abrirCalculadora() {
      this.calculadoraUsada = true;
      await this.$nextTick();
      const ventana = this.$refs.calculadora;
      ventana.showModal();
      ventana.querySelector('textarea')?.focus();
    }
  }
};
</script>

<style scoped>
.portada-inicio { position: relative; }
.portada-inicio > .rp-portada { position: relative; isolation: isolate; }
@media (prefers-reduced-motion: no-preference) {
  .home-container { isolation: isolate; }
  #app.con-efectos .home-container::before {
    content: ''; position: absolute; inset: -32px -6vw; pointer-events: none; z-index: -1;
    background: radial-gradient(ellipse at 30% 20%, #24799929, transparent 53%),
      radial-gradient(ellipse at 75% 74%, #664cb22b, transparent 52%);
    animation: marea-inicio 12s ease-in-out infinite alternate;
  }
}
@keyframes marea-inicio {
  from { transform: translateX(-12%); opacity: .45; }
  to { transform: translateX(12%); opacity: 1; }
}
.escena { position: absolute; inset: 0; z-index: -1; overflow: hidden; border-radius: inherit; pointer-events: none; }
.escena img, .escena canvas {
  position: absolute; right: 0; width: 69%; height: 100%; object-fit: cover; object-position: right 48%;
}
.escena::after {
  content: ''; position: absolute; inset: 0;
  background: linear-gradient(90deg, #0b123b 32%, #0b123ba8 44%, transparent 64%);
}
@media (max-width: 960px) {
  .escena img, .escena canvas { width: 100%; object-position: 77% 50%; }
  .escena::after { background: linear-gradient(90deg, #0b123b 17%, #0b123ba8 33%, transparent 62%); }
}
.acciones-inicio { position: absolute; right: 18px; bottom: 16px; display: flex; gap: 8px; }
.acciones-inicio .rp-boton { background: #0c1530f5; border-color: #7c92be; font-size: .92rem; }
.acciones-inicio .rp-boton:hover { background: #203967; }
.acciones-inicio i { color: var(--rp-oro); }
.acceso-inicio {
  display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between;
  gap: 16px; margin-top: 18px; padding: 20px; border-radius: 10px;
  background: var(--rp-panel); border: 1px solid var(--rp-borde);
}
.calculadora-inicio {
  width: min(96vw, 1060px); max-width: none; max-height: 92dvh; padding: 0; margin: auto;
  background: var(--rp-panel); color: var(--rp-texto); border: 1px solid var(--rp-linea);
  border-radius: 14px; overscroll-behavior: contain;
}
.calculadora-inicio::backdrop { background: #030719cf; }
.interior-calculadora { padding: 1px clamp(12px, 3vw, 26px) 16px; }
.interior-calculadora ::v-deep .encabezado { padding-right: 48px; margin-top: 20px; }
.cerrar {
  position: absolute; top: 12px; right: 12px; width: 42px; height: 42px;
  color: white; font-size: 1.2rem; background: var(--rp-control);
  border: 1px solid var(--rp-linea); border-radius: 8px;
}
@media (max-width: 740px) {
  .acciones-inicio { position: static; margin-top: 12px; }
  .acciones-inicio .rp-boton { flex: 1; padding-inline: 6px; font-size: .86rem; }
  .rp-acciones { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .rp-acciones a { padding: 9px; min-height: 52px; gap: 6px; font-size: .87rem; }
  .rp-acciones img { width: 26px; height: 26px; }
}
</style>
