<template>
  <main class="pesadas-page pesadas-day-page" :class="{ 'pesadas-day-page--completa': pantallaCompleta }">
    <header class="pesadas-heading">
      <div><router-link class="pesadas-back" to="/pesadas"><span class="pesadas-back-icon">←</span> Historial de pesadas</router-link><h1>Pesadas <span v-if="fechaValida">{{ fechaTexto }}</span></h1><p>Agrega un nombre y presiona Enter para continuar con la siguiente persona.</p></div>
      <div class="pesadas-day-controls"><label>Fecha <input :value="fecha" type="date" min="1900-01-01" aria-label="Cambiar fecha de pesadas" @change="cambiarFecha"></label><span class="pesadas-status" role="status" aria-live="polite">{{ estadoTexto }}</span></div>
    </header>
    <section v-if="!fechaValida" class="pesadas-card"><p class="pesadas-alert">La fecha no es válida. Vuelve al historial y selecciona un día.</p></section>
    <section v-else-if="cargando" class="pesadas-card"><p class="pesadas-empty">Abriendo la hoja del día…</p><p v-if="errorCarga" class="pesadas-alert" role="alert">{{ errorCarga }}</p><button v-if="errorCarga" class="pesadas-button" @click="reintentar">Reintentar</button></section>
    <section v-else-if="datosGuardados.eliminado" class="pesadas-card">
      <p class="pesadas-alert" role="alert">Esta jornada fue eliminada.</p>
      <button class="pesadas-button primary" :disabled="restaurando" @click="restaurarDia">{{ restaurando ? 'Creando…' : 'Crear esta jornada de nuevo' }}</button>
      <router-link class="pesadas-button" to="/pesadas">Volver al historial</router-link>
    </section>
    <template v-else>
      <section class="pesadas-card pesadas-summary-cards" aria-label="Totales del día">
        <div><small>Despicadoras</small><strong>{{ resumen.banos }}</strong></div><div><small>Kilos del día</small><strong>{{ numero(resumen.kilos) }} <span>kg</span></strong></div><div v-if="!esDespique"><small>Pago a despicadoras</small><strong>${{ pago(resumen.pagosRedondeados) }}</strong></div><div v-if="!esDespique"><small>Pago promedio</small><strong>${{ pago(resumen.pagoPromedioRedondeado) }}</strong></div><div v-if="esDespique" class="pesadas-best-card"><small>Más kilos</small><strong>{{ masKilos ? masKilos.nombre : '—' }}</strong><span v-if="masKilos">{{ numero(masKilos.kilos) }} kg</span></div><div v-else class="pesadas-best-card"><small>Mejor despicadora</small><strong>{{ resumen.mejor ? resumen.mejor.nombre : '—' }}</strong><span v-if="resumen.mejor">{{ numero(resumen.mejor.kilos) }} kg · ${{ pago(resumen.mejor.pagoRedondeado) }}</span></div>
      </section>
      <!-- Pantalla completa (web y escritorio): la hoja tapa todo y el navegador pasa a pantalla
           completa; "Regresar" (o Esc) la deja como estaba. -->
      <section class="pesadas-card pesadas-sheet-card" :class="{ 'pesadas-sheet-card--completa': pantallaCompleta }">
        <div class="pesadas-toolbar">
          <!-- Deshacer / rehacer lo que se cambió en esta hoja (en este dispositivo, desde que se abrió). -->
          <span class="pesadas-historial-botones">
            <button class="pesadas-button" type="button" :disabled="!pasos.atras" title="Deshacer el último cambio" @click="deshacer">↶ Deshacer</button>
            <button class="pesadas-button" type="button" :disabled="!pasos.adelante" title="Rehacer" @click="rehacer">↷ Rehacer</button>
          </span>
          <button class="pesadas-button" @click="busquedaAbierta = true">Buscar despicadora</button>
          <!-- La báscula sigue conectada al pasar a Pesar rápido. -->
          <BotonBascula v-if="esDespique || esNativo" />
          <router-link class="pesadas-button primary" :to="`/pesadas/${fecha}/rapida`">⚡ Pesar rápido</router-link>
          <button class="pesadas-button" @click="granelVisible = true">Pesada a granel</button>
          <button v-if="!esDespique" class="pesadas-button primary" @click="agregarPersona()">+ Despicadora</button><button v-if="!esDespique" class="pesadas-button" :disabled="!puedeImprimir" @click="abrirResumen">Resumen / imprimir</button><button v-if="estado.error || errorCarga" class="pesadas-button" @click="reintentar">Reintentar guardado</button>
          <!-- La app de despique no imprime ni saca cuentas. -->
          <button v-if="!esDespique" class="pesadas-button pesadas-cuentas-button" :disabled="!puedeImprimir" @click="abrirCuentas"><span class="cuentas-bracket" aria-hidden="true">[</span><span class="cuentas-symbol" aria-hidden="true">$</span> Sacar cuentas <span class="cuentas-bracket" aria-hidden="true">]</span></button>
          <button v-if="puedePantallaCompleta" class="pesadas-button pesadas-completa-button" type="button" :title="pantallaCompleta ? 'Volver a la vista normal' : 'Ver la tabla en toda la pantalla'" data-pantalla-completa @click="alternarPantallaCompleta">{{ pantallaCompleta ? '↙ Regresar' : '⛶ Fullscreen' }}</button>
          <span v-if="!esDespique" class="pesadas-hint">Kg y precios: máximo 1 decimal</span>
        </div>
        <p v-if="errorCarga || estado.error" class="pesadas-alert" role="alert">{{ errorCarga || estado.error }}</p>
        <p v-if="estado.storageError" class="pesadas-alert" role="alert">El respaldo local no está disponible. Mantén esta hoja abierta hasta confirmar el guardado.</p>
        <p v-if="erroresLista.length" class="pesadas-alert" role="alert">{{ erroresLista[0] }} Los campos marcados no se han guardado.</p>
        <p v-if="pagosNegativos && !esDespique" class="pesadas-alert">Hay pagos menores a cero después de descontar baños. Completa las pesadas o corrige las personas antes de imprimir.</p>
        <p v-if="filasSinNombre" class="pesadas-alert">Hay kilos en una fila sin nombre. Escribe el nombre o elimina esa fila antes de imprimir.</p>
        <PesadasTabla ref="tabla" :columnas="columnas" :personas="personas" :pesos="datos.pesos || {}" :totales="totales" :totales-columnas="resumen.kilosPorColumna" :borradores="borradores" :errores="errores" @editar="editar" @confirmar="confirmar" @enter-nombre="enterNombre" @enter-medida="enterMedida" @enter-precio="enterPrecio" @enter-peso="enterPeso" @flecha="flechaCelda" @eliminar-persona="eliminarPersona" @insertar-persona="insertarPersona" @eliminar-columna="eliminarColumna" @agregar-columna="agregarColumna" />
        <!-- Despique: sin pagos; solo despicadoras, quien lleva más kilos y el total de kilos. -->
        <footer v-if="esDespique" class="pesadas-sheet-footer"><strong>{{ resumen.banos }} despicadoras</strong><strong>Más kilos: {{ masKilos ? `${masKilos.nombre} · ${numero(masKilos.kilos)} kg` : '—' }}</strong><strong>Total: {{ numero(resumen.kilos) }} kg</strong></footer>
        <footer v-else class="pesadas-sheet-footer"><strong>{{ resumen.banos }} despicadoras</strong><strong>Total a pagar: ${{ pago(resumen.pagosRedondeados) }}</strong><strong>A pagar promedio: ${{ pago(resumen.pagoPromedioRedondeado) }}</strong><strong>Mejor: {{ resumen.mejor ? resumen.mejor.nombre : '—' }}<span v-if="resumen.mejor"> · {{ numero(resumen.mejor.kilos) }} kg · ${{ pago(resumen.mejor.pagoRedondeado) }}</span></strong></footer>
      </section>
    </template>
    <!-- Pesada a granel (después de pesar a cada señora): un card por medida con sus kilos netos;
         al tocar uno se ve su desglose con la hora de cada pesada. -->
    <b-modal v-model="granelVisible" title="Pesada a granel" hide-footer @hidden="granelAbierto = ''; errorCrudo = ''">
      <div class="pesadas-granel-resumen">
        <p v-if="!granel.medidas.length" class="pesadas-empty">Todavía no hay pesada a granel este día.</p>
        <div class="pesadas-granel-cards">
          <button v-for="medida in granel.medidas" :key="medida.id" type="button" class="pesadas-granel-card"
            :class="{ abierto: granelAbierto === medida.id }" :aria-expanded="String(granelAbierto === medida.id)"
            @click="granelAbierto = granelAbierto === medida.id ? '' : medida.id">
            <span>{{ medida.medida }}</span>
            <strong>{{ numero(medida.neto) }} kg</strong>
            <small v-if="medida.crudo" class="pesadas-granel-card-crudo">En crudo {{ numero(medida.crudo) }} kg <b>({{ rendimientoTexto(medida.rendimiento) }})</b></small>
          </button>
        </div>
        <!-- Desglose de la medida tocada: cada pesada con su hora. -->
        <div v-if="granelDesglose" class="pesadas-granel-desglose" :aria-label="`Desglose a granel de ${granelDesglose.medida}`">
          <!-- A un lado de la medida: kilos en crudo (se capturan aquí) y el rendimiento. -->
          <div class="pesadas-granel-desglose-cabeza">
            <h3>{{ granelDesglose.medida }}</h3>
            <label class="pesadas-granel-desglose-crudo">En crudo
              <input :key="granelDesglose.id" :value="granelDesglose.crudo == null ? '' : String(granelDesglose.crudo)"
                type="text" inputmode="decimal" autocomplete="off" placeholder="0.0"
                :aria-label="`Kilos en crudo de ${granelDesglose.medida}`" :class="{ 'pesadas-granel-error': errorCrudo }"
                @input="errorCrudo = ''" @change="guardarCrudo(granelDesglose.id, $event)" @keydown.enter.prevent="$event.target.blur()">
              <span>kg</span>
            </label>
            <span class="pesadas-granel-desglose-rendimiento">Rendimiento
              <strong>{{ granelDesglose.rendimiento == null ? '—' : `(${rendimientoTexto(granelDesglose.rendimiento)})` }}</strong></span>
          </div>
          <p v-if="errorCrudo" class="pesadas-granel-desglose-error" role="alert">{{ errorCrudo }}</p>
          <table>
            <thead><tr><th>Hora</th><th>Taras</th><th>Kilos</th></tr></thead>
            <tbody>
              <tr v-for="fila in granelDesglose.detalle" :key="fila.id">
                <td>{{ hora12(fila.hora) }}</td><td>{{ fila.taras }}</td><td>{{ fila.kilos == null ? '—' : `${numero(fila.kilos)} kg` }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <router-link class="pesadas-button primary pesadas-granel-editar" :to="`/pesadas/${fecha}/granel`">
          {{ granel.medidas.length ? 'Editar pesada a granel' : 'Capturar pesada a granel' }}
        </router-link>
      </div>
    </b-modal>
    <b-modal v-model="busquedaAbierta" title="Buscar despicadora" hide-footer @shown="$refs.buscarNombre.focus()" @hidden="terminoBusqueda = ''">
      <label for="buscar-despicadora">Nombre de la despicadora</label>
      <input id="buscar-despicadora" ref="buscarNombre" v-model="terminoBusqueda" class="form-control" type="search" autocomplete="off" placeholder="Escribe un nombre…" @keydown.enter.prevent="coincidencias.length === 1 && seleccionarPersona(coincidencias[0])">
      <p class="mt-3" role="status">{{ coincidencias.length }} coincidencias</p>
      <ul class="pesadas-search-results">
        <li v-for="persona in coincidencias" :key="persona.id"><button class="pesadas-button" @click="seleccionarPersona(persona)">{{ persona.nombre }} <small>Fila {{ personas.findIndex(row => row.id === persona.id) + 1 }}</small></button></li>
      </ul>
      <p v-if="!coincidencias.length">No se encontró ninguna despicadora con ese nombre.</p>
    </b-modal>
    <b-modal v-model="cuentasAbiertas" title="Billetes y monedas para pagar" size="lg" hide-footer @shown="calcularCuentas" @hidden="cuentasDatos = ''">
      <p>{{ fechaTexto }} · Pagos finales de las despicadoras, después del descuento de baños, más el pago a la persona encargada de los baños.</p>
      <p><strong>Pago de baños: ${{ pago(resumen.banos) }}</strong> ({{ resumen.banos }} despicadoras × $1). Incluido como un pago aparte en los billetes y monedas.</p>
      <p v-if="estado.pending || servidorPendiente" class="pesadas-alert">Incluye cambios pendientes de sincronizar.</p>
      <Cuentas v-if="cuentasAbiertas" ref="cuentas" :datos="cuentasDatos" :fecha="fecha" :pago-banos="resumen.banos" admitir-decimales />
    </b-modal>
    <PesadasResumen v-if="preview" :fecha="fecha" :datos="preview" :pendiente="estado.pending || servidorPendiente" @cerrar="preview = null" />
  </main>
</template>

<script>
import { nanoid } from 'nanoid';
import { Capacitor } from '@capacitor/core';
import { BModal } from 'bootstrap-vue';
import Cuentas from '@/components/Pesadas/Cuentas.vue';
import BotonBascula from '@/components/Bascula/BotonBascula.vue';
import { conectarPesadas, crearDiaPesadas } from '@/services/pesadas.service';
import { PesadasOutbox } from '@/services/pesadasOutbox';
import { formatoHora12, formatoRendimiento, parsearKilosGranel, resumenGranel } from '@/utils/pesadasGranel';
import { crearHistorial, valorEnRuta } from '@/utils/historialCambios';
import { ES_DESPIQUE } from '@/config/variante';
import { decimalPesada, elementosPesadas, fechaPesadasValida, formatoFechaPesadas, formatoPagoPesada, formatoPesada, ordenInsercionPesadas, resumenPesadas } from '@/utils/pesadas';
import PesadasTabla from './PesadasTabla.vue';
import PesadasResumen from './PesadasResumen.vue';
import './pesadas.css';

export default {
  name: 'PesadasDia',
  components: { PesadasTabla, PesadasResumen, BModal, Cuentas, BotonBascula },
  props: { fecha: { type: String, required: true } },
  data: () => ({ esDespique: ES_DESPIQUE, esNativo: Capacitor.isNativePlatform(), puedePantallaCompleta: !Capacitor.isNativePlatform(), pantallaCompleta: false, datosGuardados: {}, granelAbierto: '', granelVisible: false, errorCrudo: '', pasos: { atras: 0, adelante: 0 }, estado: { pending: false, saving: false, error: '', storageError: false },
    cargando: true, errorCarga: '', online: navigator.onLine, desdeCache: true, servidorPendiente: false,
    borradores: {}, errores: {}, preview: null, busquedaAbierta: false, terminoBusqueda: '', cuentasAbiertas: false, cuentasDatos: '', restaurando: false, filaInicialId: 'inicial' }),
  computed: {
    fechaValida() { return fechaPesadasValida(this.fecha); },
    fechaTexto() { return this.fechaValida ? formatoFechaPesadas(this.fecha) : ''; },
    datos() {
      const data = { ...this.datosGuardados };
      if (!Object.keys(data.columnas || {}).length) data.columnas = {
        inicial: { medida: '', precio: 10, orden: '0' },
        inicial2: { medida: '', precio: 10, orden: '1' },
        inicial3: { medida: '', precio: 10, orden: '2' }
      };
      if (!elementosPesadas(data.personas).length) data.personas = { ...data.personas, [this.filaInicialId]: { nombre: '', orden: '0' } };
      return data;
    },
    columnas() { return elementosPesadas(this.datos.columnas); },
    personas() { return elementosPesadas(this.datos.personas); },
    coincidencias() {
      const normalizar = texto => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim();
      const termino = normalizar(this.terminoBusqueda);
      return this.personas.filter(persona => persona.nombre.trim() && normalizar(persona.nombre).includes(termino));
    },
    resumen() { return resumenPesadas(this.datos); },
    masKilos() {
      return this.resumen.personas.reduce((mayor, persona) => (persona.kilos > 0 && (!mayor || persona.kilos > mayor.kilos) ? persona : mayor), null);
    },
    granelDesglose() { return this.granel.medidas.find(medida => medida.id === this.granelAbierto) || null; },
    granel() { return resumenGranel(this.datosGuardados, this.columnas, this.resumen.kilosPorColumna); },
    totales() { return Object.fromEntries(this.resumen.personas.map(row => [row.id, row])); },
    erroresLista() { return Object.values(this.errores); },
    pagosNegativos() { return this.resumen.personas.some(row => row.pago < 0); },
    filasSinNombre() { return this.personas.some(row => !row.nombre.trim() && this.columnas.some(col => { const v = this.datos.pesos?.[row.id]?.[col.id]; return v != null && v !== 0; })); },
    puedeImprimir() { return !this.datosGuardados.eliminado && this.resumen.banos > 0 && !this.pagosNegativos && !this.filasSinNombre && !this.erroresLista.length; },
    estadoTexto() {
      if (this.errorCarga || this.estado.error) return 'Error de sincronización';
      if (!this.online && (this.estado.pending || this.servidorPendiente)) return 'Sin conexión · cambios pendientes';
      if (this.estado.saving || this.servidorPendiente) return 'Guardando…';
      if (this.estado.pending) return 'Cambios pendientes';
      if (this.desdeCache || !this.online) return 'Sin confirmar conexión';
      return this.datosGuardados.fecha ? 'Guardado' : 'Hoja nueva';
    }
  },
  watch: { fecha() { this.iniciar(); } },
  mounted() {
    this.iniciar();
    window.addEventListener('wheel', this.bloquearRetrocesoHorizontal, { capture: true, passive: false });
    window.addEventListener('online', this.actualizarConexion);
    window.addEventListener('offline', this.actualizarConexion);
    window.addEventListener('storage', this.actualizarStorage);
    window.addEventListener('beforeunload', this.antesDeCerrar);
    document.addEventListener('fullscreenchange', this.alCambiarFullscreen);
    document.addEventListener('keydown', this.escPantallaCompleta, true);
  },
  beforeRouteLeave(to, from, next) { this.confirmarSalida(next); },
  beforeRouteUpdate(to, from, next) { this.confirmarSalida(next); },
  beforeDestroy() {
    this.desconectar();
    window.removeEventListener('online', this.actualizarConexion);
    window.removeEventListener('offline', this.actualizarConexion);
    window.removeEventListener('storage', this.actualizarStorage);
    window.removeEventListener('beforeunload', this.antesDeCerrar);
    window.removeEventListener('wheel', this.bloquearRetrocesoHorizontal, true);
    document.removeEventListener('fullscreenchange', this.alCambiarFullscreen);
    document.removeEventListener('keydown', this.escPantallaCompleta, true);
    this.salirPantallaCompleta();
  },
  methods: {
    alternarPantallaCompleta() {
      if (this.pantallaCompleta) this.salirPantallaCompleta();
      else this.entrarPantallaCompleta();
    },
    entrarPantallaCompleta() {
      this.pantallaCompleta = true;
      document.body.classList.add('pesadas-completa-activa');
      // Si el navegador no deja (o no soporta) pantalla completa, la hoja igual tapa la página.
      const raiz = document.documentElement;
      if (raiz.requestFullscreen && !document.fullscreenElement) raiz.requestFullscreen().catch(() => {});
    },
    salirPantallaCompleta() {
      this.pantallaCompleta = false;
      document.body.classList.remove('pesadas-completa-activa');
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    },
    // Esc del navegador sale de su pantalla completa: la hoja también regresa, salvo que el Esc
    // fuera para cerrar un modal (buscar, granel…); entonces la hoja se queda tapando la página.
    alCambiarFullscreen() {
      if (document.fullscreenElement || !this.pantallaCompleta) return;
      if (this.hayModalAbierto()) return;
      this.salirPantallaCompleta();
    },
    // Sin pantalla completa del navegador, Esc también regresa. Va en captura para ver el modal
    // antes de que él mismo se cierre con ese Esc.
    escPantallaCompleta(evento) {
      if (evento.key !== 'Escape' || !this.pantallaCompleta || document.fullscreenElement) return;
      if (this.hayModalAbierto()) return;
      this.salirPantallaCompleta();
    },
    hayModalAbierto() {
      return Boolean(document.querySelector('.modal.show') || this.preview);
    },
    numero: formatoPesada,
    hora12: formatoHora12,
    rendimientoTexto: formatoRendimiento,
    pago: formatoPagoPesada,
    seleccionarPersona(persona) {
      // Wait until the modal releases focus before moving into the sheet.
      this.$root.$once('bv::modal::hidden', () => {
        const columna = this.columnas[0];
        this.enfocar(columna ? `peso-${persona.id}-${columna.id}` : `nombre-${persona.id}`);
      });
      this.busquedaAbierta = false;
    },
    bloquearRetrocesoHorizontal(event) {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      const table = event.target && event.target.closest && event.target.closest('.pesadas-grid-scroll');
      if (!table) { event.preventDefault(); return; }
      const atLeft = table.scrollLeft <= 0 && event.deltaX < 0;
      const atRight = table.scrollLeft + table.clientWidth >= table.scrollWidth - 1 && event.deltaX > 0;
      if (atLeft || atRight) event.preventDefault();
    },
    async restaurarDia() {
      if (this.restaurando) return;
      this.restaurando = true;
      try { await crearDiaPesadas(this.fecha); }
      catch (_error) { this.errorCarga = 'No se pudo crear esta jornada. Revisa la conexión e inténtalo de nuevo.'; }
      finally { this.restaurando = false; }
    },
    desconectar() {
      if (this._unsubscribe) this._unsubscribe();
      if (this._outbox) this._outbox.dispose();
    },
    iniciar() {
      this.desconectar();
      if (!this._historial) this._historial = crearHistorial();
      this._historial.limpiar();
      this.contarPasos();
      this.datosGuardados = {};
      this.borradores = {};
      this.errores = {};
      this.errorCarga = '';
      this.preview = null;
      this.busquedaAbierta = false;
      this.terminoBusqueda = '';
      this.cuentasAbiertas = false;
      this.filaInicialId = 'inicial';
      this.cargando = true;
      this.desdeCache = true;
      this.servidorPendiente = false;
      if (!this.fechaValida) { this.cargando = false; return; }
      const connection = conectarPesadas(this.fecha, (data, metadata) => {
        if (data.personas?.[this.filaInicialId]?.eliminado) this.filaInicialId = nanoid();
        this._outbox.receive(data);
        this.desdeCache = metadata.fromCache;
        this.servidorPendiente = metadata.hasPendingWrites;
        // An empty cache is not evidence that the server's day is empty. Wait
        // before offering initial defaults that could overwrite an existing day.
        this.cargando = !(metadata.exists || data.fecha || this.estado.pending || !metadata.fromCache);
        this.errorCarga = this.cargando && !this.online
          ? 'No hay una copia de esta fecha en este dispositivo. Conéctate para abrirla por primera vez.' : '';
      }, () => { this.errorCarga = 'No se pudo consultar la hoja. Tus cambios locales se conservan; pulsa Reintentar.'; });
      this._connection = connection;
      this._outbox = new PesadasOutbox({ fecha: this.fecha,
        storage: { get length() { return localStorage.length; }, key: index => localStorage.key(index), getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value), removeItem: key => localStorage.removeItem(key) },
        write: connection.write,
        notify: state => {
          if (state.data.personas?.[this.filaInicialId]?.eliminado) this.filaInicialId = nanoid();
          this.datosGuardados = state.data;
          this.estado = state;
        }
      });
      this._outbox.emit();
      this._unsubscribe = connection.subscribe();
      this._outbox.schedule();
    },
    cambiarFecha(event) {
      if (fechaPesadasValida(event.target.value) && event.target.value !== this.fecha) {
        this.$router.push(`/pesadas/${event.target.value}`).catch(() => { event.target.value = this.fecha; });
      } else event.target.value = this.fecha;
    },
    // Todo cambio de la hoja pasa por aquí y queda en el historial para deshacer (salvo los que
    // aplica el propio deshacer/rehacer). `agrupar`: lo tecleado en una celda es un solo paso.
    // Kilos en crudo de una medida a granel (desglose del modal): vacío lo borra.
    guardarCrudo(columnaId, event) {
      let valor;
      try { valor = parsearKilosGranel(event.target.value); }
      catch (error) { this.errorCrudo = error.message; return; }
      this.errorCrudo = '';
      this.guardarCampos({ [`granelCrudo.${columnaId}`]: valor });
    },
    guardarCampos(fields, { agrupar = null, sinHistorial = false } = {}) {
      if (this.datosGuardados.eliminado) return;
      if (!sinHistorial && this._historial && this._historial.registrar(fields, ruta => valorEnRuta(this.datos, ruta), agrupar)) this.contarPasos();
      const additions = {};
      if (!this.datosGuardados.creadoEn) additions.creadoEn = new Date().toISOString();
      Object.entries(this.datos.columnas || {}).forEach(([id, col]) => {
        if (!this.datosGuardados.columnas?.[id]) Object.entries(col).forEach(([key, value]) => { additions[`columnas.${id}.${key}`] = value; });
      });
      Object.entries(this.datos.personas || {}).forEach(([id, row]) => {
        if (!this.datosGuardados.personas?.[id]) Object.entries(row).forEach(([key, value]) => { additions[`personas.${id}.${key}`] = value; });
      });
      this._outbox.edit({ ...additions, ...fields });
    },
    editar({ path, value, tipo }) {
      this.$set(this.borradores, path, value);
      try {
        const parsed = tipo === 'texto' ? value.trim() : decimalPesada(value, tipo === 'kilos', tipo === 'kilos');
        this.$delete(this.errores, path);
        this.guardarCampos({ [path]: parsed }, { agrupar: path });
      } catch (error) { this.$set(this.errores, path, error.message); }
    },
    confirmar(path) {
      if (this._historial) this._historial.cerrar();
      if (this.errores[path]) return;
      this.$delete(this.borradores, path);
      this._outbox.flush();
    },
    contarPasos() { this.pasos = { atras: this._historial.atras, adelante: this._historial.adelante }; },
    aplicarHistorial(campos) {
      if (!campos) return;
      const rutas = Object.keys(campos);
      this.limpiarBorradores(path => rutas.includes(path));
      this.guardarCampos(campos, { sinHistorial: true });
      this._outbox.flush();
      this.contarPasos();
    },
    deshacer() { this.aplicarHistorial(this._historial.deshacer()); },
    rehacer() { this.aplicarHistorial(this._historial.rehacer()); },
    async enfocar(ref) { await this.$nextTick(); if (this.$refs.tabla) this.$refs.tabla.enfocar(ref); },
    agregarPersona(forceNew = false) {
      const empty = !forceNew && this.personas.find(row => !row.nombre.trim());
      if (empty) { this.enfocar(`nombre-${empty.id}`); return empty.id; }
      const id = nanoid();
      this.guardarCampos({ [`personas.${id}.nombre`]: '', [`personas.${id}.orden`]: `${Date.now()}-${id}` });
      this.enfocar(`nombre-${id}`);
      return id;
    },
    insertarPersona({ personaId, posicion }) {
      const indice = this.personas.findIndex(row => row.id === personaId);
      if (indice < 0) return;
      const { orden, reordenar } = ordenInsercionPesadas(this.personas, indice, posicion);
      const id = nanoid();
      const campos = { [`personas.${id}.nombre`]: '', [`personas.${id}.orden`]: orden };
      Object.entries(reordenar).forEach(([filaId, nuevoOrden]) => { campos[`personas.${filaId}.orden`] = nuevoOrden; });
      this.guardarCampos(campos);
      this.enfocar(`nombre-${id}`);
    },
    enterNombre(id) {
      const index = this.personas.findIndex(row => row.id === id);
      if (index < 0 || !this.personas[index].nombre.trim()) return;
      this.confirmar(`personas.${id}.nombre`);
      const next = this.personas[index + 1];
      if (next) this.enfocar(`nombre-${next.id}`);
      else this.agregarPersona(true);
    },
    enterMedida(id) {
      this.confirmar(`columnas.${id}.medida`);
      if (this.columnas.some(column => column.id === id)) this.enfocar(`precio-${id}`);
    },
    enterPrecio(id) {
      const path = `columnas.${id}.precio`;
      if (this.errores[path]) return;
      if (!this.columnas.some(column => column.id === id)) return;
      this.confirmar(path);
      const firstNamed = this.personas.find(persona => persona.nombre.trim());
      if (firstNamed) this.enfocar(`peso-${firstNamed.id}-${id}`);
      else if (this.personas[0]) this.enfocar(`nombre-${this.personas[0].id}`);
    },
    enterPeso({ personaId, columnaId }) {
      const path = `pesos.${personaId}.${columnaId}`;
      if (this.errores[path]) return;
      this.confirmar(path);
      const index = this.personas.findIndex(row => row.id === personaId);
      const next = this.personas.slice(index + 1).find(row => row.nombre.trim());
      if (next) this.enfocar(`peso-${next.id}-${columnaId}`);
    },
    flechaCelda({ tipo, personaId, columnaId, direccion }) {
      const columnIndex = this.columnas.findIndex(column => column.id === columnaId);
      const personIndex = this.personas.findIndex(persona => persona.id === personaId);
      const columnAt = index => this.columnas[index];
      const personAt = index => this.personas[index];
      const firstNamed = this.personas.find(persona => persona.nombre.trim());
      const namedBefore = this.personas.slice(0, personIndex).reverse().find(persona => persona.nombre.trim());
      const namedAfter = this.personas.slice(personIndex + 1).find(persona => persona.nombre.trim());
      let ref = null;

      if (tipo === 'medida') {
        if (direccion === 'ArrowLeft' && columnAt(columnIndex - 1)) ref = `medida-${columnAt(columnIndex - 1).id}`;
        if (direccion === 'ArrowRight' && columnAt(columnIndex + 1)) ref = `medida-${columnAt(columnIndex + 1).id}`;
        if (direccion === 'ArrowDown') ref = `precio-${columnaId}`;
      } else if (tipo === 'precio') {
        if (direccion === 'ArrowLeft' && columnAt(columnIndex - 1)) ref = `precio-${columnAt(columnIndex - 1).id}`;
        if (direccion === 'ArrowRight' && columnAt(columnIndex + 1)) ref = `precio-${columnAt(columnIndex + 1).id}`;
        if (direccion === 'ArrowUp') ref = `medida-${columnaId}`;
        if (direccion === 'ArrowDown') ref = firstNamed ? `peso-${firstNamed.id}-${columnaId}` : (personAt(0) ? `nombre-${personAt(0).id}` : null);
      } else if (tipo === 'nombre') {
        if (direccion === 'ArrowUp' && personAt(personIndex - 1)) ref = `nombre-${personAt(personIndex - 1).id}`;
        if (direccion === 'ArrowDown' && personAt(personIndex + 1)) ref = `nombre-${personAt(personIndex + 1).id}`;
        if (direccion === 'ArrowRight' && this.personas[personIndex]?.nombre.trim() && columnAt(0)) ref = `peso-${personaId}-${columnAt(0).id}`;
      } else if (tipo === 'peso') {
        if (direccion === 'ArrowLeft') ref = columnAt(columnIndex - 1) ? `peso-${personaId}-${columnAt(columnIndex - 1).id}` : `nombre-${personaId}`;
        if (direccion === 'ArrowRight' && columnAt(columnIndex + 1)) ref = `peso-${personaId}-${columnAt(columnIndex + 1).id}`;
        if (direccion === 'ArrowUp') ref = namedBefore ? `peso-${namedBefore.id}-${columnaId}` : `precio-${columnaId}`;
        if (direccion === 'ArrowDown' && namedAfter) ref = `peso-${namedAfter.id}-${columnaId}`;
      }
      if (ref) this.enfocar(ref);
    },
    agregarColumna() {
      const id = nanoid();
      this.guardarCampos({ [`columnas.${id}.medida`]: '', [`columnas.${id}.precio`]: 10, [`columnas.${id}.orden`]: `${Date.now()}-${id}` });
    },
    limpiarBorradores(matches) {
      Object.keys(this.borradores).filter(matches).forEach(path => { this.$delete(this.borradores, path); this.$delete(this.errores, path); });
    },
    // Desde el menú de la fila (clic derecho / dejar presionado), que ya pidió confirmación.
    eliminarPersona(row, confirmado = false) {
      const quien = row.nombre.trim() ? ` de ${row.nombre.trim()}` : '';
      if (!confirmado && !window.confirm(`¿Eliminar toda la fila${quien}? Se quitan el nombre y sus pesadas de este día. Puedes regresarla con Deshacer.`)) return;
      this.filaInicialId = nanoid();
      this.limpiarBorradores(path => path.startsWith(`personas.${row.id}.`) || path.startsWith(`pesos.${row.id}.`));
      this.guardarCampos({ [`personas.${row.id}.eliminado`]: true });
      this._outbox.flush();
    },
    eliminarColumna(col) {
      const hasData = col.medida || col.precio !== 10 || this.personas.some(row => this.datos.pesos?.[row.id]?.[col.id] != null);
      if (hasData && !window.confirm('¿Eliminar esta columna y sus pesadas de este día? Los pagos se recalcularán.')) return;
      this.limpiarBorradores(path => path.startsWith(`columnas.${col.id}.`) || (path.startsWith('pesos.') && path.endsWith(`.${col.id}`)));
      this.guardarCampos({ [`columnas.${col.id}.eliminado`]: true });
      this._outbox.flush();
    },
    calcularCuentas() {
      if (this.$refs.cuentas) this.$refs.cuentas.procesarDatos({ data: this.cuentasDatos.split('\n'), isTwo: false });
    },
    abrirCuentas() {
      if (!this.puedeImprimir) return;
      this._outbox.flush();
      this.cuentasDatos = this.resumen.personas.map(persona => String(persona.pagoRedondeado)).join('\n');
      this.cuentasAbiertas = true;
    },
    abrirResumen() { if (this.puedeImprimir) { this._outbox.flush(); this.preview = JSON.parse(JSON.stringify(this.datos)); } },
    actualizarConexion() { this.online = navigator.onLine; if (this.online && this._outbox) this._outbox.flush(); },
    actualizarStorage(event) { if (this._outbox && (event.key?.startsWith(this._outbox.key + ':') || event.key === null)) this._outbox.syncStorage(); },
    reintentar() {
      if (this.errorCarga && this._connection) {
        if (this._unsubscribe) this._unsubscribe();
        this._unsubscribe = this._connection.subscribe();
      }
      if (this._outbox) this._outbox.flush();
    },
    hayRiesgoSalida() { return this.erroresLista.length || (this.estado.storageError && (this.estado.pending || this.estado.saving)); },
    confirmarSalida(next) {
      if (this.hayRiesgoSalida() && !window.confirm('Hay valores inválidos o cambios sin respaldo local que se perderán al salir. ¿Salir de esta hoja?')) { next(false); return; }
      if (this._outbox) this._outbox.flush();
      next();
    },
    antesDeCerrar(event) {
      if (this._outbox) this._outbox.flush();
      if (this.hayRiesgoSalida()) { event.preventDefault(); event.returnValue = ''; }
    }
  }
};
</script>
