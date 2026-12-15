import Vue from 'vue';
import Router from 'vue-router';
import { createPinia, PiniaVuePlugin } from 'pinia';
import ConfiguracionTema from '../../src/components/layout/ConfiguracionTema.vue';
import '../../src/styles/puerto.css';
import '../../src/styles/temas.css';
import Menu from '../../src/views/Procesos/ProcesosMenu.vue';
import Arcade from '../../src/views/Procesos/MareaArcade.vue';
Vue.use(Router);
Vue.use(PiniaVuePlugin);
new Vue({
  pinia: createPinia(),
  router: new Router({ mode: 'history', routes: [
    { path: '/procesos', component: Menu },
    { path: '/procesos/arcade', component: Arcade }
  ] }),
  render(h) {
    return h('div', { attrs: { id: 'app' } }, [
      h('router-view', { on: { 'abrir-temas': () => this.$refs.temas.abrir() } }),
      h(ConfiguracionTema, { ref: 'temas' })
    ]);
  }
}).$mount('#app');
