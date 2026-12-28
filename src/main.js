import Vue from "vue";
import App from "./App.vue";
import router from "./router";
import { Capacitor } from "@capacitor/core";
import { createPinia, PiniaVuePlugin } from "pinia";
import { useAuthStore } from "./stores/auth";
import { appIphone, esIphone } from './utils/appIphone';

// Helper de autenticación para desarrollo
if (process.env.NODE_ENV === 'development') {
  import('./utils/authHelper.js');
  // A previous production preview on localhost can keep serving its offline
  // shell instead of the development server, even after an ordinary reload.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(registrations => Promise.all(
      registrations.filter(registration => {
        const worker = registration.active || registration.waiting || registration.installing;
        return worker && new URL(worker.scriptURL).pathname === '/service-worker.js';
      }).map(registration => registration.unregister())
    )).catch(error => console.warn('No se pudo desactivar la versión offline de desarrollo:', error));
  }
}

// Solo las piezas de BootstrapVue que usa la app (b-modal, b-row/b-col/b-container,
// b-button, b-form-*, $bvModal y $bvToast). Registrar todo BootstrapVue + IconsPlugin
// agregaba cientos de KB al arranque sin usarse.
import {
  ModalPlugin,
  ToastPlugin,
  LayoutPlugin,
  ButtonPlugin,
  FormGroupPlugin,
  FormInputPlugin,
  FormTextareaPlugin
} from "bootstrap-vue";
import "bootstrap/dist/css/bootstrap.css";
import "bootstrap-vue/dist/bootstrap-vue.css";
import "./styles/bootstrap-vue-bs5.css";
import "./styles/puerto.css";
import "./styles/temas.css";
import "./styles/tema-minimalista.css";
import { aplicarColorCliente } from './directives/colorCliente';

// Import Font Awesome
import '@fortawesome/fontawesome-free/css/all.css';

// Bundled fonts keep every screen independent from external stylesheet requests.
import '@fontsource/orbitron/latin-400.css';
import '@fontsource/orbitron/latin-700.css';
import '@fontsource/orbitron/latin-900.css';
import '@fontsource/vt323/latin-400.css';
import '@fontsource/share-tech-mono/latin-400.css';
import '@fontsource/pacifico/latin-400.css';
import '@fontsource/pirata-one/latin-400.css';
import '@fontsource/sail/latin-400.css';

// En Windows el cursor claro del sistema se pierde sobre varias superficies
// blancas de la aplicación. La clase permite usar cursores oscuros solo en esa
// plataforma y conserva el cursor nativo en macOS, iOS y Android.
const desktopPlatform = window.desktop?.platform;
const browserPlatform = navigator.userAgentData?.platform || navigator.platform || '';
const esWindows = desktopPlatform === 'win32' || /windows|win32|win64/i.test(browserPlatform);
document.documentElement.classList.toggle('platform-windows', esWindows);
document.documentElement.classList.toggle('desktop-app', Boolean(window.desktop));
document.documentElement.classList.toggle('iphone', esIphone || appIphone);
document.documentElement.classList.toggle('iphone-instalada', appIphone);

[ModalPlugin, ToastPlugin, LayoutPlugin, ButtonPlugin, FormGroupPlugin, FormInputPlugin, FormTextareaPlugin]
  .forEach(plugin => Vue.use(plugin));
Vue.use(PiniaVuePlugin);

Vue.directive('color-cliente', aplicarColorCliente);

const pinia = createPinia();

Vue.config.productionTip = false;

const app = new Vue({
  router,
  pinia,
  render: (h) => h(App),
  created() {
    const store = localStorage.getItem('user');
    if (store) {
      const authStore = useAuthStore();
      authStore.checkAuth();
      // Con VUE_APP_LOGIN_LOCAL=off exige sesión de Firebase Auth (no hace nada en la transición).
      authStore.exigirSesionFirebase(router);
    }
  }
}).$mount("#app");

// En la APK (no en web ni escritorio): avisar al actualizador que esta versión arrancó y buscar
// versiones nuevas. La importación es diferida para no meter el plugin de Capacitor en la web.
if (Capacitor.getPlatform() === 'android') {
  import('./mobile/arranqueActualizacion')
    .then(m => m.iniciarActualizacionesAndroid())
    .catch(error => console.warn('No se pudo iniciar el actualizador:', error));
}

// Tocar el widget del iPhone abre el pedido de crudos del día.
if (process.env.VUE_APP_TARGET === 'ios') {
  import('./services/widgetIos')
    .then(m => m.escucharWidget(router))
    .catch(error => console.warn('No se pudo escuchar el widget:', error));
}
