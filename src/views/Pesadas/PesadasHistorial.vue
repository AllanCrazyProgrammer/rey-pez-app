<template>
  <main class="pesadas-page">
    <PortadaPuerto v-if="!esDespique" titulo="Pesadas" detalle="Registro diario" fondo="almacen" compacta />
    <header class="pesadas-heading">
      <div v-if="esDespique"><p class="pesadas-eyebrow">REGISTRO DIARIO</p><h1>Pesadas</h1><p>Las pesadas y los pagos de cada jornada, en su propia hoja.</p></div>
      <div class="pesadas-heading-acciones">
        <button class="pesadas-button primary" :disabled="!!creando" @click="crearDia">Crear día de hoy <span aria-hidden="true">→</span></button>
        <router-link v-if="!esDespique" class="pesadas-button" to="/despicadoras">Despicadoras</router-link>
        <router-link class="pesadas-button pesadas-gear-button" to="/pesadas/ajustes" aria-label="Ajustes de pesadas"><span aria-hidden="true">⚙️</span></router-link>
      </div>
    </header>
    <section class="pesadas-card">
      <form class="pesadas-toolbar" @submit.prevent="crearDia">
        <label>Fecha del nuevo día <input v-model="fecha" type="date" min="1900-01-01" required aria-label="Fecha de pesadas"></label>
        <button class="pesadas-button" type="button" @click="usarManana">Mañana</button>
        <button class="pesadas-button primary" :disabled="!!creando" type="submit">{{ creando ? 'Creando…' : 'Crear día' }}</button>
      </form>
      <p v-if="error" class="pesadas-alert" role="alert">{{ error }}</p>
      <p v-if="cargando" class="pesadas-empty">Cargando jornadas…</p>
      <template v-else>
        <p v-if="desdeCache" class="pesadas-hint">Mostrando los días disponibles en este dispositivo mientras se verifica la conexión.</p>
        <div class="pesadas-list-heading"><h2>Historial de jornadas</h2><span>{{ jornadas.length }} días</span></div>
        <p v-if="!jornadas.length" class="pesadas-empty">Todavía no hay pesadas registradas. Abre un día para comenzar.</p>
        <ul v-else class="pesadas-history">
          <li v-for="dia in visibles" :key="dia.fecha">
            <div class="pesadas-history-day-heading">
              <router-link :to="`/pesadas/${dia.fecha}`"><strong>{{ fechaTexto(dia.fecha) }}</strong><small v-if="dia.pendiente">Pendiente de sincronizar</small></router-link>
              <div class="pesadas-history-actions">
                <router-link class="pesadas-button primary" :to="`/pesadas/${dia.fecha}/rapida`">⚡ Pesar rápido</router-link>
                <button class="pesadas-button" :aria-label="`Ver kilos por medida del ${fechaTexto(dia.fecha)}`" @click="fechaMedidas = dia.fecha">Kilos por medida</button>
                <button v-if="!esDespique" class="pesadas-button pesadas-delete-day" :disabled="!!eliminando || dia.pendiente || desdeCache" :aria-label="`Eliminar día ${fechaTexto(dia.fecha)}`" @click="eliminarDia(dia)">{{ eliminando === dia.fecha ? 'Eliminando…' : 'Eliminar día' }}</button>
              </div>
            </div>
            <router-link :to="`/pesadas/${dia.fecha}`">
              <div class="pesadas-history-metrics"><span>{{ dia.resumen.banos }} personas</span><span>{{ numero(dia.resumen.kilos) }} kg</span><strong>${{ pago(dia.resumen.pagosRedondeados) }} <small>pago a despicadoras</small></strong><strong>${{ pago(dia.resumen.pagoPromedioRedondeado) }} <small>pago promedio por despicadora</small></strong></div>
              <span aria-hidden="true">→</span>
            </router-link>
          </li>
        </ul>
        <button v-if="visibles.length < jornadas.length" class="pesadas-button" @click="limite += 20">Mostrar más días</button>
      </template>
    </section>
    <PesadasMedidas v-if="diaMedidas" :dia="diaMedidas" :desde-cache="desdeCache" @cerrar="fechaMedidas = ''" />
  </main>
</template>

<script>
import PortadaPuerto from '@/components/layout/PortadaPuerto.vue';
import { observarHistorialPesadas, eliminarDiaPesadas, crearDiaPesadas } from '@/services/pesadas.service';
import { PESADAS_PENDING_PREFIX, leerOperacionesPesadas, camposOperacionesPesadas } from '@/services/pesadasOutbox';
import { aplicarCamposPesadas, fechaPesadasHoy, fechaPesadasValida, formatoFechaPesadas, formatoPagoPesada, formatoPesada, resumenPesadas } from '@/utils/pesadas';
import './pesadas.css';
import PesadasMedidas from './PesadasMedidas.vue';
import { ES_DESPIQUE } from '@/config/variante';

export default {
  name: 'PesadasHistorial',
  components: { PortadaPuerto, PesadasMedidas },
  // En la app de despique no se eliminan días ni se entra al catálogo de despicadoras.
  data: () => ({ esDespique: ES_DESPIQUE, hoy: fechaPesadasHoy(), fecha: fechaPesadasHoy(), creando: '', eliminando: '', registros: [], locales: {}, cargando: true, desdeCache: false, error: '', limite: 20, fechaMedidas: '' }),
  computed: {
    jornadas() {
      const days = Object.fromEntries(this.registros.map(day => [day.fecha, day]));
      Object.entries(this.locales).forEach(([fecha, fields]) => {
        days[fecha] = { ...aplicarCamposPesadas(days[fecha], fields), fecha, pendiente: true };
      });
      return Object.values(days).filter(day => fechaPesadasValida(day.fecha) && !day.eliminado)
        .map(day => ({ ...day, resumen: resumenPesadas(day) })).sort((a, b) => b.fecha.localeCompare(a.fecha));
    },
    visibles() { return this.jornadas.slice(0, this.limite); },
    diaMedidas() { return this.jornadas.find(dia => dia.fecha === this.fechaMedidas); }
  },
  mounted() {
    this.leerLocales();
    window.addEventListener('storage', this.leerLocales);
    this._unsubscribe = observarHistorialPesadas((days, fromCache) => {
      this.registros = days;
      this.desdeCache = fromCache;
      this.cargando = false;
      this.error = '';
      this.leerLocales();
    }, () => { this.error = 'No se pudo cargar el historial. Vuelve a intentarlo recargando la página.'; this.cargando = false; });
  },
  beforeDestroy() {
    if (this._unsubscribe) this._unsubscribe();
    window.removeEventListener('storage', this.leerLocales);
  },
  methods: {
    usarManana() {
      const [year, month, day] = this.hoy.split('-').map(Number);
      const tomorrow = new Date(year, month - 1, day + 1);
      this.fecha = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
    },
    async crearDia() {
      if (this.creando) return;
      const target = this.fecha || this.hoy;
      if (!fechaPesadasValida(target)) { this.error = 'Selecciona una fecha válida.'; return; }
      this.creando = target;
      this.error = '';
      try {
        await crearDiaPesadas(target);
        this.$router.push(`/pesadas/${target}`);
      } catch (_error) {
        this.error = 'No se pudo crear el día. Revisa la conexión e inténtalo de nuevo.';
      } finally { this.creando = ''; }
    },
    async eliminarDia(dia) {
      if (ES_DESPIQUE || this.eliminando || dia.pendiente || this.desdeCache) return;
      if (!window.confirm(`¿Eliminar las pesadas del ${this.fechaTexto(dia.fecha)}? Se eliminarán las personas, kilos y pagos de esa jornada. Esta acción no se puede deshacer.`)) return;
      this.eliminando = dia.fecha;
      this.error = '';
      try {
        await eliminarDiaPesadas(dia.fecha);
        this.leerLocales();
      } catch (_error) {
        this.error = 'No se pudo eliminar el día. Revisa la conexión e inténtalo de nuevo.';
      } finally { this.eliminando = ''; }
    },
    numero: formatoPesada,
    pago: formatoPagoPesada,
    fechaTexto: formatoFechaPesadas,
    leerLocales() {
      const locales = {};
      try {
        const operations = leerOperacionesPesadas(localStorage);
        const dates = new Set(Object.keys(operations).map(key => key.slice(PESADAS_PENDING_PREFIX.length).split(':')[0]));
        dates.forEach(fecha => {
          if (!fechaPesadasValida(fecha)) return;
          locales[fecha] = camposOperacionesPesadas(Object.fromEntries(Object.entries(operations).filter(([key]) => key.startsWith(`${PESADAS_PENDING_PREFIX}${fecha}:`))));
        });
      } catch (_error) { /* Firestore history remains usable if local storage is unavailable. */ }
      this.locales = locales;
    }
  }
};
</script>
