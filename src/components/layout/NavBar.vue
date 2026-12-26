<template>
  <div v-if="!ocultarNavbar" class="predator-nav-wrapper">
    <nav class="barra-puerto" aria-label="Navegación principal" @keydown.esc="cerrarConTeclado" @focusout="cerrarAlSalir">
      <router-link to="/" class="marca-puerto" aria-label="Ir al inicio de Rey Pez" @click.native="cerrar">
        <img src="@/assets/embarques/rey-pez.svg" width="44" height="33" alt="">
        <span>Rey <b>Pez</b></span>
      </router-link>
      <button ref="toggle" type="button" class="mobile-toggle" @click="abierto = !abierto"
        :aria-expanded="String(abierto)" aria-controls="mobile-navigation" :aria-label="abierto ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'">
        <i class="fas" :class="abierto ? 'fa-xmark' : 'fa-bars'" aria-hidden="true"></i>
      </button>
      <div v-if="abierto" class="velo" aria-hidden="true" @click="cerrar"></div>
      <div class="nav-menu" id="mobile-navigation" :class="{ 'mobile-open': abierto }">
        <template v-for="item in enlaces">
          <details v-if="item.opciones" :key="item.texto" class="inventarios" :class="{ actual: seccion === item.texto }">
            <summary class="acceso">Existencias <i class="fas fa-angle-down" aria-hidden="true"></i></summary>
            <div class="opciones">
              <router-link v-for="sub in item.opciones" :key="sub.ruta" class="acceso" :to="sub.ruta" @click.native="cerrar">
                <i class="fas" :class="sub.icono" aria-hidden="true"></i>{{ sub.texto }}
              </router-link>
            </div>
          </details>
          <router-link v-else :key="item.ruta" :to="item.ruta" class="acceso"
            :class="{ actual: seccion === item.texto, 'solo-movil': item.movil }" @click.native="cerrar">
            <i class="fas" :class="item.icono" aria-hidden="true"></i>{{ item.texto }}
          </router-link>
        </template>
        <button v-if="/embarque/i.test($route.path)" type="button" class="offline-menu-button"
          aria-label="Conexión y respaldos" aria-haspopup="dialog" @click="abrirRespaldos">
          <i class="fas fa-cloud" aria-hidden="true"></i> Respaldos
        </button>
        <router-link v-if="appIphone" to="/mi-cuenta" class="acceso solo-movil" :class="{ actual: $route.name === 'MiCuenta' }"
          @click.native="cerrar">
          <i class="fas fa-circle-user" aria-hidden="true"></i> Mi cuenta
        </router-link>
        <router-link v-else-if="esIphone" to="/iphone" class="acceso solo-movil"
          @click.native="cerrar">
          <i class="fas fa-mobile-screen" aria-hidden="true"></i> Instalar en iPhone
        </router-link>
      </div>
      <BotonTemas @abrir-temas="abrirTemas" />
    </nav>
  </div>
</template>

<script>
import BotonTemas from './BotonTemas.vue';
import { useUIStore } from '@/stores/ui';
import { appIphone, esIphone } from '@/utils/appIphone';

const inventarios = [
  { ruta: '/existencias', texto: 'Limpios', icono: 'fa-boxes-stacked' },
  { ruta: '/existencias-crudos', texto: 'Crudos', icono: 'fa-shrimp' }
];
const enlaces = [
  { ruta: '/', texto: 'Inicio', icono: 'fa-house' },
  { ruta: '/pesadas', texto: 'Pesadas', icono: 'fa-scale-balanced', coincide: /^\/(pesadas|despicadoras|bascula)/ },
  { ruta: '/procesos/pedidos', texto: 'Pedidos', icono: 'fa-clipboard-list', coincide: /^\/procesos\/pedidos/ },
  { ruta: '/cuentas-mexico', texto: 'Cuentas', icono: 'fa-wallet', coincide: /^\/(cuentas-|ventas-ganancias)/ },
  { ruta: '/sacadas', texto: 'Sacadas', icono: 'fa-right-left', coincide: /^\/(sacadas|gestionar-)/ },
  { texto: 'Existencias', opciones: inventarios, coincide: /^\/(existencias|analisis-stock|reporte-consumo|asesor-experto)/ },
  ...inventarios.map(item => ({ ...item, movil: true, texto: 'Existencias · ' + item.texto })),
  { ruta: '/embarques-menu', texto: 'Embarques', icono: 'fa-ship', coincide: /^\/(embarque|cuenta-fletes|rendimientos|gestion-costos)/ },
  { ruta: '/procesos', texto: 'Procesos', icono: 'fa-table-cells-large', coincide: /^\/(procesos|barcos|noteMenu|sale-note|editar-nota|add-client)/ }
];

export default {
  name: 'Navbar',
  components: { BotonTemas },
  data: () => ({ abierto: false, enlaces, appIphone, esIphone }),
  computed: {
    seccion() {
      const ruta = this.$route.path;
      const actual = enlaces.find(item => item.coincide ? item.coincide.test(ruta) : item.ruta === ruta);
      return actual?.texto;
    },
    ocultarNavbar() {
      const ui = useUIStore();
      const editor = ['EditarEmbarque', 'NuevoEmbarque'].includes(this.$route.name);
      return !!ui.activeModal || (editor && !ui.navbarVisibleEnEmbarque);
    }
  },
  watch: {
    $route() { this.cerrar(); },
    ocultarNavbar(oculta) { if (oculta) this.cerrar(); }
  },
  mounted() {
    document.addEventListener('click', this.cerrarFuera);
    window.addEventListener('resize', this.cerrarAlAmpliar);
  },
  beforeDestroy() {
    document.removeEventListener('click', this.cerrarFuera);
    window.removeEventListener('resize', this.cerrarAlAmpliar);
  },
  methods: {
    cerrar() {
      this.abierto = false;
      const menu = this.$el.querySelector?.('details');
      if (menu) menu.open = false;
    },
    cerrarConTeclado() {
      if (this.abierto) this.$refs.toggle.focus();
      else this.$el.querySelector('details[open] summary')?.focus();
      this.cerrar();
    },
    cerrarAlAmpliar() { if (window.innerWidth > 1024) this.cerrar(); },
    cerrarAlSalir(event) {
      if (event.relatedTarget && !this.$el.contains(event.relatedTarget)) this.cerrar();
    },
    cerrarFuera(event) {
      if (!this.$el.contains(event.target)) this.cerrar();
    },
    abrirTemas() {
      this.cerrar();
      this.$emit('abrir-temas');
    },
    abrirRespaldos() {
      if (this.abierto) this.$refs.toggle.focus();
      this.cerrar();
      this.$emit('open-offline-options');
    }
  }
};
</script>

<style scoped>
.predator-nav-wrapper {
  background: #10162e;
  border-bottom: 1px solid #35416b;
  padding-top: env(safe-area-inset-top);
  position: relative;
  z-index: 100;
  color: #f4f7ff;
}
.barra-puerto, .nav-menu, .acceso, .marca-puerto, .offline-menu-button {
  display: flex;
  align-items: center;
  gap: 9px;
}
.barra-puerto {
  max-width: 1280px;
  width: 93%;
  margin: auto;
  padding: 10px 0;
  justify-content: space-between;
}
.marca-puerto {
  font: italic 900 1.3rem/1 'Orbitron', system-ui, sans-serif;
  color: #fff;
  text-transform: uppercase;
  white-space: nowrap;
  text-decoration: none;
}
.marca-puerto b { color: #ffcf49; font-weight: inherit; }
.nav-menu { gap: 2px; margin-left: auto; }
.acceso, .mobile-toggle, .offline-menu-button {
  min-height: 44px;
  padding: 8px clamp(7px, .85vw, 14px);
  color: #d2dbf3;
  font: 750 clamp(.75rem, .94vw, .88rem)/1.25 system-ui, sans-serif;
  text-transform: uppercase;
  white-space: nowrap;
  letter-spacing: .02em;
  border-radius: 6px;
  text-decoration: none;
  cursor: pointer;
}
.mobile-toggle, .offline-menu-button, .btn-configuracion { border: 1px solid #475681; background: #1b2546; }
.btn-configuracion {
  display: grid;
  place-items: center;
  flex: 0 0 44px;
  height: 44px;
  border-radius: 7px;
  color: var(--rp-suave);
  font-size: 1.13rem;
}
.mobile-toggle { width: 46px; font-size: 1.25rem; }
.offline-menu-button { margin-left: 12px; font-size: .89rem; text-transform: none; }
.acceso:hover, button:hover { color: white; background: #263159; }
.acceso.actual, .actual summary, .opciones .router-link-active, .solo-movil.router-link-active {
  background: #ffcf4914;
  color: #ffda60;
  box-shadow: inset 0 -3px #ffcf49;
}
.inventarios { position: relative; }
summary::-webkit-details-marker { display: none; }
summary { list-style: none; }
details[open] summary i { transform: rotate(180deg); }
.opciones {
  position: absolute;
  left: 0;
  top: calc(100% + 6px);
  width: 185px;
  padding: 6px;
  background: #171f3c;
  border: 1px solid #465988;
  border-radius: 8px;
  box-shadow: 0 5px #070a1a;
}
.opciones i, .offline-menu-button i { color: #65edcf; }
.barra-puerto :is(a, button, summary):focus-visible { outline: 3px solid #ffcf49; outline-offset: 2px; }
.nav-menu > a i, .solo-movil, .mobile-toggle, .velo { display: none; }
@media (min-width: 1025px) and (max-width: 1170px) {
  .barra-puerto { width: 97%; }
  .acceso { padding-inline: 6px; }
  .marca-puerto { font-size: 1.09rem; }
}
@media (max-width: 1024px) {
  .mobile-toggle { display: block; order: 1; text-align: center; }
  .btn-configuracion { margin-left: auto; }
  .nav-menu { display: none; }
  .velo { display: block; position: fixed; inset: 0; background: #06091bb8; z-index: -1; }
  .nav-menu.mobile-open {
    display: grid;
    gap: 6px;
    position: absolute;
    top: 100%;
    right: 3.5%;
    width: min(355px, 93%);
    background: #111933;
    border: 1px solid #495982;
    border-radius: 0 0 10px 10px;
    padding: 12px;
    max-height: calc(100dvh - 78px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    overflow-y: auto;
    overscroll-behavior: contain;
    box-shadow: 0 5px #070a1a;
  }
  .inventarios { display: none; }
  .acceso, .offline-menu-button { display: flex; margin: 0; gap: 12px; text-transform: none; background: #1d294f; font-size: 1rem; padding-inline: 15px; }
  .nav-menu > a i { display: block; width: 22px; text-align: center; color: #65edcf; }
}
@media print { .predator-nav-wrapper { display: none; } }
</style>
