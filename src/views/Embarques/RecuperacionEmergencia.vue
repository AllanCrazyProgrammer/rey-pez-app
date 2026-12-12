<template>
  <main class="recuperacion-emergencia">
    <div class="recuperacion-interior">
      <header class="header-section">
        <img src="@/assets/embarques/recuperar.svg" width="64" height="64" alt="">
        <div class="header-content">
          <h1>Recuperar datos</h1>
          <p>Busca un embarque perdido o recupera una copia de un embarque borrado.</p>
        </div>
        <button type="button" @click="$router.back()" class="btn-back">
          <i class="fas fa-arrow-left" aria-hidden="true"></i> Volver
        </button>
      </header>

      <div class="herramientas">
        <section class="search-card panel">
          <h2>Buscar por fecha</h2>
          <div class="search-input-group">
            <label for="fecha-busqueda">Fecha del embarque</label>
            <input id="fecha-busqueda" type="date" v-model="fechaBusqueda" class="fecha-input">
            <button type="button" @click="buscarEmbarque" class="btn-search" :disabled="buscando">
              <i class="fas fa-search" aria-hidden="true"></i>
              {{ buscando ? 'Buscando…' : 'Buscar embarque' }}
            </button>
            <button type="button" @click="buscarEnRespaldos" class="btn-search-respaldos" :disabled="buscandoRespaldos">
              <i class="fas fa-box-archive" aria-hidden="true"></i> Buscar en borrados
            </button>
          </div>
          <div class="duplicados-card">
            <p>Detecta posibles duplicados entre los embarques de todas las fechas.</p>
            <button type="button" @click="buscarDuplicados" class="btn-search-duplicados" :disabled="buscandoDuplicados">
              <i class="fas fa-copy" aria-hidden="true"></i>
              {{ buscandoDuplicados ? 'Analizando…' : 'Analizar duplicados' }}
            </button>
          </div>
        </section>

        <section class="respaldo-completo-card panel" :class="'estado-' + estadoRespaldoClase" role="status">
          <h2><i class="fas fa-database" aria-hidden="true"></i> Respaldo completo de la base</h2>
          <p v-if="cargandoEstadoRespaldo">Consultando el último respaldo…</p>
          <template v-else-if="estadoRespaldo && estadoRespaldo.estado === 'completo'">
            <p class="estado-principal">
              <i class="fas fa-check-circle" aria-hidden="true"></i>
              Último respaldo completo el <strong>{{ fechaHora(estadoRespaldo.ultimoRespaldo) }}</strong>
            </p>
            <p>La base completa se copia cada noche a las 3:15 a. m. Se conservan los últimos {{ estadoRespaldo.diasConservados || 30 }} días de embarques, cuentas, pedidos y demás datos.</p>
            <p v-if="estadoRespaldo.aviso" class="estado-aviso">
              <i class="fas fa-exclamation-triangle" aria-hidden="true"></i> {{ estadoRespaldo.aviso }}
            </p>
          </template>
          <template v-else-if="estadoRespaldo && estadoRespaldo.estado === 'error'">
            <p class="estado-principal">
              <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
              El último respaldo falló el {{ fechaHora(estadoRespaldo.fechaError) }}.
            </p>
            <p class="estado-error">{{ estadoRespaldo.error }}</p>
            <p v-if="estadoRespaldo.ultimoRespaldo">El último que se completó fue el {{ fechaHora(estadoRespaldo.ultimoRespaldo) }}.</p>
          </template>
          <p v-else-if="errorEstadoRespaldo" class="estado-error">No se pudo consultar el estado del respaldo. {{ errorEstadoRespaldo }}</p>
          <template v-else>
            <p class="estado-principal">Todavía no hay respaldos completos de la base.</p>
            <p>Se activan al publicar la función <code>respaldoDiarioFirestore</code> según los pasos en <code>docs/SEGURIDAD_Y_RESPALDOS.md</code>.</p>
          </template>
          <p class="nota-restaurar">Solo se puede restaurar la base completa desde la consola de Google.</p>
        </section>
      </div>

      <p v-if="buscando || buscandoDuplicados" class="loading-state" role="status">
        <i class="fas fa-hourglass-half" aria-hidden="true"></i>
        {{ buscando ? 'Buscando embarques…' : 'Analizando duplicados…' }}
      </p>

      <section v-if="resultadosBusqueda.length > 0" class="resultados-section">
        <h2 role="status">Embarques encontrados para {{ fechaBusqueda }}</h2>
        <div class="embarques-encontrados">
          <article
            v-for="embarque in resultadosBusqueda"
            :key="embarque.id"
            class="embarque-resultado panel"
            :class="{ 'embarque-vacio': esEmbarqueVacio(embarque) }"
          >
            <div class="embarque-header">
              <h3>{{ formatearFecha(embarque.fecha) }}</h3>
              <span v-if="esEmbarqueVacio(embarque)" class="status-vacio">
                <i class="fas fa-exclamation-triangle" aria-hidden="true"></i> Vacío o incompleto
              </span>
              <span v-else class="status-completo">
                <i class="fas fa-check-circle" aria-hidden="true"></i> Con datos
              </span>
            </div>
            <dl class="embarque-details">
              <div class="dato-largo"><dt>ID</dt><dd>{{ embarque.id }}</dd></div>
              <div class="dato-largo"><dt>Carga con</dt><dd>{{ embarque.cargaCon || 'No especificado' }}</dd></div>
              <div><dt>Clientes</dt><dd>{{ embarque.clientes ? embarque.clientes.length : 0 }}</dd></div>
              <div><dt>Productos</dt><dd>{{ contarProductos(embarque) }}</dd></div>
              <div><dt>Limpios</dt><dd>{{ calcularKilosLimpios(embarque) }} kg</dd></div>
              <div><dt>Crudos</dt><dd>{{ calcularKilosCrudos(embarque) }} kg</dd></div>
            </dl>
            <div class="embarque-actions">
              <button type="button" @click="verEmbarque(embarque.id)" class="btn-ver">
                <i class="fas fa-pen" aria-hidden="true"></i> Ver / Editar
              </button>
              <button v-if="!esEmbarqueVacio(embarque)" type="button"
                @click="usarComoRecuperacion(embarque)" class="btn-recuperar">
                <i class="fas fa-check" aria-hidden="true"></i> Usar este
              </button>
            </div>
          </article>
        </div>
      </section>

      <section v-if="duplicadosEncontrados.length > 0" class="duplicados-resultados">
        <h2 role="status">Posibles duplicados</h2>
        <div v-for="(grupo, fecha) in embarquesPorFecha" :key="fecha" class="grupo-duplicados panel">
          <h3>{{ fecha }} · {{ grupo.length }} embarques</h3>
          <div class="embarques-grupo">
            <div v-for="embarque in grupo" :key="embarque.id" class="embarque-mini" :class="{ 'embarque-vacio': esEmbarqueVacio(embarque) }">
              <p>ID {{ embarque.id.substring(0, 8) }}…</p>
              <p>{{ contarProductos(embarque) }} productos</p>
              <span v-if="esEmbarqueVacio(embarque)" class="status-vacio">Vacío o incompleto</span>
              <button type="button" @click="verEmbarque(embarque.id)" class="btn-mini" :aria-label="'Ver embarque ' + embarque.id">Ver</button>
            </div>
          </div>
        </div>
      </section>

      <section class="respaldos-section">
        <div class="respaldos-card">
          <div>
            <h2 role="status">Embarques borrados{{ tituloRespaldos ? ' ' + tituloRespaldos : '' }}</h2>
            <p>La app guarda una copia de cada embarque borrado. Al recuperarlo se crea un nuevo embarque.</p>
          </div>
          <button type="button" @click="cargarRespaldosRecientes" class="btn-search-respaldos" :disabled="buscandoRespaldos">
            <i class="fas fa-clock-rotate-left" aria-hidden="true"></i>
            {{ buscandoRespaldos ? 'Buscando…' : 'Ver los últimos borrados' }}
          </button>
        </div>
        <p v-if="!buscandoRespaldos && respaldosConsultados && respaldosEncontrados.length === 0" class="sin-respaldos panel" role="status">
          No hay embarques borrados{{ tituloRespaldos ? ' ' + tituloRespaldos : '' }}.
        </p>
        <div v-if="respaldosEncontrados.length > 0" class="respaldos-grid">
          <article v-for="respaldo in respaldosEncontrados" :key="respaldo.id" class="respaldo-card panel">
            <div class="respaldo-header">
              <h3>Embarque del {{ formatearFecha(respaldo.fechaEmbarqueOriginal || (respaldo.datosOriginales && respaldo.datosOriginales.fecha)) }}</h3>
              <span class="respaldo-tipo">{{ razonLegible(respaldo.razonRespaldo) }}</span>
            </div>
            <dl class="respaldo-details">
              <div class="dato-largo"><dt>ID original</dt><dd>{{ respaldo.embarqueOriginalId }}</dd></div>
              <div><dt>Clientes</dt><dd>{{ respaldo.cantidadClientes }}</dd></div>
              <div><dt>Productos</dt><dd>{{ respaldo.totalProductos }}</dd></div>
              <div><dt>Limpios</dt><dd>{{ respaldo.kilosLimpiosAprox }} kg</dd></div>
              <div><dt>Crudos</dt><dd>{{ respaldo.kilosCrudosAprox }} kg</dd></div>
              <div class="dato-largo"><dt>Carga con</dt><dd>{{ respaldo.cargaConOriginal || (respaldo.datosOriginales && respaldo.datosOriginales.cargaCon) || 'No especificado' }}</dd></div>
              <div class="dato-largo"><dt>Borrado el</dt><dd>{{ fechaHora(respaldo.fechaRespaldo) }}</dd></div>
            </dl>
            <button type="button" @click="recuperarDesdeRespaldo(respaldo.id)" class="btn-recuperar-respaldo">
              <i class="fas fa-rotate-left" aria-hidden="true"></i> Recuperar embarque
            </button>
          </article>
        </div>
      </section>

      <div class="informacion">
        <section class="sistema-card panel">
          <h2><i class="fas fa-shield-alt" aria-hidden="true"></i> Respaldos automáticos</h2>
          <p>Los respaldos automáticos están activados. Se conservan en Firebase permanentemente.</p>
          <h3>Detección de duplicados</h3>
          <ul>
            <li>El sistema compara qué tan completos están los embarques y solo elimina los que tienen claramente menos datos.</li>
            <li>Antes de eliminarlos, siempre crea una copia. Si el respaldo falla, conserva el embarque.</li>
          </ul>
        </section>
        <section class="help-card panel">
          <h2><i class="fas fa-circle-info" aria-hidden="true"></i> ¿Cómo recupero un embarque?</h2>
          <ol>
            <li>Si hay varios, elige el que tenga más datos y abre <strong>Ver / Editar</strong> para revisarlo.</li>
            <li>Si está vacío, quizá se eliminó el registro correcto. Si no aparece, busca en los respaldos automáticos con <strong>Buscar en borrados</strong>.</li>
          </ol>
          <p class="emergency-contact">Si necesitas ayuda urgente, contacta de inmediato al administrador del sistema.</p>
        </section>
      </div>
    </div>
  </main>
</template>

<script>
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import BackupService from './BackupService.js';
import EmbarquesOfflineService from '@/services/EmbarquesOfflineService';
import { normalizarFechaISO, formatearFechaParaMostrar } from '@/utils/dateUtils';
import { formatearFecha } from '@/utils/formatters';

export default {
  name: 'RecuperacionEmergencia',
  data() {
    return {
      fechaBusqueda: '',
      buscando: false,
      buscandoDuplicados: false,
      buscandoRespaldos: false,
      resultadosBusqueda: [],
      duplicadosEncontrados: [],
      embarquesPorFecha: {},
      respaldosEncontrados: [],
      respaldosConsultados: false,
      tituloRespaldos: '',
      estadoRespaldo: null,
      cargandoEstadoRespaldo: true,
      errorEstadoRespaldo: ''
    };
  },
  computed: {
    estadoRespaldoClase() {
      if (this.cargandoEstadoRespaldo) return 'cargando';
      if (this.errorEstadoRespaldo || (this.estadoRespaldo && this.estadoRespaldo.estado === 'error')) return 'error';
      return this.estadoRespaldo && this.estadoRespaldo.estado === 'completo' ? 'ok' : 'vacio';
    }
  },
  mounted() {
    // La búsqueda empieza en la fecha de hoy (hora local).
    const hoy = new Date();
    this.fechaBusqueda = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    this.cargarEstadoRespaldo();
    this.cargarRespaldosRecientes();
  },
  methods: {
    formatearFecha,
    obtenerFechaISODesdeValor(valorFecha) {
      if (!valorFecha) return null;
      if (typeof valorFecha === 'object' && typeof valorFecha.toDate === 'function') {
        return normalizarFechaISO(valorFecha.toDate());
      }
      if (typeof valorFecha === 'object' && typeof valorFecha.seconds === 'number') {
        return normalizarFechaISO(new Date(valorFecha.seconds * 1000));
      }
      if (typeof valorFecha === 'object' && typeof valorFecha._seconds === 'number') {
        return normalizarFechaISO(new Date(valorFecha._seconds * 1000));
      }
      return normalizarFechaISO(valorFecha);
    },

    obtenerPuntajeRegistro(embarque) {
      const productos = this.contarProductos(embarque);
      const clientes = Array.isArray(embarque?.clientes) ? embarque.clientes.length : 0;
      const tieneCarga = embarque?.cargaCon ? 1 : 0;
      return (productos * 10) + clientes + tieneCarga;
    },

    async buscarEmbarque() {
      if (!this.fechaBusqueda) {
        alert('Por favor selecciona una fecha');
        return;
      }

      this.buscando = true;
      this.resultadosBusqueda = [];

      try {
        const fechaISO = normalizarFechaISO(this.fechaBusqueda);
        const candidatos = new Map();

        const registrarCandidato = (registro) => {
          if (!registro?.id) return;
          const fechaRegistroISO = this.obtenerFechaISODesdeValor(registro.fecha);
          if (fechaRegistroISO !== fechaISO) return;

          const anterior = candidatos.get(registro.id);
          if (!anterior || this.obtenerPuntajeRegistro(registro) > this.obtenerPuntajeRegistro(anterior)) {
            candidatos.set(registro.id, registro);
          }
        };

        const db = getFirestore();
        const embarquesRef = collection(db, 'embarques');
        const snapshot = await getDocs(embarquesRef);
        snapshot.docs.forEach(docSnap => {
          const data = docSnap.data() || {};
          registrarCandidato({
            id: docSnap.id,
            ...data,
            fecha: data.fecha
          });
        });

        try {
          await EmbarquesOfflineService.init();
          const registrosOffline = await EmbarquesOfflineService.getAll();
          (registrosOffline || []).forEach(record => {
            const docData = record.docData || {};
            registrarCandidato({
              id: record.id,
              ...docData,
              ...record,
              clientes: record.clientes || docData.clientes || [],
              fecha: record.fecha || docData.fecha
            });
          });
        } catch (offlineError) {
          console.warn('[Recuperacion] No se pudieron leer embarques offline:', offlineError);
        }

        this.resultadosBusqueda = Array.from(candidatos.values())
          .sort((a, b) => this.obtenerPuntajeRegistro(b) - this.obtenerPuntajeRegistro(a));

        if (this.resultadosBusqueda.length === 0) {
          alert(`No se encontraron embarques para la fecha ${this.fechaBusqueda}`);
        }
        
      } catch (error) {
        console.error('Error al buscar embarques:', error);
        alert('Error al buscar embarques. Revisa la consola.');
      } finally {
        this.buscando = false;
      }
    },

    async buscarDuplicados() {
      this.buscandoDuplicados = true;
      this.duplicadosEncontrados = [];
      this.embarquesPorFecha = {};

      try {
        const db = getFirestore();
        const embarquesRef = collection(db, 'embarques');
        const snapshot = await getDocs(embarquesRef);
        
        const embarquesPorFecha = {};
        
        snapshot.docs.forEach(doc => {
          const data = doc.data();
          let fechaEmbarque;
          
          if (data.fecha && typeof data.fecha.toDate === 'function') {
            fechaEmbarque = data.fecha.toDate();
          } else if (data.fecha instanceof Date) {
            fechaEmbarque = data.fecha;
          } else if (typeof data.fecha === 'string') {
            fechaEmbarque = new Date(data.fecha);
          } else {
            return;
          }
          
          const fechaISO = fechaEmbarque.toISOString().split('T')[0];
          
          if (!embarquesPorFecha[fechaISO]) {
            embarquesPorFecha[fechaISO] = [];
          }
          
          embarquesPorFecha[fechaISO].push({
            id: doc.id,
            fecha: fechaEmbarque,
            ...data
          });
        });
        
        // Filtrar solo fechas con múltiples embarques
        const duplicados = {};
        for (const fecha in embarquesPorFecha) {
          if (embarquesPorFecha[fecha].length > 1) {
            duplicados[fecha] = embarquesPorFecha[fecha];
          }
        }
        
        this.embarquesPorFecha = duplicados;
        this.duplicadosEncontrados = Object.keys(duplicados);
        
      } catch (error) {
        console.error('Error al buscar duplicados:', error);
        alert('Error al buscar duplicados. Revisa la consola.');
      } finally {
        this.buscandoDuplicados = false;
      }
    },

    async cargarEstadoRespaldo() {
      this.cargandoEstadoRespaldo = true;
      this.errorEstadoRespaldo = '';
      try {
        this.estadoRespaldo = await BackupService.obtenerEstadoRespaldoCompleto();
      } catch (error) {
        console.error('Error al consultar el estado del respaldo completo:', error);
        this.errorEstadoRespaldo = error.message || String(error);
      } finally {
        this.cargandoEstadoRespaldo = false;
      }
    },

    async cargarRespaldosRecientes() {
      this.buscandoRespaldos = true;
      try {
        this.respaldosEncontrados = await BackupService.listarRespaldosRecientes(20);
        this.tituloRespaldos = 'recientemente';
        this.respaldosConsultados = true;
      } catch (error) {
        console.error('Error al cargar los embarques borrados:', error);
      } finally {
        this.buscandoRespaldos = false;
      }
    },

    fechaHora(valor) {
      if (!valor) return '—';
      const fecha = typeof valor.toDate === 'function' ? valor.toDate()
        : typeof valor.seconds === 'number' ? new Date(valor.seconds * 1000) : new Date(valor);
      if (Number.isNaN(fecha.getTime())) return '—';
      return fecha.toLocaleString('es-MX', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    },

    razonLegible(razon) {
      const razones = {
        eliminacion_manual_usuario: 'Borrado a mano',
        eliminacion_offline: 'Borrado sin internet',
        eliminacion_automatica: 'Borrado automático'
      };
      return razones[razon] || razon || 'Borrado';
    },

    async buscarEnRespaldos() {
      if (!this.fechaBusqueda) {
        alert('Por favor selecciona una fecha');
        return;
      }

      this.buscandoRespaldos = true;
      this.respaldosEncontrados = [];

      try {
        const respaldos = await BackupService.buscarRespaldosPorFecha(this.fechaBusqueda);
        
        this.respaldosEncontrados = respaldos;
        this.tituloRespaldos = `del ${this.fechaBusqueda}`;
        this.respaldosConsultados = true;
        
      } catch (error) {
        console.error('Error al buscar respaldos:', error);
        alert('Error al buscar respaldos. Revisa la consola.');
      } finally {
        this.buscandoRespaldos = false;
      }
    },

    async recuperarDesdeRespaldo(respaldoId) {
      if (!confirm('¿Estás seguro de que quieres recuperar este embarque desde el respaldo?\n\nEsto creará un nuevo embarque con los datos respaldados.')) {
        return;
      }

      try {
        const nuevoEmbarqueId = await BackupService.recuperarDesdeRespaldo(respaldoId);
        
        alert(`¡Embarque recuperado exitosamente!\n\nSe ha creado un nuevo embarque con ID: ${nuevoEmbarqueId}`);
        
        // Redirigir al embarque recuperado
        this.$router.push(`/embarques/${nuevoEmbarqueId}`);
        
      } catch (error) {
        console.error('Error al recuperar desde respaldo:', error);
        alert(`Error al recuperar embarque: ${error.message}`);
      }
    },

    esEmbarqueVacio(embarque) {
      const totalProductos = this.contarProductos(embarque);
      const kilosLimpios = this.calcularKilosLimpios(embarque);
      const kilosCrudos = this.calcularKilosCrudos(embarque);
      
      return totalProductos === 0 && kilosLimpios === 0 && kilosCrudos === 0;
    },

    contarProductos(embarque) {
      if (!embarque.clientes) return 0;
      
      return embarque.clientes.reduce((total, cliente) => {
        return total + (cliente.productos ? cliente.productos.length : 0);
      }, 0);
    },

    calcularKilosLimpios(embarque) {
      if (!embarque.clientes) return 0;
      
      let total = 0;
      embarque.clientes.forEach(cliente => {
        if (!cliente.productos) return;
        
        cliente.productos.forEach(producto => {
          if (producto.tipo === 'c/h20') {
            const reporteTaras = producto.reporteTaras || [];
            const reporteBolsas = producto.reporteBolsas || [];
            let sumaTotalBolsas = 0;

            for (let i = 0; i < reporteTaras.length; i++) {
              const taras = parseInt(reporteTaras[i]) || 0;
              const bolsa = parseInt(reporteBolsas[i]) || 0;
              sumaTotalBolsas += taras * bolsa;
            }
            total += sumaTotalBolsas * 0.45;
          }
        });
      });
      
      return total.toFixed(1);
    },

    calcularKilosCrudos(embarque) {
      if (!embarque.clientes) return 0;
      
      let total = 0;
      embarque.clientes.forEach(cliente => {
        if (cliente.crudos && Array.isArray(cliente.crudos)) {
          cliente.crudos.forEach(crudo => {
            total += parseFloat(crudo.kilos) || 0;
          });
        }
      });
      
      return total.toFixed(1);
    },

    verEmbarque(embarqueId) {
      this.$router.push(`/embarques/${embarqueId}`);
    },

    usarComoRecuperacion(embarque) {
      if (confirm(`¿Estás seguro de que quieres usar este embarque como recuperación?\n\nEsto te llevará al editor para verificar y ajustar los datos.`)) {
        this.verEmbarque(embarque.id);
      }
    }
  }
};
</script>

<style scoped>
.recuperacion-emergencia {
  --oro: #ffcf49;
  --menta: #43edce;
  --coral: #ff8d9b;
  --suave: #bdc9e5;
  --borde: #3b4971;
  min-height: 100vh;
  padding: clamp(14px, 2vw, 26px) clamp(12px, 3.5vw, 58px) 40px;
  color: #f5f7ff;
  font: 1rem/1.5 system-ui, sans-serif;
  background: #0b1024 radial-gradient(#829dfa12 1px, transparent 1px) 0 0 / 16px 16px;
  overflow-wrap: anywhere;
}
.recuperacion-interior {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  max-width: 1280px;
  margin: auto;
  gap: 28px;
}
.header-section,
.embarque-header,
.respaldo-header,
.embarque-actions,
.respaldos-card,
.duplicados-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.header-section {
  padding-bottom: 18px;
  border-bottom: 2px solid var(--borde);
}
.header-section img { image-rendering: pixelated; filter: drop-shadow(0 4px #060819); }
.header-content,
.respaldos-card > div { flex: 1 1 475px; }
h1, h2, h3, p, ol, ul, dd { margin: 0; }
h1, h2 {
  text-transform: uppercase;
  font-style: italic;
  line-height: 1.15;
  font-weight: 900;
  letter-spacing: -.035em;
}
h1 {
  margin-bottom: 6px;
  text-shadow: 0 2px #395379, 1px 4px #030615;
  font-size: clamp(1.65rem, 3vw, 2.5rem);
}
h2 { font-size: clamp(1.06rem, 1.7vw, 1.35rem); }
h2 i { color: var(--menta); margin-right: 4px; }
h3 { font-size: 1.04rem; font-weight: 750; }
p, li { color: var(--suave); }
code { color: #dfcbff; }
ul, ol { padding-left: 20px; }
li + li { margin-top: 6px; }
li::marker { color: var(--menta); font-weight: 800; }
.herramientas,
.informacion,
.embarques-encontrados,
.respaldos-grid,
.embarques-grupo {
  display: grid;
  gap: 16px;
}
.herramientas { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); }
.informacion { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.embarques-encontrados,
.respaldos-grid { grid-template-columns: repeat(auto-fit, minmax(min(100%, 335px), 1fr)); }
.embarques-grupo { grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); }
.panel {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 12px;
  min-width: 0;
  padding: clamp(14px, 1.65vw, 22px);
  background: #171f3c;
  border: 1px solid var(--borde);
  border-radius: 9px;
  box-shadow: inset 0 2px #c9dcff12, 0 4px #05081a;
}
.search-card,
.respaldo-card { border-top: 3px solid var(--menta); }
.search-card h2::before,
.respaldos-card h2::before,
.resultados-section h2::before,
.duplicados-resultados h2::before {
  content: '';
  display: inline-block;
  width: 18px;
  height: .83em;
  margin: 0 10px 0 3px;
  transform: skew(-19deg);
  background: linear-gradient(90deg, #ff805b 0 24%, transparent 24% 38%, #ffab3b 38% 62%, transparent 62% 76%, var(--oro) 76%);
}
.search-input-group {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  gap: 9px;
}
.search-input-group label,
dt {
  color: var(--suave);
  font: .96rem/1.25 'Share Tech Mono', monospace;
  text-transform: uppercase;
  letter-spacing: .025em;
}
.search-input-group label { flex-basis: 100%; }
.fecha-input {
  min-width: 0;
  min-height: 46px;
  flex: 1 1 165px;
  padding: 8px 12px;
  color-scheme: dark;
  color: #fff;
  background: #0b1024;
  border: 1px solid #7282ae;
  border-radius: 6px;
  font-weight: 700;
}
button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 44px;
  padding: 9px 14px;
  border: 1px solid #526796;
  border-radius: 7px;
  background: #222d50;
  box-shadow: inset 0 2px #ffffff14, 0 3px #05081a;
  color: #f5f7ff;
  font-weight: 700;
  font-size: .93rem;
  line-height: 1.3;
}
button i { color: var(--menta); }
button:hover:not(:disabled) { border-color: var(--menta); background: #324679; }
button:focus-visible,
.fecha-input:focus-visible { outline: 3px solid #fff4a9; outline-offset: 3px; }
button:active:not(:disabled) { transform: translateY(2px); box-shadow: none; }
button:disabled { opacity: .68; cursor: progress; }
.btn-search {
  color: #161025;
  border-color: #ffdf86;
  background: var(--oro);
  box-shadow: inset 0 -3px #e69729, inset 0 2px #fff3a1, 0 2px #090b1b;
}
.btn-search i { color: inherit; }
.btn-search:hover:not(:disabled) { background: #ffe497; border-color: #fff; }
.duplicados-card {
  margin-top: auto;
  padding-top: 14px;
  border-top: 1px solid var(--borde);
}
.duplicados-card p { flex: 1 1 220px; font-size: .94rem; }
.respaldo-completo-card,
.informacion .panel { font-size: .94rem; }
.respaldo-completo-card { gap: 8px; }
.estado-ok .estado-principal,
.status-completo { color: var(--menta); }
.estado-aviso,
.loading-state { color: var(--oro); }
.estado-error .estado-principal,
p.estado-error,
.estado-error h2 i,
.status-vacio,
.emergency-contact { color: var(--coral); }
.nota-restaurar {
  padding-top: 10px;
  border-top: 1px solid var(--borde);
  color: #f6f7ff;
  font-weight: 600;
}
.respaldos-card,
.resultados-section > h2,
.duplicados-resultados > h2 { margin-bottom: 16px; }
.respaldos-card p { margin-top: 6px; }
.respaldo-tipo,
.status-vacio,
.status-completo {
  font-size: .85rem;
  font-weight: 650;
  padding: 4px 8px;
  background: #0b1024;
  border-radius: 5px;
}
.respaldo-tipo { color: #d4bfff; }
dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0;
  gap: 10px;
  padding-block: 12px;
  border-block: 1px solid var(--borde);
}
.dato-largo { grid-column: 1 / -1; }
.dato-largo dd { font-size: .94rem; font-weight: 500; }
dd { font-weight: 750; font-variant-numeric: tabular-nums; }
.btn-recuperar-respaldo,
.embarque-actions,
.btn-mini { margin-top: auto; }
.embarque-actions > * { flex-grow: 1; }
.btn-recuperar-respaldo,
.btn-recuperar { color: var(--menta); }
.grupo-duplicados + .grupo-duplicados { margin-top: 16px; }
.embarque-mini {
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: #0b1024;
  border: 1px solid var(--borde);
  border-radius: 7px;
  padding: 12px;
}
.embarque-vacio { border-color: var(--coral); }
@media (max-width: 1079px) {
  .herramientas { grid-template-columns: 1fr; }
}
@media (max-width: 768px) {
  .recuperacion-interior { gap: 20px; }
  .informacion { grid-template-columns: 1fr; }
  .header-section { gap: 10px; }
  .header-section img { width: 46px; height: 46px; }
  .header-content { flex-basis: 180px; }
  .header-content p { display: none; }
}
@media (max-width: 619px) {
  .header-section img { width: 38px; height: 38px; }
  .header-content { flex-basis: 135px; }
  .header-content h1 { font-size: 1.25rem; margin: 0; }
  .search-input-group > *,
  .duplicados-card > *,
  .respaldos-card > * { flex-basis: 100%; }
  .header-section .btn-back { padding-inline: 9px; }
}
</style>
