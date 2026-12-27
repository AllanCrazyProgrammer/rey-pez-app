<template>
  <div id="app" :class="{ 'con-efectos': efectosActivos, 'app--pesadas': !mostrarFooter, 'app--embarques': esEmbarques }">
    <Navbar v-if="!sinNavegacion" @open-offline-options="abrirOpcionesOffline" @abrir-temas="$refs.temas.abrir()" />
    <div class="content-wrapper" :class="{ 'content-wrapper--pesadas': !mostrarFooter, 'content-wrapper--arcade': esArcade, 'rey-puerto': !esArcade && !usaMarcoEmbarques }">
      <router-view ref="activeView" :class="{ 'rp-hoja': usaHojaPuerto }"
        @open-offline-options="abrirOpcionesOffline" @abrir-temas="$refs.temas.abrir()" />
    </div>
    <Footer v-if="mostrarFooter && !sinNavegacion && !appIphone" />
    <ConfiguracionTema ref="temas" />
    <EfectoPulsacion v-if="efectosActivos && !esArcade" />

    <DriveBackupNotice @open-settings="abrirOpcionesOffline" />
    <PdfPreview />
    <WebUpdateNotice v-if="!desktopApp && !esNativo" :before-update="guardarAntesDeActualizarWeb" />
    <AppUpdateNotice v-else-if="fuenteActiva" :fuente="fuenteActiva" :before-update="guardarAntesDeActualizarWeb" />
    <dialog ref="offlineDialog" class="offline-dialog" aria-labelledby="offline-dialog-title">
      <header class="offline-dialog-header">
        <h2 id="offline-dialog-title">Conexión y respaldos</h2>
        <button type="button" autofocus aria-label="Cerrar conexión y respaldos" @click="$refs.offlineDialog.close()">✕</button>
      </header>
      <EmbarquesOfflineStatus v-if="offlineOpened" :before-export="guardarAntesDeExportar" :editor-open="esEditorEmbarques" @drive-auth-start="$refs.offlineDialog.close()" @drive-auth-end="$refs.offlineDialog.showModal()" />
    </dialog>

    <transition-group name="toast" tag="div" class="toast-container">
      <div
        v-for="n in notifications"
        :key="n.id"
        :class="['toast', `toast--${n.type}`]"
      >
        <span>{{ n.message }}</span>
        <button type="button" class="toast-close" @click="cerrarNotificacion(n.id)">Cerrar</button>
      </div>
    </transition-group>
  </div>
</template>

<script>
import DriveBackupNotice from './components/layout/DriveBackupNotice.vue';
import PdfPreview from './components/layout/PdfPreview.vue';
import WebUpdateNotice from './components/layout/WebUpdateNotice.vue';
import AppUpdateNotice from './components/layout/AppUpdateNotice.vue';
import { Capacitor } from '@capacitor/core';
import { fuenteActualizacionEscritorio } from './services/actualizacionEscritorio';
import EmbarquesSync from './services/EmbarquesSync';
import EmbarquesOfflineStatus from './components/layout/EmbarquesOfflineStatus.vue';
import Navbar from "./components/layout/NavBar.vue";
import ConfiguracionTema from './components/layout/ConfiguracionTema.vue';
import Footer from './components/layout/Footer.vue';
import EfectoPulsacion from './components/layout/EfectoPulsacion.vue';
import { CLAVES_TEMA, useTemaStore } from './stores/tema';
import { useAuthStore } from './stores/auth';
import { useUIStore } from './stores/ui';
import { appIphone } from './utils/appIphone';

export default {
  name: "app",
  components: {
    Navbar,
    ConfiguracionTema,
    EfectoPulsacion,
    DriveBackupNotice,
    PdfPreview,
    WebUpdateNotice,
    AppUpdateNotice,
    EmbarquesOfflineStatus,
    Footer
  },
  data: () => ({ offlineOpened: false, desktopApp: Boolean(window.desktop), esNativo: Capacitor.isNativePlatform(), fuenteActualizacion: Object.freeze(fuenteActualizacionEscritorio()), fuenteAndroid: null }),
  watch: { '$route'() { this.$refs.offlineDialog?.close(); } },
  methods: {
    sincronizarTema(evento) {
      if (CLAVES_TEMA.includes(evento.key) || evento.key === null) useTemaStore().cargar();
    },
    actualizarMovimiento() {
      useTemaStore().movimientoReducido = Boolean(this._movimiento?.matches);
    },
    detenerAudioOculto() {
      if (document.hidden) useTemaStore().detenerSonidos();
    },
    cerrarNotificacion(id) { useUIStore().dismissNotification(id); },
    async abrirOpcionesOffline() {
      this.offlineOpened = true;
      await this.$nextTick();
      this.$refs.offlineDialog.showModal();
    },
    async guardarAntesDeActualizarWeb() {
      const editor = this.$refs.activeView;
      if (editor?._guardandoInicial || editor?._creandoEmbarque) throw new Error('Espera a que termine de crearse el embarque antes de actualizar.');
      await this.guardarAntesDeExportar();
    },
    async guardarAntesDeExportar() {
      const editor = this.$refs.activeView;
      if (this.esEditorEmbarques && editor?.guardarAntesDeExportar) await editor.guardarAntesDeExportar();
    }
  },
  computed: {
    appIphone() { return appIphone; },
    sinNavegacion() {
      return this.esArcade || this.$route.name === 'InstalarIphone' ||
        (this.appIphone && (!this.$route.name || this.$route.name === 'Login'));
    },
    efectosActivos() { return useTemaStore().efectosActivos; },
    // En la APK manda la fuente de Android (mismo canal que usaba Inventarios); en escritorio
    // la de Electron; en web no hay fuente instalada y se usa el aviso de WebUpdateNotice.
    fuenteActiva() { return this.fuenteAndroid || this.fuenteActualizacion; },
    esEditorEmbarques() { return ['NuevoEmbarque', 'EditarEmbarque'].includes(this.$route.name); },
    usaMarcoEmbarques() {
      return this.esEditorEmbarques || ['EmbarquesMenu', 'ListaEmbarques', 'CuentaFletes', 'RecuperacionEmergencia'].includes(this.$route.name);
    },
    // Las portadas nuevas y las hojas de impresión tienen su propia composición.
    usaHojaPuerto() {
      return !this.usaMarcoEmbarques && !this.esArcade && ![
        'home', 'Login', 'InstalarIphone', 'MiCuenta', 'MenuRapido', 'ProcesosMenu', 'PedidosMenu', 'SacadasMenu',
        'Existencias', 'ExistenciasCrudos', 'CuentasMexico', 'BarcosMenu',
        'PedidoCrudosImpresion', 'PedidoLimpioImpresion'
      ].includes(this.$route.name);
    },
    esEmbarques() { return /embarque/i.test(this.$route.path); },
    esArcade() {
      return this.$route.name === 'MareaArcade';
    },
    notifications() {
      return useUIStore().notifications;
    },
    mostrarFooter() {
      return this.$route.name !== 'PesadasDia';
    },
  },
  created() {
    useTemaStore().cargar();
    this._movimiento = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.actualizarMovimiento();
    // Inicializar el store de autenticación al cargar la aplicación
    const authStore = useAuthStore();
    authStore.checkAuth();
  },
  beforeDestroy() {
    window.removeEventListener('storage', this.sincronizarTema);
    document.removeEventListener('visibilitychange', this.detenerAudioOculto);
    if (this._movimiento?.removeEventListener) this._movimiento.removeEventListener('change', this.actualizarMovimiento);
    else this._movimiento?.removeListener?.(this.actualizarMovimiento);
    useTemaStore().cerrarAudio();
    document.removeEventListener('wheel', this._onNumberWheel);
    if (this._removeDesktopClose) this._removeDesktopClose();
    if (this._autoAplicador) this._autoAplicador.detener();
  },
  mounted() {
    window.addEventListener('storage', this.sincronizarTema);
    document.addEventListener('visibilitychange', this.detenerAudioOculto);
    if (this._movimiento?.addEventListener) this._movimiento.addEventListener('change', this.actualizarMovimiento);
    else this._movimiento?.addListener?.(this.actualizarMovimiento);
    // En la APK, cargar la fuente de actualizaciones de Android para el aviso (el arranque del
    // actualizador en sí lo hace main.js). La importación es diferida para no meter el plugin
    // de Capacitor en la web ni en escritorio.
    if (Capacitor.getPlatform() === 'android') {
      import('./mobile/arranqueActualizacion')
        .then(m => {
          this.fuenteAndroid = m.fuenteActualizacionAndroid;
          // Que la APK se actualice sola: aplica la versión ya descargada al
          // arrancar o al mandar la app a segundo plano (nunca con la app en uso).
          return import('./mobile/autoAplicarActualizacion');
        })
        .then(m => {
          this._autoAplicador = m.crearAutoAplicador({
            fuente: this.fuenteAndroid,
            antesDeAplicar: () => this.guardarAntesDeActualizarWeb(),
          });
          this._autoAplicador.iniciar();
        })
        .catch(error => console.warn('No se pudo cargar el actualizador de Android:', error));
    }
    // La descarga/sincronización de embarques no debe competir con la carga de la
    // pantalla: se arranca cuando el navegador queda ocioso (máx. 4 s de espera).
    const arrancarSync = () => EmbarquesSync.start();
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(arrancarSync, { timeout: 4000 });
    } else {
      setTimeout(arrancarSync, 1500);
    }
    if (window.desktop?.onPrepareClose) {
      this._removeDesktopClose = window.desktop.onPrepareClose(async () => {
        await this.$nextTick();
        const editor = this.$refs.activeView;
        if (editor?._guardandoInicial || editor?._creandoEmbarque) {
          throw new Error('Se está creando el embarque. Espera un momento e intenta cerrar de nuevo.');
        }
        if (editor?.embarqueId && editor.guardarSnapshotOffline) {
          await editor.guardarSnapshotOffline({ pendingSync: Boolean(editor.hasPendingChanges) });
        }
      });
    }
    // Prevenir el cambio de valor al hacer scroll en inputs de tipo número globalmente
    this._onNumberWheel = () => {
      if (document.activeElement?.type === 'number') document.activeElement.blur();
    };
    document.addEventListener('wheel', this._onNumberWheel, { passive: true });
  }
};
</script>
<style src="./styles/aplicacion.css"></style>
<style src="./styles/modulos.css"></style>
<style src="./styles/cuentas.css"></style>
<style src="./styles/iphone.css"></style>
<style>
/* Los controles flotantes de captura evitan repintar desenfoques al desplazarse. */
.app--embarques .nuevo-embarque-container *,
.app--embarques .lista-embarques * {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

.offline-dialog { width: min(760px, calc(100vw - 32px)); max-height: 85vh; padding: 20px; border: 1px solid #c5d5dc; border-radius: 14px; color: #123e50; background: #f8fbfc; box-shadow: 0 20px 70px #0005; }
.offline-dialog::backdrop { background: #07132188; }
.offline-dialog-header { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.offline-dialog-header h2 { margin: 0; font-size: 20px; }
.offline-dialog-header button { border: 0; border-radius: 6px; padding: 6px 10px; background: transparent; color: #123e50; }
.offline-dialog-header button:hover { background: #e3edf1; }
.offline-dialog-header button:focus-visible { outline: 2px solid #24718c; }
.offline-dialog .offline-status { margin-bottom: 0; }

html, body {
  height: 100%;
  margin: 0;
  padding: 0;
}

/* Cursores de alto contraste para Windows. Se usa relleno oscuro para fondos
   claros y un borde blanco delgado para que sigan visibles en el fondo azul. */
html.platform-windows body,
html.platform-windows body * {
  cursor: url('./assets/cursors/dark-arrow.svg') 3 2, default !important;
}

html.platform-windows a,
html.platform-windows button,
html.platform-windows select,
html.platform-windows summary,
html.platform-windows [role="button"],
html.platform-windows label[for],
html.platform-windows input[type="button"],
html.platform-windows input[type="submit"],
html.platform-windows input[type="reset"],
html.platform-windows input[type="checkbox"],
html.platform-windows input[type="radio"] {
  cursor: url('./assets/cursors/dark-pointer.svg') 7 2, pointer !important;
}

html.platform-windows input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]),
html.platform-windows textarea,
html.platform-windows [contenteditable="true"] {
  cursor: url('./assets/cursors/dark-text.svg') 12 14, text !important;
}

html.platform-windows button:disabled,
html.platform-windows input:disabled,
html.platform-windows select:disabled,
html.platform-windows [aria-disabled="true"] {
  cursor: url('./assets/cursors/dark-arrow.svg') 3 2, not-allowed !important;
}

#app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

#app.app--pesadas {
  min-height: 100vh;
  overflow: visible;
  overscroll-behavior-x: none;
}

.content-wrapper {
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  background: #0b1024 radial-gradient(#2d396b66 .85px, transparent 1px) 0 0 / 16px 16px;
}
.content-wrapper--arcade { background: #fbf8ef; }
.content-wrapper--arcade > .marea { flex: 1; }
.content-wrapper--pesadas { overflow: visible; }
.content-wrapper > * { position: relative; min-width: 0; }
@media print { .content-wrapper { background: white; overflow: visible; } }

.toast-container {
  position: fixed;
  bottom: 1.5rem;
  right: 1.5rem;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  pointer-events: none;
}

.toast {
  display: flex;
  align-items: center;
  gap: 12px;
  pointer-events: auto;
  padding: 0.65rem 1.1rem;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  color: #fff;
  max-width: 320px;
  word-break: break-word;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.toast--info    { background: rgba(62, 120, 255, 0.85); }
.toast-close { color: inherit; background: transparent; border: 1px solid currentColor; border-radius: 5px; padding: 4px 7px; cursor: pointer; }
.toast--success { background: rgba(34, 197, 94, 0.85); }
.toast--warning { background: rgba(234, 179, 8, 0.85); color: #1a1a1a; }
.toast--error   { background: rgba(239, 68, 68, 0.85); }

.toast-enter-active, .toast-leave-active { transition: all 0.25s ease; }
.toast-enter, .toast-leave-to            { opacity: 0; transform: translateX(20px); }
</style>
