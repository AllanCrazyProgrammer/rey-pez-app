<template>
  <div v-color-cliente="'allan'" class="rp-cuenta allan-page" :class="{ 'modal-open': modalActivo }">
    <main class="page-shell">
      <header class="page-header">
        <button class="back-button" type="button" aria-label="Volver a Cuentas México" @click="volverAMexico">
          <i class="fas fa-arrow-left"></i><span>Volver</span>
        </button>
        <div class="title-block">
          <h1>Cuentas de Allan</h1>
          <p>Todo el historial · Compras por {{ formatearMoneda(resumenGeneral.totalCompras) }}</p>
        </div>
        <button class="new-purchase-button" type="button" :disabled="bloqueado" @click="abrirNuevaCompra">
          <i class="fas fa-plus"></i> Nueva compra
        </button>
      </header>

      <div v-if="errorCarga" class="page-state" role="alert">
        <strong>{{ errorCarga }}</strong>
        <button type="button" @click="cargarMovimientos()">Volver a cargar</button>
      </div>
      <div v-else-if="!registros" class="page-state" role="status">Cargando cuentas…</div>
      <template v-else>
        <aside v-if="registros.local" class="legacy-warning" role="alert">
          Datos locales, posiblemente incompletos. Conéctate para actualizar o registrar movimientos.
          <button type="button" @click="cargarMovimientos()">Actualizar</button>
        </aside>
        <aside v-if="analisis.ventasSinLote.length || analisis.avisos.length" class="legacy-warning" role="alert">
          <div v-if="analisis.ventasSinLote.length">
            {{ analisis.ventasSinLote.length }} venta(s) sin lote por {{ formatearMoneda(resumenGeneral.sinCostear) }}.
            Se excluye la parte sin costo del cálculo de utilidad.
          </div>
          <div v-for="(aviso, i) in analisis.avisos" :key="i">{{ aviso }}</div>
        </aside>
        <CuentasAllanResumen :resumen="resumenGeneral" @abrir="irA" />

        <nav ref="secciones" class="secciones" aria-label="Secciones de Cuentas de Allan">
          <button v-for="(titulo, clave) in $options.secciones" :key="clave" type="button"
            :class="{ active: seccion === clave }" :aria-pressed="seccion === clave ? 'true' : 'false'"
            @click="seccion = clave">{{ titulo }}</button>
          <button type="button" class="actualizar" aria-label="Actualizar cuentas" title="Actualizar cuentas"
            :disabled="guardando || cargando" @click="cargarMovimientos()">
            <i class="fas fa-sync-alt" :class="{ 'fa-spin': cargando }"></i>
          </button>
        </nav>

        <CobranzaAllan v-if="seccion === 'cobranza'" :ventas="analisis.ventas" :guardando="bloqueado"
          @cobrar="abrirCobro" @quitar-cobro="quitarCobro" @desconfirmar="desconfirmar" />
        <ProveedoresAllan v-else-if="seccion === 'proveedores'" :lotes="lotes" :hoy="hoy" :guardando="bloqueado"
          @abonar="abrirAbono" @ver-lote="verLote" />
        <RentabilidadAllan v-else-if="seccion === 'rentabilidad'" :lotes="lotes" />
        <CajaAllan v-else-if="seccion === 'caja'" :resumen="resumenGeneral" :movimientos="analisis.movimientos"
          :guardando="bloqueado" @nuevo="abrirMovimiento" @quitar="quitarCaja" />
        <DeudaPapaAllan v-else-if="seccion === 'papa'" :deuda="deudaPapa" :hoy="hoy"
          :guardando="bloqueado" @abonar="abonarPapa" @quitar="quitarAbonoPapa" />
        <section v-else class="lots-section">
          <div class="section-toolbar">
            <div>
              <h2>Mis compras</h2>
              <p>{{ lotesFiltrados.length }} de {{ lotes.length }} lotes</p>
            </div>
            <div class="toolbar-controls">
              <label class="search-control">
                <i class="fas fa-search"></i>
                <input v-model.trim="busqueda" type="search" aria-label="Buscar lote" placeholder="Proveedor, producto o folio" />
              </label>
              <div class="filter-tabs" role="group" aria-label="Filtrar lotes">
                <button v-for="(titulo, clave) in $options.filtros" :key="clave" type="button"
                  :class="{ active: filtro === clave }" :aria-pressed="filtro === clave ? 'true' : 'false'"
                  @click="filtro = clave">{{ titulo }}</button>
              </div>
            </div>
          </div>
          <div v-if="!lotes.length" class="page-state">
            <strong>Empieza con tu primera compra</strong>
            <button type="button" :disabled="bloqueado" @click="abrirNuevaCompra">Registrar primera compra</button>
          </div>
          <div v-else-if="!lotesFiltrados.length" class="page-state compact">
            <strong>No hay compras que coincidan</strong>
            <button type="button" @click="mostrarTodos">Ver todas las compras</button>
          </div>
          <div v-else class="lots-grid">
            <LoteCompraCard v-for="lote in lotesFiltrados" :key="lote.id" :lote="lote" :guardando="bloqueado"
              @registrar-venta="abrirVenta" @registrar-abono="abrirAbono" @editar-venta="abrirEditarVenta"
              @registrar-gasto="abrirGasto" @quitar-gasto="quitarGasto" @cobrar="abrirCobro"
              @editar-lote="abrirEditarCompra" @eliminar-lote="eliminarLote" @eliminar-movimiento="eliminarMovimiento" />
          </div>
        </section>
      </template>
    </main>

    <transition name="modal-fade">
      <div v-if="modalActivo" class="modal-backdrop" @mousedown.self="cerrarModal">
        <section class="modal-card" role="dialog" aria-modal="true" :aria-labelledby="`modal-title-${modalActivo}`">
          <header class="modal-header">
            <div>
              <span class="modal-step">CUENTAS DE ALLAN</span>
              <h2 :id="`modal-title-${modalActivo}`">{{ modalTitulo }}</h2>
              <p>{{ modalDescripcion }}</p>
            </div>
            <button class="close-button" type="button" aria-label="Cerrar" @click="cerrarModal">
              <i class="fas fa-times"></i>
            </button>
          </header>

          <form v-if="modalActivo === 'compra'" class="modal-form" @submit.prevent="guardarCompra">
            <div class="form-grid">
              <label class="field full-field">
                <span>Proveedor <b>*</b></span>
                <input ref="primerCampo" v-model.trim="compraForm.proveedor" type="text" required placeholder="Ej. Joselito, Verónica u Otilio" />
              </label>
              <label class="field">
                <span>Fecha de compra <b>*</b></span>
                <input v-model="compraForm.fecha" type="date" :max="hoy" required />
              </label>
              <label class="field">
                <span>Producto <b>*</b></span>
                <input v-model.trim="compraForm.producto" type="text" required placeholder="Ej. Camarón mediano" />
              </label>
              <label class="field">
                <span>Kilos comprados <b>*</b></span>
                <div class="input-suffix"><input v-model="compraForm.kilos" type="number" min="0.01" step="0.01" required placeholder="0.00" /><span>kg</span></div>
              </label>
              <label class="field">
                <span>Precio de compra por kg <b>*</b></span>
                <div class="input-prefix"><span>$</span><input v-model="compraForm.precio" type="number" min="0" step="0.01" required placeholder="0.00" /></div>
              </label>
              <label class="field">
                <span>Pago al momento</span>
                <div class="input-prefix"><span>$</span><input v-model="compraForm.pagadoInicial" type="number" min="0" step="0.01" placeholder="0.00" /></div>
                <small>Déjalo en cero si quedó todo pendiente.</small>
              </label>
              <label class="field full-field">
                <span>Notas</span>
                <textarea v-model.trim="compraForm.notas" rows="2" placeholder="Tamaño, presentación o algún detalle"></textarea>
              </label>
            </div>

            <div class="calculation-preview purchase-preview">
              <div><span>Total de la compra</span><strong>{{ formatearMoneda(previewCompra.total) }}</strong></div>
              <i class="fas fa-minus"></i>
              <div><span>Pagado registrado</span><strong>{{ formatearMoneda(previewCompra.pagado) }}</strong></div>
              <i class="fas fa-equals"></i>
              <div class="highlight amber"><span>Quedará pendiente</span><strong>{{ formatearMoneda(previewCompra.deuda) }}</strong></div>
            </div>

            <footer class="modal-actions">
              <button class="cancel-button" type="button" @click="cerrarModal">Cancelar</button>
              <button class="submit-button" type="submit" :disabled="guardando">
                <i :class="guardando ? 'fas fa-circle-notch fa-spin' : 'fas fa-check'"></i>
                {{ guardando ? 'Guardando...' : (compraEditandoId ? 'Guardar cambios' : 'Guardar compra') }}
              </button>
            </footer>
          </form>

          <form v-else-if="modalActivo === 'venta'" class="modal-form" @submit.prevent="guardarVenta">
            <div v-if="loteSeleccionado" class="selected-lot">
              <div><span>Venta tomada de</span><strong>{{ loteSeleccionado.proveedor }} · {{ loteSeleccionado.producto }}</strong></div>
              <div><span>Disponible</span><strong>{{ formatearNumero(maxKilosCrudoVenta) }} kg</strong></div>
              <div><span>Costo base</span><strong>{{ formatearMoneda(loteSeleccionado.precio) }}/kg</strong></div>
            </div>

            <div class="form-grid">
              <label class="field">
                <span>Fecha de venta <b>*</b></span>
                <input v-model="ventaForm.fecha" type="date" :min="loteSeleccionado.fecha" :max="hoy" required />
              </label>
              <label class="field">
                <span>Cliente <b>*</b></span>
                <input ref="primerCampo" v-model.trim="ventaForm.cliente" type="text" required placeholder="Nombre del cliente" list="clientes-allan" />
                <datalist id="clientes-allan"><option v-for="cliente in clientes" :key="cliente" :value="cliente" /></datalist>
              </label>
              <label class="field">
                <span>Kilos en crudo <b>*</b></span>
                <div class="input-suffix"><input v-model="ventaForm.kilosCrudo" type="number" min="0.01" :max="maxKilosCrudoVenta" step="0.01" required placeholder="0.00" @input="sincronizarKilosVendidos($event.target.value)" /><span>kg</span></div>
                <small>Estos kilos se descontarán de la existencia.</small>
              </label>
              <label class="field">
                <span>Kilos vendidos <b>*</b></span>
                <div class="input-suffix"><input v-model="ventaForm.kilos" type="number" min="0.01" step="0.01" required placeholder="0.00" @input="marcarKilosVendidosEditados" /><span>kg</span></div>
                <small>Se igualan al crudo automáticamente, pero puedes cambiarlos.</small>
              </label>
              <label class="field">
                <span>Precio de venta por kg <b>*</b></span>
                <div class="input-prefix"><span>$</span><input v-model="ventaForm.totalVenta" type="number" min="0" step="0.01" required placeholder="0.00" /></div>
              </label>
              <template v-if="!ventaEditandoId && previewVenta.ingreso > 0">
                <label class="field">
                  <span>Estado del cobro <b>*</b></span>
                  <select v-model="ventaForm.estado" required>
                    <option value="" disabled>Elige una opción</option>
                    <option value="credito">Pendiente de cobro</option>
                    <option value="total">Cobrada al vender</option>
                    <option value="parcial">Abono al vender</option>
                  </select>
                </label>
                <label v-if="ventaForm.estado === 'parcial'" class="field">
                  <span>Importe cobrado al vender <b>*</b></span>
                  <input v-model="ventaForm.cobro" type="number" min="0.01" step="0.01" :max="previewVenta.ingreso" required />
                </label>
                <label v-if="['total','parcial'].includes(ventaForm.estado)" class="field">
                  <span>Forma de cobro</span>
                  <select v-model="ventaForm.metodo"><option v-for="m in $options.metodos" :key="m">{{ m }}</option></select>
                </label>
              </template>
              <p v-if="ventaEditandoId" class="full-field">
                {{ ventaSeleccionada.cobranzaConfirmada ? 'Ya cobrado ' + formatearMoneda(ventaSeleccionada.cobrado) : 'Cobro por confirmar' }}.
                Corrige los cobros en la sección Cobranza.
              </p>
              <label class="field full-field">
                <span>Notas</span>
                <textarea v-model.trim="ventaForm.notas" rows="2" placeholder="Presentación o detalle de la venta"></textarea>
              </label>
            </div>

            <div class="calculation-preview sale-preview">
              <div><span>Ingreso</span><strong>{{ formatearMoneda(previewVenta.ingreso) }}</strong></div>
              <i class="fas fa-minus"></i>
              <div><span>Costo vendido</span><strong>{{ formatearMoneda(previewVenta.costo) }}</strong></div>
              <i class="fas fa-equals"></i>
              <div class="highlight" :class="previewVenta.utilidad < 0 ? 'red' : 'green'"><span>Utilidad bruta</span><strong>{{ formatearMoneda(previewVenta.utilidad) }}</strong></div>
            </div>

            <footer class="modal-actions">
              <button class="cancel-button" type="button" @click="cerrarModal">Cancelar</button>
              <button class="submit-button cyan" type="submit" :disabled="guardando">
                <i :class="guardando ? 'fas fa-circle-notch fa-spin' : 'fas fa-check'"></i>
                {{ guardando ? 'Guardando...' : (ventaEditandoId ? 'Guardar cambios' : 'Guardar venta') }}
              </button>
            </footer>
          </form>

          <form v-else class="modal-form" @submit.prevent="guardarMovimiento">
            <div v-if="esCobro || loteSeleccionado" class="selected-lot payment-selection">
              <div v-if="esCobro">
                <span>{{ ventaSeleccionada.producto }} · {{ fechaCorta(ventaSeleccionada.fecha) }}</span>
                <strong>{{ ventaSeleccionada.cliente }} · Venta de {{ formatearMoneda(ventaSeleccionada.importe) }}</strong>
              </div>
              <div v-else>
                <span>{{ loteSeleccionado.producto }}</span>
                <strong>{{ loteSeleccionado.proveedor }} · Lote #{{ loteSeleccionado.folio }}</strong>
              </div>
              <div v-if="esCobro || modalActivo === 'abono'">
                <span>{{ esCobro ? (ventaSeleccionada.cobranzaConfirmada ? 'Por cobrar' : 'Por confirmar') : 'Por pagar' }}</span>
                <strong>{{ formatearMoneda(limite) }}</strong>
              </div>
              <div v-else><span>Gastos registrados</span><strong>{{ formatearMoneda(loteSeleccionado.totalGastos) }}</strong></div>
            </div>
            <div class="form-grid">
              <label v-if="esCobro && !ventaSeleccionada.cobranzaConfirmada" class="field full-field">
                <span>¿Cuánto te pagaron?</span>
                <select v-model="movimiento.estado" required>
                  <option disabled value="">Elige una opción</option>
                  <option value="total">Todo el importe</option>
                  <option value="parcial">Una parte</option>
                  <option value="credito">Nada, sigue pendiente</option>
                </select>
              </label>
              <template v-if="movimiento.estado && movimiento.estado !== 'credito'">
                <label v-if="modalActivo === 'gasto'" class="field full-field">
                  <span>Concepto <b>*</b></span>
                  <input v-model.trim="movimiento.concepto" type="text" required placeholder="Hielo, transporte, mano de obra…" />
                </label>
                <div v-if="movimiento.estado !== 'total'" class="field">
                  <label for="monto-allan">Monto <b>*</b></label>
                  <div class="input-prefix"><span>$</span>
                    <input id="monto-allan" ref="primerCampo" v-model="movimiento.monto" type="number" min="0.01" :max="limite" step="0.01" required placeholder="0.00" />
                  </div>
                  <button v-if="limite" type="button" class="liquidar" @click="movimiento.monto = limite">Usar todo el saldo</button>
                </div>
                <div class="field">
                  <label for="fecha-allan">{{ esCobro ? 'Fecha de cobro' : 'Fecha' }} <b>*</b></label>
                  <input id="fecha-allan" v-model="movimiento.fecha" type="date" required :min="fechaMinima" :max="hoy" />
                  <button v-if="esCobro && ventaSeleccionada.fecha && !ventaSeleccionada.cobranzaConfirmada"
                    type="button" class="liquidar" @click="movimiento.fecha = ventaSeleccionada.fecha">Usar fecha de venta</button>
                </div>
                <label class="field">
                  <span>{{ esCobro ? 'Forma de cobro' : 'Forma de pago' }}</span>
                  <select v-model="movimiento.metodo"><option v-for="m in $options.metodos" :key="m">{{ m }}</option></select>
                </label>
                <label class="field full-field">
                  <span>Notas</span>
                  <input v-model.trim="movimiento.notas" type="text" placeholder="Referencia o detalle" />
                </label>
              </template>
            </div>
            <p v-if="limite && movimiento.estado" class="saldo-previo">
              {{ esCobro ? 'Quedará por cobrar' : 'Quedará por pagar' }}
              <strong>{{ formatearMoneda(limite - montoMovimiento) }}</strong>
            </p>
            <p v-if="modalActivo === 'retiro'" class="saldo-previo">
              {{ resumenGeneral.parcial ? 'Hay datos pendientes de conciliar.' : 'Utilidad retirable estimada ' + formatearMoneda(resumenGeneral.retirable) }}
              Registra únicamente dinero que ya retiraste.
            </p>
            <footer class="modal-actions">
              <button class="cancel-button" type="button" @click="cerrarModal">Cancelar</button>
              <button class="submit-button" type="submit" :disabled="guardando || !movimiento.estado">
                {{ guardando ? 'Guardando…' : (movimiento.estado === 'credito' ? 'Confirmar pendiente' : 'Guardar ' + modalActivo) }}
              </button>
            </footer>
          </form>
        </section>
      </div>
    </transition>
  </div>
</template>

<script>
import { nanoid } from 'nanoid';
import CuentasAllanResumen from './components/allan/CuentasAllanResumen.vue';
import LoteCompraCard from './components/allan/LoteCompraCard.vue';
import CobranzaAllan from './components/allan/CobranzaAllan.vue';
import ProveedoresAllan from './components/allan/ProveedoresAllan.vue';
import CajaAllan from './components/allan/CajaAllan.vue';
import RentabilidadAllan from './components/allan/RentabilidadAllan.vue';
import DeudaPapaAllan from './components/allan/DeudaPapaAllan.vue';
import { formatearFechaCorta, formatearFechaInput, formatearMoneda, formatearNumeroMx } from '@/utils/formatters';
import { analizarCuentasAllan, analizarDeudaPapa, importe, pesos, numero } from '@/utils/cuentasAllan';
import { leerCuentasAllan, escribirAllan } from '@/services/cuentasAllan';

const hoyLocal = () => formatearFechaInput(new Date());
const titulos = {
  compra: ['Nueva compra', 'El pago inicial se descuenta de caja.'],
  venta: ['Registrar venta', 'Indica cuánto te pagaron al vender. Podrás registrar más cobros después.'],
  cobro: ['Registrar cobro', 'Registra el dinero recibido y la fecha en que lo cobraste.'],
  abono: ['Registrar abono', 'El pago reduce la deuda de esta compra y sale de caja.'],
  gasto: ['Registrar gasto', 'El gasto pagado reduce la utilidad de este lote y sale de caja.'],
  aporte: ['Registrar aportación', 'Ingresa el saldo inicial o dinero propio que agregaste al negocio.'],
  retiro: ['Registrar retiro', 'El retiro se descuenta de caja y de la utilidad disponible.']
};

export default {
  name: 'CuentasAllanCamaron',
  components: { CuentasAllanResumen, LoteCompraCard, CobranzaAllan, ProveedoresAllan, CajaAllan, RentabilidadAllan, DeudaPapaAllan },
  secciones: { lotes: 'Lotes', cobranza: 'Cobranza', caja: 'Caja', proveedores: 'Proveedores', rentabilidad: 'Rentabilidad', papa: 'Deuda con mi papá' },
  filtros: { abiertos: 'Con existencia o deuda', activos: 'Con existencia', deuda: 'Con deuda', todos: 'Todos' },
  metodos: ['Efectivo', 'Transferencia', 'Depósito', 'Otro', 'Sin especificar'],
  data() {
    return {
      registros: null, cargando: false, guardando: false, errorCarga: '', hoy: hoyLocal(),
      seccion: this.$route.query.seccion === 'proveedores' ? 'proveedores' : 'lotes',
      filtro: 'abiertos', busqueda: '',
      modalActivo: '', loteSeleccionado: null, ventaSeleccionada: null,
      compraForm: {}, ventaForm: {}, movimiento: {}, kilosVendidosEditados: false
    };
  },
  computed: {
    bloqueado() {
      return this.cargando || this.guardando || !!this.errorCarga || !this.registros || this.registros.local;
    },
    analisis() { return analizarCuentasAllan(this.registros || {}); },
    resumenGeneral() { return this.analisis.resumen; },
    deudaPapa() { return analizarDeudaPapa(this.registros?.deudaPapa); },
    lotes() { return this.analisis.lotes; },
    clientes() {
      const nombres = new Map(this.analisis.ventas.map(v => [v.cliente.toLocaleLowerCase('es'), v.cliente]));
      return Array.from(nombres.values()).sort((a, b) => a.localeCompare(b, 'es'));
    },
    lotesFiltrados() {
      const texto = this.busqueda.toLocaleLowerCase('es');
      return this.lotes.filter(l => {
        const coincide = this.filtro === 'todos' || (this.filtro === 'activos' && !l.agotado)
          || (this.filtro === 'abiertos' && (!l.agotado || l.deuda > 0))
          || (this.filtro === 'deuda' && l.deuda > 0);
        return coincide && [l.proveedor, l.producto, l.notas, '#' + l.folio].join(' ').toLocaleLowerCase('es').includes(texto);
      });
    },
    compraEditandoId() { return this.modalActivo === 'compra' && this.loteSeleccionado?.id; },
    ventaEditandoId() { return this.modalActivo === 'venta' && this.ventaSeleccionada?.id; },
    previewCompra() {
      const f = this.compraForm;
      const total = importe(f.kilos, f.precio);
      const l = this.loteSeleccionado;
      const pagado = pesos(numero(f.pagadoInicial) + (l ? l.totalAbonos - l.pagadoInicial : 0));
      return { total, pagado, deuda: pesos(total - pagado) };
    },
    previewVenta() {
      const f = this.ventaForm;
      const ingreso = importe(f.kilos, f.totalVenta);
      const lote = this.loteSeleccionado;
      const usado = pesos(lote.kilosCrudoUtilizados - (this.ventaSeleccionada?.kilosCrudo || 0));
      const costo = pesos(importe(usado + numero(f.kilosCrudo), lote.precio) - importe(usado, lote.precio));
      return { ingreso, costo, utilidad: pesos(ingreso - costo) };
    },
    maxKilosCrudoVenta() {
      return pesos(this.loteSeleccionado.kilosInventario + (this.ventaSeleccionada?.kilosCrudo || 0));
    },
    esCobro() { return this.modalActivo === 'cobro'; },
    limite() {
      if (this.esCobro) return this.ventaSeleccionada.saldo;
      if (this.modalActivo === 'abono') return this.loteSeleccionado.deuda;
      return null;
    },
    fechaMinima() { return this.esCobro ? this.ventaSeleccionada.fecha : this.loteSeleccionado?.fecha; },
    montoMovimiento() {
      if (this.movimiento.estado === 'credito') return 0;
      return this.movimiento.estado === 'total' ? this.limite : pesos(this.movimiento.monto);
    },
    modalTitulo() {
      if (this.compraEditandoId) return 'Editar compra';
      if (this.ventaEditandoId) return 'Editar venta';
      if (this.esCobro && !this.ventaSeleccionada.cobranzaConfirmada) return 'Confirmar cobro';
      return titulos[this.modalActivo][0];
    },
    modalDescripcion() {
      if (this.ventaEditandoId) return 'Se conservan los cobros registrados y se recalcula el saldo.';
      return titulos[this.modalActivo][1];
    }
  },
  mounted() {
    this.cargarMovimientos();
    window.addEventListener('keydown', this.manejarEscape);
  },
  beforeDestroy() {
    window.removeEventListener('keydown', this.manejarEscape);
    if (this.modalActivo) document.body.style.overflow = '';
  },
  methods: {
    formatearMoneda, formatearNumero: formatearNumeroMx, fechaCorta: formatearFechaCorta,
    volverAMexico() { this.$router.push('/cuentas-mexico'); },
    mostrarTodos() { this.filtro = 'todos'; this.busqueda = ''; },
    irA(seccion) {
      this.seccion = seccion;
      this.$nextTick(() => this.$refs.secciones?.scrollIntoView({ block: 'start' }));
    },
    verLote(lote) {
      this.filtro = 'todos';
      this.busqueda = '#' + lote.folio;
      this.irA('lotes');
    },
    async cargarMovimientos(trasGuardar = false) {
      this.cargando = true;
      this.hoy = hoyLocal();
      this.errorCarga = '';
      try {
        this.registros = await leerCuentasAllan();
      } catch (error) {
        console.error(error);
        this.errorCarga = trasGuardar
          ? 'Se guardó el movimiento, pero falta actualizar la pantalla. Vuelve a cargar sin repetir la captura.'
          : 'No se pudieron cargar las cuentas. Revisa la conexión.';
      } finally {
        this.cargando = false;
      }
    },
    async guardar(cambio) {
      if (this.bloqueado) return;
      this.guardando = true;
      try {
        await escribirAllan(cambio);
        if (this.modalActivo === 'compra' && !this.compraEditandoId) {
          this.busqueda = '';
          this.filtro = 'abiertos';
          this.seccion = 'lotes';
        }
        this.cerrarModal(true);
        await this.cargarMovimientos(true);
      } catch (error) {
        console.error(error);
        if (error.codigo === 'conflicto') {
          this.cerrarModal(true);
          await this.cargarMovimientos();
          alert(error.message);
        } else alert('No se pudo guardar el movimiento. Revisa la conexión e inténtalo nuevamente.');
      } finally {
        this.guardando = false;
      }
    },
    abrirModal(tipo, lote = null, venta = null) {
      this.hoy = hoyLocal();
      this.loteSeleccionado = lote;
      this.ventaSeleccionada = venta;
      this.modalActivo = tipo;
      this.focoPrevio = document.activeElement;
      document.body.style.overflow = 'hidden';
      this.$nextTick(() => {
        const campo = this.$refs.primerCampo || this.$el.querySelector('.modal-form input, .modal-form select');
        if (campo) campo.focus();
      });
    },
    cerrarModal(forzar) {
      if (this.guardando && forzar !== true) return;
      this.modalActivo = '';
      this.loteSeleccionado = null;
      this.ventaSeleccionada = null;
      document.body.style.overflow = '';
      this.focoPrevio?.focus();
    },
    manejarEscape(event) {
      if (event.key === 'Escape' && this.modalActivo) this.cerrarModal();
    },
    abrirNuevaCompra() {
      this.compraForm = { fecha: hoyLocal(), proveedor: '', producto: '', kilos: '', precio: '', pagadoInicial: '', notas: '' };
      this.abrirModal('compra');
    },
    abrirEditarCompra(lote) {
      const { proveedor, producto, fecha, kilos, precio, pagadoInicial, notas } = lote;
      this.compraForm = { proveedor: proveedor === 'Proveedor sin especificar' ? '' : proveedor, producto, fecha, kilos,
        precio: lote.sinPrecio ? '' : precio, pagadoInicial, notas };
      this.abrirModal('compra', lote);
    },
    guardarCompra() {
      const f = this.compraForm;
      const lote = this.loteSeleccionado;
      const kilos = numero(f.kilos);
      if (!f.proveedor || !f.producto || kilos <= 0 || numero(f.precio) < 0) return alert('Revisa los datos de la compra.');
      if (numero(f.pagadoInicial) < 0 || this.previewCompra.deuda < 0) return alert('Los pagos superan la compra.');
      if (lote && kilos < lote.kilosCrudoUtilizados) return alert('Ya se utilizaron ' + lote.kilosCrudoUtilizados + ' kg de este lote.');
      if (lote && [...lote.ventas, ...lote.abonos, ...lote.gastos].some(m => m.fecha && m.fecha < f.fecha)) {
        return alert('Hay movimientos anteriores a esa fecha de compra.');
      }
      return this.guardar({ tipo: 'entradas', registro: lote, datos: {
        ...f, kilos, precio: numero(f.precio), pagadoInicial: pesos(f.pagadoInicial), modelo: 'lote-v2'
      } });
    },
    abrirVenta(lote) {
      this.ventaForm = { fecha: hoyLocal(), cliente: '', kilosCrudo: '', kilos: '', totalVenta: '', notas: '',
        estado: '', cobro: '', metodo: 'Efectivo' };
      this.kilosVendidosEditados = false;
      this.abrirModal('venta', lote);
    },
    abrirEditarVenta({ venta, lote }) {
      const { fecha, cliente, kilosCrudo, kilos, totalVenta, notas } = venta;
      this.ventaForm = { fecha, cliente, kilosCrudo, kilos, totalVenta, notas: notas || '' };
      this.kilosVendidosEditados = kilos !== kilosCrudo;
      this.abrirModal('venta', lote, venta);
    },
    sincronizarKilosVendidos(valor) { if (!this.kilosVendidosEditados) this.ventaForm.kilos = valor; },
    marcarKilosVendidosEditados() { this.kilosVendidosEditados = true; },
    guardarVenta() {
      const lote = this.loteSeleccionado;
      const venta = this.ventaSeleccionada;
      const f = this.ventaForm;
      const kilosCrudo = numero(f.kilosCrudo);
      const kilos = numero(f.kilos);
      const totalVenta = numero(f.totalVenta);
      const { ingreso } = this.previewVenta;
      if (!f.cliente || kilos <= 0 || kilosCrudo <= 0 || totalVenta < 0) return alert('Revisa los datos de la venta.');
      if (kilosCrudo > this.maxKilosCrudoVenta) return alert('La venta excede la existencia.');
      const datos = { entradaId: lote.id, producto: lote.producto, modelo: 'lote-v2',
        fecha: f.fecha, cliente: f.cliente, kilos, kilosCrudo, totalVenta, notas: f.notas };
      if (venta) {
        if (venta.cobrado > ingreso) return alert('El importe es menor que lo cobrado. Corrige primero los cobros.');
        if (venta.cobros.some(c => c.fecha < f.fecha)) return alert('Hay cobros anteriores a esa fecha de venta.');
      } else {
        if (ingreso && !f.estado) return alert('Elige el estado del cobro.');
        const monto = f.estado === 'total' ? ingreso : f.estado === 'parcial' && ingreso ? pesos(f.cobro) : 0;
        if (ingreso && f.estado === 'parcial' && (monto <= 0 || monto > ingreso)) return alert('Revisa el importe cobrado.');
        datos.cobranzaConfirmada = true;
        datos.cobros = monto ? [{ id: nanoid(), monto, fecha: f.fecha, metodo: f.metodo, notas: '' }] : [];
      }
      return this.guardar({ tipo: 'ventas', registro: venta, datos, lote });
    },
    abrirAbono(lote) { this.abrirMovimiento('abono', lote); },
    abrirGasto(lote) { this.abrirMovimiento('gasto', lote); },
    abrirCobro(venta) { this.abrirMovimiento('cobro', this.lotes.find(l => l.id === venta.entradaId), venta); },
    abrirMovimiento(tipo, lote = null, venta = null) {
      const revisar = venta && !venta.cobranzaConfirmada;
      this.movimiento = { monto: '', fecha: revisar ? '' : hoyLocal(), metodo: revisar ? 'Sin especificar' : 'Efectivo',
        concepto: '', notas: '', estado: revisar ? '' : 'monto' };
      this.abrirModal(tipo, lote, venta);
    },
    guardarMovimiento() {
      const { fecha, metodo, notas, concepto, estado } = this.movimiento;
      const monto = this.montoMovimiento;
      const lote = this.loteSeleccionado;
      const venta = this.ventaSeleccionada;
      const datos = { fecha, monto, metodo, notas };
      if (!estado || (monto <= 0 && !(this.esCobro && estado === 'credito')) || (this.limite !== null && monto > this.limite)) {
        return alert('Revisa el monto. Debe ser positivo y no puede superar el saldo.');
      }
      if (this.esCobro) {
        const cobros = monto ? [...venta.cobros, { ...datos, id: nanoid() }] : venta.cobros;
        return this.guardarCobros(venta, cobros, true);
      }
      if (this.modalActivo === 'abono') {
        return this.guardar({ tipo: 'abonos', lote, datos: { ...datos, entradaId: lote.id } });
      }
      if (this.modalActivo === 'gasto') {
        if (!concepto) return alert('Escribe el concepto del gasto.');
        const gastos = [...lote.gastos, { ...datos, concepto, id: nanoid() }];
        return this.guardar({ tipo: 'entradas', registro: lote, datos: { gastos } });
      }
      return this.guardar({ tipo: 'caja', datos: { ...datos, tipo: this.modalActivo } });
    },
    guardarCobros(venta, cobros, cobranzaConfirmada) {
      const lote = this.lotes.find(l => l.id === venta.entradaId);
      return this.guardar({ tipo: 'ventas', registro: venta, lote, datos: { cobros, cobranzaConfirmada } });
    },
    desconfirmar(venta) {
      if (!venta.cobros.length && window.confirm('¿Volver a marcar esta venta como pendiente de confirmar?')) {
        this.guardarCobros(venta, [], false);
      }
    },
    quitarCobro({ venta, cobro }) {
      if (window.confirm('¿Quitar el cobro de ' + formatearMoneda(cobro.monto) + ' de ' + venta.cliente + '? El saldo volverá a quedar por cobrar.')) {
        this.guardarCobros(venta, venta.cobros.filter(c => c.id !== cobro.id), true);
      }
    },
    quitarGasto({ lote, gasto }) {
      if (window.confirm('¿Quitar el gasto de ' + formatearMoneda(gasto.monto) + ' por ' + gasto.concepto + '?')) {
        this.guardar({ tipo: 'entradas', registro: lote, datos: { gastos: lote.gastos.filter(g => g.id !== gasto.id) } });
      }
    },
    abonarPapa(datos) {
      if (datos.monto <= 0 || datos.monto > this.deudaPapa.saldo) {
        return alert('Revisa el monto. Debe ser positivo y no puede superar el saldo.');
      }
      return this.guardar({ tipo: 'deudaPapa', datos });
    },
    quitarAbonoPapa(registro) {
      if (window.confirm('¿Quitar este abono a tu papá de ' + formatearMoneda(registro.monto) + '? El saldo volverá a subir.')) {
        this.guardar({ tipo: 'deudaPapa', registro });
      }
    },
    quitarCaja(registro) {
      if (window.confirm('¿Quitar este movimiento de caja de ' + formatearMoneda(registro.monto) + '?')) {
        this.guardar({ tipo: 'caja', registro });
      }
    },
    eliminarMovimiento({ tipo, id }) {
      const tabla = tipo === 'venta' ? 'ventas' : 'abonos';
      const registro = this.registros[tabla].find(m => m.id === id);
      const lote = this.lotes.find(l => l.id === registro.entradaId);
      const detalle = registro.cobros?.length ? ' También se quitarán sus cobros de caja.' : '';
      if (window.confirm((tipo === 'venta' ? '¿Eliminar esta venta?' : '¿Eliminar este abono?') + detalle)) {
        this.guardar({ tipo: tabla, registro, lote });
      }
    },
    eliminarLote(lote) {
      const ventas = this.analisis.ventas.filter(v => v.entradaId === lote.id);
      const cobros = ventas.reduce((total, v) => total + v.cobros.length, 0);
      const detalle = [ventas.length + ' ventas', cobros + ' cobros', lote.abonos.length + ' abonos', lote.gastos.length + ' gastos'];
      const aviso = lote.ventas.some(v => v.asignacionHistorica) ? ' Las ventas históricas sin vínculo se conservarán.' : '';
      if (!window.confirm('¿Eliminar la compra #' + lote.folio + ' de ' + lote.proveedor + ' y sus movimientos? ' +
        detalle.join(', ') + '.' + aviso + ' Esta acción no se puede deshacer.')) return;
      const ligados = [
        ...ventas.map(registro => ({ tipo: 'ventas', registro })),
        ...lote.abonos.map(registro => ({ tipo: 'abonos', registro }))
      ];
      this.guardar({ tipo: 'entradas', registro: lote, ligados });
    }
  }
};
</script>

<style scoped>
.allan-page { min-height: 100vh; position: relative; color: var(--rp-texto); font-family: var(--rp-fuente); }
.allan-page.modal-open { z-index: 10001 !important; }
.page-shell { width: min(1280px, calc(100% - 36px)); margin: 0 auto; padding: 24px 0 54px; }
.page-header, .section-toolbar, .toolbar-controls, .filter-tabs, .secciones,
.back-button, .new-purchase-button, .search-control, .modal-header, .modal-actions,
.input-prefix, .input-suffix { display: flex; align-items: center; gap: 10px; }
.page-header { margin-bottom: 18px; gap: 20px; }
.title-block { flex: 1; min-width: 0; }
h1, h2, p { margin: 0; }
h2 { font-size: 1.35rem; }
.title-block p, .section-toolbar p, .modal-header p { font-size: .9rem; color: var(--rp-suave); margin-top: 5px; }
button { min-height: 42px; border: 1px solid var(--rp-linea); padding: 8px 14px; border-radius: 6px;
  background: var(--rp-control); color: var(--rp-texto); font-size: .92rem; font-weight: 650; cursor: pointer; }
button:disabled { cursor: not-allowed; opacity: .65; }
button:enabled:hover { border-color: var(--rp-menta); }
.secciones { margin: 20px 0; padding-bottom: 12px; border-bottom: 1px solid var(--rp-borde); scroll-margin-top: 90px; }
.secciones button { flex: 1; }
.secciones .actualizar { flex: 0 0 44px; }
.section-toolbar { justify-content: space-between; margin-bottom: 15px; }
.search-control { min-width: 260px; margin: 0; padding-inline: 12px; border: 1px solid var(--rp-linea);
  border-radius: 6px; color: var(--rp-suave); background: var(--rp-tinta); }
.search-control input { min-width: 0; width: 100%; padding: 9px 0; outline: 0; border: 0; font-size: .92rem; }
.search-control:focus-within { border-color: var(--rp-menta); }
.filter-tabs { gap: 4px; }
.filter-tabs button { font-size: .86rem; padding-inline: 10px; }
.lots-grid { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 16px; }
.page-state { display: grid; min-height: 180px; place-content: center; justify-items: center; gap: 12px;
  text-align: center; border: 1px dashed var(--rp-linea); border-radius: 9px; }
.legacy-warning { margin-bottom: 15px; background: #392330; color: #ffcccf; padding: 12px; border-radius: 8px; }

.modal-backdrop { position: fixed; inset: 0; width: 100%; height: 100%; display: grid; place-items: center;
  padding: 18px; background: #04091cd9; z-index: 11000; opacity: 1 !important; }
.modal-card { width: min(660px, 100%); max-height: calc(100dvh - 36px); max-width: 100%; overflow: auto;
  overscroll-behavior: contain; border: 1px solid var(--rp-linea); border-radius: 12px;
  color: var(--rp-texto); background: var(--rp-panel); box-shadow: 0 18px 65px #030719aa; }
.modal-header { align-items: flex-start; padding: 16px 22px; }
.modal-step { display: block; font-size: .78rem; font-weight: 750; letter-spacing: .1em; color: var(--rp-lila); margin-bottom: 4px; }
.modal-form { padding: 18px 22px; }
.form-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 14px; }
.full-field { grid-column: 1/-1; }
.field { display: grid; gap: 5px; align-content: start; margin: 0; color: var(--rp-suave); font-size: .91rem; min-width: 0; }
.field label { margin: 0; }
.field b { color: var(--rp-rojo); }
.field small { font-size: .8rem; }
.field input, .field textarea, .field select { min-width: 0; width: 100%; min-height: 42px; font-size: 1rem;
  padding: 8px 10px; border: 1px solid var(--rp-linea); border-radius: 6px; resize: vertical; }
.input-prefix, .input-suffix { gap: 0; border: 1px solid var(--rp-linea); background: var(--rp-tinta); border-radius: 6px; }
.input-prefix span, .input-suffix span { padding-inline: 10px; color: var(--rp-lila); font-weight: 750; }
.input-prefix input, .input-suffix input { border: 0; }
.input-prefix input { padding-left: 0; }
.selected-lot, .calculation-preview, .saldo-previo { display: grid; align-items: start; gap: 10px;
  background: var(--rp-tinta); padding: 13px; border-radius: 8px; overflow-wrap: anywhere; }
.selected-lot { grid-template-columns: 1.4fr 1fr 1fr; margin-bottom: 16px; }
.payment-selection { grid-template-columns: 1.5fr 1fr; }
.selected-lot span, .calculation-preview span { display: block; font-size: .85rem; color: var(--rp-suave); }
.selected-lot strong { color: var(--rp-lila); }
.calculation-preview { grid-template-columns: 1fr auto 1fr auto 1.15fr; margin-top: 16px; align-items: center; }
.calculation-preview i { color: var(--rp-suave); font-size: .75rem; }
.highlight.green { color: var(--rp-menta); }
.highlight.red { color: var(--rp-rojo); }
.highlight.amber, .saldo-previo strong { color: var(--rp-oro); }
.saldo-previo { display: block; margin-top: 16px; }
.liquidar { padding: 4px; min-height: 32px; font-size: .83rem; }
.modal-actions { justify-content: flex-end; margin-top: 18px; padding-top: 15px; border-top: 1px solid var(--rp-borde); }
#app .allan-page .modal-actions .submit-button { color: var(--rp-tinta); background: var(--rp-menta); }
@media (max-width: 1040px) {
  .lots-grid { grid-template-columns: 1fr; }
  .section-toolbar { align-items: flex-start; flex-direction: column; }
  .toolbar-controls { width: 100%; flex-wrap: wrap; }
  .search-control { flex: 1; }
}
@media (max-width: 820px) {
  .secciones { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 6px; }
  .secciones button { font-size: .86rem; padding: 6px 3px; }
}
@media (max-width: 680px) {
  .page-shell { width: calc(100% - 22px); padding-top: 14px; }
  .page-header { flex-wrap: wrap; gap: 10px; }
  .back-button span { display: none; }
  .new-purchase-button { width: 100%; justify-content: center; }
  .title-block p { font-size: .82rem; }
  .toolbar-controls { align-items: stretch; flex-direction: column; }
  .search-control { min-width: 0; }
  .filter-tabs { display: grid; grid-template-columns: 1fr 1fr; }
  .filter-tabs button { padding: 6px 3px; font-size: .82rem; }
  .modal-backdrop { align-items: end; padding: 0; grid-template-columns: minmax(0,1fr); }
  .modal-card { max-height: 96dvh; border-radius: 12px 12px 0 0; }
  .modal-header, .modal-form { padding: 14px; }
  .form-grid { grid-template-columns: minmax(0,1fr); }
  .selected-lot, .payment-selection { grid-template-columns: 1fr 1fr; }
  .selected-lot > div:first-child { grid-column: 1/-1; }
  .calculation-preview { grid-template-columns: 1fr auto 1fr; }
  .calculation-preview i:nth-of-type(2) { display: none; }
  .highlight { grid-column: 1/-1; border-top: 1px solid var(--rp-linea); padding-top: 8px; }
}
@media (max-width: 380px) {
  .secciones button { font-size: .76rem; }
}
</style>
