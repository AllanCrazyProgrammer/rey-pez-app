<template>
  <dialog
    ref="dialogo"
    class="salidas-modal-backdrop"
    aria-labelledby="titulo-rendimientos-salidas"
    aria-describedby="descripcion-rendimientos-salidas"
    @cancel.prevent="cerrar"
    @click.self="cerrar"
  >
    <section v-if="mostrar" class="salidas-modal">
      <header class="salidas-cabecera">
        <img src="@/assets/embarques/rendimientos.svg" alt="" width="40" height="40" />
        <h2 id="titulo-rendimientos-salidas">Salidas de rendimientos</h2>
        <button class="btn-cerrar" type="button" autofocus @click="cerrar" aria-label="Cerrar">
          <i class="fas fa-xmark" aria-hidden="true"></i>
        </button>
      </header>

      <div class="salidas-contenido" tabindex="0" role="region" aria-label="Filtros y resultados">
        <p id="descripcion-rendimientos-salidas" class="salidas-descripcion">Kilos en crudo por medida en el periodo seleccionado.</p>
        <form class="rango-form" @submit.prevent="calcular">
          <label class="rango-field">
            <span>Desde</span>
            <input type="date" v-model="fechaInicio" required />
          </label>
          <label class="rango-field">
            <span>Hasta</span>
            <input type="date" v-model="fechaFin" required />
          </label>
          <button class="btn-calcular" type="submit" :disabled="cargando || !rangoValido">
            <i class="fas fa-calculator" aria-hidden="true"></i>
            {{ cargando ? 'Calculando…' : 'Calcular' }}
          </button>
        </form>

        <p v-if="!rangoValido" class="error-text" role="alert">
          {{ fechaInicio && fechaFin ? 'La fecha final debe ser igual o posterior a la inicial.' : 'Indica ambas fechas.' }}
        </p>
        <p v-else-if="error" class="error-text" role="alert">{{ error }}</p>

        <fieldset v-if="medidasDisponibles.length" class="medidas-selector">
          <legend>Selecciona las medidas</legend>
          <div class="selector-grid">
            <label v-for="medida in medidasDisponibles" :key="medida" class="selector-item">
              <input type="checkbox" :value="medida" v-model="medidasSeleccionadas" />
              <span>{{ medida }}</span>
            </label>
          </div>
        </fieldset>

        <p v-if="!cargando && !error && rangoValido && !resumenMedidasFull.length" class="empty-state" role="status">
          No hay kilos en crudo registrados en este periodo.
        </p>
        <p v-else-if="medidasDisponibles.length && !medidasSeleccionadas.length" class="empty-state" role="status">
          Selecciona al menos una medida para ver los resultados.
        </p>

        <div v-if="resumenFiltrado.length" class="total-seleccion" role="status">
          <div class="total-row">
            <span>Total en crudo seleccionado</span>
            <strong>{{ formatearNumero(totalSeleccionado) }} kg</strong>
          </div>
        </div>

        <div v-if="resumenFiltrado.length" class="resultados">
          <article v-for="item in resumenFiltrado" :key="item.medida" class="resultado-card">
            <div class="resultado-header">
              <h3 class="resultado-medida">{{ item.medida }}</h3>
              <strong class="resultado-total">{{ formatearNumero(item.total) }} kg</strong>
            </div>
            <div v-for="parte in item.partes" :key="parte.label" class="resultado-parte">
              <span>{{ parte.label }}</span>
              <span>{{ formatearNumero(parte.kilos) }} kg</span>
            </div>
          </article>
        </div>
      </div>

      <footer class="salidas-pie" role="status">
        <span v-if="cargando">Calculando…</span>
        <template v-else>
          <span>Embarques analizados <b>{{ embarquesAnalizados }}</b></span>
          <span v-if="medidasDisponibles.length">Medidas <b>{{ medidasSeleccionadas.length }} / {{ medidasDisponibles.length }}</b></span>
        </template>
      </footer>
    </section>
  </dialog>
</template>

<script>
import { getFirestore, collection, getDocs, query, orderBy } from 'firebase/firestore';
import EmbarquesOfflineService from '@/services/EmbarquesOfflineService';
import { formatearNumeroFinito } from '@/utils/formatters';

export default {
  name: 'SalidasRendimientosModal',
  props: {
    mostrar: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      fechaInicio: '',
      fechaFin: '',
      cargando: false,
      error: '',
      resumenMedidasFull: [],
      medidasSeleccionadas: [],
      embarquesAnalizados: 0
    };
  },
  computed: {
    rangoValido() {
      return Boolean(this.fechaInicio && this.fechaFin && this.fechaInicio <= this.fechaFin);
    },
    medidasDisponibles() {
      return this.resumenMedidasFull.map(item => item.medida);
    },
    resumenFiltrado() {
      if (this.medidasSeleccionadas.length === 0) return [];
      return this.resumenMedidasFull.filter(item => this.medidasSeleccionadas.includes(item.medida));
    },
    totalSeleccionado() {
      return this.resumenFiltrado.reduce((total, item) => total + Number(item.total || 0), 0);
    }
  },
  watch: {
    mostrar: {
      immediate: true,
      handler(visible) {
        if (!visible) {
          this.$refs.dialogo?.close();
          return;
        }
        this.inicializarRango();
        this.calcular();
        this.$nextTick(() => {
          if (this.mostrar) this.$refs.dialogo?.showModal();
        });
      }
    }
  },
  methods: {
    cerrar() {
      this.$emit('cerrar');
    },
    inicializarRango() {
      if (this.fechaInicio && this.fechaFin) return;
      const hoy = new Date();
      const fin = this.toLocalYMD(hoy);
      const inicioFecha = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 7);
      const inicio = this.toLocalYMD(inicioFecha);
      this.fechaInicio = inicio;
      this.fechaFin = fin;
    },
    async calcular() {
      if (!this.rangoValido) {
        this.error = 'Selecciona un rango de fechas válido.';
        return;
      }

      this.error = '';
      this.cargando = true;
      this.resumenMedidasFull = [];
      this.medidasSeleccionadas = [];
      this.embarquesAnalizados = 0;

      let registrosOnline = [];
      let registrosOffline = [];

      // Obtener registros online
      if (navigator.onLine) {
        try {
          registrosOnline = await this.obtenerRegistrosOnline();
        } catch (error) {
          console.warn('[SalidasRendimientos] Error al consultar Firestore:', error);
        }
      }

      // Siempre obtener registros offline también
      try {
        registrosOffline = await EmbarquesOfflineService.getAll() || [];
      } catch (error) {
        console.warn('[SalidasRendimientos] Error al obtener registros offline:', error);
      }

      // Combinar y deduplicar por ID
      const registrosMap = new Map();
      [...registrosOffline, ...registrosOnline].forEach(registro => {
        const id = registro?.id;
        if (id) {
          registrosMap.set(id, registro);
        }
      });

      const registrosCombinados = Array.from(registrosMap.values());
      const registros = this.filtrarRegistrosPorFecha(registrosCombinados);
      
      console.log('[SalidasRendimientos] Registros online:', registrosOnline.length, 'offline:', registrosOffline.length, 'combinados:', registrosCombinados.length, 'filtrados:', registros.length);

      this.embarquesAnalizados = registros.length;
      this.resumenMedidasFull = this.construirResumen(registros);
      this.medidasSeleccionadas = [];
      this.cargando = false;
    },
    filtrarRegistrosPorFecha(registros) {
      const inicio = this.fechaInicio;
      const fin = this.fechaFin;
      if (!inicio || !fin) return [];
      
      // Expandir rango ±1 día para compensar desfase de zona horaria
      const inicioExpandido = this.ajustarFechaYMD(inicio, -1);
      const finExpandido = this.ajustarFechaYMD(fin, 1);
      
      console.log('[SalidasRendimientos] Rango original:', inicio, 'a', fin);
      console.log('[SalidasRendimientos] Rango expandido (±1 día):', inicioExpandido, 'a', finExpandido);
      
      // Primero, filtrar solo los que tienen kilosCrudos
      const conKilosCrudos = registros.filter(registro => {
        const data = this.obtenerDataRegistro(registro);
        return data.kilosCrudos && Object.keys(data.kilosCrudos).length > 0;
      });
      
      console.log('[SalidasRendimientos] Registros con kilosCrudos:', conKilosCrudos.length);
      
      // Mostrar todos los registros en el rango expandido
      const enRangoExpandido = conKilosCrudos.filter(registro => {
        const fechaYMD = this.obtenerFechaRegistroYMD(registro);
        return fechaYMD && fechaYMD >= inicioExpandido && fechaYMD <= finExpandido;
      });
      
      console.log('[SalidasRendimientos] Embarques en rango expandido:', enRangoExpandido.length);
      enRangoExpandido.forEach(registro => {
        const data = this.obtenerDataRegistro(registro);
        const fechaYMD = this.obtenerFechaRegistroYMD(registro);
        console.log('[SalidasRendimientos] En rango - ID:', registro?.id, 'fecha BD:', fechaYMD, 'fecha original:', data?.fecha);
      });

      return enRangoExpandido;
    },
    ajustarFechaYMD(fechaYMD, dias) {
      const [y, m, d] = fechaYMD.split('-').map(Number);
      const fecha = new Date(y, m - 1, d + dias);
      return this.toLocalYMD(fecha);
    },
    compararMedidas(a, b) {
      const normalizar = (texto) => texto.toLowerCase().trim();
      const extraerNumero = (medida) => {
        const match = medida.match(/^(\d+)/);
        return match ? parseInt(match[1], 10) : null;
      };
      const extraerRango = (medida) => {
        const match = medida.match(/^(\d+)\s*\/\s*(\d+)/);
        if (!match) return null;
        return [parseInt(match[1], 10), parseInt(match[2], 10)];
      };

      const numA = extraerNumero(a);
      const numB = extraerNumero(b);

      // Las medidas con número van primero
      if (numA !== null && numB === null) return -1;
      if (numA === null && numB !== null) return 1;

      // Si ambos tienen número, ordenar por ese número (agrupa 51*, 61*, etc.)
      if (numA !== null && numB !== null) {
        if (numA !== numB) return numA - numB;

        // Si ambos son del mismo grupo (ej. 51), ordenar por rango 51/60, 51/70...
        const rangoA = extraerRango(a);
        const rangoB = extraerRango(b);
        if (rangoA && rangoB && rangoA[1] !== rangoB[1]) {
          return rangoA[1] - rangoB[1];
        }
      }

      // Fallback: ordenar alfabéticamente
      return normalizar(a).localeCompare(normalizar(b), 'es', { sensitivity: 'base' });
    },
    obtenerFechaRegistroYMD(registro) {
      const data = this.obtenerDataRegistro(registro);
      const valor = data?.fecha || data?.fechaRegistro;
      const fechaNormalizada = this.normalizarFecha(valor);
      return fechaNormalizada ? this.toLocalYMD(fechaNormalizada) : null;
    },
    obtenerDataRegistro(registro) {
      if (!registro) return {};
      const base = registro && typeof registro === 'object' ? { ...registro } : {};
      const docData = registro?.docData && typeof registro.docData === 'object'
        ? { ...registro.docData }
        : {};
      return { ...base, ...docData };
    },
    construirResumen(registros) {
      const resumen = {};

      registros.forEach(registro => {
        const data = this.obtenerDataRegistro(registro);
        const kilosCrudos = data.kilosCrudos || {};

        Object.entries(kilosCrudos).forEach(([medida, valor]) => {
          if (!resumen[medida]) {
            resumen[medida] = {
              medida,
              total: 0,
              partes: [],
              tieneRegistro: false
            };
          }

          resumen[medida].tieneRegistro = true;

          if (valor && typeof valor === 'object' && !Array.isArray(valor)) {
            const kilos1 = Number(valor.medida1 || 0);
            const kilos2 = Number(valor.medida2 || 0);
            const label1 = valor.etiqueta1 || 'Medida 1';
            const label2 = valor.etiqueta2 || 'Medida 2';

            resumen[medida].total += kilos1 + kilos2;
            this.sumarParte(resumen[medida], label1, kilos1);
            this.sumarParte(resumen[medida], label2, kilos2);
          } else {
            const kilos = Number(valor || 0);
            resumen[medida].total += kilos;
          }
        });
      });

      return Object.values(resumen)
        .filter(item => item.tieneRegistro)
        .sort((a, b) => this.compararMedidas(a.medida, b.medida));
    },
    sumarParte(item, label, kilos) {
      if (!label) return;
      const existente = item.partes.find(parte => parte.label === label);
      if (existente) {
        existente.kilos += kilos;
      } else {
        item.partes.push({ label, kilos });
      }
    },
    formatearNumero: formatearNumeroFinito,
    toLocalYMD(fecha) {
      if (!fecha) return '';
      const y = fecha.getFullYear();
      const m = String(fecha.getMonth() + 1).padStart(2, '0');
      const d = String(fecha.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    },
    normalizarFecha(fecha) {
      if (!fecha) return null;
      
      // Firestore Timestamp
      if (typeof fecha === 'object' && fecha.seconds) {
        return new Date(fecha.seconds * 1000);
      }
      
      // Ya es Date
      if (fecha instanceof Date) {
        return fecha;
      }
      
      // Timestamp milliseconds
      if (typeof fecha === 'number') {
        const fechaObj = new Date(fecha);
        return isNaN(fechaObj.getTime()) ? null : fechaObj;
      }
      
      if (typeof fecha === 'string') {
        // Limpiar espacios
        fecha = fecha.trim();
        
        // Formato DD/MM/YYYY
        if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(fecha)) {
          const [day, month, year] = fecha.split('/').map(Number);
          return new Date(year, month - 1, day, 12, 0, 0, 0);
        }
        
        // Formato YYYY-MM-DD
        if (/^\d{4}-\d{2}-\d{2}/.test(fecha)) {
          const [datePart] = fecha.split('T');
          const [y, m, day] = datePart.split('-').map(Number);
          return new Date(y, m - 1, day, 12, 0, 0, 0);
        }
        
        // Formato DD-MM-YYYY
        if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(fecha)) {
          const [day, m, y] = fecha.split('-').map(Number);
          return new Date(y, m - 1, day, 12, 0, 0, 0);
        }
        
        // Intentar parsear como ISO o cualquier otro formato
        const fechaObj = new Date(fecha);
        return isNaN(fechaObj.getTime()) ? null : fechaObj;
      }
      
      return null;
    },
    async obtenerRegistrosOnline() {
      const db = getFirestore();
      const embarquesRef = collection(db, 'embarques');
      const q = query(embarquesRef, orderBy('fecha', 'desc'));
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    }
  }
};
</script>

<style src="./salidasModal.css"></style>
