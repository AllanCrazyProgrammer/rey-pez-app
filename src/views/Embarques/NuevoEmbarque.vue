<template>
  <div class="nuevo-embarque-container" @focusin="enfocarCampoColaborativo" @focusout="salirCampoColaborativo"
    @input="escribirCampoColaborativo" @change="escribirCampoColaborativo">
    <!-- Sidebar Component -->
    <Sidebar 
      :embarque="embarque" 
      :clientesPredefinidos="clientesPredefinidos"
      :clientesPersonalizadosEmbarque="clientesPersonalizadosEmbarque" 
      :clienteCrudos="clienteCrudos"
      :clienteActivo="clienteActivo" 
      @seleccionar-cliente="clienteActivo = $event"
      @toggle-sidebar="sidebarCollapsed = $event" 
      @mostrar-modal-nuevo-cliente="mostrarModalNuevoCliente = true" 
    />

    <div class="nuevo-embarque" :class="{ 'sidebar-collapsed': sidebarCollapsed }">
      <!-- Header Component -->
      <header-embarque
        :expandido="panelAbierto"
        @alternar-panel="panelAbierto = !panelAbierto"
        :editores-colaboracion="editoresEmbarque"
        @open-offline-options="$emit('open-offline-options')"
        @abrir-temas="$emit('abrir-temas')"
        :modo-edicion="modoEdicion" 
        :embarque-bloqueado="embarqueBloqueado" 
        :embarque="embarque"
        :is-generating-pdf="isGeneratingPdf" 
        :pdf-type="pdfType" 
        :embarque-id="embarqueId"
        :has-pending-changes="hasPendingChanges"
        :is-syncing="isSyncing || subiendoEnVivo"
        :online="redDisponible"
        :error-sincronizacion="errorSincronizacion"
        :sonidos-activados="sonidosActivados"
        :nombre-sonidos="nombreSonidosEmbarque"
        @toggle-sonidos="alternarSonidosEmbarque"
        @sync-manual="sincronizarConNube"
        @volver="volverAEmbarquesMenu" 
        @toggle-bloqueo="toggleBloqueo" 
        @update:fecha="embarque.fecha = $event"
        @update:cargaCon="cambiarCargaCon" 
        @generar-taras="generarPDF('taras')"
        @generar-resumen="mostrarEscalaResumen = true"
        @verificar-fecha="verificarFechaExistente"
        @abrir-configuracion-medidas="abrirModalConfiguracionMedidas"
        @precio-agregado="onPrecioAgregado"
        @generar-esqueleto="aplicarEsqueletoDesdePedido"
        @esqueleto-error="onEsqueletoError"
        @abrir-rendimientos="irARendimientos"
        @abrir-multi-notas="abrirModalNotasMultiple"
        @abrir-crudos="$refs.llenadoCrudos.abrir(clienteActivo)"
        :faltantes-pedido="pedidoReferenciaCargando ? 0 : resumenPedido.faltantes.length"
        :excedentes-pedido="pedidoReferenciaCargando ? 0 : resumenPedido.excedentes.length"
        @revisar-pedido="mostrarRevisionPedido = true"
        @ver-pedido-dia="mostrarModalPedidoDia = true"
      />

      <!-- Peso de la báscula Bluetooth junto al campo de kilos enfocado (se cuelga del body). -->
      <bascula-peso-flotante />

      <!-- Comparar por medida y cliente, o consultar el avance global por peso. -->
      <progreso-embarque
        v-show="panelAbierto" id="embarque-avance"
        :pesado="resumenEmbarqueTotal"
        :pedido-limpio="pedidoReferenciaPorCliente"
        :pedido-crudo="pedidoCrudosEmbarque"
        :pedidos-sin-cliente="pedidosSinCliente"
        :cargando="pedidoReferenciaCargando"
        :revision="resumenPedido"
        :confirmado="pedidoReferenciaConfirmado && redDisponible && !errorPedidoReferencia"
        @revisar-pedido="mostrarRevisionPedido = true"
      />

      <!-- Slider de escala para el resumen PDF -->
      <div v-if="mostrarEscalaResumen" class="scale-control scale-control-resumen">
        <label for="escala-resumen">Escala del resumen PDF</label>
        <input 
          id="escala-resumen"
          type="range"
          v-model="escalaResumen" 
          min="30" 
          max="100" 
          step="1"
          class="scale-slider"
        >
        <output class="scale-value" for="escala-resumen">{{ escalaResumen }}%</output>
        <button
          class="btn btn-primary"
          data-sonido="mision-cumplida"
          :disabled="verificandoCuentasResumen || isGeneratingPdf"
          @click="generarPDFResumenConEscala"
        >
          <i v-if="verificandoCuentasResumen" class="fas fa-spinner fa-spin"></i>
          {{ verificandoCuentasResumen ? 'Revisando cuentas...' : 'Generar PDF Resumen' }}
        </button>
        <button class="btn btn-secondary" @click="mostrarEscalaResumen = false">Cancelar</button>
      </div>

      <!-- Resumen del embarque completo (todos los clientes) -->
      <div v-show="panelAbierto" id="embarque-totales" class="resumen-embarque-total" role="status" aria-live="polite" aria-label="Resumen del embarque">
        <span class="resumen-embarque-etiqueta">Total embarque</span>
        <span class="resumen-embarque-dato">
          Limpio <strong>{{ resumenEmbarqueTotal.limpio.taras }}T / {{ formatearKilosResumen(resumenEmbarqueTotal.limpio.kilos) }} kg</strong>
        </span>
        <span class="resumen-embarque-dato">
          Crudo <strong>{{ resumenEmbarqueTotal.crudo.taras }}T / {{ formatearKilosResumen(resumenEmbarqueTotal.crudo.kilos) }} kg</strong>
        </span>
      </div>

      <p v-if="mensajeHistorial" role="status" class="alert alert-info">{{ mensajeHistorial }}</p>
      <div v-show="panelAbierto || mostrarAvisosCaptura" class="barra-edicion">
        <ColaboracionEmbarque v-if="embarqueId && embarqueId !== 'nuevo'" :editores="colaboradoresVisibles" :user-id="authStore.userId || ''"
          :mostrar-guardado="panelAbierto"
          :pendientes="hasPendingChanges" :subiendo="isSyncing || subiendoEnVivo" :online="redDisponible"
          :error="errorSincronizacion" :presencia="estadoPresencia" />
        <div v-show="panelAbierto" id="embarque-historial" class="botones-undo-redo" role="group" aria-label="Historial de cambios">
          <button
            type="button"
            @click="undo"
            :disabled="undoStack.length === 0 || embarqueBloqueado"
            class="btn btn-secondary btn-sm"
          >
            <i class="fas fa-undo" aria-hidden="true"></i> Deshacer
          </button>
          <button
            type="button"
            @click="redo"
            :disabled="redoStack.length === 0 || embarqueBloqueado"
            class="btn btn-secondary btn-sm"
          >
            <i class="fas fa-redo" aria-hidden="true"></i> Rehacer
          </button>
        </div>
      </div>

      <!-- Formulario Principal -->
      <form @submit.prevent="guardarEmbarque" @keydown.enter.prevent>
        <ClienteProductos :editores-colaboracion="editoresEmbarque"
          ref="gruposCliente"
          v-for="(clienteProductos, clienteId) in productosPorCliente" 
          :key="clienteId"
          :cliente-id="clienteId"
          v-color-cliente="fichaColorCliente(clienteId)"
          :productos="clienteProductos" 
          :crudos="clienteCrudos[clienteId] || []"
          :clientes-juntar-medidas="clientesJuntarMedidas" 
          :clientes-regla-otilio="clientesReglaOtilio"
          :clientes-incluir-precios="clientesIncluirPrecios"
          :clientes-cuenta-en-pdf="clientesCuentaEnPdf"
          :clientes-sumar-kg-catarro="clientesSumarKgCatarro"
          :nombre-cliente="obtenerNombreCliente(clienteId)"
          :cliente-activo="clienteActivo" 
          :embarque-bloqueado="embarqueBloqueado" 
          :medidas-usadas="medidasUsadas"
          :medidas-configuracion="medidasConfiguracion"
          :pedido-referencia-por-cliente="pedidoReferenciaPorCliente"
          :resumen-crudos="clientesParaCrudos[clienteId].resumen"
          :hilos-crudos="origenesHilosCrudos.get(clienteId)"
          :is-generating-pdf="isGeneratingPdf" 
          :pdf-type="pdfType" 
          :is-creating-account="isCreatingAccount"
          :precios-actuales="preciosActuales"
          :precio-maquila-ozuna-default="precioMaquilaOzunaDefault"
          :fecha-embarque="embarque.fecha"
          @update:productos="actualizarProductosCliente(clienteId, $event)"
          @abrir-crudos="$refs.llenadoCrudos.abrir(clienteId)"
          @juntarMedidas-change="handleJuntarMedidasChange"
          @reglaOtilio-change="handleReglaOtilioChange"
          @incluirPrecios-change="handleIncluirPreciosChange"
          @cuentaEnPdf-change="handleCuentaEnPdfChange"
          @sumarKgCatarro-change="handleSumarKgCatarroChange"
          @eliminar-cliente="eliminarCliente" 
          @eliminar-producto="eliminarProducto" 
          @agregar-producto="agregarProducto" 
          @mostrar-modal-precio="abrirModalPrecio" 
          @mostrar-modal-hilos="abrirModalHilos"
          @mostrar-modal-nota="abrirModalNota" 
          @mostrar-modal-nombre-alternativo="abrirModalNombreAlternativo"
          @mostrar-modal-alt="abrirModalAlt" 
          @seleccionar-medida="seleccionarMedida" 
          @generar-pdf="generarPDF"
          @crear-cuenta-joselito="crearCuentaJoselito" 
          @crear-cuenta-catarro="crearCuentaCatarro" 
          @crear-cuenta-ozuna="crearCuentaOzuna"
          @crear-cuenta-otilio="crearCuentaOtilio"
          @crear-cuenta-veronica="crearCuentaVeronica"
          @ver-pedido-cliente="abrirModalPedidoCliente(clienteId)"
          @renombrar-cliente="renombrarCliente"
        />
      </form>
    </div>

    <!-- Modales Refactorizados -->
    <!-- Fuera de .nuevo-embarque: evita que los paneles con overflow y
         stacking context recorten o cubran el modal de pantalla completa. -->
    <LlenadoCrudos
      ref="llenadoCrudos"
      :clientes="clientesParaCrudos"
      :origenes-hilos="origenesHilosCrudos"
      :guardar-hilos="guardarHilosCrudos"
      :omisiones="embarque.omisionesCrudos"
      :columnas-adicionales="embarque.columnasCrudos"
      :puede-deshacer="undoStack.length > 0"
      :puede-rehacer="redoStack.length > 0"
      @undo="undo" @redo="redo"
      @nuevo-cliente="mostrarModalNuevoCliente = true"
      @cambiar-columna="cambiarColumnaCrudo"
      @quitar-barco="quitarBarcoCrudo"
      @agregar-columna="agregarColumnaCrudo"
      @quitar-pedido="quitarPedidoCrudo"
      :fecha-embarque="embarque.fecha"
      :embarque-bloqueado="embarqueBloqueado"
      :precios-actuales="preciosActuales"
      :editores-colaboracion="editoresEmbarque"
      :cargando="pedidoReferenciaCargando"
      :estado-guardado="estadoGuardadoCrudos"
      :error-pedido="errorPedidoReferencia"
      @reintentar-pedido="cargarPedidoReferenciaDelDia()"
      @update:crudos="actualizarCrudosCliente"
      @agregar-crudo-item="agregarCrudoItem"
      @mostrar-modal-precio="abrirModalPrecio"
    />
    <RevisionPedido v-if="mostrarRevisionPedido"
      :filas="revisionPedido"
      :fecha="embarque.fecha"
      :camion="embarque.camionNumero"
      :confirmado="pedidoReferenciaConfirmado && redDisponible"
      :cargando="pedidoReferenciaCargando"
      :error="errorPedidoReferencia"
      @reintentar="cargarPedidoReferenciaDelDia()"
      @localizar="localizarMedidaPedido"
      @ver-pedido="mostrarModalPedidoDia = true"
      @cerrar="mostrarRevisionPedido = false"
    />
    <PedidoDelDiaModal
      :mostrar="mostrarModalPedidoDia"
      :fecha-embarque="embarque.fecha"
      @cerrar="mostrarModalPedidoDia = false"
    />

    <NuevoClienteModal 
      :mostrar="mostrarModalNuevoCliente" 
      @cerrar="mostrarModalNuevoCliente = false" 
      @agregar="agregarNuevoCliente"
    />

    <NombreAlternativoModal :colaboracion="presenciaModal('nombreAlternativoPDF', productoSeleccionado)"
      :mostrar="mostrarModalNombreAlternativo" 
      :nombre-original="productoSeleccionado?.medida || ''" 
      :nombre-alternativo="productoSeleccionado?.nombreAlternativoPDF || ''" 
      @cerrar="cerrarModalNombreAlternativo" 
      @guardar="guardarNombreAlternativo"
    />

    <PrecioModal :colaboracion="presenciaModal('precio', itemSeleccionado)"
      :mostrar="mostrarModalPrecio" 
      :precio="itemSeleccionado?.precio ?? ''"
      :guardando="guardandoModal"
      @cerrar="cerrarModalPrecio" 
      @guardar="guardarPrecio"
    />

    <HilosModal :colaboracion="presenciaModal('hilos', itemSeleccionado)"
      :mostrar="mostrarModalHilos" 
      :hilos="itemSeleccionado?.hilos || ''" 
      :guardando="guardandoModal"
      @cerrar="cerrarModalHilos" 
      @guardar="guardarHilos"
    />

    <NotaModal :colaboracion="presenciaModal('nota', itemSeleccionado)"
      :mostrar="mostrarModalNota" 
      :nota="itemSeleccionado?.nota || ''" 
      :guardando="guardandoModal"
      @cerrar="cerrarModalNota" 
      @guardar="guardarNota"
    />

    <AltModal :colaboracion="presenciaModal('textoAlternativo', itemSeleccionado)"
      :mostrar="mostrarModalAlt" 
      :alt="itemSeleccionado?.textoAlternativo || ''" 
      :guardando="guardandoModal"
      @cerrar="cerrarModalAlt" 
      @guardar="guardarAlt"
    />

    <ConfiguracionMedidasModal
      :mostrar="mostrarModalConfiguracionMedidas"
      :medidas-configuracion="medidasConfiguracion"
      :medidas-usadas="medidasUsadas"
      @cerrar="cerrarModalConfiguracionMedidas"
      @guardar="guardarConfiguracionMedidas"
    />

    <PedidoClienteModal
      :mostrar="mostrarModalPedidoCliente"
      :fecha-embarque="embarque.fecha"
      :nombre-cliente="clienteSeleccionadoPedido"
      @cerrar="cerrarModalPedidoCliente"
    />

    <NotasPdfMultipleModal
      :mostrar="mostrarModalNotasMultiple"
      :clientes="clientesConMedidasRegistradas"
      :seleccionados="modalNotasMultiple.seleccionados"
      :opciones="modalNotasMultiple.opciones"
      :cargando="isGeneratingPdf"
      @cerrar="cerrarModalNotasMultiple"
      @update:seleccionados="actualizarSeleccionNotasMultiple"
      @update:opciones="actualizarOpcionesNotasMultiple"
      @confirmar="generarNotasPdfMultiples"
    />

    <SubirResumenModal ref="subirResumen" />
    <CuentasResumenModal
      :mostrar="mostrarModalCuentasResumen"
      :cuentas="cuentasFaltantesResumen"
      :fecha="embarque.fecha"
      :cargando="creandoCuentasResumen"
      :error="errorCuentasResumen"
      @cerrar="cerrarModalCuentasResumen"
      @omitir="omitirCuentasResumenYGenerar"
      @confirmar="crearCuentasFaltantesYGenerarResumen"
    />

    <!-- Indicador de estado del guardado -->
    <SaveStatusIndicator />
    
    <!-- Notificación de error de autenticación -->
    <AuthErrorNotification 
      :show="showAuthError"
      :message="authErrorMessage"
      @hide="showAuthError = false"
    />
  </div>
</template>

<script>
import LlenadoCrudos from './components/LlenadoCrudos.vue';
import ColaboracionEmbarque from './components/ColaboracionEmbarque.vue';
import { getFirestore } from 'firebase/firestore';
import { escribirCamposEmbarque } from '@/services/embarqueEscritura';
import { esErrorConflictoEmbarque, pedirRecargaPorConflicto } from '@/utils/embarqueRevision';
import { useAuthStore } from '@/stores/auth'
import { getSaveManager } from '@/services/SaveManager'
import SaveStatusIndicator from '@/components/layout/SaveStatusIndicator.vue'
import AuthErrorNotification from '@/components/layout/AuthErrorNotification.vue'
import authDiagnostic from '@/utils/authDiagnostic.js'
import Sidebar from '@/components/layout/Sidebar.vue'
import HeaderEmbarque from '../Embarques/components/HeaderEmbarque.vue'
import BasculaPesoFlotante from './components/BasculaPesoFlotante.vue'
import ProgresoEmbarque from './components/ProgresoEmbarque.vue'
import RevisionPedido from './components/RevisionPedido.vue';
import { revisarPedidoEmbarque, resumenRevision } from '@/utils/revisionPedidoEmbarque';
import pdfGenerationMixin from './mixins/pdfGenerationMixin';
import calculosMixin from './mixins/calculosMixin';
import { embarqueUndoMixin } from './mixins/embarqueUndoMixin';
import { embarquePresenciaMixin } from './mixins/embarquePresenciaMixin';
import { embarqueCuentasMixin } from './mixins/embarqueCuentasMixin';
import { embarqueModalesMixin } from './mixins/embarqueModalesMixin';
import { embarquePdfModalMixin } from './mixins/embarquePdfModalMixin';
import { embarquePedidoMixin } from './mixins/embarquePedidoMixin';
import { embarqueCrudosMixin } from './mixins/embarqueCrudosMixin';
import { embarqueDatosMixin } from './mixins/embarqueDatosMixin';
import { embarqueCargaMixin, esUUIDValido } from './mixins/embarqueCargaMixin';
import { embarqueSyncMixin } from './mixins/embarqueSyncMixin';
import { embarqueClientesMixin } from './mixins/embarqueClientesMixin';
import { embarqueSonidosMixin } from './mixins/embarqueSonidosMixin';
import ClienteProductos from './components/ClienteProductos.vue';
import { resumenEmbarque, formatearKilos as formatearKilosResumen } from '@/utils/embarqueTotales';
import { responsableCargaParaFecha } from '@/utils/cargaEmbarque';
import { v4 as uuidv4 } from 'uuid';

// Importar constantes y utilidades
import { esClienteCatarro } from '@/constants/clientesConfig';
import { CLIENTES_PREDEFINIDOS, crearNuevoProducto } from '@/constants/embarque';

// Importar componentes modaless
import NuevoClienteModal from './components/modals/NuevoClienteModal.vue';
import NombreAlternativoModal from './components/modals/NombreAlternativoModal.vue';
import PrecioModal from './components/modals/PrecioModal.vue';
import HilosModal from './components/modals/HilosModal.vue';
import NotaModal from './components/modals/NotaModal.vue';
import AltModal from './components/modals/AltModal.vue';
import ConfiguracionMedidasModal from './components/modals/ConfiguracionMedidasModal.vue';
import PedidoClienteModal from './components/modals/PedidoClienteModal.vue';
import NotasPdfMultipleModal from './components/modals/NotasPdfMultipleModal.vue';
import CuentasResumenModal from './components/modals/CuentasResumenModal.vue';
import SubirResumenModal from './components/modals/SubirResumenModal.vue';
import PedidoDelDiaModal from './components/PedidoDelDiaModal.vue';


// Lazy loaded components

// Importar utilidades de fecha y precios
import { 
  normalizarFechaISO, 
  obtenerFechaActualISO 
} from '@/utils/dateUtils';
import { obtenerPrecioMaquilaOzunaDefault } from '@/utils/preciosHistoricos';
import { generarNotaVentaPDF } from '@/utils/pdfGenerator';

// Después de las imports existentes, agregar:
import EmbarquesSync from '@/services/EmbarquesSync';
import EmbarquesOfflineService from '@/services/EmbarquesOfflineService';

export default {
  mixins: [
    pdfGenerationMixin,
    calculosMixin,
    embarqueUndoMixin,
    embarquePresenciaMixin,
    embarqueCuentasMixin,
    embarqueModalesMixin,
    embarquePdfModalMixin,
    embarquePedidoMixin,
    embarqueCrudosMixin,
    embarqueDatosMixin,
    embarqueCargaMixin,
    embarqueSyncMixin,
    embarqueClientesMixin,
    embarqueSonidosMixin,
  ],

  name: 'NuevoEmbarque',
  
  components: {
    ColaboracionEmbarque,
    Sidebar,
    HeaderEmbarque,
    BasculaPesoFlotante,
    ProgresoEmbarque,
    RevisionPedido,
    ClienteProductos,
    LlenadoCrudos,
    // Registrar los componentes modales
    NuevoClienteModal,
    NombreAlternativoModal,
    PrecioModal,
    HilosModal,
    NotaModal,
    AltModal,
    ConfiguracionMedidasModal,
    PedidoClienteModal,
    NotasPdfMultipleModal,
    CuentasResumenModal,
    SubirResumenModal,
    PedidoDelDiaModal,
    SaveStatusIndicator,
    AuthErrorNotification
  },
  
  setup() {
    const authStore = useAuthStore();
    return { authStore };
  },
  
  data() {
    return {
      panelAbierto: false,
      mostrarRevisionPedido: false,
      clientesJuntarMedidas: {},
      clientesReglaOtilio: {},
      clientesIncluirPrecios: {},
      clientesCuentaEnPdf: {},
      clientesSumarKgCatarro: {},
      clientesPredefinidos: CLIENTES_PREDEFINIDOS, // Usar constantes importadas
      clientesPersonalizados: [],
      ultimoIdPersonalizado: 0,
      costosPorMedida: {},
      aplicarCostoExtra: {},
      costoExtra: 18,
      embarque: {
        fecha: null,
        cargaCon: '',
        camionNumero: 1,
        productos: [],
        crudos: []
      },
      nuevoClienteId: '',
      cambios: [],
      producto: {
        reporteTaras: [],
        reporteBolsas: []
      },
      embarqueId: null,
      modoEdicion: false,
      guardadoAutomaticoActivo: false,
      clienteCrudos: {},
      unsubscribe: null,
      medidasSugeridas: [],
      medidasUsadas: [], // Array para almacenar medidas únicas usadas
      mostrarSugerencias: false,
      sugerenciasMedidas: [],
      
      // Estados para modales
      mostrarModalNuevoCliente: false,
      nuevoClienteNombre: '',
      nuevoClienteColor: '#007bff',
      
      mostrarModalConfiguracionMedidas: false,
      medidasConfiguracion: [],
      mostrarModalPedidoDia: false,
      mostrarModalPedidoCliente: false,
      clienteSeleccionadoPedido: null,
      
      // Otros estados
      clientesOffsets: {},
      embarqueBloqueado: false,
      clienteActivo: null,
      sidebarCollapsed: false,
      
      // Estados para generación de PDF
      isGeneratingPdf: false,
      pdfType: null,
      
      // Variables para manejo de errores de autenticación
      showAuthError: false,
      authErrorMessage: 'Su sesión ha expirado o hay un problema con su autenticación.',
      _creandoEmbarque: false,
      _guardandoEmbarque: false,
      mostrarEscalaResumen: false,
      escalaResumen: 100,
      _guardandoInicial: false, // Bandera para el guardado inicial automático
      _inicializandoEmbarque: false, // Bandera para evitar watchers durante la inicialización
      debouncedSave: null, // Para debounce del guardado automático (DEPRECATED - se mantiene por compatibilidad)
      saveManager: null, // Nuevo sistema de gestión de guardado
      preciosActuales: [],
      _aplicandoRemoto: false,
      clientesModificados: {},
      fechaModificada: false,
      cargaConModificada: false,
      productosEliminadosLocalmente: new Set(), // Set para rastrear productos eliminados localmente
      productosNuevosPendientes: new Map(), // Map para rastrear productos nuevos pendientes de sincronización
      agregandoProducto: false, // Bandera para indicar cuando estamos agregando un producto
      productoNombreAlternativoEnEdicionId: null,
      nombreAlternativoPendienteSync: new Map(),
      // Control de backoff para auto-guardado cuando hay errores de cuota
      autoSaveBackoffMs: 0,
      autoSaveDisabledUntil: 0,
      lastAutoSaveQuotaAlert: false,
      hasPendingChanges: false,
      isSyncing: false,
    };
  },
  
  computed: {
    mostrarAvisosCaptura() {
      return this.embarqueId && this.embarqueId !== 'nuevo' && (
        (this.redDisponible && this.estadoPresencia !== 'conectado') || this.colaboradoresVisibles.length > 0
      );
    },
    clientesDisponibles() {
      const clienteSet = new Set();
      const clientesPredefinidosUnicos = this.clientesPredefinidos.filter(cliente => {
        if (!clienteSet.has(cliente.nombre)) {
          clienteSet.add(cliente.nombre);
          return true;
        }
        return false;
      });

      const clientesPersonalizadosUnicos = this.clientesPersonalizados.filter(cliente => {
        if (!clienteSet.has(cliente.nombre)) {
          clienteSet.add(cliente.nombre);
          return true;
        }
        return false;
      });

      return [...clientesPredefinidosUnicos, ...clientesPersonalizadosUnicos, { id: 'otro', nombre: 'Otro', key: 'otro' }];
    },
    precioMaquilaOzunaDefault() {
      return obtenerPrecioMaquilaOzunaDefault(
        this.preciosActuales || [],
        this.embarque?.fecha ? normalizarFechaISO(this.embarque.fecha) : obtenerFechaActualISO()
      );
    },
    clientesConMedidasRegistradas() {
      const resultado = [];

      Object.entries(this.productosPorCliente || {}).forEach(([clienteId, productos]) => {
        const medidas = [];

        (productos || []).forEach((producto) => {
          if (producto?.medida && producto.medida.trim()) {
            medidas.push(producto.medida.trim());
          }
          if (producto?.talla && producto.talla.trim()) {
            medidas.push(producto.talla.trim());
          }
        });

        const crudosCliente = this.clienteCrudos?.[clienteId] || [];
        crudosCliente.forEach((crudo) => {
          (crudo?.items || []).forEach((item) => {
            if (item?.talla && item.talla.trim()) {
              medidas.push(item.talla.trim());
            }
          });
        });

        const medidasUnicas = [...new Set(medidas.filter(Boolean))];

        if (medidasUnicas.length) {
          resultado.push({
            id: clienteId.toString(),
            nombre: this.obtenerNombreCliente(clienteId),
            color: this.fichaColorCliente(clienteId).color,
            medidas: medidasUnicas
          });
        }
      });

      return resultado;
    },
    
    resumenEmbarqueTotal() {
      return resumenEmbarque(this.productosPorCliente, this.clienteCrudos);
    },
    revisionPedido() {
      return revisarPedidoEmbarque(this.productosPorCliente, this.pedidoReferenciaPorCliente,
        this.clientesParaCrudos, this.pedidoReferenciaConfirmado, this.pedidosSinCliente);
    },
    resumenPedido() { return resumenRevision(this.revisionPedido); },
    productosPorCliente() {
      
      const productosPorCliente = {};

      // Primero, asegurar que todos los clientes base aparezcan (aunque no tengan productos)
      this.clientesPredefinidos.forEach(cliente => {
        const clienteId = cliente.id.toString();
        productosPorCliente[clienteId] = [];
        
        // Asegurar que el cliente base tenga inicializado su contenedor de crudos
        if (!this.clienteCrudos[clienteId]) {
          this.$set(this.clienteCrudos, clienteId, []);
        }
      });

      // También incluir clientes personalizados del embarque actual (aunque no tengan productos)
      this.clientesPersonalizados.forEach(cliente => {
        const clienteId = cliente.id.toString();
        productosPorCliente[clienteId] = [];
        
        // Asegurar que el cliente tenga inicializado su contenedor de crudos
        if (!this.clienteCrudos[clienteId]) {
          this.$set(this.clienteCrudos, clienteId, []);
        }
      });

      // Luego, distribuir los productos existentes por cliente
      this.embarque.productos.forEach(producto => {
        const clienteId = producto.clienteId;
        if (!productosPorCliente[clienteId]) {
          productosPorCliente[clienteId] = [];
        }
        productosPorCliente[clienteId].push(producto);

        // Ordenar solo si los productos tienen medida y tipo
        if (!producto.isEditing) {
          productosPorCliente[clienteId].sort((a, b) => {
            // Solo ordenar si ambos productos tienen medida y tipo
            if (a.medida && a.tipo && b.medida && b.tipo) {
              return this.compararMedidas(b.medida, a.medida);
            }
            // Si alguno no tiene medida o tipo, mantener el orden original
            if (!a.medida || !a.tipo) return 1;
            if (!b.medida || !b.tipo) return -1;
            return 0;
          });
        }
      });

      return productosPorCliente;
    },
    
    clientesPersonalizadosEmbarque() {
      // Retorna solo los clientes personalizados que están realmente en el embarque actual
      const idsClientesEmbarque = new Set(this.embarque.productos.map(p => p.clienteId.toString()));
      return this.clientesPersonalizados.filter(c => idsClientesEmbarque.has(c.id.toString()));
    },
    
    // Calcula el total de kilos de crudo para el cliente activo
    totalKilosCrudoActivo() {
      if (!this.clienteActivo || !this.clienteCrudos[this.clienteActivo]) return 0;
      
      return this.clienteCrudos[this.clienteActivo].reduce((total, crudo) => {
        return total + (parseFloat(crudo.kilos) || 0);
      }, 0);
    },

    // Calcula el total de taras de crudo para el cliente activo
    totalTarasCrudoActivo() {
      if (!this.clienteActivo || !this.clienteCrudos[this.clienteActivo]) return 0;

      return this.clienteCrudos[this.clienteActivo].reduce((total, crudo) => {
        if (!crudo || !crudo.items || !Array.isArray(crudo.items)) return total;
        
        const tarasCrudo = crudo.items.reduce((itemTotal, item) => {
          let tarasItem = 0;
          if (item.taras) {
            const [cantidad] = item.taras.split('-');
            tarasItem += parseInt(cantidad) || 0;
          }
          if (item.sobrante) {
            const [cantidadSobrante] = item.sobrante.split('-');
            tarasItem += parseInt(cantidadSobrante) || 0;
          }
          if (item.sobrante2) {
            const [cantidadSobrante2] = item.sobrante2.split('-');
            tarasItem += parseInt(cantidadSobrante2) || 0;
          }
          return itemTotal + tarasItem;
        }, 0);

        return total + tarasCrudo;
      }, 0);
    },
    
    // Propiedad computada para el resumen de kilos de productos
    resumenKilosProductos() {
      const resumen = {};
      this.embarque.productos.forEach(producto => {
        if (!resumen[producto.clienteId]) {
          resumen[producto.clienteId] = { kilos: 0, taras: 0 };
        }
        resumen[producto.clienteId].kilos += this.calcularKilos(producto);
        resumen[producto.clienteId].taras += this.calcularTotalTaras(producto);
      });
      return resumen;
    },

    // Propiedad computada para el resumen de kilos de crudos
    resumenKilosCrudos() {
      const resumen = {};
      for (const clienteId in this.clienteCrudos) {
        if (!resumen[clienteId]) {
          resumen[clienteId] = { kilos: 0, taras: 0 };
        }
        this.clienteCrudos[clienteId].forEach(crudo => {
          resumen[clienteId].kilos += parseFloat(crudo.kilos) || 0;
          const tarasCrudo = crudo.items.reduce((itemTotal, item) => {
            let tarasItem = 0;
            if (item.taras) {
              const [cantidad] = item.taras.split('-');
              tarasItem += parseInt(cantidad) || 0;
            }
            if (item.sobrante) {
              const [cantidadSobrante] = item.sobrante.split('-');
              tarasItem += parseInt(cantidadSobrante) || 0;
            }
            if (item.sobrante2) {
              const [cantidadSobrante2] = item.sobrante2.split('-');
              tarasItem += parseInt(cantidadSobrante2) || 0;
            }
            return itemTotal + tarasItem;
          }, 0);
          resumen[clienteId].taras += tarasCrudo;
        });
      }
      return resumen;
    }
  },
  
  methods: {
    localizarMedidaPedido(fila) {
      const id = fila.cliente.id;
      if (fila.clase === 'crudo') {
        this.$refs.llenadoCrudos.abrir(id, fila.clave);
        return;
      }
      this.clienteActivo = id;
      this.$refs.gruposCliente?.find(grupo => grupo.clienteId === id)?.localizarProducto(fila.productoId);
    },
    formatearKilosResumen(kilos) { return formatearKilosResumen(kilos); },
    async guardarAntesDeExportar() {
      await this.$nextTick();
      if (this._guardandoInicial || this._creandoEmbarque || this._inicializandoEmbarque) {
        throw new Error('Espera a que termine de abrirse o crearse el embarque e intenta exportar de nuevo.');
      }
      if (this.embarqueId) await this.guardarSnapshotOffline({ pendingSync: Boolean(this.hasPendingChanges) });
    },
    volverAEmbarquesMenu() {
      this.$router.push({ name: 'EmbarquesMenu' });
    },

    async irARendimientos() {
      try {
        if (!this.embarqueId) {
          const nuevoId = await this.guardarEmbarqueInicial();
          if (!nuevoId) {
            alert('Primero guarda el embarque antes de ver los rendimientos.');
            return;
          }
          this.embarqueId = nuevoId;
        }
        await this.guardarCambiosEnTiempoReal(true, { immediate: true });
        if (this.hasPendingChanges) {
          await this.sincronizarConNube();
        }
        this.$router.push({ name: 'Rendimientos', params: { id: this.embarqueId } });
      } catch (error) {
        console.error('[Rendimientos] Error al guardar antes de navegar:', error);
        alert('No se pudo guardar el embarque antes de abrir Rendimientos. Intenta de nuevo.');
      }
    },

    // Cambio manual de quién carga (select del header): queda como Allan lo
    // deja; al cambiar la fecha solo se vuelve a aplicar la regla si el valor
    // actual sigue siendo el de la regla (o está vacío).
    cambiarCargaCon(valor) {
      this.embarque.cargaCon = valor;
    },

    async verificarFechaExistente(nuevaFecha) {
      if (this.embarqueBloqueado) {
        alert('El embarque está bloqueado. No se puede cambiar la fecha.');
        return;
      }
      if (nuevaFecha === this.embarque.fecha) return;
      try {
        const fechaISO = normalizarFechaISO(nuevaFecha);
        if (this.embarqueId) {
          localStorage.setItem('ultimoEmbarqueId', this.embarqueId);
        }
        const fechaAnterior = this.embarque.fecha;
        const cargaAnterior = this.embarque.cargaCon;
        this.embarque.fecha = nuevaFecha;
        // Al cambiar de día, quién carga sigue la regla, salvo que Allan lo
        // haya cambiado a mano a otro distinto del de ese día.
        if (!cargaAnterior || cargaAnterior === responsableCargaParaFecha(fechaAnterior)) {
          this.embarque.cargaCon = responsableCargaParaFecha(fechaISO);
        }
        this.embarque.camionNumero = await this.obtenerCamionNumeroParaFecha(fechaISO);
        if (this.modoEdicion && this.embarqueId) {
          this.guardarCambiosEnTiempoReal();
        }
      } catch (error) {
        console.error('[verificarFechaExistente] Error:', error);
        alert('Hubo un error al verificar la fecha. Por favor, intente nuevamente.');
      }
    },

    async syncOffline() {
      if (this.embarqueId && this.hasPendingChanges && navigator.onLine) {
        this.programarSubidaEnVivo(100);
      }
    },

    // Advertir al usuario si cierra la pestaña con cambios pendientes de subir
    handleBeforeUnload(event) {
      if (window.desktop?.isClosing?.()) return;
      if (this.hasPendingChanges) {
        event.preventDefault();
        event.returnValue = '';
      }
    },

    // Método para mostrar errores de autenticación
    mostrarErrorAutenticacion(mensaje = null) {
      this.authErrorMessage = mensaje || 'Su sesión ha expirado o hay un problema con su autenticación.';
      this.showAuthError = true;
    },

    // Método para mostrar errores al usuario
    mostrarError(mensaje) {
      // Usar el sistema de notificaciones si está disponible
      if (this.$toast) {
        this.$toast.error(mensaje, { duration: 5000 });
      } else {
        // Fallback a console.error y alert opcional
        console.error('[ERROR]', mensaje);
        // Solo mostrar alert para errores críticos
        if (mensaje.includes('recarga la página') || mensaje.includes('No se pudieron guardar')) {
          setTimeout(() => {
            alert(mensaje);
          }, 100);
        }
      }

      this.guardarSnapshotOffline({ pendingSync: this.hasPendingChanges || !navigator.onLine }).catch(error => {
        console.warn('[mostrarError] No se pudo registrar snapshot offline del error:', error);
      });
    },
    
    // Método para mostrar mensajes informativos al usuario
    mostrarMensaje(mensaje) {
      // Usar el sistema de notificaciones si está disponible
      if (this.$toast) {
      this.$toast.info(mensaje, { duration: 3000 });
    } else {
      // Fallback omitido para depuración limpia
    }
    },
    onEsqueletoError(mensaje) {
      if (mensaje) {
        this.mostrarError(mensaje);
      }
    },

    async triggerGuardadoInicial() {
      // Solo proceder si es un nuevo embarque sin ID
      if (this.embarqueId) {
        return;
      }

      // Verificar que ambos campos estén llenos
      if (this.embarque.fecha && this.embarque.cargaCon) {
        await this.guardarEmbarqueInicial();
      } else {
        
      }
    },
    // Métodos de gestión de productos y clientes
    actualizarProductosCliente(clienteId, productos) {
      // Filtrar productos que no han sido eliminados localmente
      let productosAActualizar = productos;
      if (this.productosEliminadosLocalmente && this.productosEliminadosLocalmente.size > 0) {
        productosAActualizar = productos.filter(p => 
          !this.productosEliminadosLocalmente.has(p.id)
        );
        
        // Si algún producto fue filtrado, loguearlo
        if (productosAActualizar.length !== productos.length) {
          console.log('[actualizarProductosCliente] Filtrando productos eliminados localmente');
        }
      }
      
      // Actualizar los productos del cliente en el embarque
      this.embarque.productos = this.embarque.productos.filter(p => p.clienteId !== clienteId);
      this.embarque.productos = [...this.embarque.productos, ...productosAActualizar];

      // Marcar como modificado si hay productos con medida válida (tipo opcional)
      const tieneProductosConMedida = productosAActualizar.some(p => 
        p.medida && p.medida.trim() !== ''
      );
      
      if (tieneProductosConMedida) {
        // Marcar cliente como modificado para merge transaccional
        this.$set(this.clientesModificados, clienteId, true);
        
        // Guardar cambios si es necesario
        if (this.guardadoAutomaticoActivo && this.embarqueId) {
          this.guardarCambiosEnTiempoReal();
        }
      }
    },

    actualizarCrudosCliente(clienteId, crudos) {
      // Actualizar los crudos del cliente
      this.$set(this.clienteCrudos, clienteId, crudos);

      // Marcar cliente como modificado para merge transaccional (crudos siempre se guardan)
      this.$set(this.clientesModificados, clienteId, true);
      
      // Guardar cambios si es necesario
      if (this.guardadoAutomaticoActivo && this.embarqueId) {
        this.guardarCambiosEnTiempoReal();
      }
    },

    agregarProducto(clienteId, abrirSelector) {
      if (this.embarqueBloqueado) return;
      // Reutilizar la captura pendiente del cliente, aunque esté oculta por el filtro Crudos.
      const pendiente = this.embarque.productos.find(p =>
        String(p.clienteId) === String(clienteId) && (p.isNew || p.isEditing) && !p.medida
      );
      if (pendiente) {
        abrirSelector?.(pendiente.id);
        return;
      }

      this.agregandoProducto = true;
      const nuevoProducto = crearNuevoProducto(clienteId);

      // Establecer tipo por defecto según el cliente
      this.setTipoDefaultParaCliente(nuevoProducto);
      
      // Establecer el nombre del cliente basado en el id
      nuevoProducto.nombreCliente = this.obtenerNombreCliente(clienteId);
      
      // Si este producto fue eliminado anteriormente, removerlo de la lista de eliminados
      // (aunque es poco probable con nuevos IDs únicos, es buena práctica)
      if (this.productosEliminadosLocalmente && this.productosEliminadosLocalmente.has(nuevoProducto.id)) {
        console.log('[AGREGAR-PRODUCTO] Removiendo producto de la lista de eliminados:', nuevoProducto.id);
        this.productosEliminadosLocalmente.delete(nuevoProducto.id);
      }
      if (this._productosEliminadosDoc && this._productosEliminadosDoc[nuevoProducto.id]) {
        const lapidas = { ...this._productosEliminadosDoc };
        delete lapidas[nuevoProducto.id];
        this._productosEliminadosDoc = lapidas;
      }

      // Marcar el producto como nuevo pendiente de sincronización ANTES de agregarlo
      if (!this.productosNuevosPendientes) {
        this.productosNuevosPendientes = new Map();
      }
      
      // Clonar el producto para evitar referencias mutables
      const productoParaPendientes = { ...nuevoProducto };
      this.productosNuevosPendientes.set(nuevoProducto.id, productoParaPendientes);
      console.log('[AGREGAR-PRODUCTO] Producto marcado como nuevo pendiente:', nuevoProducto.id);

      // Agregar directamente al embarque.productos
      this.embarque.productos.push(nuevoProducto);
      
      // Forzar actualización de la vista para asegurar que el producto sea visible
      this.$forceUpdate();

      // NO crear crudos automáticamente - el usuario los agrega manualmente cuando los necesite

      if (!this.guardadoAutomaticoActivo && this.embarqueId) {
        this.guardadoAutomaticoActivo = true;
      }

      if (this.embarqueId) {
        this.guardarCambiosEnTiempoReal();
      }

      this.actualizarMedidasUsadas();

      abrirSelector?.(nuevoProducto.id);
      this.$nextTick(() => {
        // Desactivar bandera después de agregar el producto completamente
        setTimeout(() => {
          this.agregandoProducto = false;
        }, 200);
      });
    },

    eliminarProducto(producto) {
      console.log(`[ELIMINAR-PRODUCTO] Intentando eliminar: ID: ${producto.id}, Medida: ${producto.medida}, Cliente: ${this.obtenerNombreCliente(producto.clienteId)}`);

      // Marcar el cliente como modificado inmediatamente
      this.$set(this.clientesModificados, producto.clienteId, true);
      
      // Primer intento: buscar por ID exacto
      let index = this.embarque.productos.findIndex(p => p.id === producto.id);
      
      if (index > -1) {
        console.log(`[ELIMINAR-PRODUCTO] ✅ Encontrado por ID en índice ${index}`);
        this._eliminarProductoPorIndice(index, 'ID exacto');
        return;
      }
      
      console.warn(`[ELIMINAR-PRODUCTO] ⚠️  Producto NO encontrado por ID: ${producto.id}`);
      
      // Segundo intento: buscar por medida, cliente y propiedades similares
      const candidatos = this.embarque.productos.filter((p, idx) => {
        const coincideMedida = p.medida === producto.medida;
        const coincideCliente = p.clienteId === producto.clienteId;
        const coincideTipo = p.tipo === producto.tipo;
        
        return coincideMedida && coincideCliente && coincideTipo;
      });
      
      console.log(`[ELIMINAR-PRODUCTO] 🔍 Encontrados ${candidatos.length} candidatos por medida/cliente/tipo`);
      
      if (candidatos.length === 1) {
        // Solo un candidato, es muy probable que sea el correcto
        const candidato = candidatos[0];
        index = this.embarque.productos.findIndex(p => p === candidato);
        
        console.log(`[ELIMINAR-PRODUCTO] 🎯 Candidato único encontrado en índice ${index}:`, {
          id: candidato.id,
          medida: candidato.medida,
          tipo: candidato.tipo
        });
        
        this._eliminarProductoPorIndice(index, 'candidato único');
        return;
      }
      
      if (candidatos.length > 1) {
        console.warn(`[ELIMINAR-PRODUCTO] ⚠️  Múltiples candidatos encontrados (${candidatos.length}). No es seguro eliminar automáticamente.`);
        console.log('[ELIMINAR-PRODUCTO] Candidatos:', candidatos.map(c => ({ id: c.id, medida: c.medida })));
        
        // Mostrar alerta al usuario
        alert(`No se pudo eliminar el producto automáticamente.\n\nSe encontraron ${candidatos.length} productos similares.\nPor favor, recarga la página e intenta de nuevo.`);
        return;
      }
      
      // No se encontró nada
      console.error(`[ELIMINAR-PRODUCTO] ❌ No se encontró ningún producto que coincida con:`, {
        id: producto.id,
        medida: producto.medida,
        clienteId: producto.clienteId,
        tipo: producto.tipo
      });
      
      console.log(`[ELIMINAR-PRODUCTO] 📊 Total productos en embarque: ${this.embarque.productos.length}`);
      
      // Mostrar algunos productos existentes para debugging
      if (this.embarque.productos.length > 0) {
        console.log('[ELIMINAR-PRODUCTO] Primeros 3 productos en embarque:', 
          this.embarque.productos.slice(0, 3).map(p => ({ id: p.id, medida: p.medida, clienteId: p.clienteId }))
        );
      }
      
      alert('Error: No se pudo encontrar el producto para eliminar.\nEsto puede indicar un problema de sincronización.\n\nPor favor, recarga la página.');
    },
    
    _eliminarProductoPorIndice(index, metodo) {
      const producto = this.embarque.productos[index];

      console.log(`[ELIMINAR-PRODUCTO] 🗑️  Eliminando producto (${metodo}):`, {
        indice: index,
        id: producto.id,
        medida: producto.medida,
        clienteId: producto.clienteId
      });

      // Marcar como eliminado localmente SOLO cuando el borrado realmente
      // procede (si se registrara antes y el borrado se abortara, la lápida
      // se subiría igual y borraría el producto de todos modos).
      if (!this.productosEliminadosLocalmente) {
        this.productosEliminadosLocalmente = new Set();
      }
      this.productosEliminadosLocalmente.add(producto.id);

      // Eliminar el producto del array
      this.embarque.productos.splice(index, 1);

      console.log(`[ELIMINAR-PRODUCTO] ✅ Producto eliminado exitosamente. Productos restantes: ${this.embarque.productos.length}`);

      // La eliminación y su lápida viajan juntas por la misma transacción.
      // Publicarla por separado permitía que una respuesta tardía anulase undo.
      this._productosEliminadosDoc = { ...(this._productosEliminadosDoc || {}), [producto.id]: Date.now() };
      this.productosNuevosPendientes.delete(producto.id);
      if (this.embarqueId) this.guardarCambiosEnTiempoReal();

      // Actualizar las medidas usadas después de eliminar
      this.actualizarMedidasUsadas();
    },

    // Función de debugging para verificar integridad de productos
    verificarIntegridadProductos() {
      console.log('\n🔍 === VERIFICACIÓN DE INTEGRIDAD DE PRODUCTOS ===');
      console.log(`📊 Total productos en embarque: ${this.embarque.productos.length}`);
      
      // Verificar IDs únicos
      const ids = this.embarque.productos.map(p => p.id);
      const idsUnicos = [...new Set(ids)];
      
      if (ids.length !== idsUnicos.length) {
        console.error(`❌ IDs duplicados detectados! Total: ${ids.length}, Únicos: ${idsUnicos.length}`);
        
        // Encontrar duplicados
        const duplicados = ids.filter((id, index) => ids.indexOf(id) !== index);
        console.log('🔍 IDs duplicados:', duplicados);
      } else {
        console.log(`✅ Todos los IDs son únicos`);
      }
      
      // Verificar formato de IDs (debe ser UUID válido)
      const idsInvalidos = this.embarque.productos.filter(p => {
        return !p.id || !esUUIDValido(p.id);
      });
      
      if (idsInvalidos.length > 0) {
        console.error(`❌ ${idsInvalidos.length} productos con IDs inválidos:`, idsInvalidos);
      } else {
        console.log(`✅ Todos los IDs tienen formato válido`);
      }
      
      // Verificar campos requeridos
      const productosIncompletos = this.embarque.productos.filter(p => {
        return !p.medida || !p.clienteId;
      });
      
      if (productosIncompletos.length > 0) {
        console.error(`❌ ${productosIncompletos.length} productos incompletos:`, productosIncompletos);
      } else {
        console.log(`✅ Todos los productos tienen campos requeridos`);
      }
      
      // Mostrar resumen por cliente
      const productosPortCliente = {};
      this.embarque.productos.forEach(p => {
        const cliente = p.clienteId || 'Sin cliente';
        if (!productosPortCliente[cliente]) {
          productosPortCliente[cliente] = [];
        }
        productosPortCliente[cliente].push(p.medida);
      });
      
      console.log('📋 Productos por cliente:', productosPortCliente);
      console.log('✅ Verificación de integridad completada\n');
      
      const tieneProblemas = ids.length !== idsUnicos.length || idsInvalidos.length > 0 || productosIncompletos.length > 0;
      
      if (tieneProblemas) {
        console.log('\n💡 Para solucionar problemas automáticamente, ejecuta en consola: this.repararIDsProductos()');
      }
      
      return {
        total: this.embarque.productos.length,
        idsUnicos: idsUnicos.length,
        tieneProblemas: tieneProblemas
      };
    },
    
    // Función para reparar IDs corruptos o duplicados
    repararIDsProductos() {
      console.log('\n🔧 === REPARANDO IDs DE PRODUCTOS ===');
      
      const idsOriginales = this.embarque.productos.map(p => p.id);
      const idsGenerados = new Set();
      let productosReparados = 0;
      
      this.embarque.productos.forEach(producto => {
        const idOriginal = producto.id;
        let necesitaReparacion = false;
        
        // Verificar si el ID es inválido o duplicado
        if (!idOriginal || !esUUIDValido(idOriginal)) {
          necesitaReparacion = true;
          console.log(`🔧 ID inválido detectado: ${idOriginal}`);
        } else if (idsGenerados.has(idOriginal)) {
          necesitaReparacion = true;
          console.log(`🔧 ID duplicado detectado: ${idOriginal}`);
        }
        
        if (necesitaReparacion) {
          const nuevoId = uuidv4();
          producto.id = nuevoId;
          productosReparados++;
          
          console.log(`✅ ID reparado: ${idOriginal} → ${nuevoId} (${producto.medida})`);
        }
        
        idsGenerados.add(producto.id);
      });
      
      if (productosReparados > 0) {
        console.log(`\n🎉 Reparación completada: ${productosReparados} productos reparados`);
        
        // Guardar cambios
        if (this.embarqueId) {
          this.guardarCambiosEnTiempoReal();
          console.log('💾 Cambios guardados automáticamente');
        }
        
        // Verificar integridad después de la reparación
        console.log('\n🔍 Verificando integridad después de la reparación...');
        setTimeout(() => {
          this.verificarIntegridadProductos();
        }, 500);
      } else {
        console.log('✅ No se necesitaron reparaciones');
      }
      
      return productosReparados;
    },

    // Métodos de carga y guardado
    // Métodos auxiliares
    setTipoDefaultParaCliente(producto) {
      if (esClienteCatarro(producto.clienteId)) {
        producto.tipo = 's/h20';
      }
    },

    actualizarProducto(producto) {
      const index = this.embarque.productos.findIndex(p => p.id === producto.id);
      if (index !== -1) {
        // En lugar de crear una copia profunda completa, actualizamos solo las propiedades necesarias
        // para evitar problemas de duplicación
        Object.keys(producto).forEach(key => {
          if (key !== 'id' && key !== 'clienteId') { // Mantener ID y clienteId intactos
            this.$set(this.embarque.productos[index], key, producto[key]);
          }
        });
        
        // Forzar la actualización del componente
        this.$forceUpdate();
      }
    },

    onTipoChange(producto) {
      if (producto.tipo !== 'otro') {
        producto.tipoPersonalizado = '';
      }
      if (producto.tipo === 'c/h20' && !producto.camaronNeto) {
        producto.camaronNeto = 0.65;
      }

      // Marcar temporalmente como editando para evitar ordenamiento inmediato
      producto.isEditing = true;
      this.$nextTick(() => {
        // Después de un breve retraso, permitir el ordenamiento
        setTimeout(() => {
          if (producto.medida && producto.tipo) {
            producto.isEditing = false;
          }
        }, 100);
      });
    },

    // Métodos para crudo
    // Métodos para modales
    // Modal Nuevo Cliente
    // Modal de Nombre Alternativo
    // Métodos para configuración de medidas
    abrirModalConfiguracionMedidas() {
      this.mostrarModalConfiguracionMedidas = true;
    },

    cerrarModalConfiguracionMedidas() {
      this.mostrarModalConfiguracionMedidas = false;
    },

    guardarConfiguracionMedidas(medidas) {
      this.medidasConfiguracion = medidas;
      this.guardarMedidasConfiguracion();
      this.cerrarModalConfiguracionMedidas();
    },

    fichaColorCliente(clienteId) {
      return this.clientesDisponibles.find(cliente => String(cliente.id) === String(clienteId))
        || this.clientesPersonalizados.find(cliente => String(cliente.id) === String(clienteId))
        || { id: clienteId, nombre: this.obtenerNombreCliente(clienteId) };
    },

    // Métodos para modal de pedido del cliente
    abrirModalPedidoCliente(clienteId) {
      const nombreCliente = this.obtenerNombreCliente(clienteId);
      this.clienteSeleccionadoPedido = nombreCliente;
      this.mostrarModalPedidoCliente = true;
    },

    cerrarModalPedidoCliente() {
      this.mostrarModalPedidoCliente = false;
      this.clienteSeleccionadoPedido = null;
    },

    cargarMedidasConfiguracion() {
      const medidasGuardadas = localStorage.getItem('medidasConfiguracion');
      if (medidasGuardadas) {
        try {
          this.medidasConfiguracion = JSON.parse(medidasGuardadas);
        } catch (error) {
          console.error('Error al cargar medidas de configuración:', error);
          this.medidasConfiguracion = [];
        }
      } else {
        // La lista inicia vacía: cada usuario decide qué medidas agregar y en qué orden.
        this.medidasConfiguracion = [];
      }
    },

    guardarMedidasConfiguracion() {
      localStorage.setItem('medidasConfiguracion', JSON.stringify(this.medidasConfiguracion));
    },

    // Métodos de manipulación de clientes
    seleccionarCliente(clienteId) {
      // Verificar si hay algún modal abierto
      const modalAbierto = this.mostrarModalPrecio || 
                          this.mostrarModalHilos || 
                          this.mostrarModalNota || 
                          this.mostrarModalAlt || 
                          this.mostrarModalNombreAlternativo || 
                          this.mostrarModalNuevoCliente;
                          
      // No continuar si hay un modal abierto
      if (modalAbierto) {
        return;
      }
      
      // Verificar si ya existe el embarque, si no, crear uno
      if (!this.embarque.fecha) {
        alert('Por favor, seleccione una fecha para el embarque.');
        return;
      }

      // Verificar si el cliente ya existe en el embarque
      const clienteExiste = this.embarque.productos.some(p => p.clienteId.toString() === clienteId.toString());

      if (!clienteExiste) {
        // Si el cliente no existe, lo agregamos
        this.guardarEmbarqueInicial(clienteId).then(() => {
          // Establecer el cliente activo
          this.clienteActivo = clienteId;
        });
      } else {
        // Si el cliente ya existe, simplemente lo establecemos como activo
        this.clienteActivo = clienteId;
      }
    },

    scrollToCliente(clienteId) {
      // Buscar el elemento del cliente y hacer scroll hasta él
      this.$nextTick(() => {
        const clienteHeader = document.querySelector(`.cliente-header[data-cliente="${this.obtenerNombreCliente(clienteId)}"]`);
        if (clienteHeader) {
          // Eliminar la clase de resaltado de todos los headers de cliente
          document.querySelectorAll('.cliente-header').forEach(header => {
            header.classList.remove('cliente-seleccionado');
          });

          // Agregar la clase de resaltado al cliente seleccionado
          clienteHeader.classList.add('cliente-seleccionado');

          // Hacer scroll al cliente
          clienteHeader.scrollIntoView({ behavior: 'smooth', block: 'start' });

          // Quitar la clase después de 2 segundos
          setTimeout(() => {
            clienteHeader.classList.remove('cliente-seleccionado');
          }, 2000);
        }
      });
    },

    toggleSidebar() {
      this.sidebarCollapsed = !this.sidebarCollapsed;
    },

    async toggleBloqueo() {
      const anterior = this.embarqueBloqueado;
      this.embarqueBloqueado = !this.embarqueBloqueado;

      if (!(this.modoEdicion && this.embarqueId)) return;

      if (!navigator.onLine) {
        this.guardarCambiosEnTiempoReal();
        return;
      }

      try {
        const db = getFirestore();
        const resultado = await escribirCamposEmbarque(db, this.embarqueId, {
          baseRev: Number(this._revBase) || 0,
          baseCampos: { embarqueBloqueado: anterior },
          campos: { embarqueBloqueado: this.embarqueBloqueado },
        });
        if (!resultado.fusiono && !resultado.omitida) {
          // Nunca hacia atrás: una subida en vivo pudo adoptar ya una revisión mayor.
          this._revBase = Math.max(Number(this._revBase) || 0, resultado.rev);
        }
        if (this._baseCamposEditor) {
          this._baseCamposEditor = {
            ...this._baseCamposEditor,
            embarqueBloqueado: this.embarqueBloqueado,
          };
        }
      } catch (error) {
        this.embarqueBloqueado = anterior;
        console.error("Error al guardar estado de bloqueo:", error);
        if (esErrorConflictoEmbarque(error) && pedirRecargaPorConflicto(error)) {
          window.location.reload();
        }
      }
    },

    // Métodos para medidas y sugerencias
    actualizarMedidasUsadas() {
      // Obtener todas las medidas únicas usadas en el embarque
      this.medidasUsadas = [...new Set(this.embarque.productos
        .filter(p => p.medida && p.medida.trim() !== '')
        .map(p => p.medida.trim()))];
    },

    // Método para validar y reparar IDs duplicados
    validarYRepararIDsProductos() {
      console.log("Validando IDs de productos en busca de duplicados...");
      const idsEncontrados = new Map();
      let idsCorregidos = 0;

      this.embarque.productos.forEach(producto => {
        if (idsEncontrados.has(producto.id)) {
          console.warn(`ID duplicado encontrado: ${producto.id} - Medida: ${producto.medida} - Cliente: ${this.obtenerNombreCliente(producto.clienteId)}`);
          console.warn(`Conflicto con producto existente:`, 
                      `Medida: ${idsEncontrados.get(producto.id).medida}`, 
                      `Cliente: ${this.obtenerNombreCliente(idsEncontrados.get(producto.id).clienteId)}`);
          
          // Generar un nuevo ID para este producto usando uuid
          const nuevoId = uuidv4();
          console.log(`Corrigiendo ID duplicado: ${producto.id} -> ${nuevoId} para producto ${producto.medida}`);
          
          // Asignar el nuevo ID
          producto.id = nuevoId;
          idsCorregidos++;
          
          // Agregar el nuevo ID al mapa
          idsEncontrados.set(nuevoId, producto);
        } else {
          // Registrar el ID para detectar duplicados futuros
          idsEncontrados.set(producto.id, producto);
        }
      });

      if (idsCorregidos > 0) {
        console.log(`Se corrigieron ${idsCorregidos} productos con IDs duplicados.`);
        this.guardarCambiosEnTiempoReal();
      } else {
        console.log("No se encontraron IDs duplicados en los productos.");
      }
      
      return idsCorregidos;
    },

    onMedidaInput(producto, event) {
      // Eliminar la función trim() para permitir espacios
      const valor = event.target.value.toLowerCase();
      this.productoEditandoId = producto.id;

      // Actualizar la medida sin eliminar espacios
      producto.medida = event.target.value;

      if (valor) {
        this.sugerenciasMedidas = this.medidasUsadas.filter(m =>
          m.toLowerCase().includes(valor) &&
          m.toLowerCase() !== valor
        );
      } else {
        this.sugerenciasMedidas = [];
      }
      producto.isEditing = true;

      // NO llamar a actualizarProducto aquí para evitar loops
      // La reactividad de Vue se encargará de la actualización
    },

    onMedidaBlur(producto) {
      // Dar un pequeño delay antes de ocultar las sugerencias para permitir clicks
      setTimeout(() => {
        this.productoEditandoId = null;
      }, 200);

      // Quitar la marca de edición si tiene medida válida (tipo opcional)
      if (producto.medida && producto.medida.length > 0) {
        producto.isEditing = false;
        producto.isNew = false;
      }
      
      // Actualizar medidas usadas cuando se termine de editar
      this.actualizarMedidasUsadas();
    },

    seleccionarMedida(producto, medida) {
      producto.medida = medida;
      this.productoEditandoId = null;
      // NO llamar a actualizarProducto aquí para evitar loops
      // La reactividad de Vue se encargará de la actualización
    },

    esRutaDelEmbarqueActual(ruta) {
      return Boolean(ruta && ruta.name === 'EditarEmbarque' && this.embarqueId &&
        ruta.params.id === this.embarqueId);
    },

    // Mantiene el id del embarque abierto en la URL (/embarques/:id) para que
    // al presionar F5 o recargar la página se vuelva a abrir el mismo embarque
    // en lugar de uno en blanco.
    sincronizarUrlConEmbarque(id) {
      if (!id || id === 'nuevo' || this._destruido) return;
      const ruta = this.$route;
      if (!ruta || !['NuevoEmbarque', 'EditarEmbarque'].includes(ruta.name)) return;
      if (ruta.name === 'EditarEmbarque' && ruta.params.id === id) return;
      this.$router.replace({ name: 'EditarEmbarque', params: { id }, query: ruta.query, hash: ruta.hash })
        .catch(() => {});
    },
  },

  watch: {
    embarqueId(nuevoId) {
      this.panelAbierto = false;
      this.mostrarRevisionPedido = false;
      EmbarquesSync.editorId = nuevoId;
      // Presencia colaborativa: registrar/retirar a este usuario como editor
      if (nuevoId) {
        this.iniciarPresenciaEmbarque(nuevoId);
      } else {
        this.detenerPresenciaEmbarque();
      }
      this.sincronizarUrlConEmbarque(nuevoId);
    },
    embarque: {
      handler(nuevoValor) {
        // Evitar guardado excesivo durante la inicialización
        if (this._inicializandoEmbarque) {
          this.registrarEdicionHistorial(nuevoValor, true);
          return;
        }

        // Si estamos aplicando cambios remotos, no dispare guardado inmediato
        if (this._aplicandoRemoto) {
          this.registrarEdicionHistorial(nuevoValor, true);
          return;
        }
        
        const snapshot = JSON.stringify(nuevoValor);
        try {
          localStorage.setItem('embarque', snapshot);
        } catch (error) {
          console.warn('[watch embarque] No se pudo guardar el embarque en localStorage:', error);
        }
        this.registrarEdicionHistorial(nuevoValor);

        // Disparar auto-guardado si hay productos con medida válida (tipo opcional)
        const hayProductosConMedida = (nuevoValor.productos || []).some(p => 
          p.medida && p.medida.trim() !== ''
        );
        
        if (hayProductosConMedida || nuevoValor.fecha || nuevoValor.cargaCon) {
          // Llamar al método de guardado automático con debounce
          this.guardarCambiosEnTiempoReal();
        }
      },
      deep: true
    },
    clienteCrudos: {
      handler() {
        this.registrarEdicionHistorial(this.embarque, Boolean(this._inicializandoEmbarque || this._aplicandoRemoto));
        // No marcar cambios pendientes cuando lo que cambió vino del servidor
        // (aplicarDocRemoto): eso creaba un bucle de subidas sin cambios.
        if (this._inicializandoEmbarque || this._aplicandoRemoto) {
          return;
        }
        // Guardar crudos en localStorage para persistencia offline
        try {
          localStorage.setItem('clienteCrudos', JSON.stringify(this.clienteCrudos));
        } catch (error) {
          console.warn('[watch clienteCrudos] No se pudo guardar en localStorage:', error);
        }
        this.guardarCambiosEnTiempoReal();
      },
      deep: true
    },
    'embarque.fecha': {
      handler(newVal, oldVal) {
        // Ignorar cambios durante la inicialización del embarque
        if (this._inicializandoEmbarque || this._aplicandoRemoto) {
          return;
        }
        
        this.cargarPedidoReferenciaDelDia(newVal);
        if (!this.embarqueId) {
          this.triggerGuardadoInicial();
        } else {
          this.fechaModificada = true;
          this.guardarCambiosEnTiempoReal();
        }
      }
    },
    'embarque.cargaCon': {
      handler(newVal, oldVal) {
        // Ignorar cambios que vienen de aplicar el documento remoto
        if (this._inicializandoEmbarque || this._aplicandoRemoto) {
          return;
        }
        if (!this.embarqueId) {
          this.triggerGuardadoInicial();
        } else {
          this.cargaConModificada = true;
          this.guardarCambiosEnTiempoReal();
        }
      }
    }
  },

  async created() {
    EmbarquesSync.editorId = this.$route.params.id || 'nuevo';
    
    // Verificar autenticación al inicializar el componente
    try {
      this.authStore.checkAuth();
      if (!this.authStore.isAuthenticated) {
        console.warn('[NuevoEmbarque] Usuario no autenticado al inicializar, redirigiendo al login');
        this.$router.push('/login');
        return;
      }
      
    } catch (error) {
      console.error('[NuevoEmbarque] Error de autenticación al inicializar:', error);
      this.mostrarErrorAutenticacion('Error de autenticación al cargar la página. Por favor, inicie sesión nuevamente.');
      return;
    }
    
    // Activar monitoreo de errores de autenticación en modo desarrollo
    if (process.env.NODE_ENV === 'development') {
      authDiagnostic.enableAuthErrorMonitoring();
    }
    
    // Inicializar el SaveManager
    this.saveManager = getSaveManager();
    
    // Configurar reconexión automática para errores de red
    this.configurarReconexionAutomatica();
    
    // Configurar listeners del SaveManager para logging y notificaciones
    this.saveManager.addListener('quota-error', (data) => {
      console.warn('[SaveManager] Error de cuota detectado:', data);
      const minutos = Math.ceil(data.resetIn / 60000);
      this.mostrarError(`Se ha alcanzado el límite de operaciones. Los cambios se guardarán automáticamente en ${minutos} minuto(s).`);
    });
    
    this.saveManager.addListener('save-failed', (data) => {
      console.error('[SaveManager] Fallo al guardar después de múltiples intentos:', data);
      this.mostrarError('No se pudieron guardar algunos cambios. Por favor, recarga la página e intenta de nuevo.');
    });
    
    // Registrar el listener para cuando se cierra la pestaña/ventana
    window.addEventListener('beforeunload', this.handleBeforeUnload);
    
    // Cargar configuración de medidas
    this.cargarMedidasConfiguracion();

    await EmbarquesOfflineService.init();
    window.addEventListener('online', this.syncOffline);

    const embarqueId = this.$route.params.id || 'nuevo';
    await this.cargarEmbarque(embarqueId);
    this.syncOffline();
    this.initUndo(this.embarque);
    this.actualizarMedidasUsadas();
    await this.cargarClientesPersonalizados();
    this.cargarPedidoReferenciaDelDia();
    this.iniciarPresenciaUsuario();
    this.escucharUsuariosActivos();
    await this.iniciarEscuchaPreciosActuales();
  },

  async beforeRouteUpdate(to, from, next) {
    // Solo se actualizó la URL al id del embarque ya abierto: nada que recargar.
    if (this.esRutaDelEmbarqueActual(to)) {
      next();
      return;
    }
    try {
      if (this.hasPendingChanges) await this.guardarSnapshotOffline({ pendingSync: true });
      if (this._timerSubidaEnVivo) clearTimeout(this._timerSubidaEnVivo);
      this.hasPendingChanges = false;
      await this.cargarEmbarque(to.params.id || 'nuevo');
      this.syncOffline();
      next();
    } catch (error) {
      alert('No se pudo guardar el embarque antes de cambiar: ' + error.message);
      next(false);
    }
  },

  async beforeRouteLeave(to, from, next) {
    // /nuevo-embarque -> /embarques/:id del mismo embarque (ver
    // sincronizarUrlConEmbarque): es el mismo editor, no se está saliendo.
    if (this.esRutaDelEmbarqueActual(to)) {
      next();
      return;
    }
    // 1. Procesar operaciones pendientes en el SaveManager (guardado local)
    if (this.saveManager && this.embarqueId && this.guardadoAutomaticoActivo) {
      const status = this.saveManager.getStatus();
      if (status.pendingOperations > 0) {
        console.log('[NuevoEmbarque] Guardando cambios pendientes antes de cambiar de ruta...');
        try {
          this.mostrarMensaje('Guardando cambios antes de salir...');
          await this.saveManager.forceProcessAll();
          console.log('[NuevoEmbarque] Cambios locales guardados exitosamente');
        } catch (error) {
          console.error('[NuevoEmbarque] Error al guardar cambios locales:', error);
          const confirmacion = confirm('Hay cambios pendientes de guardar. ¿Deseas salir sin guardar?');
          if (!confirmacion) {
            next(false);
            return;
          }
        }
      }
    }

    // Navigation waits only for durable local storage, never for a network request.
    if (this.hasPendingChanges && this.embarqueId) {
      try {
        await this.guardarSnapshotOffline({ pendingSync: true });
      } catch (error) {
        alert(error.message);
        next(false);
        return;
      }
    }

    next();
  },

  beforeDestroy() {
    this._destruido = true;
    EmbarquesSync.editorId = null;
    // The global queue resumes after the editor has released its live writer.
    EmbarquesSync.sync();
    // Cancelar la suscripción a los cambios en tiempo real
    this.limpiarConexionesFirestore();
    this.detenerEscuchaPreciosActuales();

    // Limpiar debounce del guardado automático (DEPRECATED)
    if (this.debouncedSave && this.debouncedSave.cancel) {
      this.debouncedSave.cancel();
    }
    
    // Limpiar el SaveManager
    if (this.saveManager) {
      // Ya intentamos guardar arriba, ahora solo limpiamos
      this.saveManager = null;
    }

    // Eliminar los escuchadores de recarga y reconexión
    window.removeEventListener('beforeunload', this.handleBeforeUnload);
    window.removeEventListener('online', this.syncOffline);
    window.removeEventListener('online', this._reconexionHandler);
  },

  updated() {
    // Component updated
  }
};
</script>

<style scoped>
.nuevo-embarque-container {
  --bg-profundo: #0b1024;
  --panel: #171f3c;
  --panel-claro: #222d50;
  --borde: #3b4971;
  --texto: #f8fbff;
  --texto-suave: #bccae6;
  --cian: #43edce;
  --violeta: #b79cff;
  --oro: #ffcf49;
  --coral: #ff7889;
  --ancho-clientes: 184px;
  --ancho-clientes-compacto: 76px;
  position: relative;
  display: flex;
  width: 100%;
  min-height: 100vh;
  isolation: isolate;
  background: var(--bg-profundo);
  font-family: system-ui, 'Segoe UI', sans-serif;
}

.nuevo-embarque {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
  padding: clamp(12px, 1.4vw, 24px);
  color: var(--texto);
}

.nuevo-embarque form {
  position: relative;
  z-index: 1;
}

.barra-edicion,
.botones-undo-redo,
.scale-control-resumen {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.barra-edicion {
  margin: 10px 0 14px;
  justify-content: space-between;
}
.botones-undo-redo { margin-left: auto; }
.botones-undo-redo .btn,
.scale-control-resumen .btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 38px;
  padding: 6px 14px;
  gap: 8px;
  border: 1px solid var(--borde);
  border-radius: 6px;
  color: var(--texto);
  background: var(--panel-claro);
  box-shadow: 0 2px 0 #050819, inset 0 1px #ffffff12;
  font-size: .875rem;
  font-weight: 650;
}
.botones-undo-redo .btn:disabled { opacity: .62; }
.botones-undo-redo .btn:hover:not(:disabled),
.scale-control-resumen .btn-secondary:hover {
  border-color: var(--embarque-acento, rgba(56, 217, 255, 0.48));
  background: #344a7f;
}
.botones-undo-redo .btn:focus-visible,
.scale-control-resumen .btn:focus-visible,
.scale-slider:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 2px;
}
.scale-control-resumen {
  margin: 12px 0;
  padding: 12px;
  gap: 10px;
  border-radius: 8px;
  background: var(--panel);
  border: 1px solid var(--borde);
}
.scale-control-resumen .btn-primary {
  background: var(--oro);
  color: var(--bg-profundo);
  box-shadow: inset 0 -3px #e69729, 0 2px #070b1c;
}
.scale-control-resumen .btn-primary:hover:not(:disabled) { background: #ffe585; }
.scale-slider { accent-color: var(--cian); flex: 1 1 120px; }
.scale-value { color: var(--cian); font-weight: 800; font-variant-numeric: tabular-nums; }

/* La barra lateral ya muestra el resumen de clientes predefinidos en escritorio. */
.resumen-embarque-total {
  display: none;
  margin: 10px 0 0;
  padding: 8px 10px;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  border: 1px solid var(--borde);
  border-radius: 8px;
  background: var(--panel);
  font-size: .85rem;
  font-variant-numeric: tabular-nums;
}
.resumen-embarque-etiqueta {
  color: var(--embarque-etiquetas, #94a3b8);
  font: .9rem/1.2 'Share Tech Mono', monospace;
  letter-spacing: .045em;
  text-transform: uppercase;
}
.resumen-embarque-dato { display: flex; flex-wrap: wrap; flex: 1 1 35%; gap: 3px 6px; }
.resumen-embarque-dato strong { color: var(--cian); }
.resumen-embarque-dato:last-child strong { color: var(--violeta); }

@media (max-width: 768px) {
  .resumen-embarque-total { display: flex; }
  .nuevo-embarque { padding: max(10px, env(safe-area-inset-top)) 10px calc(92px + env(safe-area-inset-bottom)); }
  .nuevo-embarque ::v-deep :focus { scroll-margin-block: 12px calc(85px + env(safe-area-inset-bottom)); }
  .botones-undo-redo,
  .scale-control-resumen label { width: 100%; }
  .botones-undo-redo .btn,
  .scale-control-resumen .btn { min-height: 44px; flex: 1 1 auto; }
}
@media (max-width: 560px) {
  .resumen-embarque-etiqueta { width: 100%; }
}
@media (max-width: 420px) {
  .scale-control-resumen .btn { width: 100%; }
}
</style>
