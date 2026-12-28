<template>
  <header class="header-embarque" :class="{ compacto: !expandido }">
    <div class="header-hero">
      <div class="titulo-embarque">
        <h1>
          <img class="titulo-icono" src="@/assets/embarques/barco.svg" alt="" width="44" height="44">
          <span>{{ modoEdicion ? 'Embarque' : 'Nuevo embarque' }}</span>
        </h1>
        <div class="estado-operacion" :class="{ 'estado-operacion--protegido': embarqueBloqueado }" role="status">
          <i class="fas" :class="embarqueBloqueado ? 'fa-lock' : 'fa-pen'" aria-hidden="true"></i>
          {{ embarqueBloqueado ? 'Protegido' : 'Editable' }}
        </div>
        <div v-show="!expandido" class="resumen-embarque" aria-label="Fecha y responsable del embarque">
          <time :datetime="embarque.fecha || null">{{ fechaResumen }}</time>
          <span><i class="fas fa-truck-loading" aria-hidden="true"></i> {{ embarque.cargaCon || 'Sin responsable' }}</span>
          <span v-if="bascula.conectada || bascula.conectando || bascula.puedeReconectar" class="estado-bascula">
            <i class="fas fa-weight-scale" aria-hidden="true"></i> {{ textoBascula }}
          </span>
          <span class="estado-guardado" role="status" aria-atomic="true"
            :title="guardado.detalle || guardado.texto"
            :class="{ 'estado-guardado--alerta': !online || errorSincronizacion || hasPendingChanges }">
            <i class="fas fa-fw" :class="guardado.icono" aria-hidden="true"></i>
            {{ guardado.texto }}
          </span>
        </div>
      </div>

      <div class="acciones-pedido">
        <button type="button" class="btn-revisar" aria-haspopup="dialog" @click="$emit('revisar-pedido')">
          <i class="fas fa-list-check" aria-hidden="true"></i>
          Revisar pedido
          <span v-if="faltantesPedido" class="cantidad-pendiente">
            {{ faltantesPedido }}<span class="visually-hidden"> {{ faltantesPedido === 1 ? 'medida pendiente' : 'medidas pendientes' }}</span>
          </span>
          <span v-else-if="excedentesPedido" class="cantidad-pendiente cantidad-extra">
            +{{ excedentesPedido }}<span class="visually-hidden"> {{ excedentesPedido === 1 ? 'excedente' : 'excedentes' }}</span>
          </span>
        </button>
        <button type="button" class="btn-llenar-crudos" aria-haspopup="dialog" @click="$emit('abrir-crudos')">
          <i class="fas fa-table" aria-hidden="true"></i>
          {{ embarqueBloqueado ? 'Ver crudos' : 'Llenar crudos' }}
        </button>
      </div>
      <button type="button" class="panel-toggle" :aria-expanded="expandido ? 'true' : 'false'"
        aria-controls="embarque-herramientas embarque-datos embarque-acciones embarque-avance embarque-totales embarque-historial"
        @click="$emit('alternar-panel')">
        <i class="fas" :class="expandido ? 'fa-chevron-up' : 'fa-chevron-down'" aria-hidden="true"></i>
        {{ expandido ? 'Compactar' : 'Expandir' }}
      </button>
      <div v-show="expandido" id="embarque-herramientas" class="botones" role="group" aria-label="Herramientas del embarque">
        <button type="button" @click="volverAEmbarquesMenu" class="btn-volver" aria-label="Volver al menú de embarques">
          <i class="fas fa-arrow-left" aria-hidden="true"></i> Menú
        </button>
        <button
          type="button"
          @click="toggleNavbarPrincipal"
          class="btn-navbar-principal"
          aria-label="Barra principal"
          :aria-pressed="navbarPrincipalVisible ? 'true' : 'false'"
          :title="navbarPrincipalVisible ? 'Ocultar la barra principal' : 'Mostrar la barra principal'"
        >
          <i :class="['fas', navbarPrincipalVisible ? 'fa-eye-slash' : 'fa-bars']" aria-hidden="true"></i>
          <span class="texto-secundario">{{ navbarPrincipalVisible ? 'Ocultar barra' : 'Mostrar barra' }}</span>
        </button>
        <button
          type="button"
          class="btn-sonidos"
          data-toggle-sonidos
          :aria-pressed="sonidosActivados ? 'true' : 'false'"
          :aria-label="'Sonidos del embarque · ' + nombreSonidos"
          :title="(sonidosActivados ? 'Silenciar ' : 'Activar ') + nombreSonidos"
          @click="$emit('toggle-sonidos')"
        >
          <i :class="['fas', sonidosActivados ? 'fa-volume-up' : 'fa-volume-mute']" aria-hidden="true"></i>
          <span class="texto-secundario">{{ sonidosActivados ? 'Sonido activo' : 'Sin sonido' }}</span>
        </button>
        <button type="button" class="btn-respaldos" title="Conexión y respaldos" aria-label="Conexión y respaldos" aria-haspopup="dialog" @click="$emit('open-offline-options')">
          <i class="fas fa-cloud" aria-hidden="true"></i> <span class="texto-secundario">Respaldos</span>
        </button>
        <button type="button" @click="toggleBloqueo" :class="['btn-bloqueo', { 'bloqueado': embarqueBloqueado }]">
          <i :class="['fas', embarqueBloqueado ? 'fa-lock' : 'fa-lock-open']" aria-hidden="true"></i>
          {{ embarqueBloqueado ? 'Desbloquear' : 'Proteger' }}
        </button>
        <button type="button" @click="abrirConfiguracionMedidas" class="btn-configuracion-medidas">
          <i class="fas fa-sliders-h" aria-hidden="true"></i> Medidas
        </button>
        <configuracion-tema-embarque />
        <BotonTemas v-if="!navbarPrincipalVisible" @abrir-temas="$emit('abrir-temas')">Tema de la app</BotonTemas>
      </div>
    </div>

    <div v-show="expandido" id="embarque-datos" class="datos-operacion" role="group" aria-label="Datos y captura del embarque">
      <div class="fecha-selector">
        <time v-if="embarque.fecha" class="selector-icono" :datetime="embarque.fecha" :title="fechaResumen" :aria-label="fechaResumen">{{ fechaResumen.slice(0, 3) }}</time>
        <span v-else class="selector-icono" aria-hidden="true"><i class="far fa-calendar-alt"></i></span>
        <div class="selector-campo">
          <label for="fecha">Fecha de embarque</label>
          <input type="date" id="fecha" v-model="fechaLocal" v-campo-colaborativo="presenciaCampo('fecha')" class="form-control" required :disabled="embarqueBloqueado"
            @change="actualizarFecha">
        </div>
      </div>
      <div class="carga-selector">
        <span class="selector-icono" aria-hidden="true"><i class="fas fa-truck-loading"></i></span>
        <div class="selector-campo">
          <label for="cargaCon">Responsable de carga</label>
          <select id="cargaCon" v-model="cargaConLocal" v-campo-colaborativo="presenciaCampo('cargaCon')" class="form-control" required :disabled="embarqueBloqueado"
            @change="actualizarCargaCon">
            <option value="">Seleccionar</option>
            <option value="Porro">Porro</option>
            <option value="Caminante">Caminante</option>
          </select>
        </div>
      </div>
      <button
        type="button"
        class="btn-bascula"
        :class="{ 'btn-bascula--conectada': bascula.conectada, 'btn-bascula--conectando': bascula.conectando }"
        :disabled="!bascula.soportada || bascula.conectando"
        :title="tituloBascula"
        :aria-pressed="bascula.conectada ? 'true' : 'false'"
        data-bascula-conectar
        @click="alternarBascula"
      >
        <i :class="['fas', bascula.conectando ? 'fa-spinner fa-spin' : 'fa-weight-scale']" aria-hidden="true"></i>
        {{ textoBascula }}
      </button>
      <!-- Espacio reservado para que la sincronización no mueva la captura. -->
      <button
        type="button"
        @click="$emit('sync-manual')"
        class="btn btn-sync"
        :class="isSyncing ? 'btn-secondary' : (hasPendingChanges ? 'btn-primary' : 'btn-sincronizado')"
        :disabled="isSyncing || !hasPendingChanges"
        :title="hasPendingChanges || isSyncing ? 'Guardar cambios en la nube' : 'Todos los cambios están guardados'"
      >
        <i class="fas" :class="isSyncing ? 'fa-spinner fa-spin' : (hasPendingChanges ? 'fa-cloud-upload-alt' : 'fa-check-circle')" aria-hidden="true"></i>
        {{ isSyncing ? 'Subiendo...' : (hasPendingChanges ? 'Subir cambios' : 'Guardado') }}
      </button>
    </div>

    <div v-show="expandido" id="embarque-acciones" class="botones-accion" role="group" aria-label="Pedidos, documentos y precios">
      <button type="button" @click="$emit('ver-pedido-dia')" class="btn btn-success" title="Ver pedido del día de hoy">
        <i class="fas fa-clipboard-list" aria-hidden="true"></i> Pedido del Día
      </button>
      <GenerarEsqueletoEmbarqueButton
        :fecha-embarque="fechaLocal"
        :embarque-bloqueado="embarqueBloqueado"
        @esqueleto-generado="onEsqueletoGenerado"
        @error="onEsqueletoError"
      />
      <button type="button" @click="$emit('generar-taras')" class="btn btn-info" :disabled="isGeneratingPdf">
        <span v-if="isGeneratingPdf && pdfType === 'taras'" class="loader-inline" aria-hidden="true"></span>
        <i v-else class="fas fa-file-pdf" aria-hidden="true"></i> PDF Taras
      </button>
      <button type="button" @click="$emit('generar-resumen')" class="btn btn-info" :disabled="isGeneratingPdf">
        <span v-if="isGeneratingPdf && pdfType === 'resumen'" class="loader-inline" aria-hidden="true"></span>
        <i v-else class="fas fa-file-pdf" aria-hidden="true"></i> Resumen Embarque
      </button>
      <button
        class="btn btn-multi-notas"
        type="button"
        :disabled="isSyncing"
        @click="$emit('abrir-multi-notas')"
        title="Generar varias notas PDF a la vez"
      >
        <i class="fas fa-clone" aria-hidden="true"></i>
        Notas PDF múltiples
      </button>
      <button
        v-if="embarqueId && embarqueId !== ''"
        type="button"
        class="btn btn-warning"
        :class="{ 'disabled': isGeneratingPdf }"
        :disabled="isGeneratingPdf"
        @click="$emit('abrir-rendimientos')"
      >
        <i class="fas fa-chart-line" aria-hidden="true"></i> Rendimientos
      </button>
      <precios-historial-modal
        compact
        :clienteActual="clienteEmbarque"
        @precio-agregado="onPrecioAgregado">
      </precios-historial-modal>
    </div>
  </header>
</template>

<script>
import campoColaborativo from '@/directives/campoColaborativo';
import PreciosHistorialModal from '@/components/Precios/PreciosHistorialModal.vue';
import GenerarEsqueletoEmbarqueButton from './GenerarEsqueletoEmbarqueButton.vue';
import ConfiguracionTemaEmbarque from './ConfiguracionTemaEmbarque.vue';
import BotonTemas from '@/components/layout/BotonTemas.vue';
import { useUIStore } from '@/stores/ui';
import { useBasculaStore } from '@/stores/bascula';

export default {
    directives: { campoColaborativo },
  name: 'HeaderEmbarque',
  components: {
    BotonTemas,
    PreciosHistorialModal,
    GenerarEsqueletoEmbarqueButton,
    ConfiguracionTemaEmbarque
  },
  props: {
    expandido: Boolean,
    faltantesPedido: { type: Number, default: 0 },
    excedentesPedido: { type: Number, default: 0 },
    editoresColaboracion: { type: Array, default: () => [] },
    nombreSonidos: { type: String, default: 'Terminal y sonar' },
    sonidosActivados: {
      type: Boolean,
      default: true
    },
    modoEdicion: {
      type: Boolean,
      default: false
    },
    embarqueBloqueado: {
      type: Boolean,
      default: false
    },
    embarque: {
      type: Object,
      required: true,
      validator: (obj) => {
        return 'fecha' in obj && 'cargaCon' in obj;
      }
    },
    isGeneratingPdf: {
      type: Boolean,
      default: false
    },
    pdfType: {
      type: String,
      default: ''
    },
    embarqueId: {
      type: String,
      default: ''
    },
    clienteEmbarque: {
      type: String,
      default: ''
    },
    online: { type: Boolean, default: true },
    errorSincronizacion: { type: String, default: '' },
    hasPendingChanges: {
      type: Boolean,
      default: false
    },
    isSyncing: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      fechaLocal: this.embarque.fecha,
      cargaConLocal: this.embarque.cargaCon
    };
  },
  computed: {
    guardado() {
      if (!this.online) return {
        texto: 'Sin conexión', icono: 'fa-unlink',
        detalle: this.hasPendingChanges ? 'Sin conexión · cambios pendientes en este equipo' : 'Sin conexión'
      };
      if (this.errorSincronizacion) return { texto: 'Reintentando', icono: 'fa-exclamation-triangle' };
      if (this.isSyncing) return { texto: 'Guardando…', icono: 'fa-sync-alt' };
      if (this.hasPendingChanges) return { texto: 'Pendiente', icono: 'fa-clock' };
      if (!this.embarqueId || this.embarqueId === 'nuevo') return { texto: 'Sin guardar', icono: 'fa-file' };
      return { texto: 'Guardado', icono: 'fa-check-circle' };
    },
    fechaResumen() {
      const fecha = /^\d{4}-\d{2}-\d{2}$/.test(this.embarque.fecha || '')
        ? new Date(this.embarque.fecha + 'T12:00:00Z') : null;
      if (!fecha || Number.isNaN(fecha.getTime())) return 'Sin fecha';
      return new Intl.DateTimeFormat('es-MX', {
        weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC',
      }).format(fecha);
    },
    navbarPrincipalVisible() {
      return useUIStore().navbarVisibleEnEmbarque;
    },
    bascula() {
      return useBasculaStore();
    },
    textoBascula() {
      if (this.bascula.conectando) return 'Conectando…';
      if (this.bascula.conectada) return 'Báscula conectada';
      if (this.bascula.puedeReconectar) return 'Reconectar báscula';
      return 'Conectar báscula';
    },
    tituloBascula() {
      if (!this.bascula.soportada) return 'Este dispositivo no soporta Bluetooth para la báscula. Abre el embarque en Chrome (computadora o Android), en la app de escritorio (Mac) o en la app de Rey Pez para iOS o Android.';
      if (this.bascula.conectada) return `${this.bascula.nombre}: toca un campo de kilos para ver el peso. Clic aquí para desconectar.`;
      if (this.bascula.puedeReconectar) return 'Se perdió la conexión con la báscula. Enciéndela y toca para reconectar.';
      return 'Conectar la báscula por Bluetooth y registrar su peso en los campos de kilos';
    }
  },
  watch: {
    'embarque.fecha'(newVal) {
      this.fechaLocal = newVal;
    },
    'embarque.cargaCon'(newVal) {
      this.cargaConLocal = newVal;
    }
  },
  methods: {
    presenciaCampo(campo) { return { campo: { tipo: 'cabecera', campo }, editores: this.editoresColaboracion }; },
    toggleNavbarPrincipal() {
      useUIStore().toggleNavbarEnEmbarque();
    },
    alternarBascula() {
      if (this.bascula.conectada) this.bascula.desconectar();
      else this.bascula.conectar();
    },
    volverAEmbarquesMenu() {
      this.$emit('volver');
    },
    toggleBloqueo() {
      this.$emit('toggle-bloqueo');
    },
    actualizarFecha() {
      if (this.embarqueId) {
        localStorage.setItem('ultimoEmbarqueId', this.embarqueId);
      }
      this.$emit('verificar-fecha', this.fechaLocal);
    },
    actualizarCargaCon() {
      this.$emit('update:cargaCon', this.cargaConLocal);
    },
    abrirConfiguracionMedidas() {
      this.$emit('abrir-configuracion-medidas');
    },
    onPrecioAgregado(nuevoPrecio) {
      console.log('[HEADER-EMBARQUE] Precio agregado:', nuevoPrecio);
      // Reenviar el evento hacia arriba para que NuevoEmbarque.vue recargue sus precios
      this.$emit('precio-agregado', nuevoPrecio);
    },
    onEsqueletoGenerado(datos) {
      this.$emit('generar-esqueleto', datos);
    },
    onEsqueletoError(mensaje) {
      this.$emit('esqueleto-error', mensaje);
    }
  },
  beforeDestroy() {
    useUIStore().setNavbarVisibleEnEmbarque(false);
  }
};
</script>

<style scoped>
.header-embarque {
  margin-bottom: 12px;
  color: var(--texto);
  border: 1px solid var(--borde);
  border-radius: 10px;
  background: var(--panel);
  box-shadow: 0 4px 0 #050819;
}
.header-hero,
.botones,
.botones-accion,
.titulo-embarque,
.titulo-embarque h1,
.resumen-embarque,
.estado-operacion {
  display: flex;
  align-items: center;
  gap: 8px;
}
.header-hero {
  flex-wrap: wrap;
  padding: 10px 12px;
  background:
    linear-gradient(115deg, #273963 0 18%, #324778 18% 19%, #26375f 19% 19.5%, #324778 19.5% 20.5%, transparent 20.5%),
    linear-gradient(105deg, #20325b, var(--panel-claro));
  box-shadow: inset 0 2px #ffffff12;
  border-bottom: 1px solid var(--borde);
  border-radius: 9px 9px 0 0;
}
.titulo-embarque {
  flex: 1 1 0;
  min-width: 0;
  flex-wrap: wrap;
  margin-right: auto;
  gap: 5px 12px;
}
.titulo-embarque h1 {
  margin: 0;
  color: var(--embarque-etiquetas, #f8fbff);
  font: italic 900 clamp(1.15rem, 1.7vw, 1.65rem)/1.05 system-ui, sans-serif;
  letter-spacing: -.035em;
  text-transform: uppercase;
  text-shadow: 0 2px #304570, 1px 4px #0a1024;
}
.titulo-icono {
  image-rendering: pixelated;
  filter: drop-shadow(0 3px #0b1024);
}
.estado-operacion {
  gap: 6px;
  padding: 4px 8px;
  border: 1px solid currentColor;
  border-radius: 5px;
  font: .88rem/1.2 'Share Tech Mono', monospace;
  text-transform: uppercase;
  color: var(--cian);
  background: #0f2038;
}
.estado-operacion i { font-size: .72rem; }
.estado-operacion--protegido { color: var(--coral); background: #2b1c34; }
.compacto .header-hero { border-radius: 9px; border-bottom: 0; padding-block: 6px; }
.resumen-embarque {
  flex-wrap: wrap;
  gap: 4px 16px;
  font-size: .92rem;
  font-weight: 600;
  color: var(--embarque-etiquetas, #b8c6db);
}
.resumen-embarque time { font-variant-numeric: tabular-nums; }
.resumen-embarque span { overflow-wrap: anywhere; }
.resumen-embarque .estado-bascula { color: #8af5de; }
/* Reservar siempre el mismo espacio evita que el guardado mueva la captura. */
.resumen-embarque .estado-guardado {
  display: inline-flex;
  align-items: center;
  gap: .4em;
  width: 9em;
  flex: none;
  line-height: 1.5;
  white-space: nowrap;
  color: #8af5de;
}
.resumen-embarque .estado-guardado i { color: inherit; }
.resumen-embarque .estado-guardado--alerta { color: var(--oro); }
.botones,
.botones-accion {
  gap: 7px;
  flex-wrap: wrap;
  align-items: stretch;
}
.botones { flex: 1 1 100%; }
.botones > * { flex: 1 1 auto; }
.botones .tema-embarque { width: auto; }
.botones-accion { padding: 0 12px 14px; }
.botones-accion > * { flex: 1 1 auto; }

/* Un único estilo para los mandos, incluidos los botones de los dos diálogos. */
.header-embarque ::v-deep button {
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 40px;
  min-width: 0;
  padding: 8px 10px;
  color: #f3f6ff;
  font: 650 .86rem/1.25 system-ui, sans-serif;
  text-align: center;
  border: 1px solid var(--embarque-acento, rgba(148, 163, 184, .17));
  border-radius: 6px;
  background: #26365d;
  box-shadow: 0 2px 0 #080e21, inset 0 1px #ffffff14;
  cursor: pointer;
  transition: background-color .15s, border-color .15s;
}
.botones > button,
.datos-operacion > button,
.botones-accion > button { display: inline-flex; }
.header-embarque ::v-deep .precio-historial-btn--compact,
.header-embarque ::v-deep .btn-tema { width: 100%; height: 100%; }
.header-embarque ::v-deep i { color: var(--cian); }
.header-embarque .estado-operacion i,
.header-embarque .datos-operacion button i { color: inherit; }
.header-embarque .btn-navbar-principal i,
.header-embarque .btn-sonidos i,
.header-embarque .btn-multi-notas i,
.header-embarque .btn-info i { color: var(--violeta); }
.header-embarque .btn-warning i { color: var(--oro); }
.header-embarque .bloqueado i { color: var(--coral); }
.header-embarque ::v-deep button:hover:not(:disabled) {
  background-color: #344a7f;
  border-color: var(--cian);
  transform: none;
}
.header-embarque ::v-deep button:focus-visible,
.selector-campo .form-control:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 2px;
}
.header-embarque ::v-deep button:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: inset 0 1px 2px #0004;
}
.header-embarque ::v-deep button:disabled {
  opacity: .65;
  transition: none;
  cursor: not-allowed;
}
.datos-operacion {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(12rem, .7fr) minmax(9.5rem, .5fr);
  gap: 10px;
  padding: 12px;
}
.fecha-selector,
.carga-selector {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 10px;
  border: 1px solid #6579a6;
  border-radius: 6px;
  background: var(--bg-profundo);
  box-shadow: inset 0 2px 0 #040719;
}
.selector-icono {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  place-items: center;
  border: 1px solid var(--embarque-acento, rgba(56,217,255,.2));
  border-radius: 5px;
  background: var(--embarque-icono-fondo, linear-gradient(135deg, #b8f4ff, #38d9ff 55%, #8b5cf6));
  box-shadow: 0 2px #050819;
}
.header-embarque .selector-icono i,
.header-embarque time.selector-icono { color: var(--embarque-acento-texto, #06101c); }
time.selector-icono { text-transform: uppercase; font-size: .75rem; font-weight: 900; }
.selector-campo { flex: 1; min-width: 0; }
.selector-campo label {
  display: block;
  margin: 0;
  color: var(--embarque-etiquetas, #71839f);
  font: .86rem/1.25 'Share Tech Mono', monospace;
  letter-spacing: .045em;
  text-transform: uppercase;
}
.selector-campo .form-control {
  min-width: 0;
  width: 100%;
  min-height: 28px;
  padding: 0;
  border-radius: 2px;
  background: transparent;
  border: 0;
  box-shadow: none;
  color: #fff;
  color-scheme: dark;
  font: 700 1rem/1.3 system-ui, sans-serif;
  appearance: auto;
}
.selector-campo .form-control:disabled { color: var(--texto-suave); cursor: not-allowed; }
.selector-campo option { color: #fff; background: var(--bg-profundo); }
.header-embarque .btn-bascula,
.header-embarque .btn-sync.btn-primary {
  color: #171121;
  border-color: #ffe68d;
  background-color: var(--oro);
  box-shadow: inset 0 -3px #e69729, inset 0 2px #ffeeb1, 0 2px #070b1c;
  font-weight: 800;
}
.header-embarque .btn-bascula:hover:not(:disabled),
.header-embarque .btn-sync.btn-primary:hover:not(:disabled) {
  background-color: #ffdf7b;
  border-color: #fff;
}
.header-embarque .btn-bascula i { font-size: 1.1rem; }
.header-embarque .btn-bascula--conectada,
.header-embarque .btn-sincronizado:disabled {
  opacity: 1;
  color: #73f3d6;
  background-color: #0e3b43;
  border-color: #317e81;
  box-shadow: inset 0 2px #ffffff08;
}
.header-embarque .btn-sincronizado:disabled { cursor: default; }
.header-embarque .btn-bascula--conectada:hover:not(:disabled) { background-color: #155566; }
.loader-inline {
  width: 16px;
  height: 16px;
  border: 2px solid #fff5;
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.acciones-pedido, .btn-revisar { display: inline-flex; gap: 8px; }
.cantidad-pendiente {
  min-width: 22px;
  padding: 2px 5px;
  color: var(--tara-parcial, #231800);
  background: var(--tara-parcial-fondo, #ffcf63);
  font-size: .8rem;
  font-weight: 800;
  border-radius: 6px;
}
.cantidad-extra {
  color: var(--tara-pendiente, #ffa3b1);
  background: var(--tara-pendiente-fondo, #491c2a);
}
.header-embarque .btn-llenar-crudos {
  display: inline-flex;
  background: #372957;
  border-color: var(--violeta);
  color: #f5efff;
}
.header-embarque .btn-llenar-crudos i { color: var(--violeta); }
.header-embarque .panel-toggle {
  display: inline-flex;
  color: #081932;
  background: #71efda;
  font-weight: 800;
}
.header-embarque .panel-toggle i { color: inherit; }
.header-embarque .panel-toggle:hover:not(:disabled) {
  background: #a3ffeb;
  color: var(--bg-profundo);
}

@media (min-width: 769px) and (max-width: 1459px) {
  .botones .texto-secundario { display: none; }
  .botones .btn-navbar-principal,
  .botones .btn-sonidos,
  .botones .btn-respaldos { min-width: 40px; }
  .header-embarque ::v-deep button { padding-inline: 7px; gap: 5px; }
}
@media (max-width: 1249px) {
  .botones-accion > * { flex-basis: 22%; }
}
@media (max-width: 1099px) {
  .datos-operacion { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (min-width: 769px) and (max-width: 990px) {
  /* En tableta, reservar la primera fila al título y al estado del camión. */
  .header-hero { display: grid; grid-template-columns: minmax(0, 1fr) auto; }
  .titulo-embarque, .botones { grid-column: 1 / -1; margin-right: 0; }
  .resumen-embarque { flex: 1; justify-content: flex-end; }
  .acciones-pedido button { flex: 1; }
}
@media (max-width: 768px) {
  .header-hero { padding: 10px; }
  .header-hero { gap: 6px; }
  .titulo-embarque { display: contents; }
  .header-embarque .panel-toggle { margin-left: auto; }
  .botones { order: 2; }
  .titulo-embarque h1 { font-size: clamp(1rem, 4.7vw, 1.3rem); gap: 6px; }
  .titulo-icono { width: 34px; height: 34px; }
  .estado-operacion { padding: 4px 5px; gap: 4px; font-size: .8rem; }
  .resumen-embarque {
    display: flex;
    flex-wrap: wrap;
    width: 100%;
    order: 1;
    gap: 3px 14px;
    font-size: .88rem;
  }
  .header-embarque ::v-deep button { min-height: 44px; }
  .botones > *,
  .botones-accion > * { flex: 1 1 45%; }
  .datos-operacion { padding: 10px; }
  .botones-accion { padding: 0 10px 12px; }
}
@media (max-width: 519px) {
  .fecha-selector,
  .carga-selector { grid-column: 1 / -1; }
  .header-embarque ::v-deep button { padding-inline: 7px; }
  .selector-campo .form-control { min-height: 36px; }
}
@media (max-width: 479px) {
  .header-hero { display: grid; grid-template-columns: auto 1fr auto; }
  .titulo-embarque h1 { grid-column: 1 / 3; }
  .header-embarque .panel-toggle { grid-area: 1 / 3; }
  .acciones-pedido { grid-column: 1 / -1; grid-row: 3; gap: 6px; }
  .acciones-pedido button { flex: 1 1 auto; gap: 4px; }
  .estado-operacion { grid-area: 2 / 1; justify-self: start; }
  .resumen-embarque { grid-area: 2 / 2 / 3 / -1; gap: 3px 9px; }
  .botones { grid-column: 1 / -1; }
}
@media (max-width: 359px) {
  .titulo-embarque h1 span { max-width: 8em; }
  .acciones-pedido button i { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .header-embarque ::v-deep button { transition: none; }
  .loader-inline { animation: none; }
}
</style>
