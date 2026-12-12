<template>
  <div class="existencias-crudos-container rp-pagina">
    <PortadaPuerto titulo="Crudos" detalle="Inventario de crudos" fondo="almacen">
      <button type="button" @click="irASalidaDeHoy" :disabled="isLoadingRegistros" aria-haspopup="dialog" class="quick-salida-btn rp-boton rp-principal">
        <i class="fas fa-bolt" aria-hidden="true"></i> Registrar salida de hoy
      </button>
    </PortadaPuerto>
    <nav class="rp-acciones" aria-label="Herramientas de crudos">
      <router-link to="/existencias-crudos/new" class="new-entrada-btn">
        <i class="fas fa-plus" aria-hidden="true"></i> Nueva entrada o salida
      </router-link>
      <button type="button" @click="abrirModalEntradasProveedor">
        <i class="fas fa-dolly" aria-hidden="true"></i> Entradas por proveedor
      </button>
      <button type="button" @click="showGestionarModal">
        <i class="fas fa-sliders" aria-hidden="true"></i> Proveedores y medidas
      </button>
      <button v-if="!soloInventario" type="button" @click="imprimirReporte">
        <i class="fas fa-print" aria-hidden="true"></i> Imprimir reporte
      </button>
    </nav>

    <div class="resumen-existencias">
      <h2 class="rp-titulo">Existencias actuales</h2>
      <div v-if="isLoadingExistencias" class="loading">Cargando existencias...</div>
      <div v-else-if="Object.keys(existenciasPorProveedor).length === 0" class="no-existencias">
        No hay existencias registradas.
      </div>
      <div class="filters-cuarto" v-else>
        <label>
          Filtrar por cuarto:
          <select v-model="filtroCuarto">
            <option value="Todos los cuartos">Todos los cuartos</option>
            <option value="s/c">s/c</option>
            <option value="Cuarto 1">Cuarto 1</option>
            <option value="Cuarto 2">Cuarto 2</option>
            <option value="Cuarto 3">Cuarto 3</option>
            <option value="Cuarto 4">Cuarto 4</option>
            <option value="Cuarto 5">Cuarto 5</option>
          </select>
        </label>
      </div>

      <p v-if="!isLoadingExistencias && Object.keys(existenciasPorProveedor).length > 0 && Object.keys(existenciasFiltradasPorCuarto).length === 0" class="no-existencias">
        No hay existencias en el cuarto seleccionado.
      </p>
      <div v-if="!isLoadingExistencias && Object.keys(existenciasFiltradasPorCuarto).length > 0" class="existencias-grid">
        <div v-for="(productos, proveedor) in existenciasFiltradasPorCuarto" :key="proveedor" class="proveedor-card">
          <h3><span v-color-cliente.proveedor="proveedor">{{ proveedor }}</span></h3>
          <div class="crudos-tarjetas-movil" :aria-label="`Productos de ${proveedor}`">
            <button v-for="producto in productos" v-if="tieneKilosVisibles(producto.kilos)" :key="producto.clave"
              type="button" class="crudo-tarjeta" :class="{ 'crudo-otilio': esDeOtilio(proveedor, producto) }" aria-haspopup="dialog"
              :aria-label="`Ver detalle de ${producto.nombre}, ${proveedor}, ${formatNumber(producto.kilos)} kg`"
              @click="abrirDetalleCrudo(producto, proveedor, productos, $event.currentTarget)">
              <span class="crudo-tarjeta-cuarto">{{ producto.cuarto || 's/c' }}</span>
              <span v-color-cliente="'otilio'" class="crudo-tarjeta-nombre" :class="{ 'rp-cliente rp-etiqueta': esDeOtilio(proveedor, producto) }">{{ producto.nombre }}</span>
              <span class="crudo-tarjeta-kilos">{{ formatNumber(producto.kilos) }} <small>kg</small></span>
              <span class="crudo-tarjeta-detalle">Ver detalle <span aria-hidden="true">↗</span></span>
            </button>
          </div>
          <table class="productos-table" :aria-label="`Existencias de ${proveedor}`" role="table">
            <thead>
              <tr>
                <th scope="col">Medida</th>
                <th v-if="tieneCuartos(productos)" scope="col">Cuarto</th>
                <th scope="col">Kilos</th>
                <th v-if="!soloInventario" scope="col">Taras</th>
                <th v-if="tienePreciosValidos(productos)" scope="col">Precio/kg</th>
                <th v-if="tienePreciosValidos(productos)" scope="col">Valor</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="producto in productos" :key="producto.clave" v-if="tieneKilosVisibles(producto.kilos)"
                :class="{ 'fila-otilio': esDeOtilio(proveedor, producto) }">
                <td data-label="Medida" class="medida-cell">
                  <button
                    class="medida-button" v-color-cliente="'otilio'"
                    :class="{ 'rp-cliente rp-etiqueta': esDeOtilio(proveedor, producto) }"
                    @click="abrirModalHistorialProducto(producto)"
                    :title="`Ver historial de ${producto.nombre}`"
                  >
                    {{ producto.nombre }}
                  </button>
                  <button v-if="!tieneCuartos(productos)" class="cuarto-button asignar-cuarto"
                    @click="abrirModalCambioCuarto(producto)" :aria-label="`Asignar cuarto a ${producto.nombre}`">
                    Asignar cuarto
                  </button>
                </td>
                <td v-if="tieneCuartos(productos)" data-label="Cuarto">
                  <button 
                    class="cuarto-button"
                    @click="onClickCuarto(producto)"
                    :aria-label="producto.cuartos && producto.cuartos.length > 1 ? 'Ver desglose por cuarto' : 'Editar cuarto'"
                    :title="producto.cuartos && producto.cuartos.length > 1 ? 'Ver desglose por cuarto' : 'Editar cuarto'"
                  >
                    {{ producto.cuarto }}
                  </button>
                </td>
                <td data-label="Kilos" class="kilos-cell">{{ formatNumber(producto.kilos) }}</td>
                <td v-if="!soloInventario" data-label="Taras" class="taras-cell">{{ (producto.kilos / 19).toFixed(1) }}</td>
                <td v-if="tienePreciosValidos(productos)" data-label="Precio/kg" class="precio-cell">{{ producto.ultimoPrecio > 0 ? `$${formatearPrecio(producto.ultimoPrecio)}` : '—' }}</td>
                <td v-if="tienePreciosValidos(productos)" data-label="Valor" class="valor-cell">{{ producto.ultimoPrecio > 0 ? `$${formatearValor(producto.valor)}` : '—' }}</td>
              </tr>
            </tbody>
          </table>
          <div class="total-proveedor">
            <div><strong>Total <span v-color-cliente.proveedor="proveedor">{{ proveedor }}</span>: {{ formatNumber(calcularTotalProveedor(productos)) }} kg</strong></div>
            <div v-if="tienePreciosValidos(productos)"><strong>Valor Total: ${{ formatearValor(calcularTotalValorProveedor(productos)) }}</strong></div>
          </div>
        </div>
      </div>
    <div
      v-if="modalDesgloseCuartos.abierto"
      class="modal-overlay"
      @click.self="cerrarModalDesgloseCuartos"
    >
      <div class="modal-content modal-cambio-cuarto">
        <div class="modal-header">
          <h3>Desglose por cuarto</h3>
          <button class="close-button" aria-label="Cerrar" @click="cerrarModalDesgloseCuartos">&times;</button>
        </div>
        <div class="modal-body">
          <p><strong><span v-color-cliente.proveedor="modalDesgloseCuartos.producto?.proveedor">{{ modalDesgloseCuartos.producto?.proveedor }}</span></strong> · {{ modalDesgloseCuartos.producto?.nombre }}</p>
          <table class="productos-table">
            <thead><tr><th>Cuarto</th><th>Kilos</th><th v-if="!soloInventario">Taras</th><th></th></tr></thead>
            <tbody>
              <tr v-for="sub in modalDesgloseCuartos.producto?.cuartos || []" :key="sub.cuarto">
                <td>{{ sub.cuarto }}</td>
                <td>{{ formatNumber(sub.kilos) }}</td>
                <td v-if="!soloInventario">{{ (sub.kilos / 19).toFixed(1) }}</td>
                <td><button class="cuarto-button" @click="moverDesdeDesglose(sub)">Mover</button></td>
              </tr>
            </tbody>
            <tfoot><tr><td><strong>Total</strong></td><td><strong>{{ formatNumber(modalDesgloseCuartos.producto?.kilos || 0) }}</strong></td><td v-if="!soloInventario"></td><td></td></tr></tfoot>
          </table>
        </div>
      </div>
    </div>
    <div 
      v-if="modalCambioCuarto.abierto" 
      class="modal-overlay" 
      @click.self="cerrarModalCambioCuarto"
    >
      <div class="modal-content modal-cambio-cuarto">
        <div class="modal-header">
          <h3>Cambiar cuarto</h3>
          <button class="close-button" aria-label="Cerrar" @click="cerrarModalCambioCuarto">&times;</button>
        </div>
        <div class="modal-body">
          <p><strong>Proveedor:</strong> <span v-color-cliente.proveedor="modalCambioCuarto.producto?.proveedor">{{ modalCambioCuarto.producto?.proveedor }}</span></p>
          <p><strong>Producto:</strong> {{ modalCambioCuarto.producto?.nombre }}</p>
          <label class="cuarto-label">
            Nuevo cuarto:
            <select v-model="modalCambioCuarto.nuevoCuarto">
              <option v-for="cuarto in cuartosDisponibles" :key="cuarto" :value="cuarto">
                {{ cuarto }}
              </option>
            </select>
          </label>
          <p class="modal-helper">
            Registraremos un traslado (salida + entrada) por el total disponible
            para mover el producto al cuarto seleccionado.
          </p>
          <p v-if="modalCambioCuarto.error" class="modal-error">{{ modalCambioCuarto.error }}</p>
        </div>
        <div class="modal-actions">
          <button class="secondary-button" @click="cerrarModalCambioCuarto" :disabled="modalCambioCuarto.cargando">
            Cancelar
          </button>
          <button class="action-button" @click="confirmarCambioCuarto" :disabled="modalCambioCuarto.cargando">
            {{ modalCambioCuarto.cargando ? 'Guardando...' : 'Guardar' }}
          </button>
        </div>
      </div>
    </div>
      <div class="total-general">
        <h3>Total General: {{ formatNumber(totalGeneral) }} kg</h3>
        <h3 v-if="tieneAlgunPrecioValido">Valor Total General: ${{ formatearValor(valorTotalGeneral) }}</h3>
      </div>
    </div>
    <ModalDetalleCrudo v-if="detalleCrudo" :producto="detalleCrudo.producto" :proveedor="detalleCrudo.proveedor"
      :solo-inventario="soloInventario" :mostrar-precio="detalleCrudo.mostrarPrecio" :disparador="detalleCrudo.disparador"
      @cerrar="cerrarDetalleCrudo" @historial="accionDetalleCrudo('historial')" @cuarto="accionDetalleCrudo('cuarto')" />
    <div v-if="modalHistorial.abierto" class="modal-overlay" @click.self="cerrarModalHistorial">
      <div class="modal-content modal-historial-producto">
        <div class="modal-header">
          <h3>Historial de Movimientos</h3>
          <button class="close-button" aria-label="Cerrar" @click="cerrarModalHistorial">&times;</button>
        </div>
        <div class="modal-body">
          <p><strong>Proveedor:</strong> <span v-color-cliente.proveedor="modalHistorial.producto?.proveedor">{{ modalHistorial.producto?.proveedor }}</span></p>
          <p><strong>Producto:</strong> {{ modalHistorial.producto?.nombre }}</p>
          <p><strong>Existencia actual:</strong> {{ formatNumber(modalHistorial.producto?.kilos || 0) }} kg</p>
          <div v-if="modalHistorial.movimientos.length === 0" class="no-records">
            No hay entradas o salidas registradas para este producto.
          </div>
          <table v-if="modalHistorial.movimientos.length > 0" class="historial-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Tipo</th>
                <th>Kilos</th>
                <th>Cuarto</th>
                <th>Precio</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="movimiento in modalHistorial.movimientos" :key="movimiento.key">
                <td>{{ formatDateTime(movimiento.fecha) }}</td>
                <td :class="movimiento.tipo === 'Entrada' ? 'movimiento-entrada' : 'movimiento-salida'">
                  {{ movimiento.tipo }}
                </td>
                <td class="kilos-cell">{{ formatNumber(movimiento.kilos) }}</td>
                <td>{{ movimiento.cuarto }}</td>
                <td>{{ movimiento.precio > 0 ? `$${formatearPrecio(movimiento.precio)}` : '-' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="modal-actions">
          <button class="secondary-button" @click="cerrarModalHistorial">
            Cerrar
          </button>
        </div>
      </div>
    </div>

    <!-- Lista de registros recientes -->
    <div v-if="!soloInventario" class="registros-list">
      <h2 class="rp-titulo">Registros recientes <small>{{ registros.length }}</small></h2>
      <div v-if="isLoadingRegistros" class="loading">Cargando registros...</div>
      <div v-else-if="registros.length === 0" class="no-records">
        No hay registros de crudos.
      </div>
      <ul v-else>
        <li v-for="registro in paginatedRegistros" :key="registro.id" class="registro-item">
          <div class="registro-content" role="button" tabindex="0" @click="editRegistro(registro.id)" @keydown.enter="editRegistro(registro.id)" @keydown.space.prevent="editRegistro(registro.id)">
            <span class="registro-date">{{ formatDate(registro.fecha) }}</span>
            <div class="registro-summary">
              <div class="registro-entry">
                <span class="registro-label">Entradas:</span>
                <span class="registro-value">{{ formatNumber(registro.totalEntradas) }} kg</span>
              </div>
              <div class="registro-entry">
                <span class="registro-label">Salidas:</span>
                <span class="registro-value">{{ formatNumber(registro.totalSalidas) }} kg</span>
              </div>
            </div>
          </div>
          <div class="registro-actions">
            <button @click.stop="deleteRegistro(registro.id)" class="delete-btn rp-boton rp-peligro">Borrar</button>
          </div>
        </li>
      </ul>
      
      <div v-if="totalPages > 1" class="pagination">
        <button @click="prevPage" :disabled="currentPage === 1">Anterior</button>
        <span>Página {{ currentPage }} de {{ totalPages }}</span>
        <button @click="nextPage" :disabled="currentPage === totalPages">Siguiente</button>
      </div>
    </div>

    <!-- Modal para gestionar proveedores y medidas -->
    <GestionProveedoresCrudos 
      :mostrar="showGestionModal" 
      @cerrar="closeGestionarModal"
      @actualizado="onProveedoresActualizados"
    />

    <EntradasPorProveedorModal
      :mostrar="showEntradasProveedorModal"
      :proveedores="proveedoresRegistradosCrudos"
      :registros="registros"
      @cerrar="cerrarModalEntradasProveedor"
    />

    <!-- Captura rápida del día -->
    <DialogoMovimiento v-if="modalSalida.abierto" aria-label="Movimientos de crudos"
      @solicitar-cierre="$refs.editorMovimiento.cerrarModal()">
      <RegistroCrudos
        ref="editorMovimiento"
        modo-modal
        :solo-inventario="soloInventario"
        :registro-id-prop="modalSalida.registroId"
        @guardado="onSalidaGuardada"
        @cerrar="cerrarModalSalida"
      />
    </DialogoMovimiento>
  </div>
</template>

<script>
import DialogoMovimiento from '@/components/layout/DialogoMovimiento.vue';
import PortadaPuerto from '@/components/layout/PortadaPuerto.vue';
import { db } from '@/firebase';
import { collection, getDocs, getDoc, query, orderBy, doc, addDoc } from 'firebase/firestore';
import moment from 'moment';
import PapeleraService from '@/services/PapeleraService';
import ModalDetalleCrudo from '@/components/Existencias/ModalDetalleCrudo.vue';
import GestionProveedoresCrudos from '@/components/Proveedores/GestionProveedoresCrudos.vue';
import EntradasPorProveedorModal from '@/components/Existencias/EntradasPorProveedorModal.vue';
import RegistroCrudos from './RegistroCrudos.vue';
import { formatNumber, formatearFechaHora, formatearPrecio } from '@/utils/formatters';
import { useUIStore } from '@/stores/ui';
import { CLIENTE_COLORS } from '@/constants/coloresClientes';
import { esCrudoDeOtilio, agruparLotesPorMedida } from '@/utils/existenciasCrudosVista';

export default {
  name: 'ExistenciasCrudos',
  props: { soloInventario: { type: Boolean, default: false } },
  components: {
    DialogoMovimiento,
    PortadaPuerto,
    ModalDetalleCrudo,
    GestionProveedoresCrudos,
    EntradasPorProveedorModal,
    RegistroCrudos
  },
  data() {
    return {
      detalleCrudo: null,
      registros: [],
      existenciasPorProveedor: {},
      isLoadingRegistros: true,
      isLoadingExistencias: true,
      errorExistencias: '',
      currentPage: 1,
      itemsPerPage: 10,
      showGestionModal: false,
      showEntradasProveedorModal: false,
      proveedoresRegistradosCrudos: [],
      filtroCuarto: 'Todos los cuartos',
      cuartosDisponibles: ['s/c', 'Cuarto 1', 'Cuarto 2', 'Cuarto 3', 'Cuarto 4', 'Cuarto 5'],
      modalDesgloseCuartos: { abierto: false, producto: null },
      modalCambioCuarto: {
        abierto: false,
        producto: null,
        nuevoCuarto: 's/c',
        cargando: false,
        error: ''
      },
      modalHistorial: {
        abierto: false,
        producto: null,
        movimientos: []
      },
      modalSalida: {
        abierto: false,
        registroId: null
      }
    };
  },
  computed: {
    paginatedRegistros() {
      const start = (this.currentPage - 1) * this.itemsPerPage;
      const end = start + this.itemsPerPage;
      return this.registros.slice(start, end);
    },
    totalPages() {
      return Math.ceil(this.registros.length / this.itemsPerPage);
    },
    totalGeneral() {
      return Object.values(this.existenciasFiltradasPorCuarto)
        .flat()
        .reduce((total, producto) => total + producto.kilos, 0);
    },

    valorTotalGeneral() {
      return Object.values(this.existenciasFiltradasPorCuarto)
        .flat()
        .reduce((total, producto) => total + producto.valor, 0);
    },

    tieneAlgunPrecioValido() {
      return Object.values(this.existenciasFiltradasPorCuarto).some(productos =>
        this.tienePreciosValidos(productos)
      );
    },
    existenciasFiltradasPorCuarto() {
      if (this.filtroCuarto === 'Todos los cuartos') {
        return this.existenciasPorProveedor;
      }
      const filtradas = {};
      Object.entries(this.existenciasPorProveedor).forEach(([prov, productos]) => {
        const lista = productos
          .map(p => {
            const sub = (p.cuartos || [p]).find(c => c.cuarto === this.filtroCuarto);
            return sub ? { ...p, ...sub, clave: p.clave, cuartos: [sub] } : null;
          })
          .filter(Boolean);
        if (lista.length) filtradas[prov] = lista;
      });
      return filtradas;
    }
  },
  methods: {
    abrirDetalleCrudo(producto, proveedor, productos, disparador = null) {
      this.detalleCrudo = { producto, proveedor, disparador, mostrarPrecio: this.tienePreciosValidos(productos) };
      useUIStore().openModal('detalle-crudo');
    },
    cerrarDetalleCrudo() {
      this.detalleCrudo = null;
      useUIStore().closeModal();
    },
    accionDetalleCrudo(accion) {
      const producto = this.detalleCrudo.producto;
      this.cerrarDetalleCrudo();
      this.$nextTick(() => {
        if (accion === 'historial') this.abrirModalHistorialProducto(producto);
        else this.onClickCuarto(producto);
      });
    },
    formatNumber,
    formatDate(fecha) {
      if (!fecha) return '';
      return moment(fecha).format('D [de] MMMM [de] YYYY');
    },
    normalizeCuarto(cuarto) {
      const valor = (cuarto && cuarto.trim()) ? cuarto.trim() : 's/c';
      return valor.toLowerCase() === 'sin cuarto designado' ? 's/c' : valor;
    },

    onClickCuarto(producto) {
      if (producto.cuartos && producto.cuartos.length > 1) {
        this.modalDesgloseCuartos = { abierto: true, producto };
      } else {
        this.abrirModalCambioCuarto(producto.cuartos ? producto.cuartos[0] : producto);
      }
    },
    cerrarModalDesgloseCuartos() {
      this.modalDesgloseCuartos = { abierto: false, producto: null };
    },
    moverDesdeDesglose(sub) {
      this.cerrarModalDesgloseCuartos();
      this.abrirModalCambioCuarto(sub);
    },
    abrirModalCambioCuarto(producto) {
      this.modalCambioCuarto = {
        abierto: true,
        producto,
        nuevoCuarto: producto.cuarto || 's/c',
        cargando: false,
        error: ''
      };
    },

    cerrarModalCambioCuarto() {
      this.modalCambioCuarto = {
        abierto: false,
        producto: null,
        nuevoCuarto: 's/c',
        cargando: false,
        error: ''
      };
    },

    async abrirModalHistorialProducto(producto) {
      if (!this.registros.length && !this.isLoadingRegistros) {
        await this.loadRegistros();
      }

      this.modalHistorial = {
        abierto: true,
        producto,
        movimientos: this.obtenerMovimientosProducto(producto.proveedor, producto.producto || producto.nombre)
      };
    },

    cerrarModalHistorial() {
      this.modalHistorial = {
        abierto: false,
        producto: null,
        movimientos: []
      };
    },

    obtenerMovimientosProducto(proveedorObjetivo, productoObjetivo) {
      const movimientos = [];

      this.registros.forEach(registro => {
        const fechaRegistro = registro.fecha;

        if (Array.isArray(registro.entradas)) {
          registro.entradas.forEach((entrada, idx) => {
            if (entrada.proveedor === proveedorObjetivo && entrada.producto === productoObjetivo) {
              movimientos.push({
                key: `${registro.id}-entrada-${idx}`,
                fecha: fechaRegistro,
                tipo: 'Entrada',
                kilos: entrada.kilos || 0,
                cuarto: this.normalizeCuarto(entrada.cuartoFrio),
                precio: entrada.precio || 0
              });
            }
          });
        }

        if (Array.isArray(registro.salidas)) {
          registro.salidas.forEach((salida, idx) => {
            if (salida.proveedor === proveedorObjetivo && salida.producto === productoObjetivo) {
              movimientos.push({
                key: `${registro.id}-salida-${idx}`,
                fecha: fechaRegistro,
                tipo: 'Salida',
                kilos: salida.kilos || 0,
                cuarto: this.normalizeCuarto(salida.cuartoFrio),
                precio: 0
              });
            }
          });
        }
      });

      return movimientos.sort((a, b) => b.fecha - a.fecha);
    },

    async confirmarCambioCuarto() {
      if (!this.modalCambioCuarto.producto) return;
      const producto = this.modalCambioCuarto.producto;
      const nuevoCuartoNormalizado = this.normalizeCuarto(this.modalCambioCuarto.nuevoCuarto);

      if (nuevoCuartoNormalizado === this.normalizeCuarto(producto.cuarto)) {
        this.modalCambioCuarto.error = 'El producto ya está en ese cuarto.';
        return;
      }

      this.modalCambioCuarto.cargando = true;
      this.modalCambioCuarto.error = '';
      try {
        await this.registrarMovimientoCambioCuarto(producto, nuevoCuartoNormalizado);
        await this.loadExistencias();
        this.cerrarModalCambioCuarto();
        alert('Cuarto actualizado con éxito');
      } catch (error) {
        console.error('Error al cambiar de cuarto:', error);
        this.modalCambioCuarto.error = 'No se pudo guardar el cambio. Intenta de nuevo.';
      } finally {
        this.modalCambioCuarto.cargando = false;
      }
    },

    async registrarMovimientoCambioCuarto(producto, nuevoCuarto) {
      const kilos = producto.kilos || 0;
      if (kilos <= 0) {
        throw new Error('No hay kilos disponibles para mover');
      }

      const fechaMovimiento = new Date();
      const nombreProducto = producto.producto || producto.nombre;
      const proveedor = producto.proveedor;
      const cuartoOrigen = this.normalizeCuarto(producto.cuarto);

      const entrada = {
        proveedor,
        producto: nombreProducto,
        kilos,
        precio: producto.ultimoPrecio || 0,
        piezas: producto.piezas || '',
        cuartoFrio: nuevoCuarto
      };

      const salida = {
        proveedor,
        producto: nombreProducto,
        kilos,
        piezas: producto.piezas || '',
        cuartoFrio: cuartoOrigen
      };

      await addDoc(collection(db, 'existenciasCrudos'), {
        fecha: fechaMovimiento,
        entradas: [entrada],
        salidas: [salida],
        totalEntradas: kilos,
        totalSalidas: kilos
      });
    },

    async loadRegistros() {
      try {
        this.isLoadingRegistros = true;
        const registrosCollection = collection(db, 'existenciasCrudos');
        const q = query(registrosCollection, orderBy('fecha', 'desc'));
        const querySnapshot = await getDocs(q);
        this.registros = querySnapshot.docs.map(doc => {
          const data = doc.data();
          let fecha;
          if (data.fecha instanceof Date) {
            fecha = moment(data.fecha).toDate();
          } else if (data.fecha && typeof data.fecha.toDate === 'function') {
            fecha = moment(data.fecha.toDate()).toDate();
          } else {
            fecha = moment(data.fecha).toDate();
          }
          
          return {
            id: doc.id,
            ...data,
            fecha: fecha,
            totalEntradas: data.totalEntradas || 0,
            totalSalidas: data.totalSalidas || 0
          };
        });
      } catch (error) {
        console.error("Error al cargar registros de crudos: ", error);
        this.registros = [];
      } finally {
        this.isLoadingRegistros = false;
      }
    },

    async loadExistencias() {
      this.errorExistencias = '';
      try {
        this.isLoadingExistencias = true;
        const registrosSnapshot = await getDocs(collection(db, 'existenciasCrudos'));
        const existencias = {};
        const normalizeCuarto = (c) => {
          const valor = (c && c.trim()) ? c.trim() : 's/c';
          return valor.toLowerCase() === 'sin cuarto designado' ? 's/c' : valor;
        };

        // Procesar todos los registros para calcular existencias actuales
        const registrosOrdenados = registrosSnapshot.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .sort((a, b) => {
            const fechaA = a.fecha instanceof Date ? a.fecha : a.fecha.toDate();
            const fechaB = b.fecha instanceof Date ? b.fecha : b.fecha.toDate();
            return fechaA - fechaB;
          });

        registrosOrdenados.forEach(registro => {
          // Procesar entradas
          if (registro.entradas) {
            registro.entradas.forEach(entrada => {
              if (!existencias[entrada.proveedor]) {
                existencias[entrada.proveedor] = {};
              }
              
              // Crear clave única usando producto + precio (si existe)
              const precioKey = entrada.precio ? entrada.precio.toString() : 'sin_precio';
              const cuarto = normalizeCuarto(entrada.cuartoFrio);
              const piezas = entrada.piezas == null ? '' : String(entrada.piezas).trim();
              const claveProducto = JSON.stringify([entrada.producto, precioKey, cuarto, piezas]);
              
              if (!existencias[entrada.proveedor][claveProducto]) {
                existencias[entrada.proveedor][claveProducto] = {
                  nombre: entrada.producto,
                  piezas,
                  kilos: 0,
                  ultimoPrecio: entrada.precio || 0,
                  proveedor: entrada.proveedor,
                  producto: entrada.producto,
                  cuarto: cuarto,
                  precioKey
                };
              }
              existencias[entrada.proveedor][claveProducto].kilos += Number(entrada.kilos) || 0;
              if (entrada.precio) {
                existencias[entrada.proveedor][claveProducto].ultimoPrecio = entrada.precio;
              }
            });
          }

          // Procesar salidas
          if (registro.salidas) {
            registro.salidas.forEach(salida => {
              if (!existencias[salida.proveedor]) {
                existencias[salida.proveedor] = {};
              }
              const cuartoSalida = normalizeCuarto(salida.cuartoFrio);
              const usarTodosLosCuartos = cuartoSalida === 'Todos los cuartos';
              
              // Cuando una salida aplica a todos los cuartos, debe descontarse del total combinado
              // para no inflar la existencia visible en el resumen.
              const productosConMismoNombre = Object.keys(existencias[salida.proveedor])
                .filter(key => {
                  const prod = existencias[salida.proveedor][key];
                  const piezasSalida = salida.piezas == null ? '' : String(salida.piezas).trim();
                  return prod.producto === salida.producto &&
                    (!piezasSalida || prod.piezas === piezasSalida) &&
                    (usarTodosLosCuartos || prod.cuarto === cuartoSalida);
                })
                .sort((a, b) => {
                  const precioA = existencias[salida.proveedor][a].ultimoPrecio;
                  const precioB = existencias[salida.proveedor][b].ultimoPrecio;
                  return precioA - precioB;
                });

              let kilosRestantes = Number(salida.kilos) || 0;
              
              // Distribuir la salida entre los diferentes precios usando FIFO
              for (const claveProducto of productosConMismoNombre) {
                if (kilosRestantes <= 0) break;
                
                const producto = existencias[salida.proveedor][claveProducto];
                if (producto.kilos > 0) {
                  const kilosARestar = Math.min(kilosRestantes, producto.kilos);
                  producto.kilos -= kilosARestar;
                  kilosRestantes -= kilosARestar;
                }
              }
            });
          }
        });

        // Obtener precios actuales del historial para productos sin precio
        await this.actualizarPreciosDelHistorial(existencias);

        // Convertir a formato para mostrar y filtrar productos con kilos <= 0
        // Los lotes se calculan por cuarto (para que las salidas descuenten del cuarto correcto),
        // pero se muestra un renglón por medida (mismo nombre), con desglose por cuarto.
        const existenciasFiltradas = {};
        Object.keys(existencias).forEach(proveedor => {
          const productos = agruparLotesPorMedida(
            Object.values(existencias[proveedor]).filter(producto => this.tieneKilosVisibles(producto.kilos))
          );
          if (productos.length > 0) {
            existenciasFiltradas[proveedor] = productos;
          }
        });

        this.existenciasPorProveedor = existenciasFiltradas;
      } catch (error) {
        console.error("Error al cargar existencias de crudos: ", error);
        this.errorExistencias = 'No se pudieron cargar las existencias. Revisa tu conexión e intenta de nuevo.';
        this.existenciasPorProveedor = {};
      } finally {
        this.isLoadingExistencias = false;
      }
    },

    async actualizarPreciosDelHistorial(existencias) {
      try {
        const historialSnapshot = await getDocs(collection(db, 'historialPreciosCrudos'));
        const historialPorProducto = {};

        // Agrupar historial por proveedor y producto
        historialSnapshot.docs.forEach(doc => {
          const historial = doc.data();
          const clave = `${historial.proveedor}_${historial.medida}`;
          
          if (!historialPorProducto[clave]) {
            historialPorProducto[clave] = [];
          }
          
          historialPorProducto[clave].push({
            precio: historial.precio,
            fecha: historial.fecha instanceof Date ? historial.fecha : (historial.fecha && typeof historial.fecha.toDate === 'function' ? historial.fecha.toDate() : new Date(historial.fecha || 0))
          });
        });

        // Ordenar por fecha y obtener el precio más reciente
        Object.keys(historialPorProducto).forEach(clave => {
          historialPorProducto[clave].sort((a, b) => b.fecha - a.fecha);
        });

        // Actualizar precios de productos sin precio usando el historial
        Object.keys(existencias).forEach(proveedor => {
          Object.keys(existencias[proveedor]).forEach(claveProducto => {
            const producto = existencias[proveedor][claveProducto];
            
            if (producto.ultimoPrecio === 0) {
              const claveHistorial = `${proveedor}_${producto.producto}`;
              
              if (historialPorProducto[claveHistorial] && historialPorProducto[claveHistorial].length > 0) {
                producto.ultimoPrecio = historialPorProducto[claveHistorial][0].precio;
              }
            }
          });
        });

      } catch (error) {
        console.error("Error al actualizar precios del historial: ", error);
      }
    },

    formatDateTime: formatearFechaHora,

    formatearPrecio,

    formatearValor(valor) {
      return valor ? valor.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) : '0';
    },

    tieneKilosVisibles(kilos) {
      return Math.round(Number(kilos) || 0) > 0;
    },

    calcularTotalProveedor(productos) {
      return productos.reduce((total, producto) => total + producto.kilos, 0);
    },

    calcularTotalValorProveedor(productos) {
      return productos.reduce((total, producto) => total + producto.valor, 0);
    },

    esDeOtilio(proveedor, producto) {
      return esCrudoDeOtilio(producto.nombre);
    },

    tieneCuartos(productos) {
      return productos.some(producto => this.tieneKilosVisibles(producto.kilos) &&
        (producto.cuartos || [producto]).some(c => this.normalizeCuarto(c.cuarto) !== 's/c'));
    },

    tienePreciosValidos(productos) {
      // In the existing inventory model, a price of zero represents no price.
      return productos.some(producto => this.tieneKilosVisibles(producto.kilos) && (producto.ultimoPrecio > 0 || producto.valor > 0));
    },

    editRegistro(id) {
      this.modalSalida = { abierto: true, registroId: id };
      useUIStore().openModal('salida-crudo');
    },

    irASalidaDeHoy() {
      const hoy = moment().startOf('day');
      const registroHoy = this.registros.find(registro => moment(registro.fecha).isSame(hoy, 'day'));
      if (this.soloInventario) {
        this.$router.push(registroHoy ? `/existencias-crudos/${registroHoy.id}` : '/existencias-crudos/new');
        return;
      }
      this.modalSalida = { abierto: true, registroId: registroHoy ? registroHoy.id : null };
      useUIStore().openModal('salida-crudo');
    },

    cerrarModalSalida() {
      this.modalSalida = { abierto: false, registroId: null };
      useUIStore().closeModal();
    },

    async onSalidaGuardada() {
      this.cerrarModalSalida();
      await Promise.all([
        this.loadRegistros(),
        this.loadExistencias()
      ]);
    },

    async deleteRegistro(id) {
      // Obtener los datos del registro (estado local o Firestore) para el respaldo y el detalle
      let datosRegistro = this.registros.find(registro => registro.id === id) || null;
      if (!datosRegistro) {
        try {
          const docSnap = await getDoc(doc(db, 'existenciasCrudos', id));
          datosRegistro = docSnap.exists() ? { id, ...docSnap.data() } : null;
        } catch (error) {
          console.error("Error al obtener el registro de crudos antes de borrar: ", error);
        }
      }

      const numEntradas = Array.isArray(datosRegistro?.entradas) ? datosRegistro.entradas.length : 0;
      const numSalidas = Array.isArray(datosRegistro?.salidas) ? datosRegistro.salidas.length : 0;
      const detalle = datosRegistro
        ? `El registro del ${this.formatDate(datosRegistro.fecha)} contiene ${numEntradas} entrada(s) y ${numSalidas} salida(s).\n\n`
        : '';

      if (confirm(`${detalle}¿Estás seguro de que quieres borrar este registro de crudos?`)) {
        try {
          await PapeleraService.borrarConRespaldo(
            'existenciasCrudos',
            id,
            datosRegistro,
            'Borrado manual de registro de existencias de crudos'
          );
          this.registros = this.registros.filter(registro => registro.id !== id);
          await this.loadExistencias(); // Recargar existencias después de borrar
          alert('Registro de crudos borrado con éxito');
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

    showGestionarModal() {
      this.showGestionModal = true;
    },

    closeGestionarModal() {
      this.showGestionModal = false;
    },

    abrirModalEntradasProveedor() {
      this.showEntradasProveedorModal = true;
    },

    cerrarModalEntradasProveedor() {
      this.showEntradasProveedorModal = false;
    },

    async loadProveedoresRegistrados() {
      try {
        const querySnapshot = await getDocs(collection(db, 'proveedoresCrudos'));
        this.proveedoresRegistradosCrudos = querySnapshot.docs
          .map(docItem => docItem.data()?.nombre)
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b));
      } catch (error) {
        console.error('Error al cargar proveedores de crudos:', error);
        this.proveedoresRegistradosCrudos = [];
      }
    },

    escaparTextoReporte(valor) {
      return String(valor).replace(/[&<>"']/g, caracter => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[caracter]));
    },
    imprimirReporte() {
      const fechaActual = new Date().toLocaleDateString('es-ES', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      const estilos = `
        <style>
          @page { 
            size: A4 landscape; 
            margin: 0.5cm 0.5cm;
            @bottom-right {
              content: "Página " counter(page) " de " counter(pages);
              font-size: 11pt;
            }
          }
          body {
            font-family: Arial, sans-serif;
            font-size: 16pt;
            line-height: 1.2;
            color: #333;
            margin: 0;
            padding: 0;
          }
          .header {
            margin-bottom: 15px;
            padding-bottom: 8px;
            text-align: center;
          }
          h1 {
            color: #3760b0;
            font-size: 26pt;
            margin: 0;
            padding: 0;
          }
          .fecha-reporte {
            font-size: 18pt;
            color: #666;
            margin-top: 5px;
          }
          .existencias-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 12px;
            margin-top: 15px;
          }
          .proveedor-card {
            background-color: white;
            border: 2px solid #3760b0;
            border-radius: 8px;
            padding: 12px;
            break-inside: avoid;
            page-break-inside: avoid;
          }
          .proveedor-card h2 {
            color: #3760b0;
            font-size: 20pt;
            margin: 0 0 8px 0;
            padding-bottom: 6px;
            border-bottom: 2px solid #3760b0;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 8px;
          }
          th {
            background-color: #3760b0;
            color: white;
            text-align: left;
            padding: 6px;
            font-size: 14pt;
            border: 1px solid #3760b0;
          }
          td {
            padding: 5px 6px;
            font-size: 14pt;
            border: 1px solid #ddd;
          }
          tr:nth-child(even) {
            background-color: #f8f9fa;
          }
          tr.fila-otilio td {
            background-color: ${CLIENTE_COLORS.OTILIO};
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .kilos-cell, .taras-cell, .precio-cell, .valor-cell {
            text-align: right;
            font-weight: bold;
          }
          .taras-cell {
            color: #3760b0;
          }
          .precio-cell {
            color: #2c3e50;
          }
          .valor-cell {
            color: #27ae60;
          }
          .total-proveedor {
            text-align: right;
            font-size: 14pt;
            color: #3760b0;
            font-weight: bold;
            margin-top: 8px;
          }
          .total-general {
            margin-top: 20px;
            text-align: center;
            background-color: #f0f4f8;
            padding: 15px;
            border-radius: 8px;
            border: 2px solid #3760b0;
          }
          .total-general h2 {
            color: #3760b0;
            font-size: 22pt;
            margin: 0;
          }
          @media print {
            .existencias-grid {
              display: grid;
              grid-template-columns: repeat(4, 1fr);
            }
            .proveedor-card {
              break-inside: avoid;
              page-break-inside: avoid;
            }
            .total-general {
              break-before: avoid;
              page-break-before: avoid;
            }
          }
        </style>
      `;

      let contenidoHTML = `
        ${estilos}
        <div class="header">
          <h1>Reporte de Existencias de Crudos</h1>
          <div class="fecha-reporte">Fecha: ${fechaActual}</div>
        </div>
        <div class="existencias-grid">
      `;

      Object.keys(this.existenciasPorProveedor).forEach(proveedor => {
        const productos = this.existenciasPorProveedor[proveedor];
        const mostrarPrecios = this.tienePreciosValidos(productos);
        
        contenidoHTML += `
          <div class="proveedor-card">
            <h2>${proveedor}</h2>
            <table>
              <thead>
                <tr>
                  <th>Medida</th>
                  <th>Kilos</th>
                  <th>Taras</th>
                  <th>Precio/kg</th>
                  ${mostrarPrecios ? '<th>Valor</th>' : ''}
                </tr>
              </thead>
              <tbody>
        `;
        
        productos.forEach(producto => {
          contenidoHTML += `
            <tr${this.esDeOtilio(proveedor, producto) ? ' class="fila-otilio"' : ''}>
              <td>${this.escaparTextoReporte(producto.nombre)}</td>
              <td class="kilos-cell">${this.formatNumber(producto.kilos)}</td>
              <td class="taras-cell">${(producto.kilos / 19).toFixed(1)}</td>
              <td class="precio-cell">${producto.ultimoPrecio > 0 ? `$${this.formatearPrecio(producto.ultimoPrecio)}` : '—'}</td>
              ${mostrarPrecios ? `<td class="valor-cell">$${this.formatearValor(producto.valor)}</td>` : ''}
            </tr>
          `;
        });

        contenidoHTML += `
              </tbody>
            </table>
            <div class="total-proveedor">
              <div>Total ${proveedor}: ${this.formatNumber(this.calcularTotalProveedor(productos))} kg</div>
              ${mostrarPrecios ? `<div>Valor Total: $${this.formatearValor(this.calcularTotalValorProveedor(productos))}</div>` : ''}
            </div>
          </div>
        `;
      });

      const mostrarValorTotal = Object.values(this.existenciasPorProveedor).some(productos => 
        this.tienePreciosValidos(productos)
      );

      contenidoHTML += `
        </div>
        <div class="total-general">
          <h2>Total General: ${this.formatNumber(this.totalGeneral)} kg</h2>
          ${mostrarValorTotal ? `<h2>Valor Total General: $${this.formatearValor(this.valorTotalGeneral)}</h2>` : ''}
        </div>
      `;

      const ventanaImpresion = window.open('', '_blank');
      ventanaImpresion.document.write(contenidoHTML);
      ventanaImpresion.document.close();
      
      setTimeout(() => {
        ventanaImpresion.print();
        ventanaImpresion.close();
      }, 250);
    },

    async onProveedoresActualizados() {
      // Recargar existencias cuando se actualicen los proveedores
      await Promise.all([
        this.loadExistencias(),
        this.loadProveedoresRegistrados()
      ]);
    }
  },

  async mounted() {
    await Promise.all([
      this.loadRegistros(),
      this.loadExistencias(),
      this.loadProveedoresRegistrados()
    ]);
  },

  beforeDestroy() {
    // Evitar que el navbar quede oculto si se navega fuera con el modal abierto
    useUIStore().closeModal();
  }
};
</script>

<style scoped>

.existencias-grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(min(100%,590px),1fr)); align-items: start; margin-bottom: 16px; }
.filters-cuarto { margin: 0 0 16px; color: var(--rp-suave); }
.filters-cuarto select { padding: 9px; border-radius: 6px; color: var(--rp-texto); background: var(--rp-tinta); border: 1px solid var(--rp-linea); min-height: 44px; max-width: 100%; }
.proveedor-card, .registro-item, .total-general { background: var(--rp-panel); border: 1px solid var(--rp-borde); border-radius: 10px; padding: 16px; box-shadow: var(--rp-sombra); }
.proveedor-card { min-width: 0; container-type: inline-size; overflow-wrap: anywhere; border-top: 3px solid var(--rp-lila); }
.proveedor-card h3 { margin: 0 0 10px; font-size: 1.2rem; font-weight: 800; }
.productos-table { width: 100%; border-collapse: collapse; font-size: .9rem; }
.productos-table th, .productos-table td { padding: 8px 6px; border-bottom: 1px solid var(--rp-borde); }
.productos-table th { font-size: .84rem; background: #0f1833; color: var(--rp-suave); }
.cuarto-button, .medida-button { font: inherit; color: var(--rp-texto); background: transparent; border: none; border-bottom: 1px dashed currentColor; text-align: left; padding: 4px; min-height: 34px; }
.medida-button { color: var(--rp-menta); font-weight: bold; }
.cuarto-button:hover, .medida-button:hover { background: var(--rp-control); }
.productos-table tr.fila-otilio td { background: #45351b; color: #ffe78f; }
.kilos-cell, .taras-cell, .precio-cell, .valor-cell { text-align: right; }
.kilos-cell { font-weight: 800; color: var(--rp-menta); }
.total-proveedor, .total-general { display: flex; flex-wrap: wrap; gap: 10px; justify-content: space-between; align-items: center; }
.total-proveedor { margin-top: 12px; color: var(--rp-suave); font-size: .93rem; }
.total-general { background: #123338; border-color: #377f77; }
.total-general h3 { color: var(--rp-menta); margin: 0; font-size: 1.15rem; font-weight: 800; }
.loading, .no-records, .no-existencias { text-align: center; padding: 24px 10px; color: var(--rp-suave); }
.registros-list ul { padding: 0; display: grid; list-style: none; grid-template-columns: repeat(auto-fit, minmax(min(100%,355px),1fr)); gap: 12px; }
.registro-item, .registro-summary, .pagination { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.registro-content { flex: 1; cursor: pointer; }
.registro-date { font-size: 1rem; font-weight: 750; }
.registro-summary { margin-top: 6px; font-size: .87rem; color: var(--rp-suave); gap: 5px 12px; }
.registro-value { font-weight: 750; color: var(--rp-menta); }
.registro-entry:last-child .registro-value { color: var(--rp-lila); }
.pagination { justify-content: center; }
.pagination button { border-radius: 6px; border: 1px solid var(--rp-linea); color: white; background: var(--rp-control); padding: 8px 15px; min-height: 44px; }
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.modal-content {
  background-color: white;
  border-radius: 8px;
  padding: 0;
  max-width: 600px;
  width: 90%;
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  border-bottom: 1px solid #eee;
}

.modal-header h3 {
  margin: 0;
}

.close-button {
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
  color: #666;
  padding: 0;
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.close-button:hover {
  color: #000;
}

.modal-body {
  padding: 20px;
}

.modal-cambio-cuarto select {
  width: 100%;
  margin-top: 8px;
}

.modal-historial-producto {
  max-width: 900px;
}

.historial-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 12px;
}

.historial-table th,
.historial-table td {
  border: 1px solid #ddd;
  padding: 8px;
  text-align: left;
}

.historial-table th {
  background-color: #3760b0;
  color: #fff;
}

.movimiento-entrada {
  color: #2e7d32;
  font-weight: 700;
}

.movimiento-salida {
  color: #c62828;
  font-weight: 700;
}

.modal-helper {
  margin-top: 12px;
  color: #555;
  font-size: 14px;
}

.modal-error {
  color: #d32f2f;
  margin-top: 8px;
  font-weight: bold;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 16px 20px 20px 20px;
}

.secondary-button {
  background-color: #f0f4f8;
  color: #3760b0;
  border: 1px solid #3760b0;
  padding: 10px 16px;
  border-radius: 6px;
  cursor: pointer;
}

.secondary-button:disabled,
.action-button:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

@media (max-width: 768px) {
  .proveedor-card { padding: 12px; }
  .productos-table { font-size: .85rem; }
  .modal-body { overflow-x: auto; }
  .registro-item { padding: 12px; }
  .registro-item .rp-boton { font-size: .85rem; padding-inline: 9px; }
}
/* Container queries keep compact tables readable on narrow desktop panes. */
/* Each provider responds to its own available width, including narrow desktop panes. */
@container (max-width: 480px) {
  .productos-table, .productos-table tbody { display: block; }
  .productos-table thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .productos-table tr { display: block; border: 1px solid var(--rp-borde); border-radius: 8px; margin-bottom: 12px; padding: 8px; }
  .productos-table td { display: grid; grid-template-columns: minmax(64px, 0.65fr) minmax(0, 1fr); align-items: center; gap: 8px; border: 0; padding: 6px 4px; text-align: right; }
  .productos-table td::before { content: attr(data-label); text-align: left; font-size: 13px; font-weight: 600; color: var(--rp-suave); }
  .productos-table .medida-cell { display: block; border-bottom: 1px solid var(--rp-borde); padding-bottom: 8px; margin-bottom: 4px; text-align: left; }
  .productos-table .medida-cell::before { display: none; }
  .medida-button, .cuarto-button { min-height: 44px; overflow-wrap: anywhere; max-width: 100%; }
  .medida-button { font-size: 16px; }
  .cuarto-button { justify-self: end; }
}
.asignar-cuarto { display: block; font-size: 12px; color: var(--rp-menta); text-decoration: underline; }
.medida-button:focus-visible, .cuarto-button:focus-visible { outline: 2px solid var(--rp-menta); outline-offset: 3px; }

.crudos-tarjetas-movil { display: none; }
@media screen and (max-width: 768px) {
  .proveedor-card > .productos-table { display: none; }
  .crudos-tarjetas-movil { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 12px 0; }
  .crudo-tarjeta { min-width: 0; display: flex; flex-direction: column; align-items: stretch; gap: 8px; text-align: left; padding: 12px; border: 1px solid var(--rp-borde); border-radius: 7px; background: var(--rp-fondo); color: var(--rp-texto); cursor: pointer; overflow-wrap: anywhere; font-family: inherit; box-shadow: 0 2px 6px #17376a0a; }
  .crudo-tarjeta-cuarto { align-self: flex-start; max-width: 100%; padding: 3px 7px; border-radius: 8px; background: var(--rp-control); color: var(--rp-suave); font-size: 12px; line-height: 1.4; }
  .crudo-tarjeta-nombre { font-size: 15px; font-weight: 700; line-height: 1.3; }
  .crudo-tarjeta-kilos { color: var(--rp-menta); font-size: 19px; line-height: 1.25; font-weight: 700; }
  .crudo-tarjeta-kilos small { font-size: 12px; }
  .crudo-tarjeta.crudo-otilio { background: #45351b; border-color: #e0c000; }
  .crudo-tarjeta-detalle { margin-top: auto; padding-top: 9px; border-top: 1px solid var(--rp-borde); display: flex; justify-content: space-between; gap: 4px; font-size: 12px; font-weight: 600; color: var(--rp-suave); }
  .crudo-tarjeta:hover { border-color: var(--rp-suave); background: var(--rp-alto); }
  .crudo-tarjeta:focus-visible { outline: 3px solid #e9a526; outline-offset: 2px; }
}
@media screen and (max-width: 360px) {

  .proveedor-card { padding: 8px; }
  .crudos-tarjetas-movil { gap: 8px; }
  .crudo-tarjeta { padding: 10px; }
  .crudo-tarjeta-kilos { font-size: 17px; }
}
@media print { .crudos-tarjetas-movil { display: none !important; } }
</style> 
