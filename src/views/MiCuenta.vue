<template>
  <main class="cuenta-app rp-pagina">
    <router-link to="/" class="volver"><i class="fas fa-chevron-left" aria-hidden="true"></i> Inicio</router-link>
    <h1>Mi cuenta</h1>
    <section>
      <h2><i class="fas fa-circle-user" aria-hidden="true"></i> {{ usuario }}</h2>
      <p>Tu sesión se guarda en este iPhone. Ciérrala antes de prestarlo.</p>
      <button type="button" class="rp-boton rp-peligro" :disabled="cerrando" @click="salir">
        <i class="fas fa-arrow-right-from-bracket" aria-hidden="true"></i>
        {{ cerrando ? 'Comprobando cambios…' : 'Cerrar sesión' }}
      </button>
      <p v-if="aviso" role="alert">{{ aviso }}</p>
    </section>
    <section v-if="iosNativo">
      <h2><i class="fas fa-weight-scale" aria-hidden="true"></i> Báscula Bluetooth</h2>
      <p>Compara el peso con la pantalla de la báscula. Esta prueba no guarda pesadas.</p>
      <BotonBascula />
      <div v-if="bascula.conectada" class="lectura">
        <strong>{{ peso }}</strong>
        <span>{{ bascula.nombre }} · Toca el botón para desconectar</span>
      </div>
    </section>
    <section>
      <h2><i class="fas fa-mobile-screen" aria-hidden="true"></i> Instalar en otro iPhone</h2>
      <p v-if="iosNativo">El enlace instala la versión web, sin conexión Bluetooth.</p>
      <p>Comparte la guía de instalación. Cada persona necesita su propia cuenta autorizada.</p>
      <EnlaceIphone permitir-compartir />
    </section>
  </main>
</template>

<script>
import BotonBascula from '@/components/Bascula/BotonBascula.vue';
import { useBasculaStore } from '@/stores/bascula';
import { iosNativo } from '@/utils/appIphone';
import { useAuthStore } from '@/stores/auth';
import { cerrarSesionFirebase } from '@/firebaseAuth';
import EmbarquesSync, { estadoOffline } from '@/services/EmbarquesSync';
import { leerOperacionesPesadas } from '@/services/pesadasOutbox';
import EnlaceIphone from '@/components/layout/EnlaceIphone.vue';

export default {
  name: 'MiCuenta',
  components: { EnlaceIphone, BotonBascula },
  data: () => ({ iosNativo, cerrando: false, aviso: '', ahora: Date.now() }),
  mounted() {
    if (iosNativo) this._reloj = setInterval(() => { this.ahora = Date.now(); }, 500);
  },
  beforeDestroy() { clearInterval(this._reloj); },
  computed: {
    bascula() { return useBasculaStore(); },
    peso() {
      const { kilos, ultimaLecturaMs } = this.bascula;
      if (kilos === null || this.ahora - ultimaLecturaMs >= 4000) return 'Esperando peso…';
      return kilos.toFixed(2) + ' kg';
    },
    usuario() { return useAuthStore().currentUser?.username; }
  },
  methods: {
    async salir() {
      if (this.cerrando || !window.confirm('¿Cerrar tu sesión de Rey Pez en este iPhone?')) return;
      this.cerrando = true;
      this.aviso = '';
      try {
        // Pesadas y Embarques también tienen colas locales fuera de Firestore.
        if (Object.keys(leerOperacionesPesadas(localStorage)).length) {
          this.aviso = 'Hay pesadas pendientes. Abre la jornada con internet para sincronizarlas antes de salir.';
          return;
        }
        await EmbarquesSync.refresh();
        if (estadoOffline.pending || estadoOffline.conflicts.length) {
          this.aviso = 'Hay embarques pendientes. Revisa Conexión y respaldos en Embarques antes de salir.';
          return;
        }
        if (!(await cerrarSesionFirebase())) {
          this.aviso = 'Hay cambios sin subir. Conéctate a internet y vuelve a intentarlo.';
          return;
        }
        if (iosNativo) this.bascula.olvidar();
        useAuthStore().limpiarSesionLocal();
        await this.$router.replace('/login');
      } catch {
        this.aviso = 'No se pudo completar el cierre de sesión. Vuelve a intentarlo.';
      } finally {
        this.cerrando = false;
      }
    }
  }
};
</script>

<style scoped>
.cuenta-app { max-width: 520px; }
.volver, h2 { display: flex; align-items: center; gap: 10px; color: var(--rp-texto); }
.volver { min-height: 44px; width: fit-content; text-decoration: none; }
.volver i, h2 i { color: var(--rp-menta); }
h1 { font-size: 1.65rem; font-weight: 800; margin: 12px 0 20px; }
h2 { font-size: 1.12rem; font-weight: 750; overflow-wrap: anywhere; }
section { margin-bottom: 16px; border: 1px solid var(--rp-borde); background: var(--rp-panel); padding: 20px; border-radius: 14px; }
p { color: var(--rp-suave); margin: 12px 0 18px; }
button { width: 100%; }
.lectura { display: grid; gap: 4px; margin-top: 14px; text-align: center; color: var(--rp-suave); }
.lectura strong { font-size: 1.6rem; font-variant-numeric: tabular-nums; color: var(--rp-menta); }
[role="alert"] { color: var(--rp-rojo); margin-bottom: 0; }
</style>
