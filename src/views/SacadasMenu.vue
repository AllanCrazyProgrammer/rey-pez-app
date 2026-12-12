<template>
  <main class="sacadas-menu-container rp-pagina">
    <PortadaPuerto titulo="Sacadas" detalle="Entradas y salidas" fondo="sacadas">
      <button type="button" @click="irASalidaDeHoy" :disabled="isLoading" aria-haspopup="dialog" class="quick-salida-btn rp-boton rp-principal">
        <i class="fas fa-bolt" aria-hidden="true"></i> Registrar salida de hoy
      </button>
    </PortadaPuerto>

    <nav class="rp-acciones" aria-label="Herramientas de sacadas">
      <router-link to="/sacadas/new" class="new-sacada-btn">
        <i class="fas fa-plus" aria-hidden="true"></i> Nueva sacada
      </router-link>
      <router-link to="/gestionar-productos">
        <i class="fas fa-boxes-stacked" aria-hidden="true"></i> Gestionar productos
      </router-link>
      <button type="button" @click="showHistorialModal" aria-haspopup="dialog">
        <img src="@/assets/embarques/buscar.svg" alt=""> Historial de productos
      </button>
    </nav>

    <section class="sacadas-list" aria-labelledby="registros-sacadas" :aria-busy="String(isLoading)">
      <h2 class="rp-titulo" id="registros-sacadas">Mis sacadas <small v-if="!isLoading">{{ sacadas.length }}</small></h2>
      <div v-if="isLoading" class="rp-vacio" role="status">Cargando registros…</div>
      <div v-else-if="!sacadas.length" class="rp-vacio">Aún no hay sacadas registradas.</div>
      <ul v-else>
        <li v-for="sacada in paginatedSacadas" :key="sacada.id" class="sacada-item">
          <button type="button" class="sacada-content" aria-haspopup="dialog" @click="editSacada(sacada.id)">
            <span class="sacada-date">{{ sacada.fechaTexto }}</span>
            <span class="sacada-summary">
              <span class="sacada-entry">
                <span><i class="fas fa-arrow-down" aria-hidden="true"></i> Entradas</span>
                <strong>{{ formatNumber(sacada.totalEntradas) }} <small>kg</small></strong>
              </span>
              <span class="sacada-entry">
                <span><i class="fas fa-arrow-up" aria-hidden="true"></i> Salidas</span>
                <strong>{{ formatNumber(sacada.totalSalidas) }} <small>kg</small></strong>
              </span>
            </span>
          </button>
          <div class="sacada-actions">
            <button type="button" class="rp-boton" @click="editSacada(sacada.id)" :aria-label="'Editar sacada del ' + sacada.fechaTexto"><i class="fas fa-pencil" aria-hidden="true"></i> Editar</button>
            <button type="button" class="rp-boton measures-btn" @click="openListaMedidasModal(sacada)" aria-haspopup="dialog">Medidas a sacar</button>
            <button type="button" class="rp-boton rp-peligro delete-btn" @click="deleteSacada(sacada.id)" :aria-label="'Borrar sacada del ' + sacada.fechaTexto" title="Borrar sacada"><i class="far fa-trash-can" aria-hidden="true"></i></button>
          </div>
        </li>
      </ul>

      <nav v-if="totalPages > 1" class="paginador" aria-label="Páginas de sacadas">
        <button class="rp-boton" @click="prevPage" :disabled="currentPage === 1">Anterior</button>
        <span aria-live="polite">{{ currentPage }} de {{ totalPages }}</span>
        <button class="rp-boton" @click="nextPage" :disabled="currentPage === totalPages">Siguiente</button>
      </nav>
    </section>

    <HistorialProductoModal 
      :is-open="isHistorialModalOpen"
      :proveedores="proveedores"
      :medidas="medidas"
      @close="closeHistorialModal"
    />

    <ListaMedidasPedidoModal
      :is-open="isListaMedidasModalOpen"
      :is-saving="isSavingListaMedidas"
      :sacada="selectedSacadaForMeasures"
      :on-save-lista="saveListaMedidas"
      :medidas="medidas"
      @close="closeListaMedidasModal"
      @save="saveListaMedidas"
      @medida-created="loadMedidas"
      @medida-deleted="loadMedidas"
    />

    <!-- Modal rápido: solo entradas/salidas del día -->
    <DialogoMovimiento v-if="modalSalida.abierto" aria-label="Sacadas"
      @solicitar-cierre="$refs.editorMovimiento.cerrarModal()">
      <Sacadas
        ref="editorMovimiento"
        modo-modal
        :sacada-id-prop="modalSalida.sacadaId"
        @guardado="onSalidaGuardada"
        @cerrar="cerrarModalSalida"
      />
    </DialogoMovimiento>
  </main>
</template>

<script>
import DialogoMovimiento from '@/components/layout/DialogoMovimiento.vue';
import PortadaPuerto from '@/components/layout/PortadaPuerto.vue';
import { db } from '@/firebase';
import { collection, getDocs, getDoc, query, orderBy, doc, updateDoc } from 'firebase/firestore';
import { momentoInventario } from '@/utils/momentoInventario';
import { fechaRegistro } from '@/utils/fechasInventario';
import PapeleraService from '@/services/PapeleraService';
import HistorialProductoModal from '@/components/Precios/HistorialProductoModal.vue';
import ListaMedidasPedidoModal from '@/components/Medidas/ListaMedidasPedidoModal.vue';
import Sacadas from './Sacadas.vue';
import { formatNumber } from '@/utils/formatters';
import { useUIStore } from '@/stores/ui';

export default {
  name: 'SacadasMenu',
  components: {
    DialogoMovimiento,
    PortadaPuerto,
    HistorialProductoModal,
    ListaMedidasPedidoModal,
    Sacadas
  },
  data() {
    return {
      sacadas: [],
      isLoading: true,
      currentPage: 1,
      itemsPerPage: 10,
      isHistorialModalOpen: false,
      proveedores: [],
      medidas: [],
      isListaMedidasModalOpen: false,
      selectedSacadaForMeasures: null,
      isSavingListaMedidas: false,
      modalSalida: {
        abierto: false,
        sacadaId: null
      }
    };
  },
  computed: {
    paginatedSacadas() {
      const start = (this.currentPage - 1) * this.itemsPerPage;
      const end = start + this.itemsPerPage;
      return this.sacadas.slice(start, end);
    },
    totalPages() {
      return Math.ceil(this.sacadas.length / this.itemsPerPage);
    }
  },
  methods: {
    formatNumber,
    async loadSacadas() {
      try {
        this.isLoading = true;
        const sacadasCollection = collection(db, 'sacadas');
        const q = query(sacadasCollection, orderBy('fecha', 'desc'));
        const querySnapshot = await getDocs(q);
        this.sacadas = querySnapshot.docs.map(doc => {
          const data = doc.data();
          // Preserve the stored instant; format its day in the inventory timezone.
          const fecha = momentoInventario(data.fecha).toDate();
          return {
            id: doc.id,
            ...data,
            fecha: fecha,
            fechaDia: fechaRegistro(data.fecha),
            fechaTexto: this.formatDate(data.fecha),
            totalEntradas: data.totalEntradas || 0,
            totalSalidas: data.totalSalidas || 0,
            listaMedidasPedido: Array.isArray(data.listaMedidasPedido) ? data.listaMedidasPedido : []
          };
        });
      } catch (error) {
        console.error("Error al cargar sacadas: ", error);
        this.sacadas = [];
      } finally {
        this.isLoading = false;
      }
    },
    formatDate(date) {
      return momentoInventario(fechaRegistro(date)).format('DD [de] MMMM [de] YYYY');
    },
    editSacada(id) {
      this.modalSalida = { abierto: true, sacadaId: id };
      useUIStore().openModal('salida-sacada');
    },

    irASalidaDeHoy() {
      const hoy = momentoInventario().format('YYYY-MM-DD');
      const sacadaHoy = this.sacadas.find(sacada => (sacada.fechaDia || fechaRegistro(sacada.fecha)) === hoy);
      this.modalSalida = { abierto: true, sacadaId: sacadaHoy ? sacadaHoy.id : null };
      useUIStore().openModal('salida-sacada');
    },

    cerrarModalSalida() {
      this.modalSalida = { abierto: false, sacadaId: null };
      useUIStore().closeModal();
    },

    async onSalidaGuardada() {
      this.cerrarModalSalida();
      await this.loadSacadas();
    },
    async deleteSacada(id) {
      // Obtener los datos del día (estado local o Firestore) para el respaldo y el detalle
      let datosSacada = this.sacadas.find(sacada => sacada.id === id) || null;
      if (!datosSacada) {
        try {
          const docSnap = await getDoc(doc(db, 'sacadas', id));
          datosSacada = docSnap.exists() ? { id, ...docSnap.data() } : null;
        } catch (error) {
          console.error("Error al obtener el registro de sacadas antes de borrar: ", error);
        }
      }

      const numEntradas = Array.isArray(datosSacada?.entradas) ? datosSacada.entradas.length : 0;
      const numSalidas = Array.isArray(datosSacada?.salidas) ? datosSacada.salidas.length : 0;
      const detalle = datosSacada
        ? `El día ${this.formatDate(datosSacada.fechaDia || datosSacada.fecha)} contiene ${numEntradas} entrada(s) y ${numSalidas} salida(s).\n\n`
        : '';

      if (confirm(`${detalle}¿Estás seguro de que quieres borrar este registro de sacadas?`)) {
        try {
          await PapeleraService.borrarConRespaldo(
            'sacadas',
            id,
            datosSacada,
            'Borrado manual de día de sacadas'
          );
          this.sacadas = this.sacadas.filter(sacada => sacada.id !== id);
          alert('Registro de sacadas borrado con éxito');
        } catch (error) {
          console.error('Error al borrar con respaldo:', error);
          alert('No se pudo completar el borrado. El registro NO fue borrado.');
        }
      }
    },
    prevPage() {
      if (this.currentPage > 1) {
        this.currentPage--;
      }
    },
    nextPage() {
      if (this.currentPage < this.totalPages) {
        this.currentPage++;
      }
    },
    async loadProveedores() {
      try {
        const querySnapshot = await getDocs(collection(db, 'proveedores'));
        this.proveedores = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      } catch (error) {
        console.error('Error al cargar proveedores:', error);
      }
    },
    async loadMedidas() {
      try {
        const querySnapshot = await getDocs(collection(db, 'medidas'));
        this.medidas = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      } catch (error) {
        console.error('Error al cargar medidas:', error);
      }
    },
    showHistorialModal() {
      this.isHistorialModalOpen = true;
    },
    closeHistorialModal() {
      this.isHistorialModalOpen = false;
    },
    calcularTotalCajas(listaMedidasPedido) {
      if (!Array.isArray(listaMedidasPedido)) return 0;
      return listaMedidasPedido.reduce(
        (sum, group) => sum + (group.items || []).reduce((sub, item) => sub + Number(item.cajas || 0), 0),
        0
      );
    },
    openListaMedidasModal(sacada) {
      this.selectedSacadaForMeasures = sacada;
      this.isListaMedidasModalOpen = true;
    },
    closeListaMedidasModal() {
      this.isListaMedidasModalOpen = false;
      this.selectedSacadaForMeasures = null;
    },
    async saveListaMedidas(lista, options = {}) {
      if (!this.selectedSacadaForMeasures?.id) {
        return false;
      }

      const {
        closeOnSuccess = true,
        showSuccessAlert = true
      } = options;

      this.isSavingListaMedidas = true;
      try {
        await updateDoc(doc(db, 'sacadas', this.selectedSacadaForMeasures.id), {
          listaMedidasPedido: lista
        });

        this.sacadas = this.sacadas.map((sacada) => (
          sacada.id === this.selectedSacadaForMeasures.id
            ? { ...sacada, listaMedidasPedido: lista }
            : sacada
        ));

        if (showSuccessAlert) {
          alert('Lista de medidas guardada con exito');
        }
        if (closeOnSuccess) {
          this.closeListaMedidasModal();
        }
        return true;
      } catch (error) {
        console.error('Error al guardar lista de medidas:', error);
        alert('No se pudo guardar la lista de medidas');
        return false;
      } finally {
        this.isSavingListaMedidas = false;
      }
    }
  },
  async mounted() {
    await Promise.all([
      this.loadSacadas(),
      this.loadProveedores(),
      this.loadMedidas()
    ]);
  },

  beforeDestroy() {
    // Evitar que el navbar quede oculto si se navega fuera con el modal abierto
    useUIStore().closeModal();
  }
};
</script>

<style scoped>
.sacadas-list ul { padding: 0; list-style: none; display: grid; grid-template-columns: repeat(auto-fill,minmax(min(100%,350px),1fr)); gap: 16px; }
.sacada-item { background: var(--rp-panel); border: 1px solid var(--rp-borde); border-radius: 10px; padding: 17px; box-shadow: var(--rp-sombra); }
.sacada-item:focus-within, .sacada-item:hover { border-color: var(--rp-linea); }
.sacada-content { padding: 0; text-align: left; background: none; border: none; color: inherit; width: 100%; }
.sacada-date { font-size: 1.15rem; font-weight: 800; }
.sacada-summary { display: grid; margin: 16px 0; grid-template-columns: 1fr 1fr; gap: 12px; }
.sacada-entry { padding: 10px 2px 0; font-weight: 650; font-size: .93rem; color: var(--rp-menta); border-top: 3px solid; }
.sacada-entry:last-child { color: var(--rp-lila); }
.sacada-entry strong { display: block; color: var(--rp-texto); font-size: clamp(1.2rem,1.9vw,1.6rem); font-weight: 850; overflow-wrap: anywhere; }
.sacada-entry small { color: var(--rp-suave); font-size: .9rem; }
.sacada-actions, .paginador { display: flex; align-items: center; gap: 8px; justify-content: center; }
.sacada-actions button { flex: 1; font-size: .9rem; padding-inline: 6px; }
.sacada-actions .measures-btn { flex: 1.55; }
.sacada-actions .delete-btn { flex: 0 0 44px; }
.paginador { margin-top: 25px; gap: 14px; }
@media (max-width: 415px) {
  .sacada-item { padding: 12px; }
  .sacada-actions button { font-size: .85rem; }
  .sacada-actions button:first-child i { display: none; }
  .paginador .rp-boton { padding-inline: 9px; }
}
</style>
