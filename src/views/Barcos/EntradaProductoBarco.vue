<template>
  <div class="entrada-producto-barco">
    <div class="back-button-container">
      <BackButton v-if="currentView === 'lista'" to="/barcos" />
      <button v-else class="btn-back" @click="volverALista">Atrás</button>
    </div>

    <!-- Header -->
    <div class="header-section" :style="{ background: gradientePrimario }">
      <div class="header-content">
        <h1 class="main-title">
          <i class="icon-box">📦</i>
          Entrada de Producto - {{ nombreBarco }}
        </h1>
        <p class="subtitle">Registra y visualiza la entrada de producto por descarga</p>
      </div>
    </div>

    <BasculaPesoFlotante />

    <!-- ============ VISTA LISTA (por descarga) ============ -->
    <template v-if="currentView === 'lista'">
      <!-- Otros: proveedor -->
      <div v-if="esOtros" class="proveedor-otros-card">
        <h3 class="proveedor-otros-titulo">🏷️ Proveedor</h3>
        <div class="proveedor-otros-fila">
          <select
            class="proveedor-otros-select"
            v-model="proveedorId"
            aria-label="Proveedor"
            @change="seleccionarProveedor(proveedorId)"
          >
            <option value="">— Selecciona un proveedor —</option>
            <option v-for="p in proveedoresOtros" :key="p.id" :value="p.id">{{ p.nombre }}</option>
          </select>
          <button v-if="!creandoProveedor" class="btn-proveedor-nuevo" @click="creandoProveedor = true">
            ➕ Nuevo proveedor
          </button>
        </div>
        <div v-if="creandoProveedor" class="proveedor-otros-fila proveedor-nuevo-form">
          <input
            v-model="nombreProveedorNuevo"
            class="proveedor-otros-input"
            type="text"
            placeholder="Nombre del proveedor"
            aria-label="Nombre del proveedor nuevo"
            @keyup.enter="crearProveedor"
          >
          <button class="btn-proveedor-guardar" :disabled="guardandoProveedor" @click="crearProveedor">
            {{ guardandoProveedor ? 'Guardando...' : 'Guardar' }}
          </button>
          <button class="btn-proveedor-cancelar" @click="cancelarProveedor">Cancelar</button>
        </div>
        <p v-if="errorProveedor" class="proveedor-otros-error">{{ errorProveedor }}</p>
        <p v-if="!proveedorActual && !creandoProveedor" class="proveedor-otros-hint">
          Elige o crea un proveedor para registrar la entrada de su producto.
        </p>
      </div>

      <div v-if="!esOtros || proveedorActual" class="resumen-cards">
        <div class="resumen-card barco-card" :style="{ background: gradientePrimario }">
          <i class="card-icon">{{ iconoBarco }}</i>
          <div class="card-content">
            <h3>{{ nombreBarco }}</h3>
            <p>{{ esOtros ? 'Proveedor seleccionado' : 'Barco seleccionado' }}</p>
          </div>
        </div>

        <div class="resumen-card">
          <i class="card-icon">🚚</i>
          <div class="card-content">
            <h3>{{ descargas.length }}</h3>
            <p>Descargas registradas</p>
          </div>
        </div>

        <div class="resumen-card">
          <i class="card-icon">⚖️</i>
          <div class="card-content">
            <h3>{{ formatNumber(totalKilosGlobal) }} kg</h3>
            <p>Total kilos acumulado</p>
          </div>
        </div>

        <div class="resumen-card resumen-card-action" @click="nuevaDescarga">
          <i class="card-icon">➕</i>
          <div class="card-content">
            <h3>Nueva Descarga</h3>
            <p>Registrar entrada</p>
          </div>
        </div>
      </div>

      <!-- Cargando -->
      <div v-if="esOtros && !proveedorActual"></div>
      <div v-else-if="cargando" class="estado-mensaje">
        <p>Cargando descargas...</p>
      </div>

      <!-- Sin descargas -->
      <div v-else-if="descargas.length === 0" class="empty-state">
        <i class="empty-icon">📭</i>
        <h3>No hay descargas registradas</h3>
        <p>Crea una nueva descarga para registrar la entrada de producto.</p>
        <button class="btn-primary" @click="nuevaDescarga">
          <i class="btn-icon">➕</i> Nueva Descarga
        </button>
      </div>

      <!-- Lista de descargas -->
      <div v-else class="descargas-grid">
        <div
          v-for="descarga in descargas"
          :key="descarga.id"
          class="descarga-card"
        >
          <div class="descarga-card-header" :style="{ background: gradientePrimario }">
            <div class="descarga-fecha">
              <i class="icon-calendar">📅</i>
              <span>{{ formatearFecha(descarga.fecha) }}</span>
            </div>
            <div class="descarga-actions">
              <button class="icon-btn" title="Editar" @click="editarDescarga(descarga)">✏️</button>
              <button class="icon-btn" title="Eliminar" @click="eliminarDescarga(descarga)">🗑️</button>
            </div>
          </div>

          <div class="descarga-card-body">
            <div class="descarga-totales">
              <div class="descarga-total-item">
                <span class="footer-label">Total taras:</span>
                <span class="footer-total-taras">{{ formatNumber(totalTarasDescarga(descarga), 0) }}</span>
              </div>
              <div class="descarga-total-item">
                <span class="footer-label">Total kilos:</span>
                <span class="footer-total">{{ formatNumber(totalKilosDescarga(descarga)) }} kg</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ============ VISTA EDITOR (registrar / editar) ============ -->
    <template v-else>
      <div class="editor-toolbar">
        <button class="btn-secondary" @click="volverALista">← Volver</button>
        <h2 class="editor-title">
          {{ editandoId ? 'Editar descarga' : 'Nueva descarga' }}
        </h2>
      </div>

      <div class="bascula-barco-fila">
        <BotonBascula />
      </div>

      <!-- Fecha de la descarga -->
      <div class="fecha-card">
        <h3 class="section-title">
          <i class="icon-calendar">📅</i>
          Fecha de la Descarga
        </h3>
        <div class="fecha-container">
          <input type="date" v-model="form.fecha" class="modern-input">
          <span class="fecha-display">{{ fechaFormateadaForm }}</span>
        </div>
      </div>

      <!-- Pestañas de medidas -->
      <div v-if="form.medidas.length > 0" ref="medidasTabs" class="medidas-tabs">
        <button
          v-for="(medida, mIndex) in form.medidas"
          :key="mIndex"
          class="medida-tab"
          :class="{ 'active': medidaActivaIndex === mIndex && !resumenActivo, 'medida-tab-con-color': normalizarColoresHilo(medida.coloresHilo).length > 0 }"
          :style="estiloColoresHilo(medida.coloresHilo)"
          :title="'Hilos: ' + descripcionColoresHilo(medida.coloresHilo)"
          :aria-pressed="medidaActivaIndex === mIndex && !resumenActivo ? 'true' : 'false'"
          @click="seleccionarMedida(mIndex)"
        >
          <span class="medida-tab-nombre">{{ medida.nombre || `Medida ${mIndex + 1}` }}</span>
          <span v-if="normalizarColoresHilo(medida.coloresHilo).length" class="medida-hilos-descripcion">{{ descripcionColoresHilo(medida.coloresHilo) }}</span>
          <span class="medida-tab-stats">{{ formatNumber(sumaTaras(medida), 0) }}-t · {{ formatNumber(sumaKilos(medida), 0) }} kg</span>
        </button>
        <button
          class="medida-tab medida-tab-add"
          title="Agregar otra medida"
          @click="agregarMedida"
        >
          ➕
        </button>
        <button
          class="medida-tab medida-tab-resumen"
          :class="{ 'active': resumenActivo }"
          title="Ver resumen"
          @click="resumenActivo = true"
        >
          📊 Resumen
        </button>
      </div>

      <!-- Totales acumulados hasta el momento -->
      <div v-if="form.medidas.length > 0" class="totales-acumulados">
        <div class="total-acumulado-item">
          <span class="total-acumulado-label">Total taras hasta el momento</span>
          <span class="total-acumulado-valor">{{ formatNumber(totalTarasForm, 0) }}</span>
        </div>
        <div class="total-acumulado-item">
          <span class="total-acumulado-label">Total kilos hasta el momento</span>
          <span class="total-acumulado-valor kilos">{{ formatNumber(totalKilosForm) }} kg</span>
        </div>
      </div>

      <!-- Tabla de la medida activa -->
      <div
        v-if="medidaActiva && !resumenActivo"
        class="medida-card"
      >
        <div class="medida-card-header">
          <div class="medida-titulo">
            <i class="icon-ruler">📏</i>
            <input
              v-model="medidaActiva.nombre"
              type="text"
              placeholder="Medida (ej. 51/60, U-15, etc.)"
              class="medida-input"
              :style="estiloColoresHilo(medidaActiva.coloresHilo)"
              aria-label="Nombre de la medida"
            >
          </div>
          <button
            class="btn-scroll-bottom"
            title="Bajar hasta el final de la tabla"
            @click="scrollAFinalTabla"
          >
            ⬇ Abajo
          </button>
          <button
            class="btn-delete-medida"
            title="Eliminar esta medida"
            @click="eliminarMedida(medidaActivaIndex)"
          >
            🗑️
          </button>
        </div>

        <SelectorColoresHilo
          :key="medidaActivaIndex"
          :medida="medidaActiva"
          v-model="medidaActiva.coloresHilo"
        />

        <div ref="tablaWrapper" class="tabla-wrapper" :class="{ 'tabla-scrollable': medidaActiva.filas.length > 9 }">
          <table class="tabla-medida">
            <thead>
              <tr>
                <th>Taras</th>
                <th>Kilos</th>
                <th>Neto</th>
                <th class="col-accion"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(fila, fIndex) in medidaActiva.filas" :key="fIndex">
                <td>
                  <input
                    v-model.number="fila.taras"
                    ref="tarasInputs"
                    type="text"
                    inputmode="decimal"
                    @input.capture="normalizarDecimal($event.target, fila.taras)"
                    placeholder="0"
                    class="celda-input"
                  >
                </td>
                <td>
                  <input
                    v-model.number="fila.kilos"
                    type="text"
                    inputmode="decimal"
                    @input.capture="normalizarDecimal($event.target, fila.kilos)"
                    placeholder="0.00"
                    data-bascula-kilos
                    data-bascula-decimales="0"
                    class="celda-input"
                  >
                </td>
                <td class="neto-cell">{{ formatNumber(netoFila(fila)) }}</td>
                <td class="col-accion">
                  <button
                    class="btn-delete-fila"
                    title="Eliminar fila"
                    @click="eliminarFila(medidaActiva, fIndex)"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="total-row">
                <td class="total-cell">{{ formatNumber(sumaTaras(medidaActiva), 0) }}</td>
                <td class="total-cell">{{ formatNumber(sumaKilosBruto(medidaActiva)) }}</td>
                <td class="total-cell">{{ formatNumber(sumaKilos(medidaActiva)) }}</td>
                <td class="col-accion"></td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div ref="accionesTabla" class="acciones-tabla">
          <button class="btn-add-fila" @click="agregarFila(medidaActiva)">
            <i class="btn-icon">➕</i> Agregar fila
          </button>
          <span class="medida-actual-label">
            {{ medidaActiva.nombre || `Medida ${medidaActivaIndex + 1}` }}
          </span>
          <button
            class="btn-scroll-top"
            title="Ir a las medidas"
            @click="scrollAMedidas"
          >
            ⬆ Medidas
          </button>
        </div>
      </div>

      <!-- Resumen total -->
      <div v-if="resumenActivo" class="resumen-total-card">
        <div class="resumen-barco-banner" :style="{ background: gradientePrimario }">
          <i class="resumen-barco-icon">{{ iconoBarco }}</i>
          <span class="resumen-barco-nombre">{{ nombreBarco }}</span>
        </div>
        <h3 class="section-title">
          <i class="icon-summary">📊</i>
          Resumen
        </h3>
        <div class="tabla-wrapper">
          <table class="tabla-resumen">
            <thead>
              <tr>
                <th>Medida</th>
                <th>Taras</th>
                <th>Kilos</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(medida, mIndex) in form.medidas" :key="mIndex">
                <td
                  class="medida-col"
                  data-label="Medida"
                  :style="estiloColoresHilo(medida.coloresHilo)"
                  :title="'Hilos: ' + descripcionColoresHilo(medida.coloresHilo)"
                >
                  {{ medida.nombre || `Medida ${mIndex + 1}` }}
                  <span v-if="normalizarColoresHilo(medida.coloresHilo).length" class="medida-hilos-descripcion">{{ descripcionColoresHilo(medida.coloresHilo) }}</span>
                </td>
                <td data-label="Taras">{{ formatNumber(sumaTaras(medida), 0) }}</td>
                <td data-label="Kilos">{{ formatNumber(sumaKilos(medida)) }}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="total-row">
                <td class="medida-col" data-label="Medida">Total</td>
                <td data-label="Taras">{{ formatNumber(totalTarasForm, 0) }}</td>
                <td data-label="Kilos">{{ formatNumber(totalKilosForm) }} kg</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- Guardar -->
      <div class="button-container">
        <button class="save-button" :disabled="guardando" @click="guardarDescarga">
          {{ guardando ? 'Guardando...' : (editandoId ? 'Actualizar Descarga' : 'Guardar Descarga') }}
        </button>
        <transition name="fade">
          <div v-if="mostrarExito" class="exito-mensaje">
            ✓ Guardado correctamente
          </div>
        </transition>
      </div>
    </template>
  </div>
</template>

<script>
import { db } from '@/firebase';
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
  orderBy
} from 'firebase/firestore';
import BackButton from '@/components/layout/BackButton.vue';
import SelectorColoresHilo from '@/components/Barcos/SelectorColoresHilo.vue';
import BotonBascula from '@/components/Bascula/BotonBascula.vue';
import BasculaPesoFlotante from '@/views/Embarques/components/BasculaPesoFlotante.vue';
import { normalizarColoresHilo, estiloColoresHilo, descripcionColoresHilo } from '@/utils/coloresHilo';
import { formatNumber } from '@/utils/formatters';
import {
  COLECCION_PROVEEDORES_OTROS,
  esOtros,
  infoBarco,
  nombreEntrada,
  validarProveedorNuevo,
  construirEntrada,
  filtrarDescargas
} from '@/utils/barcosEntrada';

const LS_PROVEEDOR_OTROS = 'proveedorOtrosSeleccionado';

const COLECCION = 'entradasProductoBarcos';

export default {
  name: 'EntradaProductoBarco',
  components: {
    BackButton,
    SelectorColoresHilo,
    BotonBascula,
    BasculaPesoFlotante
  },
  data() {
    return {
      barcoSeleccionado: '',
      currentView: 'lista',
      descargas: [],
      cargando: false,
      guardando: false,
      editandoId: null,
      medidaActivaIndex: 0,
      resumenActivo: false,
      mostrarExito: false,
      proveedoresOtros: [],
      proveedorId: '',
      creandoProveedor: false,
      nombreProveedorNuevo: '',
      guardandoProveedor: false,
      errorProveedor: '',
      form: {
        fecha: new Date().toISOString().split('T')[0],
        medidas: []
      }
    };
  },
  computed: {
    esOtros() {
      return esOtros(this.barcoSeleccionado);
    },
    gradientePrimario() {
      return infoBarco(this.barcoSeleccionado).gradiente;
    },
    iconoBarco() {
      return infoBarco(this.barcoSeleccionado).icono;
    },
    proveedorActual() {
      return this.proveedoresOtros.find(p => p.id === this.proveedorId) || null;
    },
    nombreBarco() {
      return nombreEntrada(this.barcoSeleccionado, this.proveedorActual);
    },
    fechaFormateadaForm() {
      return this.formatearFecha(this.form.fecha);
    },
    totalKilosGlobal() {
      return this.descargas.reduce((sum, d) => sum + this.totalKilosDescarga(d), 0);
    },
    totalTarasForm() {
      return this.form.medidas.reduce((sum, m) => sum + this.sumaTaras(m), 0);
    },
    totalKilosForm() {
      return this.form.medidas.reduce((sum, m) => sum + this.sumaKilos(m), 0);
    },
    medidaActiva() {
      return this.form.medidas[this.medidaActivaIndex] || null;
    }
  },
  mounted() {
    const urlParams = new URLSearchParams(window.location.search);
    this.barcoSeleccionado = urlParams.get('barco') || localStorage.getItem('barcoSeleccionado') || 'galileo';
    if (this.esOtros) {
      this.proveedorId = urlParams.get('proveedor') || localStorage.getItem(LS_PROVEEDOR_OTROS) || '';
      this.cargarProveedoresOtros();
    }
    this.cargarDescargas();
  },
  methods: {
    formatNumber,
    estiloColoresHilo,
    normalizarColoresHilo,
    descripcionColoresHilo,
    normalizarDecimal(campo, anterior) {
      // El teclado puede enviar una coma. Convertirla antes de que v-model.number lea la fracción.
      if (!/^\d*([.,]\d*)?$/.test(campo.value)) {
        campo.value = anterior ?? '';
        return;
      }
      const coma = campo.value.indexOf(',');
      if (coma !== -1) campo.setRangeText('.', coma, coma + 1, 'end');
    },
    formatearFecha(fechaISO) {
      if (!fechaISO) return '';
      const fecha = new Date(fechaISO + 'T00:00:00');
      if (isNaN(fecha.getTime())) return fechaISO;
      const opciones = { year: 'numeric', month: 'long', day: 'numeric' };
      return fecha.toLocaleDateString('es-ES', opciones);
    },
    sumaTaras(medida) {
      return (medida.filas || []).reduce((s, f) => s + (parseFloat(f.taras) || 0), 0);
    },
    sumaKilosBruto(medida) {
      return (medida.filas || []).reduce((s, f) => s + (parseFloat(f.kilos) || 0), 0);
    },
    sumaKilos(medida) {
      const neto = this.sumaKilosBruto(medida) - this.sumaTaras(medida) * 3;
      return neto > 0 ? neto : 0;
    },
    netoFila(fila) {
      const taras = parseFloat(fila.taras) || 0;
      const kilos = parseFloat(fila.kilos) || 0;
      const neto = kilos - taras * 3;
      return neto > 0 ? neto : 0;
    },
    totalKilosDescarga(descarga) {
      return (descarga.medidas || []).reduce((s, m) => s + this.sumaKilos(m), 0);
    },
    totalTarasDescarga(descarga) {
      return (descarga.medidas || []).reduce((s, m) => s + this.sumaTaras(m), 0);
    },
    async cargarProveedoresOtros() {
      try {
        const snap = await getDocs(query(collection(db, COLECCION_PROVEEDORES_OTROS), orderBy('nombre')));
        this.proveedoresOtros = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        if (this.proveedorId && !this.proveedorActual) this.proveedorId = '';
      } catch (error) {
        console.error('Error al cargar proveedores de Otros:', error);
        alert('Error al cargar proveedores');
      }
    },
    seleccionarProveedor(id) {
      this.proveedorId = id || '';
      this.errorProveedor = '';
      localStorage.setItem(LS_PROVEEDOR_OTROS, this.proveedorId);
      this.cargarDescargas();
    },
    cancelarProveedor() {
      this.creandoProveedor = false;
      this.nombreProveedorNuevo = '';
      this.errorProveedor = '';
    },
    async crearProveedor() {
      if (this.guardandoProveedor) return;
      const v = validarProveedorNuevo(this.nombreProveedorNuevo, this.proveedoresOtros);
      if (!v.ok) {
        this.errorProveedor = v.error;
        if (v.existente) this.seleccionarProveedor(v.existente.id);
        return;
      }
      this.guardandoProveedor = true;
      try {
        const ref = await addDoc(collection(db, COLECCION_PROVEEDORES_OTROS), { nombre: v.nombre, createdAt: new Date() });
        this.proveedoresOtros = [...this.proveedoresOtros, { id: ref.id, nombre: v.nombre }]
          .sort((a, b) => a.nombre.localeCompare(b.nombre));
        this.cancelarProveedor();
        this.seleccionarProveedor(ref.id);
      } catch (error) {
        console.error('Error al crear proveedor:', error);
        this.errorProveedor = 'Error al crear el proveedor';
      } finally {
        this.guardandoProveedor = false;
      }
    },
    async cargarDescargas() {
      if (this.esOtros && !this.proveedorId) {
        this.descargas = [];
        return;
      }
      this.cargando = true;
      try {
        const q = query(
          collection(db, COLECCION),
          where('barco', '==', this.barcoSeleccionado),
          orderBy('fecha', 'desc')
        );
        const snapshot = await getDocs(q);
        this.descargas = filtrarDescargas(snapshot.docs.map(d => ({ id: d.id, ...d.data() })), this.barcoSeleccionado, this.proveedorId);
      } catch (error) {
        console.error('Error al cargar descargas:', error);
        // Fallback sin orderBy por si falta el índice
        try {
          const q2 = query(collection(db, COLECCION), where('barco', '==', this.barcoSeleccionado));
          const snapshot2 = await getDocs(q2);
          this.descargas = filtrarDescargas(snapshot2.docs
            .map(d => ({ id: d.id, ...d.data() })), this.barcoSeleccionado, this.proveedorId)
            .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
        } catch (error2) {
          console.error('Error en fallback al cargar descargas:', error2);
          alert('Error al cargar las descargas');
        }
      } finally {
        this.cargando = false;
      }
    },
    crearMedidaVacia() {
      return {
        nombre: '',
        coloresHilo: [],
        filas: [{ taras: null, kilos: null }]
      };
    },
    nuevaDescarga() {
      if (this.esOtros && !this.proveedorActual) {
        this.errorProveedor = 'Selecciona un proveedor primero';
        return;
      }
      this.editandoId = null;
      this.form = {
        fecha: new Date().toISOString().split('T')[0],
        medidas: [this.crearMedidaVacia()]
      };
      this.medidaActivaIndex = 0;
      this.resumenActivo = false;
      this.currentView = 'editor';
    },
    editarDescarga(descarga) {
      this.editandoId = descarga.id;
      this.form = {
        fecha: descarga.fecha || new Date().toISOString().split('T')[0],
        medidas: (descarga.medidas || []).map(m => ({
          nombre: m.nombre || '',
          coloresHilo: normalizarColoresHilo(m.coloresHilo),
          filas: (m.filas && m.filas.length > 0)
            ? m.filas.map(f => ({ taras: f.taras, kilos: f.kilos }))
            : [{ taras: null, kilos: null }]
        }))
      };
      if (this.form.medidas.length === 0) {
        this.form.medidas.push(this.crearMedidaVacia());
      }
      this.medidaActivaIndex = 0;
      this.resumenActivo = false;
      this.currentView = 'editor';
    },
    async volverALista() {
      await this.autoGuardar();
      this.currentView = 'lista';
      this.editandoId = null;
      this.mostrarExito = false;
      await this.cargarDescargas();
    },
    seleccionarMedida(index) {
      if (index === this.medidaActivaIndex && !this.resumenActivo) return;
      this.autoGuardar();
      this.medidaActivaIndex = index;
      this.resumenActivo = false;
    },
    agregarMedida() {
      this.autoGuardar();
      this.form.medidas.push(this.crearMedidaVacia());
      this.medidaActivaIndex = this.form.medidas.length - 1;
      this.resumenActivo = false;
    },
    eliminarMedida(index) {
      if (this.form.medidas.length === 1) {
        alert('Debe existir al menos una tabla de medida.');
        return;
      }
      if (confirm('¿Eliminar esta tabla de medida?')) {
        this.form.medidas.splice(index, 1);
        if (this.medidaActivaIndex >= this.form.medidas.length) {
          this.medidaActivaIndex = this.form.medidas.length - 1;
        }
      }
    },
    agregarFila(medida) {
      medida.filas.push({ taras: null, kilos: null });
      this.$nextTick(() => {
        const inputs = this.$refs.tarasInputs;
        if (inputs && inputs.length) {
          const ultimo = inputs[inputs.length - 1];
          if (ultimo && typeof ultimo.focus === 'function') {
            ultimo.focus();
            if (typeof ultimo.scrollIntoView === 'function') {
              ultimo.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
        }
      });
      this.autoGuardar();
    },
    scrollAMedidas() {
      const el = this.$refs.medidasTabs;
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    },
    scrollAFinalTabla() {
      const wrapper = this.$refs.tablaWrapper;
      if (wrapper && typeof wrapper.scrollTo === 'function') {
        wrapper.scrollTo({ top: wrapper.scrollHeight, behavior: 'smooth' });
      }
      const el = this.$refs.accionesTabla;
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }
    },
    eliminarFila(medida, index) {
      if (medida.filas.length === 1) {
        medida.filas.splice(0, 1, { taras: null, kilos: null });
        return;
      }
      medida.filas.splice(index, 1);
    },
    prepararMedidasParaGuardar() {
      return this.form.medidas.map(m => ({
        nombre: (m.nombre || '').trim(),
        coloresHilo: normalizarColoresHilo(m.coloresHilo),
        filas: m.filas
          .filter(f => f.taras !== null && f.taras !== '' || f.kilos !== null && f.kilos !== '')
          .map(f => ({
            taras: parseFloat(f.taras) || 0,
            kilos: parseFloat(f.kilos) || 0
          })),
        totalTaras: this.sumaTaras(m),
        totalKilos: this.sumaKilos(m)
      }));
    },
    async autoGuardar() {
      if (this.guardando) return;

      const medidas = this.prepararMedidasParaGuardar();
      const tieneDatos = medidas.some(m => m.filas.length > 0);
      if (!tieneDatos) return;

      this.guardando = true;
      try {
        const data = {
          ...construirEntrada({
            barco: this.barcoSeleccionado,
            proveedor: this.proveedorActual,
            fecha: this.form.fecha,
            medidas
          }),
          updatedAt: new Date()
        };

        if (this.editandoId) {
          await updateDoc(doc(db, COLECCION, this.editandoId), data);
        } else {
          data.createdAt = new Date();
          const docRef = await addDoc(collection(db, COLECCION), data);
          this.editandoId = docRef.id;
        }
      } catch (error) {
        console.error('Error al auto-guardar la descarga:', error);
      } finally {
        this.guardando = false;
      }
    },
    async guardarDescarga() {
      if (this.guardando) return;

      const medidas = this.prepararMedidasParaGuardar();

      this.guardando = true;
      try {
        const data = {
          ...construirEntrada({
            barco: this.barcoSeleccionado,
            proveedor: this.proveedorActual,
            fecha: this.form.fecha,
            medidas
          }),
          updatedAt: new Date()
        };

        if (this.editandoId) {
          await updateDoc(doc(db, COLECCION, this.editandoId), data);
        } else {
          data.createdAt = new Date();
          const docRef = await addDoc(collection(db, COLECCION), data);
          this.editandoId = docRef.id;
        }

        await this.cargarDescargas();
        this.mostrarExito = true;
        setTimeout(() => { this.mostrarExito = false; }, 2500);
      } catch (error) {
        console.error('Error al guardar la descarga:', error);
        alert('Error al guardar la descarga');
      } finally {
        this.guardando = false;
      }
    },
    async eliminarDescarga(descarga) {
      if (!confirm(`¿Eliminar la descarga del ${this.formatearFecha(descarga.fecha)}?`)) return;
      try {
        await deleteDoc(doc(db, COLECCION, descarga.id));
        await this.cargarDescargas();
      } catch (error) {
        console.error('Error al eliminar la descarga:', error);
        alert('Error al eliminar la descarga');
      }
    }
  }
};
</script>

<style scoped>
.proveedor-otros-card {
  background: white;
  border-radius: 15px;
  padding: 20px 25px;
  margin-bottom: 24px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  border-left: 5px solid #e67e22;
}
.proveedor-otros-titulo { margin: 0 0 12px; color: #2c3e50; font-size: 1.15em; }
.proveedor-otros-fila { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.proveedor-nuevo-form { margin-top: 12px; }
.proveedor-otros-select, .proveedor-otros-input {
  flex: 1 1 280px;
  min-width: 0;
  max-width: 480px;
  padding: 12px 14px;
  font-size: 16px;
  border: 2px solid #e0e0e0;
  border-radius: 10px;
  background: white;
}
.proveedor-otros-select:focus, .proveedor-otros-input:focus { outline: none; border-color: #e67e22; }
.btn-proveedor-nuevo, .btn-proveedor-guardar, .btn-proveedor-cancelar {
  padding: 12px 18px; border: none; border-radius: 10px; font-size: 15px; font-weight: 600; cursor: pointer;
}
.btn-proveedor-nuevo, .btn-proveedor-guardar { background: linear-gradient(135deg, #e67e22 0%, #d35400 100%); color: white; }
.btn-proveedor-guardar:disabled { opacity: 0.6; cursor: default; }
.btn-proveedor-cancelar { background: #ecf0f1; color: #34495e; }
.proveedor-otros-error { color: #c0392b; margin: 10px 0 0; font-weight: 600; }
.proveedor-otros-hint { color: #7f8c8d; margin: 10px 0 0; }
@media (max-width: 640px) {
  .proveedor-otros-card { padding: 16px; }
  .proveedor-otros-select, .proveedor-otros-input { flex-basis: 100%; max-width: none; }
  .btn-proveedor-nuevo, .btn-proveedor-guardar, .btn-proveedor-cancelar { flex: 1 1 auto; }
}

.entrada-producto-barco {
  /* El contenedor de la app es flex con overflow oculto: sin min-width: 0 la
     vista se estira al ancho de su contenido y en móvil se corta a la derecha. */
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  padding: 20px;
  max-width: 1200px;
  margin: 0 auto;
  min-height: 100vh;
  background-color: #f5f7fa;
}

.back-button-container {
  margin-bottom: 30px;
}

/* Header */
.header-section {
  background: linear-gradient(135deg, #3498db 0%, #2980b9 100%);
  border-radius: 20px;
  padding: 40px;
  margin-bottom: 30px;
  box-shadow: 0 10px 30px rgba(52, 152, 219, 0.3);
}

.header-content {
  text-align: center;
  color: white;
}

.main-title {
  font-size: 2.3em;
  margin: 0 0 10px 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 15px;
}

.subtitle {
  font-size: 1.1em;
  opacity: 0.9;
  margin: 0;
}

/* Resumen cards */
.resumen-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 20px;
  margin-bottom: 30px;
}

.resumen-card {
  background: white;
  border-radius: 15px;
  padding: 25px;
  display: flex;
  align-items: center;
  gap: 15px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.barco-card {
  color: white;
}

.card-icon {
  font-size: 2.5em;
}

.card-content h3 {
  margin: 0;
  font-size: 1.5em;
  color: inherit;
}

.barco-card .card-content h3 {
  color: white;
}

.card-content p {
  margin: 5px 0 0 0;
  color: #7f8c8d;
}

.barco-card .card-content p {
  color: rgba(255, 255, 255, 0.85);
}

.resumen-card-action {
  cursor: pointer;
  background: linear-gradient(135deg, #00b894 0%, #00cec9 100%);
  color: white;
  transition: all 0.3s ease;
}

.resumen-card-action .card-content h3,
.resumen-card-action .card-content p {
  color: white;
}

.resumen-card-action:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 20px rgba(0, 184, 148, 0.3);
}

/* Estado / Empty */
.estado-mensaje,
.empty-state {
  background: white;
  border-radius: 15px;
  padding: 50px 30px;
  text-align: center;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  color: #7f8c8d;
}

.empty-icon {
  font-size: 4em;
  display: block;
  margin-bottom: 15px;
}

.empty-state h3 {
  color: #2c3e50;
  margin: 0 0 10px 0;
}

.btn-primary {
  margin-top: 20px;
  background: linear-gradient(135deg, #00b894 0%, #00cec9 100%);
  color: white;
  border: none;
  padding: 14px 30px;
  border-radius: 10px;
  font-size: 1.05em;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
}

.btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 5px 15px rgba(0, 184, 148, 0.3);
}

/* Descargas grid */
.descargas-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 25px;
}

.descarga-card {
  background: white;
  border-radius: 15px;
  overflow: hidden;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  transition: all 0.3s ease;
}

.descarga-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.12);
}

.descarga-card-header {
  padding: 18px 20px;
  color: white;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.descarga-fecha {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 1.05em;
}

.descarga-actions {
  display: flex;
  gap: 8px;
}

.icon-btn {
  background: rgba(255, 255, 255, 0.2);
  border: none;
  width: 34px;
  height: 34px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 1em;
  transition: all 0.2s ease;
}

.icon-btn:hover {
  background: rgba(255, 255, 255, 0.35);
}

.descarga-card-body {
  padding: 20px;
}

.descarga-totales {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.descarga-total-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px dashed #ecf0f1;
}

.descarga-total-item:last-child {
  border-bottom: none;
}

.footer-total-taras {
  font-size: 1.2em;
  font-weight: 700;
  color: #2c3e50;
}

.medidas-resumen {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.medida-resumen-item {
  border: 1px solid #ecf0f1;
  border-radius: 10px;
  overflow: hidden;
}

.medida-resumen-header {
  background: #f8f9fa;
  padding: 10px 14px;
  font-weight: 600;
  color: #2c3e50;
}

.tabla-medida-resumen {
  width: 100%;
  border-collapse: collapse;
}

.tabla-medida-resumen th,
.tabla-medida-resumen td {
  padding: 8px 14px;
  text-align: right;
  border-bottom: 1px solid #f0f0f0;
}

.tabla-medida-resumen th {
  background: #fbfcfd;
  color: #7f8c8d;
  font-size: 0.85em;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.tabla-medida-resumen tfoot td {
  font-weight: 700;
  color: #2c3e50;
  background: #f8f9fa;
  border-top: 2px solid #e0e0e0;
}

.descarga-card-footer {
  margin-top: 18px;
  padding-top: 15px;
  border-top: 2px dashed #ecf0f1;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.footer-label {
  color: #7f8c8d;
  font-weight: 600;
}

.footer-total {
  font-size: 1.2em;
  font-weight: 700;
  color: #27ae60;
}

/* Editor */
.editor-toolbar {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 25px;
}

.editor-title {
  margin: 0;
  color: #2c3e50;
  font-size: 1.5em;
}

.btn-secondary {
  background: #ecf0f1;
  color: #2c3e50;
  border: none;
  padding: 10px 20px;
  border-radius: 10px;
  font-size: 1em;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
}

.btn-secondary:hover {
  background: #dfe6e9;
}

.fecha-card,
.medida-card {
  background: white;
  border-radius: 15px;
  padding: 25px 30px;
  margin-bottom: 25px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.section-title {
  font-size: 1.2em;
  margin: 0 0 20px 0;
  color: #2c3e50;
  display: flex;
  align-items: center;
  gap: 10px;
}

.fecha-container {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}

.modern-input {
  padding: 12px 15px;
  border: 2px solid #e0e0e0;
  border-radius: 10px;
  font-size: 1em;
  transition: all 0.3s ease;
}

.modern-input:focus {
  outline: none;
  border-color: #3498db;
  box-shadow: 0 0 0 3px rgba(52, 152, 219, 0.1);
}

.fecha-display {
  font-size: 1.05em;
  color: #34495e;
}

/* Medida card */
.medida-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  margin-bottom: 20px;
}

.medida-titulo {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
}

.icon-ruler {
  font-size: 1.5em;
}

.medida-input {
  min-width: 0;
  flex: 1;
  max-width: 350px;
  padding: 12px 15px;
  border: 2px solid #e0e0e0;
  border-radius: 10px;
  font-size: 1.1em;
  font-weight: 600;
  transition: all 0.3s ease;
}

.medida-input:focus {
  outline: none;
  border-color: #3498db;
  box-shadow: 0 0 0 3px rgba(52, 152, 219, 0.1);
}

.btn-delete-medida {
  background: #ff6b6b;
  color: white;
  border: none;
  width: 42px;
  height: 42px;
  border-radius: 10px;
  cursor: pointer;
  font-size: 1.1em;
  transition: all 0.3s ease;
  flex-shrink: 0;
}

.btn-scroll-bottom {
  background: #eaf2fb;
  color: #1f618d;
  border: 2px solid #3498db;
  padding: 9px 14px;
  border-radius: 10px;
  font-size: 0.95em;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  transition: all 0.2s ease;
}

.btn-scroll-bottom:hover {
  background: #d6eaf8;
  transform: translateY(2px);
}

.btn-delete-medida:hover {
  background: #ee5a24;
  transform: scale(1.05);
}

.tabla-wrapper {
  overflow-x: auto;
}

.tabla-wrapper.tabla-scrollable {
  max-height: 540px;
  overflow-y: auto;
  border: 1px solid #ecf0f1;
  border-radius: 10px;
}

.tabla-wrapper.tabla-scrollable .tabla-medida thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  background: #f8f9fa;
}

.tabla-wrapper.tabla-scrollable .tabla-medida tfoot td {
  position: sticky;
  bottom: 0;
  z-index: 2;
  background: #f8f9fa;
}

.tabla-medida {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

.tabla-medida th {
  background: #f8f9fa;
  padding: 14px 15px;
  text-align: center;
  font-weight: 600;
  color: #2c3e50;
  border-bottom: 2px solid #e0e0e0;
}

.tabla-medida td {
  padding: 8px 12px;
  border-bottom: 1px solid #f0f0f0;
  text-align: center;
}

.col-accion {
  width: 50px;
}

.celda-input {
  width: 100%;
  max-width: 160px;
  min-width: 0;
  box-sizing: border-box;
  padding: 10px 12px;
  border: 2px solid #e0e0e0;
  border-radius: 8px;
  font-size: 1em;
  text-align: right;
  transition: all 0.3s ease;
}

.celda-input:focus {
  outline: none;
  border-color: #3498db;
  box-shadow: 0 0 0 3px rgba(52, 152, 219, 0.1);
}

.neto-cell {
  font-weight: 600;
  color: #27ae60;
  text-align: right;
  padding-right: 22px;
}

.btn-delete-fila {
  background: transparent;
  color: #ff6b6b;
  border: 1px solid #ff6b6b;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 0.9em;
  transition: all 0.2s ease;
}

.btn-delete-fila:hover {
  background: #ff6b6b;
  color: white;
}

.total-row .total-cell {
  font-weight: 700;
  color: #2c3e50;
  background: #f8f9fa;
  border-top: 2px solid #e0e0e0;
  text-align: right;
  padding-right: 22px;
}

.acciones-tabla {
  margin-top: 15px;
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.btn-add-fila {
  background: #f0f7ff;
  color: #2980b9;
  border: 2px dashed #3498db;
  padding: 10px 20px;
  border-radius: 10px;
  font-size: 0.95em;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
}

.btn-add-fila:hover {
  background: #e1f0ff;
}

.medida-actual-label {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 8px 14px;
  border-radius: 10px;
  font-weight: 700;
  font-size: 0.95em;
  box-shadow: 0 3px 8px rgba(102, 126, 234, 0.25);
  white-space: nowrap;
}

.btn-scroll-top {
  margin-left: auto;
  background: #eafaf1;
  color: #1e8449;
  border: 2px solid #2ecc71;
  padding: 9px 16px;
  border-radius: 10px;
  font-size: 0.95em;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-scroll-top:hover {
  background: #d5f5e3;
  transform: translateY(-2px);
}

/* Pestañas de medidas */
.medidas-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
  padding: 10px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.08);
}

.medida-tab {
  background: #f0f3f7;
  color: #2c3e50;
  border: 2px solid transparent;
  padding: 10px 18px;
  border-radius: 10px;
  font-size: 1em;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
}

.medida-tab:hover {
  background: #e1e7ee;
}

.medida-tab.active {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
}

.medida-tab-con-color.active {
  border-color: #1d4ed8;
  box-shadow: 0 0 0 2px #fff, 0 0 0 4px #1d4ed8;
}

.medida-tab:focus-visible {
  outline: 3px solid #1d4ed8;
  outline-offset: 3px;
}

.medida-hilos-descripcion {
  display: block;
  font-size: 0.75em;
  font-weight: 500;
  line-height: 1.3;
  overflow-wrap: anywhere;
}

.medida-tab.medida-tab-con-color .medida-tab-stats {
  opacity: 1;
}

.medida-tab-nombre {
  white-space: nowrap;
}

.medida-tab-stats {
  font-size: 0.78em;
  font-weight: 600;
  opacity: 0.7;
  white-space: nowrap;
}

.medida-tab.active .medida-tab-stats {
  opacity: 0.92;
}

.medida-tab-add {
  background: #e8f4ff;
  color: #2980b9;
  border: 2px dashed #3498db;
  font-size: 1em;
}

.medida-tab-add:hover {
  background: #d4ecff;
}

.medida-tab-resumen {
  margin-left: auto;
  background: #eafaf1;
  color: #1e8449;
  border: 2px solid #2ecc71;
}

.medida-tab-resumen:hover {
  background: #d5f5e3;
}

.medida-tab-resumen.active {
  background: linear-gradient(135deg, #27ae60 0%, #2ecc71 100%);
  color: white;
  box-shadow: 0 4px 12px rgba(46, 204, 113, 0.3);
}

/* Totales acumulados hasta el momento */
.totales-acumulados {
  display: flex;
  flex-wrap: wrap;
  gap: 15px;
  margin-bottom: 20px;
}

.total-acumulado-item {
  flex: 1;
  min-width: 200px;
  background: white;
  border-radius: 12px;
  padding: 16px 20px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.08);
  border-left: 5px solid #3498db;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.total-acumulado-item:last-child {
  border-left-color: #27ae60;
}

.total-acumulado-label {
  color: #7f8c8d;
  font-size: 0.9em;
  font-weight: 600;
}

.total-acumulado-valor {
  font-size: 1.6em;
  font-weight: 700;
  color: #2c3e50;
}

.total-acumulado-valor.kilos {
  color: #27ae60;
}

@media (max-width: 640px) {
  .total-acumulado-item {
    padding: 12px 14px;
    min-width: 140px;
  }

  .total-acumulado-valor {
    font-size: 1.3em;
  }

  .total-acumulado-label {
    font-size: 0.8em;
  }
}

/* Resumen total */
.resumen-total-card {
  background: white;
  border-radius: 15px;
  padding: 25px 30px;
  margin-bottom: 25px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.resumen-barco-banner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  padding: 22px 24px;
  border-radius: 14px;
  margin-bottom: 22px;
  color: white;
  box-shadow: 0 6px 18px rgba(52, 152, 219, 0.25);
}

.resumen-barco-icon {
  font-size: 2.6em;
  line-height: 1;
}

.resumen-barco-nombre {
  font-size: 2em;
  font-weight: 800;
  letter-spacing: 0.5px;
  color: white;
}

@media (max-width: 640px) {
  .resumen-barco-banner {
    padding: 16px 18px;
    gap: 12px;
  }

  .resumen-barco-icon {
    font-size: 2em;
  }

  .resumen-barco-nombre {
    font-size: 1.5em;
  }
}

@media (max-width: 400px) {
  .resumen-barco-banner {
    padding: 12px 14px;
    gap: 10px;
  }

  .resumen-barco-icon {
    font-size: 1.6em;
  }

  .resumen-barco-nombre {
    font-size: 1.2em;
  }
}

.tabla-resumen {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

.tabla-resumen td,
.tabla-resumen th {
  overflow: hidden;
  text-overflow: ellipsis;
}

.tabla-resumen th {
  background: #f8f9fa;
  padding: 12px 15px;
  text-align: right;
  font-weight: 600;
  color: #2c3e50;
  border-bottom: 2px solid #e0e0e0;
  font-size: 0.95em;
}

.tabla-resumen th:first-child,
.tabla-resumen td.medida-col {
  text-align: left;
}

.tabla-resumen td {
  padding: 12px 15px;
  text-align: right;
  border-bottom: 1px solid #f0f0f0;
  color: #34495e;
  font-size: 1em;
}

.tabla-resumen td.medida-col {
  font-weight: 600;
  color: #2c3e50;
}

.tabla-resumen tfoot .total-row td {
  font-weight: 700;
  background: #f8f9fa;
  border-top: 2px solid #e0e0e0;
  border-bottom: none;
  color: #2c3e50;
  font-size: 1.1em;
  padding: 15px;
}

.tabla-resumen tfoot .total-row td:last-child {
  color: #27ae60;
}

/* Guardar */
.button-container {
  text-align: center;
  margin-bottom: 50px;
}

.save-button {
  background: linear-gradient(135deg, #00b894 0%, #00cec9 100%);
  color: white;
  border: none;
  padding: 18px 50px;
  border-radius: 12px;
  font-size: 1.2em;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 5px 15px rgba(0, 184, 148, 0.3);
}

.save-button:hover:not(:disabled) {
  transform: translateY(-3px);
  box-shadow: 0 8px 20px rgba(0, 184, 148, 0.4);
}

.save-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.exito-mensaje {
  margin-top: 15px;
  display: inline-block;
  background: #d4edda;
  color: #155724;
  padding: 10px 22px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 1em;
  border: 1px solid #c3e6cb;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter,
.fade-leave-to {
  opacity: 0;
}

/* Responsive */
@media (max-width: 768px) {
  .header-section {
    padding: 25px;
  }

  .main-title {
    font-size: 1.8em;
  }

  .descargas-grid {
    grid-template-columns: 1fr;
  }

  .medida-card,
  .fecha-card {
    padding: 20px;
  }

  .medida-input {
    max-width: none;
  }
}

@media (max-width: 640px) {
  .resumen-total-card {
    padding: 18px 14px;
  }

  .tabla-resumen th,
  .tabla-resumen td {
    padding: 10px 6px;
    font-size: 0.9em;
  }

  .tabla-resumen tfoot .total-row td {
    padding: 12px 6px;
    font-size: 1em;
  }

  /* Editor: tabla de captura */
  .medida-card,
  .fecha-card {
    padding: 16px 12px;
  }

  .tabla-medida th {
    padding: 10px 6px;
    font-size: 0.9em;
  }

  .tabla-medida td {
    padding: 6px 4px;
  }

  .celda-input {
    padding: 9px 8px;
    font-size: 0.95em;
  }

  .neto-cell,
  .total-row .total-cell {
    padding-right: 8px;
  }
}

@media (max-width: 400px) {
  .resumen-total-card {
    padding: 14px 10px;
  }

  .tabla-resumen th,
  .tabla-resumen td {
    padding: 8px 4px;
    font-size: 0.82em;
  }

  .tabla-resumen tfoot .total-row td {
    padding: 10px 4px;
    font-size: 0.95em;
  }

  /* Editor: tabla de captura */
  .medida-card,
  .fecha-card {
    padding: 14px 10px;
  }

  .medida-card-header {
    gap: 10px;
    margin-bottom: 14px;
  }

  .btn-scroll-bottom {
    padding: 8px 10px;
    font-size: 0.85em;
  }

  .tabla-medida th {
    padding: 8px 3px;
    font-size: 0.8em;
  }

  .tabla-medida td {
    padding: 5px 2px;
  }

  .celda-input {
    padding: 8px 5px;
    font-size: 0.85em;
  }

  .col-accion {
    width: 36px;
  }

  .btn-delete-fila {
    width: 28px;
    height: 28px;
    font-size: 0.8em;
  }

  .neto-cell,
  .total-row .total-cell {
    padding-right: 4px;
  }
}

/* Galaxy Fold 6 cerrado y otros dispositivos muy angostos */
@media (max-width: 380px) {
  .entrada-producto-barco {
    padding: 10px;
  }

  .resumen-total-card {
    padding: 12px 8px;
  }

  .resumen-total-card .section-title {
    font-size: 1em;
    margin-bottom: 12px;
  }

  .tabla-resumen th,
  .tabla-resumen td {
    padding: 6px 3px;
    font-size: 0.75em;
  }

  .tabla-resumen tfoot .total-row td {
    padding: 8px 3px;
    font-size: 0.85em;
  }

  /* Editor: tabla de captura */
  .medida-card,
  .fecha-card {
    padding: 12px 8px;
  }

  .medida-card .section-title,
  .fecha-card .section-title {
    font-size: 1em;
  }

  .medida-input {
    padding: 9px 10px;
    font-size: 1em;
  }

  .icon-ruler {
    font-size: 1.2em;
  }

  .btn-delete-medida {
    width: 36px;
    height: 36px;
    font-size: 1em;
  }

  .tabla-medida th {
    padding: 7px 2px;
    font-size: 0.72em;
  }

  .tabla-medida td {
    padding: 4px 1px;
  }

  .celda-input {
    padding: 7px 4px;
    font-size: 0.8em;
  }

  .col-accion {
    width: 30px;
  }

  .btn-delete-fila {
    width: 26px;
    height: 26px;
    font-size: 0.75em;
  }

  .fecha-container {
    gap: 10px;
  }
}

@media (max-width: 340px) {
  .tabla-resumen th,
  .tabla-resumen td {
    padding: 5px 2px;
    font-size: 0.7em;
  }

  .tabla-resumen tfoot .total-row td {
    padding: 7px 2px;
    font-size: 0.78em;
  }

  /* Editor: tabla de captura */
  .tabla-medida th {
    padding: 6px 1px;
    font-size: 0.68em;
  }

  .celda-input {
    padding: 6px 3px;
    font-size: 0.75em;
  }

  .col-accion {
    width: 26px;
  }

  .btn-delete-fila {
    width: 24px;
    height: 24px;
    font-size: 0.7em;
  }
}

.bascula-barco-fila { display: flex; justify-content: flex-start; margin: 8px 0 12px; }
</style>
