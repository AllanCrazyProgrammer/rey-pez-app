<template>
  <div v-color-cliente="'ozuna'" class="rp-cuenta ozuna-cuentas-menu-container">
    <h1>Menú de Cuentas Ozuna</h1>
    
    <div class="actions-container">
      <router-link to="/cuentas-mexico" class="action-button back-btn">
        Cuentas México
      </router-link>
      <router-link to="/cuentas-ozuna/nueva" class="action-button new-cuenta-btn">
        Nueva Cuenta
      </router-link>
      <StashModalV2 cliente="ozuna" />
      <button
        v-if="cuentasPendientesCount > 0"
        class="action-button bulk-create-btn"
        type="button"
        :disabled="creandoTodas"
        @click="abrirPanelPendientes"
      >
        {{ creandoTodas
          ? `Creando ${bulkProgress.actual} de ${bulkProgress.total}...`
          : `Crear pendientes... (${cuentasPendientesCount})` }}
      </button>
    </div>

    <div v-if="bulkResultado" class="bulk-result" :class="{ 'bulk-result-error': bulkResultado.errores > 0 }">
      Listo: {{ bulkResultado.creadas }} creadas, {{ bulkResultado.errores }} con error de {{ bulkResultado.total }} totales.
    </div>

    <div v-if="mostrarPanelPendientes" class="bulk-modal-overlay" @click.self="cerrarPanelPendientes">
      <div class="bulk-modal">
        <h2>Cuentas pendientes</h2>
        <p class="bulk-modal-info">
          Selecciona el rango de fechas y las notas que deseas crear. Se procesarán una por una sin abrir pestañas.
        </p>

        <div class="bulk-modal-filtros">
          <label>
            Desde
            <input type="date" v-model="bulkFechaDesde" />
          </label>
          <label>
            Hasta
            <input type="date" v-model="bulkFechaHasta" />
          </label>
          <button type="button" class="bulk-link-btn" @click="limpiarRangoFechas">Limpiar rango</button>
        </div>

        <div class="bulk-modal-acciones-rapidas">
          <button type="button" class="bulk-link-btn" @click="seleccionarTodasPendientes">Seleccionar todas</button>
          <button type="button" class="bulk-link-btn" @click="deseleccionarTodasPendientes">Quitar selección</button>
          <span class="bulk-modal-conteo">
            {{ pendientesSeleccionadasCount }} de {{ pendientesFiltradas.length }} seleccionadas
          </span>
        </div>

        <ul v-if="pendientesFiltradas.length > 0" class="bulk-modal-lista">
          <li v-for="fecha in pendientesFiltradas" :key="fecha" class="bulk-modal-item">
            <label>
              <input
                type="checkbox"
                :value="fecha"
                :checked="bulkSeleccionadas.includes(fecha)"
                @change="togglePendiente(fecha)"
              />
              {{ formatDate(fecha) }}
            </label>
          </li>
        </ul>
        <p v-else class="bulk-modal-vacio">No hay cuentas pendientes en el rango seleccionado.</p>

        <div class="bulk-modal-footer">
          <button type="button" class="bulk-cancel-btn" @click="cerrarPanelPendientes">Cancelar</button>
          <button
            type="button"
            class="action-button bulk-create-btn"
            :disabled="bulkSeleccionadas.length === 0 || creandoTodas"
            @click="confirmarCrearSeleccionadas"
          >
            {{ creandoTodas
              ? `Creando ${bulkProgress.actual} de ${bulkProgress.total}...`
              : `Crear ${bulkSeleccionadas.length} seleccionada(s)` }}
          </button>
        </div>
      </div>
    </div>

    <div class="cuentas-list">
      <h2>Registros de Cuentas</h2>
      <div v-if="!isLoading && fechaMarcaCuadre" class="cuadre-banner">
        <span class="cuadre-banner-texto">
          <strong>✓ Cuadrado con apuntes hasta el {{ formatDate(fechaMarcaCuadre) }}</strong>
          <span v-if="diasPorCuadrar > 0" class="cuadre-banner-pendientes">
            {{ diasPorCuadrar }} {{ diasPorCuadrar === 1 ? 'día después' : 'días después' }} por cuadrar
          </span>
        </span>
        <button
          v-if="paginaMarca"
          type="button"
          class="cuadre-banner-ir"
          @click="irAMarcaCuadre"
        >
          Ir al día
        </button>
      </div>
      <p v-else-if="!isLoading && cuentas.length > 0 && marcaCuadreCargada" class="cuadre-ayuda">
        Usa "Cuadré aquí" en el último día que cuadraste con los apuntes.
      </p>
      <div v-if="isLoading" class="loading" role="status">Cargando registros...</div>
      <div v-else-if="cuentas.length === 0" class="no-records">
        No hay registros de cuentas.
      </div>
      <ul v-else>
        <li
          v-for="cuenta in cuentasPaginadas"
          :key="cuenta.id"
          class="cuenta-item"
          :class="{ 'cuenta-sin-nota': cuenta.missingNota, 'cuenta-marcada': esMarcada(cuenta) }"
        >
          <div class="cuenta-content">
            <div class="cuenta-encabezado">
              <span class="cuenta-date">{{ formatDate(cuenta.fecha) }}</span>
              <span v-if="esMarcada(cuenta)" class="cuadre-insignia">✓ Cuadrado con apuntes</span>
            </div>
            <p class="cuenta-summary">
              <span v-if="!cuenta.missingNota">Saldo Hoy: ${{ formatNumber(cuenta.saldoHoy) }}</span>
              <span v-else class="texto-sin-nota">Sin nota registrada</span>
              <span v-if="!cuenta.missingNota">Total Acumulado: ${{ formatNumber(cuenta.totalNota) }}</span>
              <span
                v-if="!cuenta.missingNota && cuenta.totalAbonos > 0 && cuenta.abonosConFecha.length <= 1"
                class="abono-indicator"
              >
                {{ textoAbonoUnico(cuenta) }}: ${{ formatNumber(cuenta.totalAbonos) }}
              </span>
              <span v-if="!cuenta.missingNota && cuenta.totalCobros > 0" class="cobro-indicator">
                Cobro: ${{ formatNumber(cuenta.totalCobros) }}
              </span>
            </p>
            <ul
              v-if="!cuenta.missingNota && cuenta.abonosConFecha.length > 1"
              class="abonos-lista"
            >
              <li v-for="abono in cuenta.abonosConFecha" :key="abono.indice">
                <span class="abono-fecha">{{ abono.fechaTexto || 'Sin fecha' }}</span>
                <span class="abono-monto">${{ formatNumber(abono.monto) }}</span>
              </li>
              <li class="abonos-lista-total">
                <span>Total abonos</span>
                <span>${{ formatNumber(cuenta.totalAbonos) }}</span>
              </li>
            </ul>
          </div>
          <div class="cuenta-actions">
            <button
              v-if="!cuenta.missingNota"
              type="button"
              class="abono-btn"
              @click="abrirModalAbono(cuenta)"
            >
              Abono
            </button>
            <button v-if="!cuenta.missingNota" @click="editarCuenta(cuenta.id)" class="edit-btn">Editar</button>  
            <button v-if="!cuenta.missingNota" @click="borrarCuenta(cuenta.id)" class="delete-btn">Borrar</button>
            <button
              v-if="!cuenta.missingNota"
              type="button"
              class="cuadre-btn"
              :class="{ 'cuadre-btn-activo': esMarcada(cuenta) }"
              :disabled="guardandoMarcaCuadre"
              :title="esMarcada(cuenta)
                ? 'Quitar la marca de cuadre con los apuntes'
                : 'Marcar que hasta este día cuadraste con los apuntes'"
              @click="alternarMarcaCuadre(cuenta)"
            >
              {{ esMarcada(cuenta) ? 'Quitar marca' : '✓ Cuadré aquí' }}
            </button>
            <button
              v-else
              class="nota-pendiente-hint"
              type="button"
              :disabled="creatingFecha === normalizarFechaValor(cuenta.fecha)"
              @click="crearNota(cuenta.fecha)"
            >
              {{ creatingFecha === normalizarFechaValor(cuenta.fecha) ? 'Creando...' : 'Crear nota' }}
            </button>
          </div>
        </li>
      </ul>
      <div v-if="totalPaginas > 1" class="pagination-controls">
        <button @click="paginaActual = 1" :disabled="paginaActual === 1" class="pagination-btn">&laquo;</button>
        <button @click="paginaActual--" :disabled="paginaActual === 1" class="pagination-btn">&lsaquo; Anterior</button>
        <span class="pagination-info">{{ paginaActual }} / {{ totalPaginas }}</span>
        <button @click="paginaActual++" :disabled="paginaActual === totalPaginas" class="pagination-btn">Siguiente &rsaquo;</button>
        <button @click="paginaActual = totalPaginas" :disabled="paginaActual === totalPaginas" class="pagination-btn">&raquo;</button>
      </div>
    </div>

    <div v-if="mostrarModalAbono" class="bulk-modal-overlay" @click.self="cerrarModalAbono">
      <div class="bulk-modal abono-modal">
        <h2>Agregar abono</h2>
        <p class="bulk-modal-info">
          {{ cuentaAbonoSeleccionada ? formatDate(cuentaAbonoSeleccionada.fecha) : '' }}
        </p>
        <label class="abono-field">
          Fecha del abono
          <input
            v-model="nuevoAbono.fecha"
            type="date"
            :max="fechaHoyAbono"
            :disabled="guardandoAbono"
          />
        </label>
        <label class="abono-field">
          Monto
          <input
            v-model.number="nuevoAbono.monto"
            type="number"
            min="0"
            step="0.01"
            placeholder="0.00"
            :disabled="guardandoAbono"
          />
        </label>
        <label class="abono-field">
          Descripción (opcional)
          <input
            v-model="nuevoAbono.descripcion"
            type="text"
            placeholder="Ej. Transferencia, efectivo..."
            :disabled="guardandoAbono"
          />
        </label>
        <div class="bulk-modal-footer">
          <button type="button" class="bulk-cancel-btn" :disabled="guardandoAbono" @click="cerrarModalAbono">
            Cancelar
          </button>
          <button
            type="button"
            class="action-button abono-save-btn"
            :disabled="guardandoAbono || !puedeGuardarAbono"
            @click="guardarAbonoEnCuenta"
          >
            {{ guardandoAbono ? 'Guardando...' : 'Guardar abono' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { db } from '@/firebase';
import { collection, getDocs, getDoc, setDoc, query, orderBy, doc, limit, runTransaction } from 'firebase/firestore';
import EmbarqueCuentasService from '@/services/EmbarqueCuentasService';
import PapeleraService from '@/services/PapeleraService';
import { formatNumber, formatearFecha as formatDate } from '@/utils/formatters';
import { normalizarFechaValor } from '@/utils/dateUtils';
import { sumarMontos } from '@/utils/dinero';
import {
  totalesAcumuladosPorCuenta,
  netoDiaCuentaOzuna,
  saldoAcumuladoAntesDeFecha,
  normalizarFechaOzuna as normalizarFechaSaldo
} from '@/utils/ozunaCuentasSaldo';
import { esAbonoAutomaticoOzuna } from '@/utils/ozunaCuentaNota';
import {
  DOC_CUADRE_APUNTES_OZUNA,
  fechaMarcaCuadre as leerFechaMarcaCuadre,
  esCuentaMarcada,
  datosAlternarMarca,
  paginaDeFechaMarcada,
  diasDespuesDeMarca
} from '@/utils/ozunaCuadreApuntes';
import { abonosConFechaOzuna, crearAbonoOzuna, fechaHoyAbonoOzuna } from '@/utils/ozunaAbonosFecha';
import StashModalV2 from '@/components/Pedidos/StashModalV2.vue';

export default {
  name: 'OzunaCuentasMenu',
  components: {
    StashModalV2
  },
  data() {
    return {
      cuentas: [],
      isLoading: true,
      creatingFecha: null,
      paginaActual: 1,
      creandoTodas: false,
      bulkProgress: { actual: 0, total: 0 },
      bulkResultado: null,
      mostrarPanelPendientes: false,
      bulkFechaDesde: '',
      bulkFechaHasta: '',
      bulkSeleccionadas: [],
      mostrarModalAbono: false,
      cuentaAbonoSeleccionada: null,
      nuevoAbono: { monto: null, descripcion: '', fecha: '' },
      fechaHoyAbono: fechaHoyAbonoOzuna(),
      guardandoAbono: false,
      fechaMarcaCuadre: null,
      marcaCuadreCargada: false,
      guardandoMarcaCuadre: false
    };
  },
  computed: {
    puedeGuardarAbono() {
      const monto = Number(this.nuevoAbono.monto);
      return Number.isFinite(monto) && monto > 0 && Boolean(this.nuevoAbono.fecha);
    },
    totalPaginas() {
      return Math.max(1, Math.ceil(this.cuentas.length / 10));
    },
    cuentasPaginadas() {
      const inicio = (this.paginaActual - 1) * 10;
      return this.cuentas.slice(inicio, inicio + 10);
    },
    cuentasPendientesCount() {
      return this.cuentas.filter(c => c.missingNota).length;
    },
    fechasPendientes() {
      return this.cuentas
        .filter(c => c.missingNota)
        .map(c => this.normalizarFechaValor(c.fecha))
        .filter(Boolean)
        .sort((a, b) => new Date(b) - new Date(a));
    },
    pendientesFiltradas() {
      const desde = this.bulkFechaDesde || null;
      const hasta = this.bulkFechaHasta || null;
      return this.fechasPendientes.filter(fecha => {
        if (desde && fecha < desde) return false;
        if (hasta && fecha > hasta) return false;
        return true;
      });
    },
    paginaMarca() {
      return paginaDeFechaMarcada(this.cuentas, this.fechaMarcaCuadre, 10);
    },
    diasPorCuadrar() {
      return diasDespuesDeMarca(this.cuentas, this.fechaMarcaCuadre);
    },
    pendientesSeleccionadasCount() {
      return this.bulkSeleccionadas.filter(f => this.pendientesFiltradas.includes(f)).length;
    }
  },
  methods: {
    formatNumber,
    formatDate,
    normalizarFechaValor,
    mapProductosConNombreAlternativo(productos = []) {
      return (productos || []).map(prod => {
        const nombreAlt = prod.nombreAlternativoPDF
          ?? prod.nombreAlternativo
          ?? prod.medidaMostrar
          ?? prod.displayMedida
          ?? null;
        const medidaFinal = (nombreAlt !== undefined && nombreAlt !== null)
          ? nombreAlt
          : prod.medida;
        return {
          ...prod,
          medida: medidaFinal,
          medidaOriginal: medidaFinal
        };
      });
    },
    async loadCuentas() {
      try {
        this.isLoading = true;
        const cuentasRef = collection(db, 'cuentasOzuna');
        const q = query(cuentasRef, orderBy('fecha', 'desc'));
        const querySnapshot = await getDocs(q);
        const cuentasParaSaldo = querySnapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          fecha: this.normalizarFechaValor(docSnap.data().fecha) || docSnap.data().fecha,
          data: docSnap.data()
        }));
        const totalesPorId = totalesAcumuladosPorCuenta(cuentasParaSaldo);

        const cuentasActualizadas = querySnapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          // Indicador "Abono": solo lo capturado a mano; los abonos que el embarque
          // calcula por taras vendidas siguen descontando del saldo, pero no se muestran aquí.
          const totalAbonos = sumarMontos(
            (data.abonos || []).filter(a => !esAbonoAutomaticoOzuna(a)).map(a => a.monto)
          );
          const totalCobros = sumarMontos((data.cobros || []).map(c => c.monto));
          const abonosConFecha = abonosConFechaOzuna(data.abonos);
          return {
            id: docSnap.id,
            fecha: this.normalizarFechaValor(data.fecha) || data.fecha,
            saldoHoy: data.totalGeneral || 0,
            totalNota: totalesPorId.get(docSnap.id) ?? netoDiaCuentaOzuna(data),
            totalAbonos: totalAbonos,
            abonosConFecha,
            totalCobros: totalCobros
          };
        });

        const fechasConNota = new Set(cuentasActualizadas.map(c => this.normalizarFechaValor(c.fecha)));
        const embarquesRef = collection(db, 'embarques');
        const embarquesSnapshot = await getDocs(query(embarquesRef, orderBy('fecha', 'desc'), limit(200)));

        const faltantes = [];
        embarquesSnapshot.forEach(docSnap => {
          const data = docSnap.data() || {};
          const fechaEmbarque = this.normalizarFechaValor(data.fecha);
          if (!fechaEmbarque || fechasConNota.has(fechaEmbarque)) return;

          const clientes = data.clientes || [];
          const productosRaiz = data.productos || [];

          const tieneOzuna = clientes.some(cliente => {
            const clienteId = (cliente.id ?? cliente.clienteId ?? '').toString();
            const nombreCliente = (cliente.nombre || '').toLowerCase();
            const esOzuna = clienteId === '4' || nombreCliente.includes('ozuna');
            const tieneProductos = Array.isArray(cliente.productos) && cliente.productos.some(p => p && (p.medida || (Array.isArray(p.kilos) && p.kilos.some(k => Number(k) > 0))));
            const tieneCrudos = Array.isArray(cliente.crudos) && cliente.crudos.length > 0;
            return esOzuna && (tieneProductos || tieneCrudos);
          }) || productosRaiz.some(producto => {
            const clienteId = (producto.clienteId ?? producto.cliente ?? '').toString();
            const tieneContenido = producto && (producto.medida || (Array.isArray(producto.kilos) && producto.kilos.some(k => Number(k) > 0)));
            return clienteId === '4' && tieneContenido;
          });

          if (tieneOzuna) {
            faltantes.push({
              id: `missing-${fechaEmbarque}`,
              fecha: fechaEmbarque,
              saldoHoy: 0,
              totalNota: 0,
              totalAbonos: 0,
              abonosConFecha: [],
              totalCobros: 0,
              missingNota: true
            });
          }
        });

        this.cuentas = [...cuentasActualizadas, ...faltantes].sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
        console.log("Cuentas cargadas:", this.cuentas);
      } catch (error) {
        console.error("Error al cargar cuentas: ", error);
        this.cuentas = [];
      } finally {
        this.isLoading = false;
      }
    },
    textoAbonoUnico(cuenta) {
      const abono = cuenta.abonosConFecha && cuenta.abonosConFecha[0];
      return abono && abono.fechaTexto ? `Abono ${abono.fechaTexto}` : 'Abono';
    },
    esMarcada(cuenta) {
      return esCuentaMarcada(cuenta, this.fechaMarcaCuadre);
    },
    async cargarMarcaCuadre() {
      try {
        const snap = await getDoc(doc(db, ...DOC_CUADRE_APUNTES_OZUNA));
        this.fechaMarcaCuadre = snap.exists() ? leerFechaMarcaCuadre(snap.data()) : null;
        this.marcaCuadreCargada = true;
      } catch (error) {
        console.error('Error al cargar la marca de cuadre:', error);
      }
    },
    // Solo escribe configuracion/ozunaCuadreApuntes: no toca la cuenta del día,
    // así que saldos, abonos y cobros quedan igual.
    async alternarMarcaCuadre(cuenta) {
      if (this.guardandoMarcaCuadre) return;
      const cambio = datosAlternarMarca(cuenta, this.fechaMarcaCuadre);
      if (!cambio) return;
      const fechaTexto = this.formatDate(cuenta.fecha);
      if (cambio.accion === 'quitar') {
        if (!confirm(`¿Quitar la marca de cuadre del ${fechaTexto}?`)) return;
      } else if (this.fechaMarcaCuadre && cambio.datos.fecha < this.fechaMarcaCuadre) {
        const anterior = this.formatDate(this.fechaMarcaCuadre);
        if (!confirm(`Ya estaba cuadrado hasta el ${anterior}. ¿Mover la marca atrás, al ${fechaTexto}?`)) return;
      }
      this.guardandoMarcaCuadre = true;
      try {
        await setDoc(doc(db, ...DOC_CUADRE_APUNTES_OZUNA), cambio.datos, { merge: true });
        this.fechaMarcaCuadre = cambio.datos.fecha;
      } catch (error) {
        console.error('Error al guardar la marca de cuadre:', error);
        alert('No se pudo guardar la marca. Intenta de nuevo.');
      } finally {
        this.guardandoMarcaCuadre = false;
      }
    },
    irAMarcaCuadre() {
      const pagina = this.paginaMarca;
      if (!pagina) return;
      this.paginaActual = pagina;
      this.$nextTick(() => {
        const tarjeta = this.$el && this.$el.querySelector('.cuenta-marcada');
        if (tarjeta && tarjeta.scrollIntoView) {
          tarjeta.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });
    },
    editarCuenta(id) {
      this.$router.push(`/cuentas-ozuna/${id}?edit=true`);
    },
    abrirModalAbono(cuenta) {
      this.cuentaAbonoSeleccionada = cuenta;
      this.fechaHoyAbono = fechaHoyAbonoOzuna();
      this.nuevoAbono = { monto: null, descripcion: '', fecha: this.fechaHoyAbono };
      this.mostrarModalAbono = true;
    },
    cerrarModalAbono() {
      if (this.guardandoAbono) return;
      this.mostrarModalAbono = false;
      this.cuentaAbonoSeleccionada = null;
      this.nuevoAbono = { monto: null, descripcion: '', fecha: '' };
    },
    async guardarAbonoEnCuenta() {
      if (!this.cuentaAbonoSeleccionada || !this.puedeGuardarAbono || this.guardandoAbono) return;

      this.guardandoAbono = true;
      try {
        const cuentaId = this.cuentaAbonoSeleccionada.id;
        const cuentaRef = doc(db, 'cuentasOzuna', cuentaId);
        const abonoNuevo = crearAbonoOzuna(this.nuevoAbono);

        // El resto de las cuentas se lee fuera de la transacción (solo se usa
        // para el saldo acumulado anterior); la lectura y escritura del array
        // de abonos de esta cuenta sí es atómica, para que dos dispositivos
        // no se pisen entre sí.
        const cuentasRefAll = collection(db, 'cuentasOzuna');
        const todasSnap = await getDocs(query(cuentasRefAll, orderBy('fecha', 'asc')));

        await runTransaction(db, async (transaction) => {
          const cuentaSnap = await transaction.get(cuentaRef);

          if (!cuentaSnap.exists()) {
            throw new Error('No se encontró la cuenta.');
          }

          const data = cuentaSnap.data();
          const abonos = [...(data.abonos || []), abonoNuevo];
          const dataActualizada = { ...data, abonos };
          const fechaNorm = normalizarFechaSaldo(data.fecha) || data.fecha;
          const cuentasCache = todasSnap.docs.map((snap) => ({
            id: snap.id,
            fecha: this.normalizarFechaValor(snap.data().fecha) || snap.data().fecha,
            data: snap.id === cuentaId ? dataActualizada : snap.data()
          }));
          const saldoAcumuladoAnterior = saldoAcumuladoAntesDeFecha(cuentasCache, fechaNorm);
          const totalSaldo = saldoAcumuladoAnterior + netoDiaCuentaOzuna(dataActualizada);

          transaction.update(cuentaRef, {
            abonos,
            saldoAcumuladoAnterior,
            totalSaldo,
            nuevoSaldoAcumulado: totalSaldo
          });
        });

        this.cerrarModalAbono();
        await this.loadCuentas();
        alert('Abono guardado correctamente.');
      } catch (error) {
        console.error('Error al guardar abono:', error);
        if (error && error.message === 'No se encontró la cuenta.') {
          alert('No se encontró la cuenta.');
        } else {
          alert('Error al guardar el abono. Intenta de nuevo.');
        }
      } finally {
        this.guardandoAbono = false;
      }
    },
    async crearNota(fecha, options = {}) {
      const { skipOpen = false, silent = false } = options;
      const fechaNormalizada = this.normalizarFechaValor(fecha) || new Date().toISOString().split('T')[0];
      if (this.creatingFecha === fechaNormalizada) return false;

      this.creatingFecha = fechaNormalizada;
      try {
        const embarquesRef = collection(db, 'embarques');
        const embarquesSnapshot = await getDocs(query(embarquesRef, orderBy('fecha', 'desc'), limit(300)));
        const embarqueDoc = embarquesSnapshot.docs.find(docSnap => {
          const data = docSnap.data() || {};
          return this.normalizarFechaValor(data.fecha) === fechaNormalizada;
        });

        if (!embarqueDoc) {
          if (!silent) alert('No se encontró un embarque para esta fecha. Crea la nota manualmente.');
          throw new Error('No se encontró un embarque para esta fecha');
        }

        const data = embarqueDoc.data() || {};
        const clientes = data.clientes || [];
        const clienteOzuna = clientes.find(cliente => {
          const clienteId = (cliente.id ?? cliente.clienteId ?? '').toString();
          const nombreCliente = (cliente.nombre || '').toLowerCase();
          const esOzuna = clienteId === '4' || nombreCliente.includes('ozuna');
          const tieneProductos = Array.isArray(cliente.productos) && cliente.productos.some(p => p && (p.medida || (Array.isArray(p.kilos) && p.kilos.some(k => Number(k) > 0))));
          const tieneCrudos = Array.isArray(cliente.crudos) && cliente.crudos.length > 0;
          return esOzuna && (tieneProductos || tieneCrudos);
        });

        const productosOzuna = this.mapProductosConNombreAlternativo(clienteOzuna?.productos || []);
        const crudosOzuna = clienteOzuna?.crudos || [];

        const tieneProductosConDatos = productosOzuna.some(producto => {
          const sumaKilos = Array.isArray(producto?.kilos)
            ? producto.kilos.reduce((sum, kilo) => sum + (Number(kilo) || 0), 0)
            : (Number(producto?.kilos) || 0);
          return Boolean((producto?.medida && String(producto.medida).trim()) || sumaKilos > 0);
        });

        const tieneCrudosConDatos = crudosOzuna.some(crudo => {
          const items = Array.isArray(crudo?.items) ? crudo.items : [];
          return items.length > 0;
        });

        if (!tieneProductosConDatos && !tieneCrudosConDatos) {
          if (!silent) alert('No se detectaron productos o crudos de Ozuna para esta fecha. Verifica el embarque antes de crear la nota.');
          throw new Error('No se detectaron productos o crudos de Ozuna');
        }

        const clienteCrudosTotales = data.clienteCrudos || data.clientesCrudos || {};
        const embarqueCliente = {
          ...data,
          fecha: fechaNormalizada,
          productos: productosOzuna,
          clienteCrudos: { '4': crudosOzuna },
          productosTotales: data.productos || [],
          clienteCrudosTotales: Object.keys(clienteCrudosTotales).length ? clienteCrudosTotales : { '4': crudosOzuna },
          costosPorMedida: data.costosPorMedida || {},
          aplicarCostoExtra: data.aplicarCostoExtra || {},
          costoExtra: data.costoExtra
        };

        const routerArg = skipOpen ? null : this.$router;
        await EmbarqueCuentasService.crearCuentaOzuna(embarqueCliente, routerArg);
        return true;
      } catch (error) {
        console.error('Error al crear la nota desde embarque:', error);
        if (!silent) alert(`No se pudo crear la nota desde el embarque: ${error.message || error}`);
        if (silent) throw error;
        return false;
      } finally {
        this.creatingFecha = null;
      }
    },
    abrirPanelPendientes() {
      const fechas = this.fechasPendientes;
      if (fechas.length === 0) return;
      this.bulkFechaDesde = fechas[fechas.length - 1] || '';
      this.bulkFechaHasta = fechas[0] || '';
      this.bulkSeleccionadas = [...fechas];
      this.bulkResultado = null;
      this.mostrarPanelPendientes = true;
    },
    cerrarPanelPendientes() {
      if (this.creandoTodas) return;
      this.mostrarPanelPendientes = false;
    },
    limpiarRangoFechas() {
      this.bulkFechaDesde = '';
      this.bulkFechaHasta = '';
    },
    togglePendiente(fecha) {
      const idx = this.bulkSeleccionadas.indexOf(fecha);
      if (idx >= 0) {
        this.bulkSeleccionadas.splice(idx, 1);
      } else {
        this.bulkSeleccionadas.push(fecha);
      }
    },
    seleccionarTodasPendientes() {
      const visibles = this.pendientesFiltradas;
      const conjunto = new Set(this.bulkSeleccionadas);
      visibles.forEach(f => conjunto.add(f));
      this.bulkSeleccionadas = Array.from(conjunto);
    },
    deseleccionarTodasPendientes() {
      const visibles = new Set(this.pendientesFiltradas);
      this.bulkSeleccionadas = this.bulkSeleccionadas.filter(f => !visibles.has(f));
    },
    async confirmarCrearSeleccionadas() {
      const seleccion = this.bulkSeleccionadas.filter(f => this.pendientesFiltradas.includes(f));
      if (seleccion.length === 0) return;
      const confirmacion = confirm(
        `Se crearán ${seleccion.length} nota(s) pendiente(s) una por una sin abrirlas. ¿Continuar?`
      );
      if (!confirmacion) return;
      await this.crearNotasEnLote(seleccion);
      this.mostrarPanelPendientes = false;
    },
    async crearNotasEnLote(fechas) {
      if (!fechas || fechas.length === 0) return;
      this.creandoTodas = true;
      this.bulkResultado = null;
      this.bulkProgress = { actual: 0, total: fechas.length };

      let creadas = 0;
      let errores = 0;

      for (let i = 0; i < fechas.length; i++) {
        this.bulkProgress = { actual: i + 1, total: fechas.length };
        try {
          await this.crearNota(fechas[i], { skipOpen: true, silent: true });
          creadas++;
        } catch (error) {
          errores++;
          console.error(`Error creando nota para fecha ${fechas[i]}:`, error);
        }
      }

      this.bulkResultado = { creadas, errores, total: fechas.length };
      this.creandoTodas = false;

      await this.loadCuentas();
    },
    async borrarCuenta(id) {
      const cuenta = this.cuentas.find(c => c.id === id);
      const detalleCuenta = cuenta
        ? `la cuenta del ${this.formatDate(cuenta.fecha)} (Saldo Hoy: $${this.formatNumber(cuenta.saldoHoy)}, Total Acumulado: $${this.formatNumber(cuenta.totalNota)})`
        : 'este registro de cuenta';
      if (confirm(`¿Estás seguro de que quieres borrar ${detalleCuenta}?`)) {
        try {
          await PapeleraService.borrarConRespaldo('cuentasOzuna', id, null, 'Borrado manual desde menú de cuentas Ozuna');
          this.cuentas = this.cuentas.filter(cuenta => cuenta.id !== id);
          alert('Registro de cuenta borrado con éxito');
          this.loadCuentas();
        } catch (error) {
          console.error('Error al borrar con respaldo:', error);
          alert('No se pudo completar el borrado. El registro NO fue borrado.');
        }
      }
    }
  },
  mounted() {
    this.loadCuentas();
    this.cargarMarcaCuadre();
  }
};
</script>

<style scoped>
.ozuna-cuentas-menu-container {
  max-width: 800px;
  width: 95%;
  margin: 0 auto;
  padding: 20px;
  min-height: calc(100vh - 160px);
  display: flex;
  flex-direction: column;
}

h1, h2 {
  color: #07711e;
  text-align: center;
}

.actions-container {
  display: flex;
  justify-content: space-between;
  margin-bottom: 20px;
}

.action-button {
  background-color: #07711e;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 4px;
  cursor: pointer;
  text-decoration: none;
  display: inline-block;
  font-size: 16px;
  transition: background-color 0.3s ease;
}

.action-button:hover {
  background-color: #065d18;
}

.back-btn {
  background-color: #6c757d;
}

.back-btn:hover {
  background-color: #5a6268;
}

.bulk-create-btn {
  background-color: #1565c0;
  border: none;
  color: white;
  cursor: pointer;
  font-family: inherit;
  font-size: 16px;
}

.bulk-create-btn:hover:not(:disabled) {
  background-color: #0d47a1;
}

.bulk-create-btn:disabled {
  background-color: #90caf9;
  cursor: not-allowed;
}

.bulk-result {
  background: #e9f6ee;
  border: 1px solid #6bbf86;
  border-radius: 6px;
  padding: 10px 14px;
  margin-bottom: 15px;
  color: #07711e;
  font-weight: 600;
  text-align: center;
}

.bulk-result-error {
  background: #fdecea;
  border-color: #f5a39c;
  color: #b71c1c;
}

.bulk-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
}

.bulk-modal {
  background: white;
  border-radius: 10px;
  padding: 24px;
  width: 100%;
  max-width: 520px;
  max-height: 85vh;
  overflow-y: auto;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.bulk-modal h2 {
  margin: 0;
  color: #07711e;
  text-align: left;
}

.bulk-modal-info {
  margin: 0;
  color: #555;
  font-size: 14px;
}

.bulk-modal-filtros {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: flex-end;
}

.bulk-modal-filtros label {
  display: flex;
  flex-direction: column;
  font-size: 13px;
  color: #555;
  font-weight: 600;
  gap: 4px;
}

.bulk-modal-filtros input[type="date"] {
  padding: 6px 8px;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-size: 14px;
}

.bulk-modal-acciones-rapidas {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  font-size: 13px;
}

.bulk-link-btn {
  background: none;
  border: none;
  color: #1565c0;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  padding: 4px 6px;
  text-decoration: underline;
}

.bulk-link-btn:hover {
  color: #0d47a1;
}

.bulk-modal-conteo {
  margin-left: auto;
  color: #666;
  font-weight: 600;
}

.bulk-modal-lista {
  list-style: none;
  margin: 0;
  padding: 0;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  max-height: 280px;
  overflow-y: auto;
}

.bulk-modal-item {
  border-bottom: 1px solid #f0f0f0;
}

.bulk-modal-item:last-child {
  border-bottom: none;
}

.bulk-modal-item label {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  cursor: pointer;
  font-size: 14px;
}

.bulk-modal-item label:hover {
  background: #f7f7f7;
}

.bulk-modal-vacio {
  margin: 0;
  padding: 20px;
  text-align: center;
  color: #888;
  background: #fafafa;
  border-radius: 6px;
}

.bulk-modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 6px;
}

.bulk-cancel-btn {
  background: #eee;
  border: none;
  border-radius: 4px;
  padding: 10px 18px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  color: #444;
}

.bulk-cancel-btn:hover {
  background: #ddd;
}

@media (max-width: 600px) {
  .bulk-modal {
    padding: 18px;
  }
  .bulk-modal-filtros {
    flex-direction: column;
    align-items: stretch;
  }
  .bulk-modal-conteo {
    margin-left: 0;
    width: 100%;
  }
}

.cuentas-list {
  background-color: #f0f4f8;
  border-radius: 8px;
  padding: 20px;
  flex-grow: 1;
}

.loading, .no-records {
  text-align: center;
  color: #666;
  padding: 20px;
}

.cuenta-item {
  background-color: white;
  border-radius: 4px;
  margin-bottom: 15px;
  padding: 15px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
  transition: box-shadow 0.3s ease;
}

.cuenta-item.cuenta-sin-nota {
  background: #f2f2f2;
  border-left: 4px solid #bdbdbd;
}

.cuenta-item:hover {
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
}

.cuenta-content {
  margin-bottom: 10px;
}

.cuenta-date {
  color: #07711e;
  font-weight: bold;
  font-size: 1.1em;
  display: block;
  margin-bottom: 5px;
}

.cuenta-encabezado {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 10px;
  margin-bottom: 5px;
}

.cuenta-encabezado .cuenta-date {
  margin-bottom: 0;
}

.cuenta-item.cuenta-marcada {
  background: #f3faf5;
  border: 2px solid #07711e;
  border-left-width: 8px;
  box-shadow: 0 3px 10px rgba(7, 113, 30, 0.2);
}

.cuadre-insignia {
  background: #07711e;
  color: white;
  font-weight: 700;
  font-size: 0.85em;
  padding: 4px 10px;
  border-radius: 999px;
  white-space: nowrap;
}

.cuadre-btn {
  padding: 5px 10px;
  border: 1px solid #07711e;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9em;
  background: white;
  color: #07711e;
  font-weight: 600;
  transition: background-color 0.3s ease;
}

.cuadre-btn:hover:not(:disabled) {
  background: #e9f6ee;
}

.cuadre-btn.cuadre-btn-activo {
  background: #fff;
  border-color: #888;
  color: #555;
}

.cuadre-btn.cuadre-btn-activo:hover:not(:disabled) {
  background: #f2f2f2;
}

.cuadre-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.cuadre-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  background: #e9f6ee;
  border: 1px solid #6bbf86;
  border-left: 6px solid #07711e;
  border-radius: 6px;
  padding: 10px 14px;
  margin-bottom: 15px;
  color: #07711e;
}

.cuadre-banner-texto {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cuadre-banner-pendientes {
  color: #555;
  font-size: 0.9em;
}

.cuadre-banner-ir {
  background: #07711e;
  color: white;
  border: none;
  border-radius: 4px;
  padding: 8px 14px;
  font-weight: 600;
  cursor: pointer;
}

.cuadre-banner-ir:hover {
  background: #065d18;
}

.cuadre-ayuda {
  text-align: center;
  color: #777;
  font-size: 0.9em;
  margin: -6px 0 14px;
}

.cuenta-summary {
  font-size: 0.9em;
  color: #666;
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.cuenta-summary span {
  flex: 1 1 auto;
}

.cuenta-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.edit-btn, .delete-btn, .abono-btn {
  padding: 5px 10px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9em;
  transition: background-color 0.3s ease;
}

.abono-btn {
  background-color: #1565c0;
  color: white;
}

.abono-btn:hover {
  background-color: #0d47a1;
}

.abono-modal .abono-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #555;
}

.abono-modal .abono-field input {
  padding: 8px 10px;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-size: 15px;
  font-weight: 400;
}

.abono-save-btn {
  background-color: #1565c0;
}

.abono-save-btn:hover:not(:disabled) {
  background-color: #0d47a1;
}

.abono-save-btn:disabled {
  background-color: #90caf9;
  cursor: not-allowed;
}

.edit-btn {
  background-color: #4CAF50;
  color: white;
}

.edit-btn:hover {
  background-color: #45a049;
}

.delete-btn {
  background-color: #f44336;
  color: white;
}

.delete-btn:hover {
  background-color: #d32f2f;
}

.texto-sin-nota {
  color: #666;
  font-weight: 600;
}

.nota-pendiente-hint {
  color: #07711e;
  font-weight: 700;
  align-self: center;
  background: #e9f6ee;
  border: 1px dashed #6bbf86;
  border-radius: 8px;
  padding: 8px 14px;
  cursor: pointer;
  transition: all 0.2s ease;
  min-width: 140px;
  text-align: center;
}

.nota-pendiente-hint[disabled] {
  opacity: 0.7;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

.nota-pendiente-hint:hover,
.nota-pendiente-hint:focus {
  background: #d7efe1;
  box-shadow: 0 2px 6px rgba(0,0,0,0.12);
  transform: translateY(-1px);
}

.nota-pendiente-hint:active {
  transform: translateY(0);
}

.nota-pendiente-hint:focus {
  outline: 2px solid #07711e;
  outline-offset: 2px;
}

@media (max-width: 768px) {
  .nota-pendiente-hint {
    width: 100%;
  }
}

.abono-indicator {
  color: #4CAF50;
  font-weight: bold;
  margin-left: 10px;
}

.abonos-lista .abono-fecha {
  font-weight: 600;
}

.abono-monto {
  white-space: nowrap;
}

.abonos-lista {
  list-style: none;
  margin: 8px 0 0;
  padding: 6px 10px;
  background: #f1f8f2;
  border-radius: 6px;
  font-size: 0.9em;
  color: #2e7d32;
  font-weight: 600;
  max-width: 360px;
  margin-left: auto;
}

.abonos-lista li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 2px 0;
}

.abonos-lista-total {
  border-top: 1px solid #c8e6c9;
  margin-top: 2px;
  padding-top: 4px !important;
  font-weight: 700;
}

.cobro-indicator {
  color: #f44336;
  font-weight: bold;
  margin-left: 10px;
}

@media (max-width: 768px) {
  .ozuna-cuentas-menu-container {
    padding: 10px;
    width: 100%;
  }

  .actions-container {
    flex-direction: column;
    gap: 10px;
  }

  .action-button {
    width: 100%;
    text-align: center;
  }

  .cuenta-item {
    padding: 10px;
  }

  .cuenta-date {
    font-size: 1em;
  }

  .cuenta-summary {
    flex-direction: column;
    align-items: flex-start;
  }

  .cuenta-summary span {
    width: 100%;
  }

  .cuenta-actions {
    flex-direction: row;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
  }

  .edit-btn, .delete-btn, .abono-btn, .cuadre-btn {
    padding: 8px 12px;
    font-size: 0.8em;
    flex: 1 1 calc(50% - 8px);
    min-width: 72px;
  }

  .cuadre-banner-ir {
    width: 100%;
  }

  .abonos-lista {
    max-width: none;
    margin-left: 0;
  }
  .pagination-controls {
    gap: 6px;
  }
  .pagination-btn {
    padding: 6px 10px;
    font-size: 13px;
  }
}

.pagination-controls {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  margin-top: 20px;
  flex-wrap: wrap;
}

.pagination-btn {
  background-color: #07711e;
  color: white;
  border: none;
  padding: 8px 14px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  transition: background-color 0.2s ease;
}

.pagination-btn:disabled {
  background-color: #ccc;
  cursor: not-allowed;
}

.pagination-btn:not(:disabled):hover {
  background-color: #065d18;
}

.pagination-info {
  font-weight: 700;
  font-size: 15px;
  color: #07711e;
  min-width: 60px;
  text-align: center;
}
</style>
