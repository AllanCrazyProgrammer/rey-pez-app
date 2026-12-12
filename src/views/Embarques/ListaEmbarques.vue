<template>
  <div class="lista-embarques" :class="{ 'puerto-embarques': !integrada }">
    <div :class="{ 'puerto-interior': !integrada }">
      <PortadaEmbarques v-if="!integrada" mostrar-menu />

      <section aria-labelledby="titulo-embarques">
        <header class="lista-cabecera">
          <h2 ref="tituloLista" id="titulo-embarques" tabindex="-1">
            Mis embarques
            <span v-if="!cargando && !error" class="cantidad">{{ embarques.length }}</span>
          </h2>
          <div class="lista-acciones">
            <button type="button" @click="cargarEmbarques" class="btn-refresh" title="Actualizar lista" :disabled="cargando">
              <i class="fas fa-rotate-right" aria-hidden="true"></i> Actualizar
            </button>
            <button type="button" @click="abrirModalGenerarPdfCliente" class="btn-pdf" aria-haspopup="dialog" title="Generar nota PDF por fecha y cliente">
              <i class="fas fa-file-pdf" aria-hidden="true"></i> Generar nota
            </button>
          </div>
        </header>

        <div v-if="cargando" class="aviso" role="status">
          <img src="@/assets/embarques/barco.svg" alt="" width="58" height="58">
          Cargando embarques…
        </div>
        <div v-else-if="error" class="aviso" role="alert">
          <i class="fas fa-triangle-exclamation" aria-hidden="true"></i>
          {{ error }}
          <button type="button" @click="cargarEmbarques">
            <i class="fas fa-rotate-right" aria-hidden="true"></i> Reintentar
          </button>
        </div>
        <div v-else-if="!embarques.length" class="aviso" role="status">
          <img src="@/assets/embarques/barco.svg" alt="" width="64" height="64">
          Aún no hay embarques registrados
          <button type="button" @click="$router.push({ name: 'NuevoEmbarque', params: { id: 'nuevo' } })">
            <i class="fas fa-plus" aria-hidden="true"></i> Crear primer embarque
          </button>
        </div>

        <div v-else class="embarques-grid">
          <TarjetaEmbarque
            v-for="(embarque, index) in embarquesPaginados"
            :key="embarque.id"
            :data-card-id="embarque.id"
            :data-card-index="index"
            :embarque="embarque"
            :limpios="calcularKilosLimpios(embarque)"
            :crudos="calcularKilosCrudos(embarque)"
            :taras="calcularTotalTaras(embarque)"
            :ganancias="embarque.totalGanancias != null ? formatearTotalGanancias(embarque.totalGanancias) : null"
            @editar="editarEmbarque(embarque.id)"
            @cambiar-envio="toggleNoEnviadoMexico(embarque.id, embarque.noEnviadoMexico)"
            @eliminar="eliminarEmbarque(embarque.id)"
          />
        </div>

        <nav v-if="!cargando && !error && totalPaginas > 1" class="paginacion" aria-label="Páginas de embarques">
          <span class="pag-info" role="status">
            {{ (paginaActual - 1) * porPagina + 1 }}–{{ Math.min(paginaActual * porPagina, embarques.length) }} de {{ embarques.length }} embarques
          </span>
          <div class="pag-botones">
            <button type="button" :disabled="paginaActual === 1" @click="cambiarPagina(1)" aria-label="Primera página">
              <i class="fas fa-angles-left" aria-hidden="true"></i>
            </button>
            <button type="button" :disabled="paginaActual === 1" @click="cambiarPagina(paginaActual - 1)" aria-label="Página anterior">
              <i class="fas fa-chevron-left" aria-hidden="true"></i>
            </button>
            <span v-if="paginasVisibles[0] > 1" class="pag-ellipsis" aria-hidden="true">…</span>
            <button
              v-for="p in paginasVisibles"
              :key="p"
              type="button"
              :aria-current="p === paginaActual ? 'page' : null"
              :aria-label="'Página ' + p"
              @click="cambiarPagina(p)"
            >{{ p }}</button>
            <span v-if="paginasVisibles[paginasVisibles.length - 1] < totalPaginas" class="pag-ellipsis" aria-hidden="true">…</span>
            <button type="button" :disabled="paginaActual === totalPaginas" @click="cambiarPagina(paginaActual + 1)" aria-label="Página siguiente">
              <i class="fas fa-chevron-right" aria-hidden="true"></i>
            </button>
            <button type="button" :disabled="paginaActual === totalPaginas" @click="cambiarPagina(totalPaginas)" aria-label="Última página">
              <i class="fas fa-angles-right" aria-hidden="true"></i>
            </button>
          </div>
        </nav>
      </section>
    </div>

    <!-- Notificaciones de respaldo -->
    <NotificacionRespaldo
      :visible="mostrarNotificacion"
      :tipo="tipoNotificacion"
      :titulo="tituloNotificacion"
      :mensaje="mensajeNotificacion"
      @close="cerrarNotificacion"
    />

    <GenerarPdfClienteModal
      :mostrar="mostrarModalGenerarPdfCliente"
      :fecha="modalGenerarPdf.fecha"
      :embarques="modalGenerarPdf.embarques"
      :embarque-id="modalGenerarPdf.embarqueId"
      :cliente-id="modalGenerarPdf.clienteId"
      :clientes="modalGenerarPdf.clientes"
      :cargando="modalGenerarPdf.cargando"
      :error="modalGenerarPdf.error"
      @cerrar="cerrarModalGenerarPdfCliente"
      @update:fecha="onCambioFechaModalPdf"
      @update:embarque-id="onSeleccionEmbarqueModal"
      @update:cliente-id="modalGenerarPdf.clienteId = $event"
      @buscar="cargarEmbarquesModalPdf"
      @confirmar="generarPdfDesdeModal"
    />

    <AperturaEmbarqueLoader
      :visible="abriendoEmbarque"
      :progreso="progresoApertura"
      :fase="faseApertura"
      :mensaje="mensajeApertura"
      :embarque="embarqueSeleccionado"
      :sonido-activo="sonidoAperturaActivo"
      @omitir="completarAperturaEmbarque"
    />
  </div>
</template>

<script>
import { getFirestore, collection, getDocs, doc, deleteDoc, getDoc, serverTimestamp, query, orderBy, limit } from 'firebase/firestore';
import { escribirCamposEmbarque } from '@/services/embarqueEscritura';
import { esErrorConflictoEmbarque, pedirRecargaPorConflicto } from '@/utils/embarqueRevision';
import BackupService from './BackupService.js';
import { snapshotEmbarque } from '@/utils/embarqueOfflineSnapshot';
import EmbarquesSync, { estadoOffline } from '@/services/EmbarquesSync';
import NotificacionRespaldo from './NotificacionRespaldo.vue';
import EmbarquesOfflineService from '@/services/EmbarquesOfflineService';
import { useAuthStore } from '@/stores/auth';
import GenerarPdfClienteModal from './components/modals/GenerarPdfClienteModal.vue';
import { normalizarFechaISO, obtenerFechaActualISO } from '@/utils/dateUtils';
import { generarNotaVentaPDF } from '@/utils/pdfGenerator';
import { embarqueTieneContenidoOperativoDoc } from '@/utils/embarqueContenido';
import PortadaEmbarques from './components/PortadaEmbarques.vue';
import TarjetaEmbarque from './components/TarjetaEmbarque.vue';
import { crearSonidosTerminal } from '@/utils/sonidosTerminal';
import AperturaEmbarqueLoader from './components/AperturaEmbarqueLoader.vue';

export default {
  name: 'ListaEmbarques',
  props: { integrada: Boolean },
  components: {
    PortadaEmbarques,
    TarjetaEmbarque,
    NotificacionRespaldo,
    GenerarPdfClienteModal,
    AperturaEmbarqueLoader
  },
  data() {
    return {
      embarques: [],
      paginaActual: 1,
      porPagina: 20,
      cargando: true,
      error: null,
      // Notificaciones de respaldo
      mostrarNotificacion: false,
      tipoNotificacion: 'success',
      tituloNotificacion: '',
      mensajeNotificacion: '',
      // Modal generar PDF
      mostrarModalGenerarPdfCliente: false,
      modalGenerarPdf: {
        fecha: '',
        embarques: [],
        embarqueId: '',
        clienteId: '',
        clientes: [],
        cargando: false,
        error: ''
      },
      abriendoEmbarque: false,
      progresoApertura: 0,
      faseApertura: 0,
      mensajeApertura: 'Localizando registro en la bitácora',
      embarqueSeleccionado: {},
      temporizadoresApertura: [],
      navegacionAperturaEnCurso: false,
      overflowBodyAnterior: '',
      bloqueoScrollAperturaActivo: false,
      sonidoAperturaActivo: true
    };
  },
  computed: {
    totalPaginas() {
      return Math.max(1, Math.ceil(this.embarques.length / this.porPagina));
    },
    embarquesPaginados() {
      const inicio = (this.paginaActual - 1) * this.porPagina;
      return this.embarques.slice(inicio, inicio + this.porPagina);
    },
    paginasVisibles() {
      const total = this.totalPaginas;
      const actual = this.paginaActual;
      const paginas = [];
      const rango = 2;
      for (let i = Math.max(1, actual - rango); i <= Math.min(total, actual + rango); i++) {
        paginas.push(i);
      }
      return paginas;
    },
  },
  methods: {
    cambiarPagina(pagina) {
      this.paginaActual = pagina;
      this.$nextTick(() => {
        this.$refs.tituloLista.focus({ preventScroll: true });
        this.$refs.tituloLista.scrollIntoView({ block: 'start' });
      });
    },
    safeClone(value, fallback = null) {
      if (value === undefined || value === null) {
        return fallback;
      }
      try {
        return JSON.parse(JSON.stringify(value));
      } catch (error) {
        console.warn('[ListaEmbarques] Error al clonar valor, usando fallback:', error);
        return fallback;
      }
    },

    mapOfflineRecordToLista(record) {
      if (!record) return null;

      // Normalizar la fecha directamente sin convertir a Date
      const fechaNormalizada = record.fecha ? normalizarFechaISO(record.fecha) : obtenerFechaActualISO();

      const totalGananciasRaw = record.totalGanancias ?? record.docData?.totalGanancias;
      const totalGanancias = Number.isFinite(Number(totalGananciasRaw)) ? Number(totalGananciasRaw) : null;

      return {
        id: record.id,
        fecha: fechaNormalizada,
        embarqueBloqueado: Boolean(record.embarqueBloqueado),
        noEnviadoMexico: Boolean(record.noEnviadoMexico),
        clientes: record.clientes || [],
        cargaCon: record.cargaCon || 'No especificado',
        camionNumero: record.camionNumero || record.docData?.camionNumero || 1,
        pendingSync: Boolean(record.pendingSync),
        totalGanancias,
      };
    },

    asignarCamionNumero(embarques) {
      const contadorPorFecha = {};

      return embarques.map((embarque) => {
        let fechaObj = embarque.fecha;
        if (fechaObj && !(fechaObj instanceof Date)) {
          const parsed = new Date(fechaObj);
          fechaObj = Number.isNaN(parsed.getTime()) ? null : parsed;
        }

        const fechaISO = fechaObj ? this.normalizarFechaUTC(fechaObj) : null;
        const camionExistente = embarque.camionNumero;
        const camionNumero = camionExistente || (fechaISO
          ? (contadorPorFecha[fechaISO] = (contadorPorFecha[fechaISO] || 0) + 1)
          : 1);

        if (fechaISO) {
          const actual = contadorPorFecha[fechaISO] || 0;
          contadorPorFecha[fechaISO] = Math.max(actual, camionNumero);
        }

        return {
          ...embarque,
          camionNumero
        };
      });
    },

    construirSnapshotOfflineDesdeRemoto(docId, data, fecha) {
      return snapshotEmbarque(docId, data, fecha);
    },

    tieneContenidoOperativo(data) {
      return embarqueTieneContenidoOperativoDoc(data);
    },

    async sincronizarPendientesOffline() {
      return EmbarquesSync.sync();
    },

    async refrescarLocales() {
      this.embarques = this.asignarCamionNumero((await EmbarquesOfflineService.getAll()).map(this.mapOfflineRecordToLista));
    },
    async cargarEmbarques() {
      try {
        this.cargando = true;
        this.error = null;

        await EmbarquesOfflineService.init();

        let offlineById = new Map();
        let idsBorradosOffline = new Set();
        try {
          const todosLosRegistros = await EmbarquesOfflineService.getAllRecords();
          const registrosOffline = EmbarquesOfflineService.sortRecords(todosLosRegistros);
          offlineById = new Map((registrosOffline || []).map(r => [r.id, r]));

          // Embarques borrados offline pendientes de sincronizar: no deben
          // re-guardarse ni "resucitar" con los datos remotos.
          const pendientesConBorrados = todosLosRegistros.filter(r => r.pendingSync);
          idsBorradosOffline = new Set(
            (pendientesConBorrados || []).filter(r => r.deleted).map(r => r.id)
          );
          if (Array.isArray(registrosOffline) && registrosOffline.length > 0) {
            const embarquesOrdenados = registrosOffline
              .map(this.mapOfflineRecordToLista)
              .filter(Boolean)
              .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
            this.embarques = this.asignarCamionNumero(embarquesOrdenados);
          } else {
            this.embarques = [];
          }
        } catch (offlineError) {
          console.warn('[ListaEmbarques] No se pudieron leer datos offline:', offlineError);
        }

        // Mostrar datos offline de inmediato — quitar spinner sin esperar red
        this.paginaActual = 1;
        this.cargando = false;

        if (!navigator.onLine) {
          if (this.embarques.length === 0) {
            this.error = 'Sin conexión y sin datos locales de embarques.';
          }
          return;
        }

        // Sincronizar pendientes en background sin bloquear la UI
        this.sincronizarPendientesOffline().catch(e =>
          console.warn('[ListaEmbarques] Error en sincronización background:', e)
        );

        // The archive downloader already writes and notifies the list by page.
        if (estadoOffline.downloading) return;
        const db = getFirestore();
        const embarquesRef = collection(db, 'embarques');
        const q = query(embarquesRef, orderBy('fecha', 'desc'), limit(100));
        const snapshot = await getDocs(q);

        const embarquesProcesados = snapshot.docs.map(docSnap => {
          const data = docSnap.data();
          let fechaEmbarque = null;

          if (data.fecha && typeof data.fecha.toDate === 'function') {
            fechaEmbarque = data.fecha.toDate();
          } else if (data.fecha instanceof Date) {
            fechaEmbarque = data.fecha;
          } else if (typeof data.fecha === 'string') {
            const parsed = new Date(data.fecha);
            fechaEmbarque = Number.isNaN(parsed.getTime()) ? null : parsed;
          }

          return {
            id: docSnap.id,
            fecha: fechaEmbarque,
            fechaISO: fechaEmbarque ? this.normalizarFechaUTC(fechaEmbarque) : null,
            data
          };
        });

        // Procesar y guardar en IndexedDB en paralelo
        const embarquesFiltrados = (await Promise.all(embarquesProcesados.map(async (embarque) => {
          // No resucitar embarques marcados como borrados offline (pending-delete)
          if (idsBorradosOffline.has(embarque.id)) {
            return null;
          }

          const fechaObj = embarque.fecha instanceof Date ? embarque.fecha : (embarque.fecha ? new Date(embarque.fecha) : new Date());
          const snapshotOffline = this.construirSnapshotOfflineDesdeRemoto(embarque.id, embarque.data, fechaObj);

          // Protección crítica: si remoto viene vacío y offline tenía datos, NO sobrescribir.
          const existingOffline = offlineById.get(embarque.id);
          if (existingOffline) {
            const offlineDoc = existingOffline.docData || existingOffline;
            const remoteDoc = snapshotOffline.docData || snapshotOffline;
            if (embarqueTieneContenidoOperativoDoc(offlineDoc) && !embarqueTieneContenidoOperativoDoc(remoteDoc)) {
              console.warn('[ListaEmbarques] Remoto vacío detectado, preservando snapshot offline.', embarque.id);
              snapshotOffline.clientes = Array.isArray(existingOffline.clientes) ? existingOffline.clientes : snapshotOffline.clientes;
              snapshotOffline.productos = Array.isArray(existingOffline.productos) ? existingOffline.productos : snapshotOffline.productos;
              snapshotOffline.clienteCrudos = existingOffline.clienteCrudos || snapshotOffline.clienteCrudos;
              snapshotOffline.kilosCrudos = existingOffline.kilosCrudos || snapshotOffline.kilosCrudos;
              snapshotOffline.docData = existingOffline.docData || snapshotOffline.docData;
            }
          }

          await EmbarquesOfflineService.save(snapshotOffline, { pendingSync: false, syncState: 'synced', preservePending: true });

          const fechaNormalizada = normalizarFechaISO(fechaObj);
          const remoteDocParaContenido = embarque.data || {};
          const offlineDocParaContenido = existingOffline ? (existingOffline.docData || existingOffline) : null;
          const usarOfflineParaLista = offlineDocParaContenido
            ? (embarqueTieneContenidoOperativoDoc(offlineDocParaContenido) && !embarqueTieneContenidoOperativoDoc(remoteDocParaContenido))
            : false;
          const clientesParaLista = usarOfflineParaLista
            ? (Array.isArray(existingOffline?.clientes) ? existingOffline.clientes : (existingOffline?.docData?.clientes || []))
            : (embarque.data.clientes || []);

          const totalGananciasRaw = embarque.data.totalGanancias;
          const totalGanancias = Number.isFinite(Number(totalGananciasRaw)) ? Number(totalGananciasRaw) : null;

          return {
            id: embarque.id,
            fecha: fechaNormalizada,
            fechaISO: fechaNormalizada,
            embarqueBloqueado: embarque.data.embarqueBloqueado || false,
            noEnviadoMexico: embarque.data.noEnviadoMexico || false,
            clientes: clientesParaLista,
            cargaCon: embarque.data.cargaCon || 'No especificado',
            camionNumero: embarque.data.camionNumero || 1,
            totalGanancias,
          };
        }))).filter(Boolean);

        // Mezclar con pendientes offline para no perder registros no sincronizados
        const pendientesOffline = await EmbarquesOfflineService.getAll();
        const mergedMap = new Map();
        pendientesOffline.map(this.mapOfflineRecordToLista).filter(Boolean)
          .forEach(emb => mergedMap.set(emb.id, emb));
        embarquesFiltrados.forEach(emb => {
          if (!mergedMap.get(emb.id)?.pendingSync) mergedMap.set(emb.id, emb);
        });

        this.embarques = this.asignarCamionNumero(
          Array.from(mergedMap.values()).sort((a, b) => new Date(b.fecha || 0) - new Date(a.fecha || 0))
        );
      } catch (error) {
        console.error('Error al cargar embarques:', error);
        if (this.embarques.length === 0) {
          this.error = 'Error al cargar los embarques. Por favor, intenta nuevamente.';
        } else {
          this.mostrarNotificacion = true;
          this.tipoNotificacion = 'warning';
          this.tituloNotificacion = 'Modo offline';
          this.mensajeNotificacion = 'Mostrando embarques guardados localmente.';
        }
      } finally {
        this.cargando = false;
      }
    },

    formatearTotalGanancias(valor) {
      const numero = Number(valor) || 0;
      const absoluto = Math.abs(numero);
      const formateado = absoluto.toLocaleString('es-MX', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      });
      return numero < 0 ? `-${formateado}` : formateado;
    },

    calcularKilosLimpios(embarque) {
      if (!embarque.clientes) return '0.0';
      
      let totalKilos = 0;
      
      embarque.clientes.forEach(cliente => {
        if (!cliente.productos) return;
        
        cliente.productos.forEach(producto => {
          if (producto.tipo === 'c/h20') {
            // Para productos c/h20, calcular con el valor neto
            const reporteTaras = producto.reporteTaras || [];
            const reporteBolsas = producto.reporteBolsas || [];
            let sumaTotalBolsas = 0;

            for (let i = 0; i < reporteTaras.length; i++) {
              const taras = parseInt(reporteTaras[i]) || 0;
              const bolsa = parseInt(reporteBolsas[i]) || 0;
              sumaTotalBolsas += taras * bolsa;
            }

            // Multiplicar por el valor neto (0.65 por defecto)
            const kilosReales = sumaTotalBolsas * (producto.camaronNeto || 0.65);
            totalKilos += kilosReales;
          } else {
            // Para otros productos, usar el cálculo estándar
            const sumaKilos = (producto.kilos || []).reduce((sum, kilo) => sum + (Number(kilo) || 0), 0);
            const sumaTarasNormales = (producto.taras || []).reduce((sum, tara) => sum + (Number(tara) || 0), 0);
            const descuentoTaras = producto.restarTaras ? sumaTarasNormales * 3 : 0;
            totalKilos += (sumaKilos - descuentoTaras);
          }
        });
      });
      
      return totalKilos.toFixed(1);
    },

    calcularKilosCrudos(embarque) {
      if (!embarque.clientes) return '0.0';
      
      let totalKilosCrudos = 0;
      
      embarque.clientes.forEach(cliente => {
        if (!cliente.crudos || !Array.isArray(cliente.crudos)) return;
        
        cliente.crudos.forEach(crudo => {
          if (!crudo || !crudo.items || !Array.isArray(crudo.items)) return;
          
          crudo.items.forEach(item => {
            let kilosItem = 0;
            
            // Procesar taras principales
            if (item.taras) {
              const formatoGuion = /^(\d+)-(\d+)$/.exec(item.taras);
              if (formatoGuion) {
                const cantidad = parseInt(formatoGuion[1]) || 0;
                let medida = parseInt(formatoGuion[2]) || 0;
                
                // Si la medida es 19, sustituirla por 20 para el cálculo de ventas
                if (medida === 19) {
                  medida = 20;
                }
                
                kilosItem += cantidad * medida;
              } else {
                // Formato original si no coincide con el patrón
                const [cantidad, medida] = item.taras.split('-').map(Number);
                kilosItem += (cantidad || 0) * (medida || 0);
              }
            }
            
            // Procesar sobrantes
            if (item.sobrante) {
              const formatoGuion = /^(\d+)-(\d+)$/.exec(item.sobrante);
              if (formatoGuion) {
                const cantidadSobrante = parseInt(formatoGuion[1]) || 0;
                let medidaSobrante = parseInt(formatoGuion[2]) || 0;
                
                // Si la medida es 19, sustituirla por 20 para el cálculo de ventas
                if (medidaSobrante === 19) {
                  medidaSobrante = 20;
                }
                
                kilosItem += cantidadSobrante * medidaSobrante;
              } else {
                // Formato original si no coincide con el patrón
                const [cantidadSobrante, medidaSobrante] = item.sobrante.split('-').map(Number);
                kilosItem += (cantidadSobrante || 0) * (medidaSobrante || 0);
              }
            }

            // Procesar segundo sobrante
            if (item.sobrante2) {
              const formatoGuion2 = /^(\d+)-(\d+)$/.exec(item.sobrante2);
              if (formatoGuion2) {
                const cantidadSobrante2 = parseInt(formatoGuion2[1]) || 0;
                let medidaSobrante2 = parseInt(formatoGuion2[2]) || 0;

                // Si la medida es 19, sustituirla por 20 para el cálculo de ventas
                if (medidaSobrante2 === 19) {
                  medidaSobrante2 = 20;
                }

                kilosItem += cantidadSobrante2 * medidaSobrante2;
              } else {
                // Formato original si no coincide con el patrón
                const [cantidadSobrante2, medidaSobrante2] = item.sobrante2.split('-').map(Number);
                kilosItem += (cantidadSobrante2 || 0) * (medidaSobrante2 || 0);
              }
            }

            totalKilosCrudos += kilosItem;
          });
        });
      });
      
      return totalKilosCrudos.toFixed(1);
    },

    calcularTotalTaras(embarque) {
      if (!embarque.clientes) return 0;
      
      let totalTaras = 0;
      
      // Calcular taras de productos limpios
      embarque.clientes.forEach(cliente => {
        if (cliente.productos) {
          cliente.productos.forEach(producto => {
            const taras = Array.isArray(producto.taras) ? producto.taras : [];
            const tarasExtra = Array.isArray(producto.tarasExtra) ? producto.tarasExtra : [];
            const todasLasTaras = [...taras, ...tarasExtra];
            
            totalTaras += todasLasTaras.reduce((sum, tara) => {
              return sum + (parseInt(tara) || 0);
            }, 0);
          });
        }
        
        // Calcular taras de crudos
        if (cliente.crudos) {
          cliente.crudos.forEach(crudo => {
            if (crudo.items && Array.isArray(crudo.items)) {
              crudo.items.forEach(item => {
                if (item.taras) {
                  const [cantidad] = item.taras.split('-');
                  totalTaras += parseInt(cantidad) || 0;
                }
                if (item.sobrante) {
                  const [cantidadSobrante] = item.sobrante.split('-');
                  totalTaras += parseInt(cantidadSobrante) || 0;
                }
                if (item.sobrante2) {
                  const [cantidadSobrante2] = item.sobrante2.split('-');
                  totalTaras += parseInt(cantidadSobrante2) || 0;
                }
              });
            }
          });
        }
      });
      
      return totalTaras;
    },

    editarEmbarque(embarqueId) {
      if (this.abriendoEmbarque || this.navegacionAperturaEnCurso) return;

      this.embarqueSeleccionado = { id: embarqueId };
      this.completarAperturaEmbarque();
    },

    agendarApertura(accion, demora) {
      const timer = window.setTimeout(accion, demora);
      this.temporizadoresApertura.push(timer);
    },

    limpiarTemporizadoresApertura() {
      this.temporizadoresApertura.forEach(timer => window.clearTimeout(timer));
      this.temporizadoresApertura = [];
    },

    reproducirSonidoApertura(reduceMotion = false) {
      let sonidosActivados = true;
      try {
        sonidosActivados = localStorage.getItem('embarque:sonidos-terminal') !== 'false';
      } catch (error) {
        // Si el almacenamiento está bloqueado, se conserva el sonido por defecto.
      }

      this.sonidoAperturaActivo = sonidosActivados;
      if (!sonidosActivados) return;
      if (this._sonidosApertura) this._sonidosApertura.cerrar();
      this._sonidosApertura = crearSonidosTerminal();
      this._sonidosApertura.habilitar(true);
      this._sonidosApertura.preparar();
      this._sonidosApertura.reproducir(reduceMotion ? 'boton' : 'apertura');
    },

    restaurarScrollTrasApertura() {
      if (!this.bloqueoScrollAperturaActivo) return;
      document.body.style.overflow = this.overflowBodyAnterior;
      this.bloqueoScrollAperturaActivo = false;
    },

    completarAperturaEmbarque() {
      if (this.navegacionAperturaEnCurso || !this.embarqueSeleccionado.id) return;
      this.navegacionAperturaEnCurso = true;
      this.limpiarTemporizadoresApertura();
      this.restaurarScrollTrasApertura();
      // EditarEmbarque lleva el id en la URL (/embarques/:id): así un F5 o
      // recargar la página vuelve a abrir el mismo embarque.
      this.$router.push({
        name: 'EditarEmbarque',
        params: { id: this.embarqueSeleccionado.id }
      });
    },

    regresarAMenu() {
      this.$router.push({ name: 'EmbarquesMenu' });
    },

    async toggleNoEnviadoMexico(embarqueId, estadoActual) {
      try {
        const nuevoEstado = !estadoActual;
        const mensaje = nuevoEstado 
          ? '¿Marcar este embarque como NO enviado a México?\n\nEsto significa que NO se contará en la suma de fletes.'
          : '¿Marcar este embarque como enviado a México?\n\nEsto significa que SÍ se contará en la suma de fletes.';
        
        if (confirm(mensaje)) {
          await EmbarquesOfflineService.init();
          
          // Actualizar el estado local primero para respuesta inmediata
          const embarque = this.embarques.find(e => e.id === embarqueId);
          if (embarque) {
            embarque.noEnviadoMexico = nuevoEstado;
          }
          
          if (!navigator.onLine) {
            // En modo offline, guardar en IndexedDB
            const record = await EmbarquesOfflineService.getById(embarqueId);
            if (record) {
              record.noEnviadoMexico = nuevoEstado;
              if (record.docData) {
                record.docData.noEnviadoMexico = nuevoEstado;
              }
              await EmbarquesOfflineService.save(record, { pendingSync: true, syncState: 'pending' });
            }
            
            this.mostrarNotificacionRespaldo(
              'warning',
              '📡 Cambio guardado offline',
              'El cambio se sincronizará automáticamente cuando recuperes la conexión.'
            );
          } else {
            // En modo online, actualizar directamente en Firebase
            const db = getFirestore();
            const authStore = useAuthStore();
            const embarqueRef = doc(db, 'embarques', embarqueId);
            const embarqueDoc = await getDoc(embarqueRef);
            
            if (embarqueDoc.exists()) {
              const dataActual = embarqueDoc.data();
              const dataActualizada = {
                ...dataActual,
                noEnviadoMexico: nuevoEstado,
                ultimaEdicion: {
                  userId: authStore?.userId || 'unknown',
                  username: authStore?.user?.username || 'Usuario',
                  timestamp: serverTimestamp()
                }
              };
              
              const resultado = await escribirCamposEmbarque(db, embarqueId, {
                baseRev: Number(dataActual.rev) || 0,
                baseCampos: { noEnviadoMexico: dataActual.noEnviadoMexico },
                campos: { noEnviadoMexico: nuevoEstado },
                meta: { ultimaEdicion: dataActualizada.ultimaEdicion }
              });
              dataActualizada.rev = resultado.rev;

              // Actualizar en IndexedDB también
              const snapshotOffline = this.construirSnapshotOfflineDesdeRemoto(
                embarqueId, 
                dataActualizada, 
                embarqueDoc.data().fecha?.toDate ? embarqueDoc.data().fecha.toDate() : new Date(embarqueDoc.data().fecha)
              );
              await EmbarquesOfflineService.save(snapshotOffline, { pendingSync: false, syncState: 'synced', preservePending: true });
              
              this.mostrarNotificacionRespaldo(
                'success',
                '✅ Estado actualizado',
                nuevoEstado 
                  ? 'El embarque NO se contará para los fletes de México.'
                  : 'El embarque SÍ se contará para los fletes de México.'
              );
            }
          }
        }
      } catch (error) {
        console.error('[toggleNoEnviadoMexico] Error:', error);
        if (esErrorConflictoEmbarque(error) && pedirRecargaPorConflicto(error)) {
          window.location.reload();
          return;
        }
        this.mostrarNotificacionRespaldo(
          'error',
          '❌ Error',
          esErrorConflictoEmbarque(error) ? error.message : 'No se pudo actualizar el estado del embarque.'
        );
        
        // Revertir el cambio local en caso de error
        const embarque = this.embarques.find(e => e.id === embarqueId);
        if (embarque) {
          embarque.noEnviadoMexico = estadoActual;
        }
      }
    },
    
    async eliminarEmbarque(embarqueId) {
      // Encontrar el embarque por ID
      const embarque = this.embarques.find(e => e.id === embarqueId);
      
      // Verificar si el embarque está bloqueado
      if (embarque && embarque.embarqueBloqueado) {
        alert('Este embarque está bloqueado y no puede ser eliminado.');
        return;
      }
      
      if (confirm('¿Estás seguro de que quieres eliminar este embarque?\n\nSe creará un respaldo automático antes de eliminarlo.')) {
        try {
          console.log(`[ELIMINACIÓN MANUAL] Iniciando eliminación con respaldo para embarque ${embarqueId}`);

          await EmbarquesOfflineService.init();

          if (!navigator.onLine) {
            await EmbarquesOfflineService.markDeleted(embarqueId, { pendingSync: true, syncState: 'pending-delete' });
            this.embarques = this.embarques.filter(e => e.id !== embarqueId);
            this.mostrarNotificacionRespaldo(
              'warning',
              '🗑️ Eliminación en modo offline',
              'El embarque se marcará para eliminarse definitivamente cuando recuperes la conexión.'
            );
            return;
          }
          
          // PASO 1: Crear respaldo automático ANTES de eliminar
          try {
            await BackupService.crearRespaldoEmergencia(embarqueId, 'eliminacion_manual_usuario');
            console.log(`[RESPALDO MANUAL] Respaldo creado exitosamente para embarque ${embarqueId}`);
            
            // Mostrar notificación de respaldo exitoso
            this.mostrarNotificacionRespaldo(
              'success', 
              '💾 Respaldo creado', 
              'Se ha creado un respaldo de seguridad antes de eliminar el embarque'
            );
            
          } catch (respaldoError) {
            console.error(`[RESPALDO MANUAL] Error al crear respaldo:`, respaldoError);
            
            // Mostrar notificación de error en respaldo
            this.mostrarNotificacionRespaldo(
              'error', 
              '❌ Error en respaldo', 
              'No se pudo crear el respaldo de seguridad. El embarque NO será eliminado por seguridad.'
            );
            
            return; // NO eliminar si no se pudo respaldar
          }
          
          // PASO 2: Solo ahora eliminar el embarque (ya respaldado)
          const db = getFirestore();
          await deleteDoc(doc(db, 'embarques', embarqueId));
          await EmbarquesOfflineService.hardDelete(embarqueId);
          
          console.log(`[ELIMINACIÓN MANUAL] Embarque ${embarqueId} eliminado exitosamente`);
          
          // Mostrar notificación de eliminación exitosa
          this.mostrarNotificacionRespaldo(
            'success', 
            '✅ Embarque eliminado', 
            'El embarque fue eliminado exitosamente. Puedes recuperarlo desde la herramienta de emergencia si es necesario.'
          );
          
          await this.cargarEmbarques(); // Volver a cargar los embarques para reflejar la eliminación
          
        } catch (error) {
          console.error("[ELIMINACIÓN MANUAL] Error al eliminar el embarque:", error);
          
          // Mostrar notificación de error en eliminación
          this.mostrarNotificacionRespaldo(
            'error', 
            '❌ Error al eliminar', 
            'Hubo un error al eliminar el embarque. El respaldo fue creado exitosamente.'
          );
        }
      }
    },

    // Método para calcular el puntaje de completitud de un embarque
    calcularPuntajeCompletitud(embarqueData) {
      if (!embarqueData.clientes) return 0;
      
      let puntaje = 0;
      
      embarqueData.clientes.forEach(cliente => {
        // Puntos por productos
        if (cliente.productos && Array.isArray(cliente.productos)) {
          cliente.productos.forEach(producto => {
            // Producto básico vale 1 punto
            puntaje += 1;
            
            // Si tiene datos de taras/bolsas, vale más
            if (producto.reporteTaras && producto.reporteTaras.length > 0) {
              puntaje += 2;
            }
            
            // Si tiene reportes de bolsas, vale más
            if (producto.reporteBolsas && producto.reporteBolsas.length > 0) {
              puntaje += 2;
            }
            
            // Si tiene medida definida, vale más
            if (producto.medida && producto.medida.trim() !== '') {
              puntaje += 1;
            }
          });
        }
        
        // Puntos por crudos (valen más porque son más críticos)
        if (cliente.crudos && Array.isArray(cliente.crudos)) {
          cliente.crudos.forEach(crudo => {
            puntaje += 3; // Los crudos valen más
            
            // Si tiene kilos definidos, vale extra
            if (crudo.kilos && parseFloat(crudo.kilos) > 0) {
              puntaje += 2;
            }
          });
        }
      });
      
      // Puntos extra por tener información general
      if (embarqueData.cargaCon && embarqueData.cargaCon.trim() !== '') {
        puntaje += 1;
      }
      
      console.log(`[PUNTAJE] Embarque calculado con puntaje: ${puntaje}`);
      return puntaje;
    },

    // Métodos para notificaciones de respaldo
    mostrarNotificacionRespaldo(tipo, titulo, mensaje) {
      this.tipoNotificacion = tipo;
      this.tituloNotificacion = titulo;
      this.mensajeNotificacion = mensaje;
      this.mostrarNotificacion = true;
    },

    cerrarNotificacion() {
      this.mostrarNotificacion = false;
    },

    // --- Generar PDF por fecha/cliente ---
    abrirModalGenerarPdfCliente() {
      this.modalGenerarPdf.error = '';
      this.modalGenerarPdf.fecha = obtenerFechaActualISO();
      this.modalGenerarPdf.embarqueId = '';
      this.modalGenerarPdf.clienteId = '';
      this.modalGenerarPdf.clientes = [];
      this.modalGenerarPdf.embarques = [];
      this.mostrarModalGenerarPdfCliente = true;
      this.cargarEmbarquesModalPdf();
    },

    async cargarEmbarquesModalPdf() {
      if (!this.modalGenerarPdf.fecha) {
        this.modalGenerarPdf.error = 'Selecciona una fecha para buscar embarques.';
        return;
      }

      this.modalGenerarPdf.cargando = true;
      this.modalGenerarPdf.error = '';

      try {
        const embarques = await this.buscarEmbarquesPorFecha(this.modalGenerarPdf.fecha);
        this.modalGenerarPdf.embarques = embarques;

        if (embarques.length > 0) {
          this.modalGenerarPdf.embarqueId = embarques[0].id;
          this.actualizarClientesModal();
        } else {
          this.modalGenerarPdf.embarqueId = '';
          this.modalGenerarPdf.clientes = [];
          this.modalGenerarPdf.clienteId = '';
          this.modalGenerarPdf.error = 'No se encontraron embarques para esa fecha.';
        }
      } catch (error) {
        console.error('[Modal PDF] Error al cargar embarques:', error);
        this.modalGenerarPdf.error = 'No se pudieron cargar los embarques. Intenta de nuevo.';
      } finally {
        this.modalGenerarPdf.cargando = false;
      }
    },

    async buscarEmbarquesPorFecha(fecha) {
      const fechaISO = this.normalizarFechaUTC(fecha);
      const coincidencias = new Map();

      try {
        await EmbarquesOfflineService.init();
        const registrosOffline = await EmbarquesOfflineService.getAll();
        registrosOffline.forEach(registro => {
          if (this.normalizarFechaUTC(registro.fecha) === fechaISO) {
            coincidencias.set(registro.id, this.normalizarEmbarqueParaModal(registro));
          }
        });
      } catch (error) {
        console.warn('[Modal PDF] No se pudo leer embarques offline:', error);
      }

      if (coincidencias.size === 0) {
        const db = getFirestore();
        const embarquesRef = collection(db, 'embarques');
        const snapshot = await getDocs(embarquesRef);
        snapshot.forEach(docSnap => {
          const data = docSnap.data();
          const fechaDoc = data.fecha && typeof data.fecha.toDate === 'function'
            ? data.fecha.toDate()
            : data.fecha;

          if (this.normalizarFechaUTC(fechaDoc) === fechaISO) {
            coincidencias.set(docSnap.id, this.normalizarEmbarqueParaModal({ id: docSnap.id, ...data }));
          }
        });
      }

      return Array.from(coincidencias.values())
        .sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    },

    normalizarEmbarqueParaModal(registro) {
      const fechaFuente = registro.fechaISO || (registro.fecha && registro.fecha.seconds
        ? new Date(registro.fecha.seconds * 1000)
        : registro.fecha);

      return {
        id: registro.id,
        fecha: this.normalizarFechaUTC(fechaFuente),
        cargaCon: registro.cargaCon || registro.docData?.cargaCon || '',
        camionNumero: registro.camionNumero || registro.docData?.camionNumero || 1,
        clientes: registro.clientes || registro.docData?.clientes || [],
        clientesJuntarMedidas: registro.clientesJuntarMedidas || registro.docData?.clientesJuntarMedidas || {},
        clientesReglaOtilio: registro.clientesReglaOtilio || registro.docData?.clientesReglaOtilio || {},
        clientesIncluirPrecios: registro.clientesIncluirPrecios || registro.docData?.clientesIncluirPrecios || {},
        clientesSumarKgCatarro: registro.clientesSumarKgCatarro || registro.docData?.clientesSumarKgCatarro || {},
        clientesCuentaEnPdf: registro.clientesCuentaEnPdf || registro.docData?.clientesCuentaEnPdf || {},
        productos: registro.productos || registro.docData?.productos || [],
        clienteCrudos: registro.clienteCrudos || registro.crudos || registro.docData?.clienteCrudos || {},
        kilosCrudos: registro.kilosCrudos || registro.docData?.kilosCrudos || {},
      };
    },

    actualizarClientesModal() {
      const embarqueSeleccionado = this.modalGenerarPdf.embarques.find(
        e => e.id === this.modalGenerarPdf.embarqueId
      );

      if (!embarqueSeleccionado) {
        this.modalGenerarPdf.clientes = [];
        this.modalGenerarPdf.clienteId = '';
        return;
      }

      let clientes = [];

      if (Array.isArray(embarqueSeleccionado.clientes) && embarqueSeleccionado.clientes.length) {
        clientes = embarqueSeleccionado.clientes
          .map(cliente => ({
            id: cliente.id?.toString(),
            nombre: cliente.nombre || cliente.nombreNotas || this.obtenerNombreCliente(cliente.id)
          }))
          .filter(c => c.id);
      } else if (Array.isArray(embarqueSeleccionado.productos)) {
        const mapa = new Map();
        embarqueSeleccionado.productos.forEach(producto => {
          const id = (producto.clienteId || producto.cliente || producto.idCliente || '').toString();
          if (!id || mapa.has(id)) return;
          mapa.set(id, {
            id,
            nombre: producto.nombreCliente || this.obtenerNombreCliente(id)
          });
        });
        clientes = Array.from(mapa.values());
      }

      this.modalGenerarPdf.clientes = clientes;

      if (clientes.length > 0) {
        this.modalGenerarPdf.clienteId = clientes[0].id;
      } else {
        this.modalGenerarPdf.clienteId = '';
      }
    },

    onCambioFechaModalPdf(fecha) {
      this.modalGenerarPdf.fecha = fecha;
      this.cargarEmbarquesModalPdf();
    },

    onSeleccionEmbarqueModal(embarqueId) {
      this.modalGenerarPdf.embarqueId = embarqueId;
      this.actualizarClientesModal();
    },

    cerrarModalGenerarPdfCliente() {
      this.mostrarModalGenerarPdfCliente = false;
      this.modalGenerarPdf = {
        fecha: '',
        embarques: [],
        embarqueId: '',
        clienteId: '',
        clientes: [],
        cargando: false,
        error: ''
      };
    },

    async generarPdfDesdeModal() {
      if (!this.modalGenerarPdf.embarqueId || !this.modalGenerarPdf.clienteId) {
        this.modalGenerarPdf.error = 'Selecciona un embarque y un cliente para continuar.';
        return;
      }

      const clienteId = this.modalGenerarPdf.clienteId.toString();
      const embarqueSeleccionado = this.modalGenerarPdf.embarques.find(
        e => e.id === this.modalGenerarPdf.embarqueId
      );

      if (!embarqueSeleccionado) {
        this.modalGenerarPdf.error = 'No se encontró el embarque seleccionado.';
        return;
      }

      const clienteGuardado = Array.isArray(embarqueSeleccionado.clientes)
        ? embarqueSeleccionado.clientes.find(c => c.id?.toString() === clienteId)
        : null;

      const productosCliente = clienteGuardado?.productos
        || (embarqueSeleccionado.productos || []).filter(
          producto => (producto.clienteId || '').toString() === clienteId
        );

      if (!productosCliente || productosCliente.length === 0) {
        this.modalGenerarPdf.error = 'El embarque seleccionado no tiene productos para ese cliente.';
        return;
      }

      const crudosCliente = clienteGuardado?.crudos
        || embarqueSeleccionado.clienteCrudos?.[clienteId]
        || embarqueSeleccionado.crudos?.[clienteId]
        || [];

      const embarqueCliente = {
        fecha: embarqueSeleccionado.fecha,
        cargaCon: embarqueSeleccionado.cargaCon,
        productos: productosCliente,
        clienteCrudos: { [clienteId]: crudosCliente },
        kilosCrudos: embarqueSeleccionado.kilosCrudos || {}
      };

      const clientesLista = (Array.isArray(embarqueSeleccionado.clientes) && embarqueSeleccionado.clientes.length)
        ? embarqueSeleccionado.clientes.map(c => ({
            id: c.id,
            nombre: c.nombre || c.nombreNotas || this.obtenerNombreCliente(c.id),
            nombreNotas: c.nombreNotas
          }))
        : [];

      this.modalGenerarPdf.error = '';
      try {
        await generarNotaVentaPDF(
          embarqueCliente,
          clientesLista,
          embarqueSeleccionado.clientesJuntarMedidas || {},
          embarqueSeleccionado.clientesReglaOtilio || {},
          embarqueSeleccionado.clientesIncluirPrecios || {},
          embarqueSeleccionado.clientesSumarKgCatarro || {},
          embarqueSeleccionado.clientesCuentaEnPdf || {}
        );
        this.cerrarModalGenerarPdfCliente();
      } catch (error) {
        console.error('[Modal PDF] Error al generar PDF:', error);
        this.modalGenerarPdf.error = 'No se pudo generar el PDF. Intenta de nuevo.';
      }
    },

    normalizarFechaUTC(fecha) {
      if (!fecha) return obtenerFechaActualISO();
      if (typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        return fecha;
      }
      try {
        const dateObj = fecha instanceof Date ? fecha : new Date(fecha);
        if (Number.isNaN(dateObj.getTime())) {
          return obtenerFechaActualISO();
        }
        const year = dateObj.getFullYear();
        const month = String(dateObj.getMonth() + 1).padStart(2, '0');
        const day = String(dateObj.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      } catch (error) {
        console.warn('[Modal PDF] Fecha inválida recibida:', fecha, error);
        return obtenerFechaActualISO();
      }
    },

    obtenerNombreCliente(id) {
      if (!id) return 'Cliente';
      const cliente = this.embarques
        .flatMap(e => e.clientes || [])
        .find(c => c.id?.toString() === id.toString());
      return cliente?.nombre || cliente?.nombreNotas || 'Cliente';
    }
  },

  async mounted() {
    window.addEventListener('embarques-local-updated', this.refrescarLocales);
    await this.cargarEmbarques();
  },

  beforeDestroy() {
    window.removeEventListener('embarques-local-updated', this.refrescarLocales);


    this.limpiarTemporizadoresApertura();
    this.restaurarScrollTrasApertura();
    if (this._sonidosApertura) this._sonidosApertura.cerrar();
  }
};
</script>

<style>
/* Ambas rutas comparten el marco, incluso cuando se entra directamente a /embarques. */
.puerto-embarques {
  --oro: #ffcf49;
  --menta: #43edce;
  --coral: #ff8d9b;
  --suave: #bdc9e5;
  --panel: #171f3c;
  --borde: #3b4971;
  flex: 1;
  background-color: #0b1024;
  background-image: radial-gradient(#829dfa12 1px, transparent 1px);
  background-size: 16px 16px;
  color: #f5f7ff;
  font-family: system-ui, sans-serif;
  line-height: 1.45;
  padding: clamp(14px, 2vw, 26px) clamp(12px, 3.5vw, 58px) 40px;
}
.puerto-interior {
  max-width: 1280px;
  margin-inline: auto;
}
.puerto-interior :is(button, a):focus-visible {
  outline: 3px solid #fff4a9;
  outline-offset: 3px;
}
</style>

<style scoped>
.lista-cabecera, .lista-acciones, h2, .pag-botones {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.lista-cabecera {
  justify-content: space-between;
  margin: clamp(26px, 2.6vw, 40px) 0 18px;
}
h2 {
  margin: 0;
  font-size: clamp(1.25rem, 2vw, 1.65rem);
  font-weight: 900;
  font-style: italic;
  color: #f8f9ff;
  letter-spacing: -.035em;
  line-height: 1.3;
  text-transform: uppercase;
  scroll-margin-top: 20px;
}
h2::before {
  content: '';
  width: 19px;
  height: .87em;
  margin-inline: 4px 2px;
  background: linear-gradient(90deg, #ff805b 0 24%, transparent 24% 38%, #ffab3b 38% 62%, transparent 62% 76%, var(--oro) 76%);
  transform: skew(-19deg);
}
.cantidad {
  font: 1.05rem/1 'Share Tech Mono', monospace;
  letter-spacing: normal;
  color: var(--oro);
  padding: 4px 9px;
  background: #272740;
  border: 1px solid #625038;
  border-radius: 5px;
}
button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  padding: 8px 15px;
  border-radius: 7px;
  border: 1px solid #495c8b;
  background: #1b2546;
  box-shadow: inset 0 1px #ffffff14, 0 2px #040717;
  gap: 9px;
  font-weight: 650;
  font-size: .93rem;
  line-height: 1.25;
  color: #edf3ff;
}
.btn-pdf { color: #83ffe7; background: #113442; border-color: #2e847e; }
button:enabled:hover { background: #324775; border-color: #93ace2; }
.btn-pdf:hover { background: #164d59; border-color: var(--menta); }
button:enabled:active { transform: translateY(2px); box-shadow: none; }
button:disabled { opacity: .55; cursor: not-allowed; }
.embarques-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 342px), 1fr));
  gap: 20px 18px;
}
.aviso {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 16px;
  gap: 14px;
  border: 1px dashed #495a8b;
  border-radius: 10px;
  background: #141b35;
  font-size: 1.1rem;
  text-align: center;
}
.aviso > i { color: var(--oro); font-size: 2rem; }
.paginacion { margin-top: 34px; text-align: center; }
.pag-info { color: var(--suave); font-size: .95rem; }
.pag-botones { margin-top: 12px; justify-content: center; gap: 6px; }
.pag-botones button { padding-inline: 9px; }
.pag-botones button[aria-current] { color: #13172d; background: var(--oro); }
@media (max-width: 625px) {
  .lista-cabecera { gap: 14px; margin-bottom: 14px; }
  .lista-acciones { width: 100%; gap: 8px; }
  .lista-acciones button { flex: auto; padding-inline: 8px; }
  .embarques-grid { gap: 14px; }
  .pag-ellipsis { display: none; }
  .pag-botones { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .pag-botones button { min-width: 0; }
  .pag-botones button:nth-child(-n+2), .pag-botones button:nth-last-child(-n+2) { grid-row: 2; }
  .pag-botones button:nth-last-child(2) { grid-column: 4; }
  .pag-botones button:last-child { grid-column: 5; }
}
</style>
