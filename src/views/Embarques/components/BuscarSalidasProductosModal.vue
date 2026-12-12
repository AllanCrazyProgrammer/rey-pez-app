<template>
  <dialog
    ref="dialogo"
    class="salidas-modal-backdrop"
    aria-labelledby="titulo-buscar-salidas"
    aria-describedby="descripcion-buscar-salidas"
    @cancel.prevent="cerrar"
    @click.self="cerrar"
  >
    <section v-if="mostrar" class="salidas-modal">
      <header class="salidas-cabecera">
        <img src="@/assets/embarques/buscar.svg" alt="" width="40" height="40" />
        <h2 id="titulo-buscar-salidas">Buscar salidas</h2>
        <button class="btn-cerrar" type="button" autofocus @click="cerrar" aria-label="Cerrar">
          <i class="fas fa-xmark" aria-hidden="true"></i>
        </button>
      </header>

      <div class="salidas-contenido" tabindex="0" role="region" aria-label="Filtros y resultados">
        <p id="descripcion-buscar-salidas" class="salidas-descripcion">Kilos embarcados y en crudo por medida, fecha y cliente.</p>
        <form class="rango-form" @submit.prevent="buscar">
          <label class="rango-field">
            <span>Desde</span>
            <input type="date" v-model="fechaInicio" required />
          </label>
          <label class="rango-field">
            <span>Hasta</span>
            <input type="date" v-model="fechaFin" required />
          </label>
          <button class="btn-calcular" type="submit" :disabled="cargando || !rangoValido">
            <i class="fas fa-magnifying-glass" aria-hidden="true"></i>
            {{ cargando ? 'Buscando…' : 'Buscar' }}
          </button>
        </form>

        <p v-if="!rangoValido" class="error-text" role="alert">
          {{ fechaInicio && fechaFin ? 'La fecha final debe ser igual o posterior a la inicial.' : 'Indica ambas fechas.' }}
        </p>
        <p v-else-if="error" class="error-text" role="alert">{{ error }}</p>

        <div v-if="medidasDisponibles.length" class="filtro-medida">
          <div class="filtro-controles">
            <label class="filtro-field">
              <span>Filtrar por medida</span>
              <input
                type="search"
                v-model="filtroMedida"
                placeholder="Macuil, 51/60…"
                class="input-filtro"
              />
            </label>
            <div class="chips-actions">
              <button type="button" class="btn-chip-action" @click="seleccionarTodas">
                {{ filtroMedida.trim() ? 'Solo filtradas' : 'Todas' }}
              </button>
              <button type="button" class="btn-chip-action" @click="deseleccionarTodas">Ninguna</button>
            </div>
          </div>
          <div v-if="medidasFiltradas.length" class="medidas-chips" role="group" aria-label="Medidas">
            <button
              v-for="medida in medidasFiltradas"
              :key="medida"
              type="button"
              class="chip"
              :aria-pressed="medidasSeleccionadas.includes(medida) ? 'true' : 'false'"
              @click="toggleMedida(medida)"
            >
              <i class="fas fa-fw" :class="medidasSeleccionadas.includes(medida) ? 'fa-check' : 'fa-plus'" aria-hidden="true"></i>
              {{ medida }}
            </button>
          </div>
          <p v-else class="empty-state" role="status">Ninguna medida coincide con el filtro.</p>
        </div>

        <p v-if="!cargando && buscado && !resultadosFiltrados.length" class="empty-state" role="status">
          {{ medidasDisponibles.length ? 'Selecciona al menos una medida para ver los resultados.' : 'No hay salidas registradas en este periodo.' }}
        </p>

        <div v-if="resultadosFiltrados.length" class="total-seleccion" role="status">
          <div class="total-row">
            <span>Total embarcado</span>
            <strong>{{ formatearNumero(totalEmbarcadoFiltrado) }} kg</strong>
          </div>
          <div class="total-row total-crudo">
            <span>Total en crudo</span>
            <strong>{{ formatearNumero(totalCrudoFiltrado) }} kg</strong>
          </div>
        </div>

        <div v-if="resultadosFiltrados.length" class="resultados">
          <article v-for="item in resultadosFiltrados" :key="item.medida" class="resultado-card">
            <div class="resultado-header">
              <h3 class="resultado-medida">{{ item.medida }}</h3>
              <div class="resultado-totales">
                <strong class="resultado-total">Embarcado {{ formatearNumero(item.totalEmbarcado) }} kg</strong>
                <strong class="resultado-crudo" v-if="item.totalCrudo > 0">Crudo {{ formatearNumero(item.totalCrudo) }} kg</strong>
              </div>
            </div>
            <div v-for="(det, idx) in item.detalles" :key="det.embarqueId + '-' + idx" class="detalle-row">
              <time :datetime="det.fechaYMD || null" class="detalle-fecha">{{ det.fechaTexto }}</time>
              <span class="detalle-clientes">
                <span v-for="cliente in det.clientes" :key="cliente" v-color-cliente="cliente" class="rp-cliente rp-etiqueta">{{ cliente }}</span>
                <template v-if="!det.clientes">{{ det.clientesTexto }}</template>
              </span>
              <span class="detalle-kilos">{{ formatearNumero(det.kilosEmbarcados) }} kg</span>
              <span v-if="det.kilosCrudo > 0" class="detalle-crudo-tag">Crudo {{ formatearNumero(det.kilosCrudo) }} kg</span>
            </div>
          </article>
        </div>
      </div>

      <footer class="salidas-pie" role="status">
        <span v-if="cargando">Buscando…</span>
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
  name: 'BuscarSalidasProductosModal',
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
      buscado: false,
      error: '',
      filtroMedida: '',
      medidasSeleccionadas: [],
      resultadosCompletos: [],
      embarquesAnalizados: 0
    };
  },
  computed: {
    rangoValido() {
      return Boolean(this.fechaInicio && this.fechaFin && this.fechaInicio <= this.fechaFin);
    },
    medidasDisponibles() {
      return this.resultadosCompletos.map(r => r.medida);
    },
    medidasFiltradas() {
      if (!this.filtroMedida.trim()) return this.medidasDisponibles;
      const filtro = this.filtroMedida.toLowerCase().trim();
      return this.medidasDisponibles.filter(m => m.toLowerCase().includes(filtro));
    },
    resultadosFiltrados() {
      if (this.medidasSeleccionadas.length === 0) return [];
      return this.resultadosCompletos.filter(item =>
        this.medidasSeleccionadas.includes(item.medida)
      );
    },
    totalEmbarcadoFiltrado() {
      return this.resultadosFiltrados.reduce((sum, item) => sum + item.totalEmbarcado, 0);
    },
    totalCrudoFiltrado() {
      return this.resultadosFiltrados.reduce((sum, item) => sum + item.totalCrudo, 0);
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
        this.buscar();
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
      this.fechaFin = this.toLocalYMD(hoy);
      const hace7 = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 7);
      this.fechaInicio = this.toLocalYMD(hace7);
    },
    toggleMedida(medida) {
      const idx = this.medidasSeleccionadas.indexOf(medida);
      if (idx >= 0) {
        this.medidasSeleccionadas.splice(idx, 1);
      } else {
        this.medidasSeleccionadas.push(medida);
      }
    },
    seleccionarTodas() {
      this.medidasSeleccionadas = [...this.medidasFiltradas];
    },
    deseleccionarTodas() {
      this.medidasSeleccionadas = [];
    },

    async buscar() {
      if (!this.rangoValido) {
        this.error = 'Selecciona un rango de fechas válido.';
        return;
      }

      this.error = '';
      this.cargando = true;
      this.buscado = false;
      this.resultadosCompletos = [];
      this.medidasSeleccionadas = [];
      this.embarquesAnalizados = 0;

      try {
        let registrosOnline = [];
        let registrosOffline = [];

        if (navigator.onLine) {
          try {
            registrosOnline = await this.obtenerEmbarquesOnline();
          } catch (err) {
            console.warn('[BuscarSalidas] Error Firestore:', err);
          }
        }

        try {
          registrosOffline = await EmbarquesOfflineService.getAll() || [];
        } catch (err) {
          console.warn('[BuscarSalidas] Error offline:', err);
        }

        const registrosMap = new Map();
        [...registrosOffline, ...registrosOnline].forEach(reg => {
          if (reg?.id) registrosMap.set(reg.id, reg);
        });

        const todos = Array.from(registrosMap.values());
        const enRango = this.filtrarPorFecha(todos);

        this.embarquesAnalizados = enRango.length;
        this.resultadosCompletos = this.construirResumen(enRango);
        this.buscado = true;

        this.autoSeleccionarMedidas();
      } catch (err) {
        console.error('[BuscarSalidas] Error completo:', err);
        this.error = `Error al procesar embarques: ${err.message || err}`;
      } finally {
        this.cargando = false;
      }
    },

    autoSeleccionarMedidas() {
      const macuil = this.medidasDisponibles.filter(m => m.toLowerCase().includes('macuil'));
      if (macuil.length > 0) {
        this.filtroMedida = 'macuil';
        this.medidasSeleccionadas = [...macuil];
      } else {
        this.medidasSeleccionadas = [...this.medidasDisponibles];
      }
    },

    filtrarPorFecha(registros) {
      const inicio = this.fechaInicio;
      const fin = this.fechaFin;
      if (!inicio || !fin) return [];

      const inicioExp = this.ajustarFechaYMD(inicio, -1);
      const finExp = this.ajustarFechaYMD(fin, 1);

      return registros.filter(reg => {
        try {
          const data = this.obtenerData(reg);
          const clientes = data.clientes;
          const tieneProductos = Array.isArray(clientes) &&
            clientes.some(c => c && Array.isArray(c.productos) && c.productos.length > 0);
          if (!tieneProductos) return false;

          const fechaYMD = this.obtenerFechaYMD(reg);
          return fechaYMD && fechaYMD >= inicioExp && fechaYMD <= finExp;
        } catch {
          return false;
        }
      });
    },

    construirResumen(embarques) {
      const agrupado = {};

      embarques.forEach(embarque => {
        const data = this.obtenerData(embarque);
        const fechaYMD = this.obtenerFechaYMD(embarque);
        const fechaTexto = this.formatearFechaTexto(fechaYMD);
        const kilosCrudos = data.kilosCrudos || {};
        const clientes = data.clientes || [];

        const medidasEmbarque = {};

        clientes.forEach(cliente => {
          if (!cliente || typeof cliente !== 'object') return;
          const nombreCliente = cliente.nombre || 'Sin cliente';
          const esOzuna = nombreCliente === 'Ozuna' || String(cliente.id) === '4';
          const productos = Array.isArray(cliente.productos) ? cliente.productos : [];

          productos.forEach(producto => {
            if (!producto || typeof producto !== 'object') return;
            const medidaRaw = (producto.medida || '').trim();
            if (!medidaRaw) return;

            const esMaquilaOzuna = esOzuna && !producto.esVenta;
            const medida = esMaquilaOzuna ? `${medidaRaw} Maquila Ozuna` : medidaRaw;
            if (!medidasEmbarque[medida]) {
              medidasEmbarque[medida] = { kilosEmbarcados: 0, clientes: new Set() };
            }

            const kilos = this.calcularKilosProducto(producto);
            medidasEmbarque[medida].kilosEmbarcados += kilos;
            medidasEmbarque[medida].clientes.add(nombreCliente);
          });
        });

        Object.entries(medidasEmbarque).forEach(([medida, info]) => {
          if (!agrupado[medida]) {
            agrupado[medida] = { medida, totalEmbarcado: 0, totalCrudo: 0, detalles: [] };
          }

          const kilosCrudoMedida = this.obtenerKilosCrudos(kilosCrudos, medida);

          agrupado[medida].totalEmbarcado += info.kilosEmbarcados;
          agrupado[medida].totalCrudo += kilosCrudoMedida;
          agrupado[medida].detalles.push({
            embarqueId: embarque.id,
            fechaTexto,
            fechaYMD,
            clientes: Array.from(info.clientes),
            kilosEmbarcados: info.kilosEmbarcados,
            kilosCrudo: kilosCrudoMedida
          });
        });

        Object.entries(kilosCrudos).forEach(([medida, valor]) => {
          if (agrupado[medida]) return;

          const kilosCrudo = this.extraerValorCrudo(valor);
          if (kilosCrudo <= 0) return;

          agrupado[medida] = { medida, totalEmbarcado: 0, totalCrudo: kilosCrudo, detalles: [] };
          agrupado[medida].detalles.push({
            embarqueId: embarque.id,
            fechaTexto,
            fechaYMD,
            clientesTexto: 'Solo registro en crudo',
            kilosEmbarcados: 0,
            kilosCrudo: kilosCrudo
          });
        });
      });

      return Object.values(agrupado)
        .filter(item => item.totalEmbarcado > 0 || item.totalCrudo > 0)
        .sort((a, b) => this.compararMedidas(a.medida, b.medida))
        .map(item => {
          item.detalles.sort((a, b) => (b.fechaYMD || '').localeCompare(a.fechaYMD || ''));
          return item;
        });
    },

    calcularKilosProducto(producto) {
      try {
        const kilosRaw = producto.kilos;
        let sumaKilos = 0;
        if (Array.isArray(kilosRaw)) {
          sumaKilos = kilosRaw.reduce((sum, k) => sum + (Number(k) || 0), 0);
        } else if (typeof kilosRaw === 'number') {
          sumaKilos = kilosRaw;
        } else if (typeof kilosRaw === 'string') {
          sumaKilos = Number(kilosRaw) || 0;
        }

        if (producto.tipo === 'c/h20') {
          const totalBolsas = this.calcularTotalBolsas(producto);
          const valorNeto = parseFloat(producto.camaronNeto) || 0.65;
          return totalBolsas * valorNeto;
        }

        const sumaTaras = this.calcularTotalTaras(producto);
        const descuento = producto.restarTaras ? sumaTaras * 3 : 0;
        return sumaKilos - descuento;
      } catch (e) {
        console.warn('[BuscarSalidas] Error calculando kilos de producto:', e, producto);
        return 0;
      }
    },

    calcularTotalBolsas(producto) {
      const reporteTaras = producto.reporteTaras || [];
      const reporteBolsas = producto.reporteBolsas || [];
      let total = 0;
      for (let i = 0; i < reporteTaras.length; i++) {
        const taras = parseInt(reporteTaras[i]) || 0;
        const bolsa = parseInt(reporteBolsas[i]) || 0;
        total += taras * bolsa;
      }
      return total;
    },

    calcularTotalTaras(producto) {
      const tarasNormales = (producto.taras || []).reduce((sum, t) => sum + (Number(t) || 0), 0);
      const tarasExtra = (producto.tarasExtra || []).reduce((sum, t) => sum + (Number(t) || 0), 0);
      return tarasNormales + tarasExtra;
    },

    obtenerKilosCrudos(kilosCrudos, medida) {
      const valor = kilosCrudos[medida];
      return this.extraerValorCrudo(valor);
    },

    extraerValorCrudo(valor) {
      if (!valor) return 0;
      if (typeof valor === 'number') return valor;
      if (typeof valor === 'string') return Number(valor) || 0;
      if (typeof valor === 'object' && !Array.isArray(valor)) {
        return (Number(valor.medida1 || 0)) + (Number(valor.medida2 || 0));
      }
      return 0;
    },

    compararMedidas(a, b) {
      const extraerNumero = (m) => {
        const match = m.match(/^(\d+)/);
        return match ? parseInt(match[1], 10) : null;
      };
      const numA = extraerNumero(a);
      const numB = extraerNumero(b);
      if (numA !== null && numB === null) return -1;
      if (numA === null && numB !== null) return 1;
      if (numA !== null && numB !== null && numA !== numB) return numA - numB;
      return a.localeCompare(b, 'es', { sensitivity: 'base' });
    },

    obtenerData(registro) {
      if (!registro) return {};
      const base = typeof registro === 'object' ? { ...registro } : {};
      const docData = registro?.docData && typeof registro.docData === 'object'
        ? { ...registro.docData } : {};
      return { ...base, ...docData };
    },

    obtenerFechaYMD(registro) {
      const data = this.obtenerData(registro);
      const valor = data?.fecha || data?.fechaRegistro;
      const fechaNorm = this.normalizarFecha(valor);
      return fechaNorm ? this.toLocalYMD(fechaNorm) : null;
    },

    formatearFechaTexto(ymd) {
      if (!ymd) return '—';
      const [y, m, d] = ymd.split('-');
      return `${d}/${m}/${y}`;
    },

    ajustarFechaYMD(fechaYMD, dias) {
      const [y, m, d] = fechaYMD.split('-').map(Number);
      const fecha = new Date(y, m - 1, d + dias);
      return this.toLocalYMD(fecha);
    },

    toLocalYMD(fecha) {
      if (!fecha) return '';
      const y = fecha.getFullYear();
      const m = String(fecha.getMonth() + 1).padStart(2, '0');
      const d = String(fecha.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    },

    normalizarFecha(fecha) {
      if (!fecha) return null;
      if (typeof fecha === 'object' && fecha.seconds) {
        return new Date(fecha.seconds * 1000);
      }
      if (fecha instanceof Date) return fecha;
      if (typeof fecha === 'number') {
        const d = new Date(fecha);
        return isNaN(d.getTime()) ? null : d;
      }
      if (typeof fecha === 'string') {
        fecha = fecha.trim();
        if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(fecha)) {
          const [day, month, year] = fecha.split('/').map(Number);
          return new Date(year, month - 1, day, 12, 0, 0, 0);
        }
        if (/^\d{4}-\d{2}-\d{2}/.test(fecha)) {
          const [datePart] = fecha.split('T');
          const [y, m, day] = datePart.split('-').map(Number);
          return new Date(y, m - 1, day, 12, 0, 0, 0);
        }
        if (/^\d{1,2}-\d{1,2}-\d{4}$/.test(fecha)) {
          const [day, m, y] = fecha.split('-').map(Number);
          return new Date(y, m - 1, day, 12, 0, 0, 0);
        }
        const d = new Date(fecha);
        return isNaN(d.getTime()) ? null : d;
      }
      return null;
    },

    formatearNumero: formatearNumeroFinito,

    async obtenerEmbarquesOnline() {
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
