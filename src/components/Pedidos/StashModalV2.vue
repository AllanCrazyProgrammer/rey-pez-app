<template>
  <span>
    <button v-if="renderTrigger" type="button" @click="abrirModal" class="stash-button">
      Stash
    </button>

    <!-- Modal Principal a nivel de página -->
    <div v-if="showModal" class="modal-overlay" @click.self="cerrarModal">
        <div class="modal-content" @click.stop>
          <h3>Sistema de Abonos - <span v-color-cliente="cliente" class="rp-cliente rp-etiqueta">{{ clienteNombre }}</span></h3>
          
          <!-- Resumen del Estado Actual -->
          <div class="estado-actual">
            <h4>Estado Actual</h4>
            <div class="estado-cards">
              <div class="card-estado">
                <span class="label">{{ cliente === 'catarro' && saldoActual < 0 ? 'Saldo a favor' : 'Saldo actual' }}</span>
                <span class="value" :class="{ negativo: saldoActual > 0, positivo: saldoActual <= 0 }">
                  ${{ formatNumber(cliente === 'catarro' ? Math.abs(saldoActual) : saldoActual) }}
                </span>
              </div>
              <div class="card-estado">
                <span class="label">Total en Stash</span>
                <span class="value verde">${{ formatNumber(totalStash) }}</span>
              </div>
              <div class="card-estado">
                <span class="label">Estado</span>
                <span class="value" :class="{ pagado: saldoActual <= 0, pendiente: saldoActual > 0 }">
                  {{ saldoActual <= 0 ? 'PAGADO' : 'PENDIENTE' }}
                </span>
              </div>
            </div>
          </div>

          <!-- Formulario para Agregar al Stash -->
          <div class="seccion-agregar">
            <h4>Agregar Nuevo Abono al Stash</h4>
            <div class="form-row">
              <input 
                type="date" 
                v-model="nuevoAbono.fecha" 
                class="input-field"
              >
              <select
                v-model="nuevoAbono.metodo"
                class="input-field"
                aria-label="Método de abono"
              >
                <option v-for="opcion in metodosPago" :key="opcion" :value="opcion">
                  {{ opcion }}
                </option>
              </select>
              <input 
                type="text" 
                v-model="nuevoAbono.descripcion" 
                placeholder="Descripción (ej: SPEI, Efectivo, etc.)"
                class="input-field"
              >
              <input 
                type="number" 
                v-model.number="nuevoAbono.monto" 
                placeholder="Monto"
                class="input-field"
                step="0.01"
              >
              <button @click="agregarAlStash" class="btn-primary">
                Agregar
              </button>
            </div>
          </div>

          <!-- Lista del Stash -->
          <div class="seccion-stash">
            <h4>Abonos en Stash ({{ stashItems.length }})</h4>
            
            <!-- Información de distribución en cascada -->
            <div v-if="stashItems.length > 0 && distribucionAbonos.distribucion.length > 0" class="distribucion-cascada-info">
              <div class="info-header">
                <span class="icono">💧</span>
                <span class="texto">Distribución en Cascada (${{ formatNumber(cliente === 'catarro' ? distribucionAbonos.totalAplicado : totalStash) }}):</span>
              </div>
              
              <div class="distribucion-lista">
                <div v-for="(item, index) in distribucionAbonos.distribucion" :key="index" class="distribucion-item">
                  <div class="distribucion-cuenta">
                    <span class="fecha">{{ item.cuenta.fechaFormateada }}</span>
                    <span class="monto">${{ formatNumber(item.montoAAplicar) }}</span>
                  </div>
                  <div class="distribucion-detalle">
                    Saldo: ${{ formatNumber(item.saldoAntes) }} → ${{ formatNumber(item.saldoDespues) }}
                  </div>
                </div>
              </div>
              
              <div v-if="distribucionAbonos.sobrante > 0" class="sobrante-info">
                {{ cliente === 'catarro' ? 'Se conserva en Stash' : '⚠️ Sobrante sin aplicar' }} ${{ formatNumber(distribucionAbonos.sobrante) }}
              </div>
            </div>
            
            <div v-if="stashItems.length === 0" class="empty-state">
              No hay abonos en el stash
            </div>
            <div v-else class="stash-list">
              <div v-for="item in stashItems" :key="item.id" class="stash-item">
                <div class="item-info">
                  <span class="fecha">{{ formatearFecha(item.fecha) }}</span>
                  <span class="descripcion">{{ item.descripcion }}</span>
                  <span v-if="item.esEfectivo" class="badge-efectivo">Efectivo</span>
                  <span class="monto">${{ formatNumber(item.monto) }}</span>
                </div>
                <div class="item-actions">
                  <div class="fecha-aplicacion">
                    <label class="fecha-label">Aplicar a:</label>
                    <select 
                      v-model="fechasAplicacion[item.id]" 
                      class="select-fecha"
                      @change="onFechaAplicacionChange(item.id)"
                    >
                      <option value="">Seleccionar fecha...</option>
                      <option 
                        v-for="cuenta in cuentasDisponibles" 
                        :key="cuenta.id" 
                        :value="cuenta.id"
                      >
                        {{ cuenta.fechaFormateada }} - ${{ formatNumber(cuenta.saldoPendiente) }}
                      </option>
                    </select>
                  </div>
                  <button @click="eliminarDelStash(item.id)" class="btn-danger-small">
                    ✕
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- Vista Previa de Aplicación -->
          <div v-if="stashItems.length > 0 && saldoActual > 0" class="seccion-preview">
            <h4>Vista Previa de Aplicación</h4>
            <div class="preview-info">
              <p>Aplicaciones programadas:</p>
              <div class="aplicaciones-preview">
                <div v-for="item in stashItems" :key="item.id" class="aplicacion-item">
                  <div class="aplicacion-info">
                    <span class="aplicacion-descripcion">{{ item.descripcion }}</span>
                    <span class="aplicacion-monto">${{ formatNumber(item.monto) }}</span>
                  </div>
                  <div class="aplicacion-fecha">
                    <span v-if="fechasAplicacion[item.id] && fechasAplicacion[item.id] !== ''" class="fecha-seleccionada">
                      → {{ obtenerFechaCuenta(fechasAplicacion[item.id]) }}
                    </span>
                    <span v-else class="fecha-pendiente">
                      ⚠️ Sin fecha seleccionada
                    </span>
                  </div>
                </div>
              </div>
              <div class="preview-calc">
                <div class="calc-row">
                  <span>Saldo Actual:</span>
                  <span>${{ formatNumber(saldoActual) }}</span>
                </div>
                <div class="calc-row">
                  <span>Total Abonos:</span>
                  <span class="verde">-${{ formatNumber(totalStash) }}</span>
                </div>
                <div class="calc-row resultado">
                  <span>Resultado:</span>
                  <span :class="{ positivo: saldoResultante <= 0, negativo: saldoResultante > 0 }">
                    ${{ formatNumber(saldoResultante) }}
                  </span>
                </div>
              </div>
              <div v-if="saldoResultante < 0" class="warning-box">
                {{ cliente === 'catarro' ? 'En cascada se conserva en Stash. Con destino individual queda a favor' : '⚠️ Habrá un sobrante de' }} ${{ formatNumber(Math.abs(saldoResultante)) }}
              </div>
            </div>
          </div>

          <!-- Botones de Acción -->
          <div class="modal-actions">
            <button 
              v-if="stashItems.length > 0 && saldoActual > 0" 
              @click="validarYMostrarConfirmacion" 
              class="btn-aplicar"
              :disabled="isAplicando || !todasFechasSeleccionadas"
            >
              {{ isAplicando ? 'Aplicando...' : 'Aplicar Abonos al Saldo' }}
            </button>
            
            <!-- Botón para aplicar en cascada -->
            <button 
              v-if="stashItems.length > 0 && distribucionAbonos.distribucion.length > 0" 
              @click="aplicarACuentaMasAntigua" 
              class="btn-auto-aplicar"
              :disabled="isAplicando"
              :title="`Aplicar $${formatNumber(cliente === 'catarro' ? distribucionAbonos.totalAplicado : totalStash)} en cascada a ${distribucionAbonos.distribucion.length} cuenta(s)`"
            >
              {{ isAplicando ? 'Aplicando...' : '💧 Aplicar en Cascada' }}
              <span v-if="distribucionAbonos.distribucion.length > 1" class="cascada-count">
                ({{ distribucionAbonos.distribucion.length }} cuentas)
              </span>
            </button>
            
            <button @click="verHistorial = true" class="btn-secondary">
              Historial de Abonos
            </button>
            <button @click="cerrarModal" class="btn-secondary">
              Cerrar
            </button>
          </div>
        </div>
      </div>

    <!-- Modal de Confirmación a nivel de página -->
    <div v-if="mostrarConfirmacion" class="modal-overlay" @click.self="mostrarConfirmacion = false">
        <div class="modal-content confirmacion" @click.stop>
            <h3>⚠️ Confirmación de Aplicación</h3>
            
            <div class="confirmacion-detalle">
              <p><strong>Está a punto de aplicar los siguientes abonos:</strong></p>
              
              <div class="lista-confirmacion">
                <div v-for="item in stashItems" :key="item.id" class="item-confirmacion">
                  <div class="confirmacion-item-info">
                    <span>{{ formatearFecha(item.fecha) }} - {{ item.descripcion }}</span>
                    <span class="confirmacion-fecha-aplicacion">
                      → Aplicar a: {{ obtenerFechaCuenta(fechasAplicacion[item.id]) }}
                    </span>
                  </div>
                  <span>${{ formatNumber(item.monto) }}</span>
                </div>
              </div>
              
              <div class="resumen-confirmacion">
                <p><strong>Resumen:</strong></p>
                <ul>
                  <li>Se aplicará un total de: <strong>${{ formatNumber(totalStash) }}</strong></li>
                  <li>A {{ Object.keys(fechasAplicacion).length }} {{ Object.keys(fechasAplicacion).length === 1 ? 'cuenta' : 'cuentas' }} diferentes</li>
                  <li>Resultado estimado del saldo: <strong :class="{ positivo: saldoResultante <= 0 }">${{ formatNumber(saldoResultante) }}</strong></li>
                </ul>
              </div>
            </div>

            <div class="confirmacion-actions">
              <button @click="aplicarAbonosIndividuales" class="btn-danger">
                Confirmar y Aplicar
              </button>
              <button @click="mostrarConfirmacion = false" class="btn-secondary">
                Cancelar
              </button>
            </div>
        </div>
      </div>

    <!-- Modal de Historial a nivel de página -->
    <div v-if="verHistorial" class="modal-overlay" @click.self="verHistorial = false">
        <div class="modal-content" @click.stop>
          <div class="modal-header">
            <h3>Historial de Abonos</h3>
            <button @click="verHistorial = false" class="btn-close-modal" title="Cerrar">
              ✕
            </button>
          </div>
          
          <div v-if="todosLosAbonos.length === 0" class="empty-state">
            No hay abonos registrados
          </div>
          
          <div v-else>
            <div class="historial-info">
              <p>Mostrando {{ ((paginaActual - 1) * 7) + 1 }}-{{ Math.min(paginaActual * 7, historialPorFecha.length) }} de {{ historialPorFecha.length }} registros</p>
            </div>
            
            <div class="historial-grupos">
              <div
                v-for="grupo in historialPaginado"
                :key="grupo.id"
                class="historial-grupo"
                :class="{ 'grupo-expandido': esGrupoExpandido(grupo.id) }"
              >
              <div class="grupo-header" @click="toggleGrupoHistorial(grupo.id)">
                <div class="grupo-fecha">
                  <span class="grupo-fecha-texto">{{ grupo.fechaLabel }}</span>
                  <span class="grupo-meta">{{ grupo.depositos.length }} {{ grupo.depositos.length === 1 ? 'depósito' : 'depósitos' }}</span>
                </div>
                <div class="grupo-total">${{ formatNumber(grupo.totalMonto) }}</div>
                <button
                  v-if="!grupo.tieneSoloLectura"
                  class="btn-eliminar-grupo"
                  type="button"
                  title="Eliminar todos los abonos de este grupo"
                  @click.stop="eliminarGrupoAbonos(grupo)"
                >
                  🗑️ Eliminar todo
                </button>
                <button class="grupo-toggle" type="button" :aria-expanded="esGrupoExpandido(grupo.id)">
                  <i :class="['fas', esGrupoExpandido(grupo.id) ? 'fa-chevron-up' : 'fa-chevron-down']"></i>
                </button>
              </div>
              <transition name="fade">
                <div v-if="esGrupoExpandido(grupo.id)" class="grupo-detalle">
                  <div v-if="grupo.cuentas.length" class="grupo-resumen">
                    <div
                      v-for="cuenta in grupo.cuentas"
                      :key="cuenta.id"
                      class="grupo-resumen-item"
                    >
                      <div class="resumen-cuenta-info">
                        <span class="resumen-cuenta-fecha">{{ cuenta.fechaCuentaFormateada }}</span>
                        <span class="resumen-cuenta-saldo" v-if="cuenta.saldoAntes !== null">
                          Saldo antes: ${{ formatNumber(cuenta.saldoAntes) }}
                        </span>
                        <span class="resumen-cuenta-saldo" v-if="cuenta.saldoDespues !== null">
                          Saldo después: ${{ formatNumber(cuenta.saldoDespues) }}
                        </span>
                      </div>
                      <div class="resumen-cuenta-monto">
                        ${{ formatNumber(cuenta.total) }}
                      </div>
                    </div>
                  </div>
                  <div class="grupo-abonos">
                    <div
                      v-for="deposito in grupo.depositos"
                      :key="deposito.id"
                      class="deposito-item"
                      :class="{ 'deposito-expandido': esDepositoExpandido(deposito.id) }"
                    >
                      <div class="deposito-main">
                        <div class="abono-left">
                          <template v-if="deposito.editando">
                            <div class="deposito-edit-form">
                              <label>
                                Fecha del depósito
                                <input
                                  type="datetime-local"
                                  v-model="deposito.fechaEditable"
                                  class="input-fecha-registro"
                                >
                              </label>
                              <label>
                                Descripción
                                <input
                                  type="text"
                                  v-model="deposito.descripcionEditable"
                                  class="input-deposito-edit"
                                >
                              </label>
                              <label>
                                Monto total
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  v-model.number="deposito.montoEditable"
                                  class="input-deposito-edit"
                                >
                              </label>
                            </div>
                          </template>
                          <template v-else>
                            <div class="abono-fecha">
                              <span class="fecha-cuenta">{{ deposito.fechaLabel }}</span>
                              <span class="fecha-aplicacion">{{ deposito.aplicaciones.length }} {{ deposito.aplicaciones.length === 1 ? 'aplicación' : 'aplicaciones' }}</span>
                            </div>
                            <div class="abono-descripcion">{{ deposito.descripcion }}</div>
                            <div class="abono-aplicacion">
                              Aplicado a {{ deposito.cuentas.length }} {{ deposito.cuentas.length === 1 ? 'nota' : 'notas' }}
                            </div>
                            <div v-if="deposito.origenDescripcion" class="abono-origen">{{ deposito.origenDescripcion }}</div>
                          </template>
                        </div>
                        <div class="abono-right">
                          <div class="abono-monto">${{ formatNumber(deposito.totalMonto) }}</div>
                          <template v-if="deposito.editando">
                            <button
                              @click.stop="guardarDepositoHistorial(deposito)"
                              class="btn-guardar-fecha"
                              type="button"
                              :disabled="deposito.guardando || !deposito.fechaEditable || !deposito.descripcionEditable || deposito.montoEditable <= 0"
                            >
                              {{ deposito.guardando ? 'Guardando...' : 'Guardar' }}
                            </button>
                            <button
                              @click.stop="cancelarEdicionDeposito(deposito)"
                              class="btn-cancelar-fecha"
                              type="button"
                              :disabled="deposito.guardando"
                            >
                              Cancelar
                            </button>
                          </template>
                          <button
                            v-else-if="!deposito.soloLectura"
                            @click.stop="iniciarEdicionDeposito(deposito)"
                            class="btn-editar-fecha"
                            type="button"
                          >
                            Editar
                          </button>
                          <button
                            v-if="!deposito.editando"
                            @click.stop="toggleDepositoHistorial(deposito.id)"
                            class="btn-desglosar-deposito"
                            type="button"
                            :aria-expanded="esDepositoExpandido(deposito.id)"
                          >
                            {{ esDepositoExpandido(deposito.id) ? 'Ocultar' : 'Desglosar' }}
                          </button>
                        </div>
                      </div>
                      <transition name="fade">
                        <div v-if="esDepositoExpandido(deposito.id)" class="deposito-desglose">
                          <div
                            v-for="abono in deposito.aplicaciones"
                            :key="abono.uniqueId"
                            class="abono-item abono-desglose-item"
                          >
                            <div class="abono-main">
                              <div class="abono-left">
                                <div class="abono-fecha">
                                  <span class="fecha-cuenta">{{ abono.fechaCuentaFormateada }}</span>
                                  <div class="historial-fecha-aplicacion">
                                    <template v-if="abono.editandoFecha">
                                      <label class="editar-fecha-label">
                                        Fecha de registro
                                        <input
                                          type="datetime-local"
                                          v-model="abono.fechaEditable"
                                          class="input-fecha-registro"
                                        >
                                      </label>
                                      <div class="acciones-edicion-fecha">
                                        <button
                                          class="btn-guardar-fecha"
                                          :disabled="abono.guardandoFecha || !abono.fechaEditable"
                                          @click.stop="guardarFechaHistorial(abono)"
                                        >
                                          {{ abono.guardandoFecha ? 'Guardando...' : 'Guardar' }}
                                        </button>
                                        <button
                                          class="btn-cancelar-fecha"
                                          :disabled="abono.guardandoFecha"
                                          @click.stop="cancelarEdicionFechaHistorial(abono)"
                                        >
                                          Cancelar
                                        </button>
                                      </div>
                                    </template>
                                    <template v-else>
                                      <span>{{ formatearFechaHora(abono.fechaAplicacion) }}</span>
                                      <button
                                        v-if="!abono.soloLectura"
                                        class="btn-editar-fecha"
                                        title="Editar fecha de registro"
                                        @click.stop="iniciarEdicionFechaHistorial(abono)"
                                      >
                                        Editar
                                      </button>
                                    </template>
                                  </div>
                                </div>
                                <div class="abono-aplicacion">
                                  Aplicado a: {{ abono.fechaCuentaFormateada || 'Sin nota' }}
                                </div>
                              </div>
                              <div class="abono-right">
                                <div class="abono-monto">${{ formatNumber(abono.monto) }}</div>
                                <button
                                  v-if="!abono.soloLectura"
                                  @click.stop="eliminarAbonoIndividual(abono)"
                                  class="btn-eliminar-abono"
                                  title="Eliminar abono"
                                >
                                  🗑️
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </transition>
                    </div>
                  </div>
                </div>
              </transition>
            </div>
          </div>
          
          <!-- Controles de Paginación -->
          <div v-if="totalPaginas > 1" class="paginacion">
            <button 
              @click="paginaAnterior" 
              :disabled="paginaActual === 1"
              class="btn-paginacion"
            >
              ← Anterior
            </button>
            
            <div class="paginas-numeros">
              <button
                v-for="pagina in totalPaginas"
                :key="pagina"
                @click="cambiarPagina(pagina)"
                :class="['btn-numero-pagina', { 'activa': pagina === paginaActual }]"
              >
                {{ pagina }}
              </button>
            </div>
            
            <button 
              @click="paginaSiguiente" 
              :disabled="paginaActual === totalPaginas"
              class="btn-paginacion"
            >
              Siguiente →
            </button>
          </div>
          </div>
          
          <div class="modal-actions">
            <button @click="verHistorial = false" class="btn-secondary">
              Cerrar
            </button>
        </div>
        </div>
      </div>
  </span>
</template>

<script>
import { ref, computed, onMounted, watch } from 'vue'
import { collection, addDoc, deleteDoc, doc, getDocs, getDoc, query, orderBy, limit, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '@/firebase'
import { formatearFecha, formatNumber } from '@/utils/formatters';
import { leerCuentasCatarro } from '@/services/movimientosCatarro'
import { centavosCatarro, encadenarSaldosCatarro, ventaCatarro } from '@/utils/saldosCatarro'
import { aplicarStashCatarro, distribuirStashCatarro, modificarAbonosCatarro } from '@/services/stashCatarro'
import { montoValidoCatarro } from '@/utils/fechaAbonoCatarro'
import { esAbonoAutomaticoOzuna } from '@/utils/ozunaCuentaNota';

export default {
  name: 'StashModalV2',
  props: {
    antesDeAbrir: { type: Function, default: null },
    cliente: {
      type: String,
      required: true
    },
    renderTrigger: {
      type: Boolean,
      default: true
    }
  },
  setup(props) {
    let originalesCatarro = []
    // Estados principales
    const showModal = ref(false)
    const mostrarConfirmacion = ref(false)
    const verHistorial = ref(false)
    const isAplicando = ref(false)
    const mostrarSeleccionFechas = ref(false)
    const paginaActual = ref(1)
    const elementosPorPagina = 7
    
    // Datos
    const stashItems = ref([])
    const saldoActual = ref(0)
    const historialAplicaciones = ref([])
    const cuentasDisponibles = ref([])
    const fechasAplicacion = ref({}) // { itemId: cuentaId }
    const todosLosAbonos = ref([]) // Lista de todos los abonos aplicados
    
    // Función para obtener fecha actual en zona horaria local
    const obtenerFechaLocal = () => {
      const fecha = new Date()
      const year = fecha.getFullYear()
      const month = String(fecha.getMonth() + 1).padStart(2, '0')
      const day = String(fecha.getDate()).padStart(2, '0')
      return `${year}-${month}-${day}`
    }
    
    // Formularios
    const metodosPago = ['Transferencia', 'Deposito', 'Efectivo']

    const nuevoAbono = ref({
      fecha: obtenerFechaLocal(),
      metodo: metodosPago[0],
      descripcion: '',
      monto: null,
      esEfectivo: false
    })
    
    // Computed
    const clienteNombre = computed(() => {
      return props.cliente.charAt(0).toUpperCase() + props.cliente.slice(1)
    })
    
    const totalStash = computed(() => {
      if (props.cliente === 'catarro') return stashItems.value.reduce((s, i) => s + centavosCatarro(i.monto), 0) / 100
      return stashItems.value.reduce((sum, item) => sum + (item.monto || 0), 0)
    })
    
    const saldoResultante = computed(() => {
      if (props.cliente === 'catarro') return (centavosCatarro(saldoActual.value) - centavosCatarro(totalStash.value)) / 100
      return saldoActual.value - totalStash.value
    })
    
    const todasFechasSeleccionadas = computed(() => {
      return stashItems.value.every(item => fechasAplicacion.value[item.id] && fechasAplicacion.value[item.id] !== '')
    })
    
    const cuentaMasAntiguaNoPagada = computed(() => {
      if (cuentasDisponibles.value.length === 0) return null
      // Ordenar por fecha ascendente para obtener la más antigua
      const cuentasOrdenadas = [...cuentasDisponibles.value].sort((a, b) => new Date(a.fecha) - new Date(b.fecha))
      return cuentasOrdenadas[0] || null
    })
    
    const cuentasOrdenadasPorFecha = computed(() => {
      return [...cuentasDisponibles.value].sort((a, b) => new Date(a.fecha) - new Date(b.fecha))
    })
    
    const distribucionAbonos = computed(() => {
      if (props.cliente === 'catarro') return distribuirStashCatarro(cuentasDisponibles.value, stashItems.value)
      if (stashItems.value.length === 0 || cuentasOrdenadasPorFecha.value.length === 0) {
        return { distribucion: [], totalAplicado: 0, sobrante: 0 }
      }
      
      const totalStashValue = totalStash.value
      let montoRestante = totalStashValue
      const distribucion = []
      
      // Simular la distribución en cascada con los saldos actuales disponibles
      for (const cuenta of cuentasOrdenadasPorFecha.value) {
        if (montoRestante <= 0) break
        
        // Usar el saldo pendiente de la cuenta (nota)
        const saldoCuenta = cuenta.saldoPendiente
        
        // Solo procesar cuentas que tengan saldo pendiente
        if (saldoCuenta <= 0) continue
        
        // Calcular cuánto se puede aplicar a esta cuenta
        const montoAAplicar = Math.min(montoRestante, saldoCuenta)
        
        if (montoAAplicar > 0) {
          distribucion.push({
            cuenta,
            montoAAplicar: Math.round(montoAAplicar * 100) / 100, // Redondear a 2 decimales
            saldoAntes: saldoCuenta,
            saldoDespues: Math.max(0, saldoCuenta - montoAAplicar) // Asegurar que no sea negativo
          })
          montoRestante -= montoAAplicar
        }
      }
      
      return {
        distribucion,
        totalAplicado: Math.round((totalStashValue - montoRestante) * 100) / 100,
        sobrante: Math.round(montoRestante * 100) / 100
      }
    })

    const historialPorFecha = computed(() => {
      const gruposMap = new Map()

      const crearClaveDeposito = (abono) => {
        if (abono.stashItemId) return `stash-${abono.stashItemId}`
        if (props.cliente === 'catarro') return abono.uniqueId
        const fechaDeposito = obtenerClaveFecha(abono.fechaOriginalStash || abono.fechaOriginal || abono.fechaAplicacion || abono.fecha)
        const descripcion = (abono.descripcion || 'Sin descripción').toLowerCase().trim()
        const tipoPago = abono.esEfectivo ? 'efectivo' : 'deposito'
        return `${fechaDeposito || 'sin-fecha'}-${descripcion}-${tipoPago}`
      }

      todosLosAbonos.value.forEach(abono => {
        const fechaClave = obtenerClaveFecha(
          abono.fechaOriginalStash || abono.fecha || abono.fechaAplicacion || abono.fechaCuenta
        )
        if (!fechaClave) return

        if (!gruposMap.has(fechaClave)) {
          gruposMap.set(fechaClave, {
            id: fechaClave,
            fechaISO: fechaClave,
            totalMonto: 0,
            abonos: [],
            depositos: new Map(),
            cuentas: new Map()
          })
        }

        const grupo = gruposMap.get(fechaClave)
        const monto = Number(abono.monto) || 0
        grupo.totalMonto += monto
        grupo.abonos.push(abono)

        const depositoKey = crearClaveDeposito(abono)
        if (!grupo.depositos.has(depositoKey)) {
          grupo.depositos.set(depositoKey, {
            id: `${fechaClave}-${depositoKey}`,
            fechaISO: abono.fechaOriginalStash || abono.fechaOriginal || abono.fechaAplicacion || abono.fechaCuenta,
            fechaLabel: formatearFechaHora(abono.fechaOriginalStash || abono.fechaOriginal || abono.fechaAplicacion || abono.fechaCuenta),
            descripcion: abono.descripcion || 'Sin descripción',
            origenDescripcion: abono.origenDescripcion,
            totalMonto: 0,
            aplicaciones: [],
            cuentas: new Map()
          })
        }

        const deposito = grupo.depositos.get(depositoKey)
        deposito.totalMonto += monto
        deposito.aplicaciones.push(abono)
        if (abono.cuentaId && !deposito.cuentas.has(abono.cuentaId)) {
          deposito.cuentas.set(abono.cuentaId, {
            id: abono.cuentaId,
            fechaCuentaFormateada: abono.fechaCuentaFormateada
          })
        }

        const cuentaKey = abono.cuentaId || `sin-cuenta-${abono.uniqueId}`
        if (!grupo.cuentas.has(cuentaKey)) {
          grupo.cuentas.set(cuentaKey, {
            id: cuentaKey,
            cuentaId: abono.cuentaId,
            fechaCuentaFormateada: abono.fechaCuentaFormateada,
            total: 0,
            saldoAntes: abono.cuentaSaldoAnterior ?? null,
            saldoDespues: abono.cuentaSaldoDespues ?? null
          })
        }

        const resumenCuenta = grupo.cuentas.get(cuentaKey)
        resumenCuenta.total += monto

        if (resumenCuenta.saldoAntes === null && abono.cuentaSaldoAnterior !== undefined) {
          resumenCuenta.saldoAntes = abono.cuentaSaldoAnterior ?? null
        }
        if (resumenCuenta.saldoDespues === null && abono.cuentaSaldoDespues !== undefined) {
          resumenCuenta.saldoDespues = abono.cuentaSaldoDespues ?? null
        }
      })

      const grupos = Array.from(gruposMap.values()).map(grupo => ({
        id: grupo.id,
        fechaISO: grupo.fechaISO,
        fechaLabel: formatearFechaHistorialCabecera(grupo.fechaISO),
        totalMonto: grupo.totalMonto,
        cuentas: Array.from(grupo.cuentas.values()),
        tieneSoloLectura: grupo.abonos.some(abono => abono.soloLectura),
        abonos: grupo.abonos.sort((a, b) => new Date(b.fechaAplicacion) - new Date(a.fechaAplicacion)),
        depositos: Array.from(grupo.depositos.values())
          .map(deposito => ({
            ...deposito,
            totalMonto: Math.round(deposito.totalMonto * 100) / 100,
            soloLectura: deposito.aplicaciones.some(abono => abono.soloLectura),
            cuentas: Array.from(deposito.cuentas.values()),
            aplicaciones: deposito.aplicaciones.sort((a, b) => new Date(a.fechaCuenta) - new Date(b.fechaCuenta))
          }))
          .sort((a, b) => new Date(b.fechaISO) - new Date(a.fechaISO))
      }))

      return grupos.sort((a, b) => new Date(b.fechaISO) - new Date(a.fechaISO))
    })

    const totalPaginas = computed(() => {
      return Math.ceil(historialPorFecha.value.length / elementosPorPagina)
    })

    const historialPaginado = computed(() => {
      const inicio = (paginaActual.value - 1) * elementosPorPagina
      const fin = inicio + elementosPorPagina
      return historialPorFecha.value.slice(inicio, fin)
    })
    
    // Métodos
    const esFechaSoloDia = (valor) => /^\d{4}-\d{2}-\d{2}$/.test(String(valor || '').trim())

    const parseFechaLocalSeguro = (valor) => {
      if (!valor) return null
      const str = String(valor).trim()
      if (esFechaSoloDia(str)) {
        const [y, m, d] = str.split('-').map(Number)
        return new Date(y, m - 1, d, 0, 0, 0, 0)
      }
      const dt = new Date(str)
      return Number.isNaN(dt.getTime()) ? null : dt
    }

    const formatearFechaHora = (fecha) => {
      if (!fecha) return ''
      const dateObj = parseFechaLocalSeguro(fecha)
      if (!dateObj) return ''
      const esFechaPlano =
        dateObj.getHours() === 0 &&
        dateObj.getMinutes() === 0 &&
        dateObj.getSeconds() === 0

      if (esFechaPlano) {
        return dateObj.toLocaleDateString('es-ES', {
          day: 'numeric',
          month: 'short',
          year: 'numeric'
        })
      }

      return dateObj.toLocaleString('es-ES')
    }

    const formatearFechaHistorialCabecera = (fecha) => {
      if (!fecha) return ''
      const dateObj = new Date(fecha)
      if (Number.isNaN(dateObj.getTime())) {
        return ''
      }
      return dateObj.toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC'
      })
    }

    const formatearFechaDia = (fecha) => {
      if (!fecha) return ''
      const dt = new Date(fecha)
      const hoy = new Date()
      const ayer = new Date(hoy)
      ayer.setDate(ayer.getDate() - 1)
      
      // Comparar solo fecha sin hora usando UTC para evitar desfase
      const fechaDt = new Date(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate())
      const fechaHoy = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
      const fechaAyer = new Date(ayer.getFullYear(), ayer.getMonth(), ayer.getDate())
      
      if (fechaDt.getTime() === fechaHoy.getTime()) {
        return 'Hoy'
      } else if (fechaDt.getTime() === fechaAyer.getTime()) {
        return 'Ayer'
      } else {
        return dt.toLocaleDateString('es-ES', {
          day: 'numeric',
          month: 'short',
          year: dt.getUTCFullYear() !== hoy.getFullYear() ? 'numeric' : undefined,
          timeZone: 'UTC'
        })
      }
    }
    
    const formatearHora = (fecha) => {
      if (!fecha) return ''
      return new Date(fecha).toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit'
      })
    }

    const normalizarFechaSeleccionada = (fecha) => {
      if (!fecha) {
        return new Date().toISOString()
      }

      if (fecha.includes('T')) {
        return fecha
      }

      const [year, month, day] = fecha.split('-').map(Number)
      if (!year || !month || !day) {
        return new Date().toISOString()
      }

      const pad = (value) => String(value).padStart(2, '0')
      return `${year}-${pad(month)}-${pad(day)}T00:00:00`
    }

    const obtenerClaveFecha = (fecha) => {
      if (!fecha) return ''
      const dateObj = parseFechaLocalSeguro(fecha)
      if (!dateObj) return ''
      const pad = (value) => String(value).padStart(2, '0')
      const year = dateObj.getUTCFullYear()
      const month = pad(dateObj.getUTCMonth() + 1)
      const day = pad(dateObj.getUTCDate())
      return `${year}-${month}-${day}`
    }

    const formatearFechaHoraEditable = (fecha) => {
      if (!fecha) return ''
      const dateObj = new Date(fecha)
      if (Number.isNaN(dateObj.getTime())) {
        return ''
      }

      const pad = (value) => String(value).padStart(2, '0')
      const year = dateObj.getFullYear()
      const month = pad(dateObj.getMonth() + 1)
      const day = pad(dateObj.getDate())
      const hours = pad(dateObj.getHours())
      const minutes = pad(dateObj.getMinutes())
      return `${year}-${month}-${day}T${hours}:${minutes}`
    }
    
    const verDetalleHistorial = (registro) => {
      registro.mostrarDetalle = !registro.mostrarDetalle
    }
    
    const obtenerFechaCuenta = (cuentaId) => {
      if (!cuentaId || cuentaId === '') return 'Sin fecha seleccionada'
      const cuenta = cuentasDisponibles.value.find(c => c.id === cuentaId)
      return cuenta ? cuenta.fechaFormateada : 'Fecha no encontrada'
    }
    
    const onFechaAplicacionChange = (itemId) => {
      // Forzar actualización reactiva
      const valorSeleccionado = fechasAplicacion.value[itemId]
      console.log(`Fecha de aplicación cambiada para item ${itemId}:`, valorSeleccionado)
      
      // Trigger reactivity update
      fechasAplicacion.value = { ...fechasAplicacion.value }
    }
    
    const cargarStash = async () => {
      try {
        const q = query(
          collection(db, `stash_${props.cliente}`),
          orderBy('fecha', 'desc')
        )
        const snapshot = await getDocs(q)
        if (props.cliente === 'catarro' && snapshot.metadata?.fromCache) throw new Error('Stash sin conexión')
        stashItems.value = snapshot.docs.map(doc => {
          const data = doc.data() || {}
          return {
            ...data,
            id: doc.id,
            esEfectivo: !!data.esEfectivo
          }
        })
        
        // Inicializar fechasAplicacion para nuevos items
        stashItems.value.forEach(item => {
          if (!fechasAplicacion.value[item.id]) {
            fechasAplicacion.value[item.id] = ''
          }
        })
      } catch (error) {
        if (props.cliente === 'catarro') throw error
        console.error('Error cargando stash:', error)
      }
    }
    
    const cargarSaldoActual = async () => {
      if (props.cliente === 'catarro') return cargarCatarro()
      try {
        const collectionName = `cuentas${props.cliente.charAt(0).toUpperCase() + props.cliente.slice(1)}`
        const q = query(
          collection(db, collectionName),
          orderBy('fecha', 'desc'),
          limit(1)
        )
        const snapshot = await getDocs(q)
        
        if (!snapshot.empty) {
          const data = snapshot.docs[0].data()
          // Usar el campo persistido o calcularlo
          if (typeof data.nuevoSaldoAcumulado === 'number') {
            saldoActual.value = data.nuevoSaldoAcumulado
          } else {
            const totalCobros = (data.cobros || []).reduce((s, c) => s + (parseFloat(c.monto) || 0), 0)
            const totalCorrecciones = (data.correcciones || []).reduce((s, c) => s + (parseFloat(c.monto) || 0), 0)
            const totalAbonos = (data.abonos || []).reduce((s, a) => s + (parseFloat(a.monto) || 0), 0)
            const totalDia = (data.totalGeneralVenta || 0) - totalCobros - totalCorrecciones - totalAbonos
            saldoActual.value = (data.saldoAcumuladoAnterior || 0) + totalDia
          }
        } else {
          saldoActual.value = 0
        }
      } catch (error) {
        console.error('Error cargando saldo:', error)
        saldoActual.value = 0
      }
    }
    
    const cargarHistorial = async () => {
      try {
        const q = query(
          collection(db, `historial_aplicaciones_${props.cliente}`),
          orderBy('fechaAplicacion', 'desc'),
          limit(20)
        )
        const snapshot = await getDocs(q)
        historialAplicaciones.value = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
          mostrarDetalle: false  // Agregar estado para expandir/colapsar
        }))
      } catch (error) {
        console.error('Error cargando historial:', error)
      }
    }
    
    const cargarTodosLosAbonos = async () => {
      try {
        const collectionName = `cuentas${props.cliente.charAt(0).toUpperCase() + props.cliente.slice(1)}`
        const q = query(
          collection(db, collectionName),
          orderBy('fecha', 'desc'),
          limit(50) // Cargar las últimas 50 cuentas para buscar abonos
        )
        const snapshot = await getDocs(q)
        
        mostrarAbonos(snapshot.docs.map(d => ({ ...d.data(), id: d.id })))
      } catch (error) {
        console.error('Error cargando todos los abonos:', error)
      }
    }

    const mostrarAbonos = cuentas => {
        const abonos = []
        cuentas.forEach(cuentaData => {
          const cuentaId = cuentaData.id
          const fechaCuenta = cuentaData.fecha
          const fechaCuentaFormateada = formatearFecha(fechaCuenta)
          
          if (cuentaData.abonos && cuentaData.abonos.length > 0) {
            cuentaData.abonos.forEach((abono, index) => {
              // Ozuna: sus abonos se registran directo en las notas, así que
              // cuentan todos menos los que el embarque calcula solo por las
              // taras vendidas ("Venta de limpio/crudo: N taras × $100").
              if (props.cliente === 'ozuna' && esAbonoAutomaticoOzuna(abono)) {
                return
              }
              const fechaBase =
                abono.fechaOriginalStash ||
                (props.cliente === 'catarro' && abono.fechaAbono) ||
                abono.fecha ||
                abono.fechaAplicacion ||
                abono.fechaRegistro ||
                fechaCuenta ||
                new Date().toISOString()

              const fechaAplicacion = normalizarFechaSeleccionada(fechaBase)
              // Abono capturado en la nota (no vino del Stash): se ve en el
              // historial pero se edita o borra desde la nota.
              const soloLectura = props.cliente === 'ozuna' && !abono.stashItemId

              abonos.push({
                uniqueId: `${cuentaId}_${index}_${abono.id || Date.now()}`,
                cuentaId,
                fechaCuenta,
                fechaCuentaFormateada,
                fechaAplicacion,
                fechaOriginal: fechaBase,
                fechaOriginalStash: abono.fechaOriginalStash || null,
                cuentaTotal: cuentaData.totalGeneralVenta || 0,
                cuentaSaldoAnterior: typeof cuentaData.saldoAcumuladoAnterior === 'number' ? cuentaData.saldoAcumuladoAnterior : null,
                cuentaSaldoDespues: typeof cuentaData.nuevoSaldoAcumulado === 'number' ? cuentaData.nuevoSaldoAcumulado : null,
                descripcion: abono.descripcion || 'Sin descripción',
                monto: abono.monto || 0,
                abonoId: abono.id,
                abonoIndex: index,
                stashItemId: abono.stashItemId || null,
                esEfectivo: !!abono.esEfectivo,
                esAplicacionIndividual: abono.esAplicacionIndividual || false,
                soloLectura,
                origenDescripcion: soloLectura || (props.cliente === 'catarro' && !abono.stashItemId)
                  ? 'Registrado en la nota'
                  : abono.fechaOriginalStash
                    ? `Stash (${formatearFecha(abono.fechaOriginalStash)})`
                    : (abono.esAplicacionIndividual ? 'Aplicación individual' : 'Aplicación en cascada')
              })
            })
          }
        })
        
        // Ordenar por fecha de aplicación más reciente
        const ordenados = abonos.sort((a, b) => 
          new Date(b.fechaAplicacion) - new Date(a.fechaAplicacion)
        )

        todosLosAbonos.value = ordenados.map(item => ({
          ...item,
          fechaAplicacion: item.fechaAplicacion,
          fechaEditable: formatearFechaHoraEditable(item.fechaAplicacion),
          editandoFecha: false,
          guardandoFecha: false
        }))

        historialGruposExpandidos.value = {}
        historialDepositosExpandidos.value = {}
    }

    // Un solo corte para el saldo, la lista de destinos y el historial.
    const cargarCatarro = async () => {
      const [cuentas] = await Promise.all([leerCuentasCatarro(db), cargarStash()])
      originalesCatarro = cuentas
      const cadena = encadenarSaldosCatarro(cuentas)
      saldoActual.value = cadena.length ? cadena[cadena.length - 1].nuevoSaldoAcumulado : 0
      cuentasDisponibles.value = cadena.filter(c => !c.estadoPagado).map(c => ({
        id: c.id, fecha: c.fecha, fechaFormateada: formatearFecha(c.fecha),
        pendienteNota: c.pendienteNota, saldoPendiente: c.pendienteNota
      }))
      fechasAplicacion.value = {}
      mostrarAbonos(cadena.map(c => ({ ...c, totalGeneralVenta: ventaCatarro(c) })))
    }

    const guardarMovimientoCatarro = async (guardar, mensaje) => {
      if (isAplicando.value) return
      isAplicando.value = true
      mostrarConfirmacion.value = false
      let confirmado = false
      try {
        const resultado = await guardar()
        confirmado = true
        await cargarCatarro()
        alert(mensaje(resultado))
      } catch (error) {
        cerrarModal()
        alert(confirmado ? 'Movimiento guardado. Vuelve a abrir Stash para actualizar los saldos.'
          : 'No se guardó el movimiento. ' + error.message)
      } finally {
        isAplicando.value = false
      }
    }

    const aplicarCatarro = destinos => guardarMovimientoCatarro(
      () => aplicarStashCatarro(db, originalesCatarro, stashItems.value, destinos),
      ({ total, sobrante, saldo }) => 'Aplicado $' + formatNumber(total) +
        (sobrante ? '\nDisponible en Stash $' + formatNumber(sobrante) : '') +
        (saldo < 0 ? '\nA favor $' : '\nPendiente $') + formatNumber(Math.abs(saldo))
    )

    const borrarAbonosCatarro = partes => {
      const total = partes.reduce((s, p) => s + centavosCatarro(p.monto), 0) / 100
      if (!confirm('¿Eliminar ' + partes.length + ' abono(s) por $' + formatNumber(total) +
        '? Los demás abonos permanecerán en sus notas.')) return
      return guardarMovimientoCatarro(
        () => modificarAbonosCatarro(db, originalesCatarro, partes),
        () => 'Abonos eliminados y saldos actualizados.'
      )
    }
    
    const cargarCuentasDisponibles = async () => {
      if (props.cliente === 'catarro') return cargarCatarro()
      try {
        const collectionName = `cuentas${props.cliente.charAt(0).toUpperCase() + props.cliente.slice(1)}`
        const q = query(
          collection(db, collectionName),
          orderBy('fecha', 'desc'),
          limit(50) // Aumentar límite para tener más opciones antes del filtro
        )
        const snapshot = await getDocs(q)

        // Ozuna usa un modelo de saldo acumulativo (no tiene totalGeneralVenta ni estadoPagado
        // por día), por lo que el filtro genérico de "saldo pendiente" descartaría todas las
        // cuentas. Se listan todas las cuentas con su saldo acumulado guardado.
        if (props.cliente === 'ozuna') {
          cuentasDisponibles.value = snapshot.docs
            .map(doc => {
              const data = doc.data() || {}
              const saldoAcumulado = Number(data.nuevoSaldoAcumulado) || 0
              return {
                id: doc.id,
                fecha: data.fecha,
                totalGeneralVenta: 0,
                fechaFormateada: formatearFecha(data.fecha),
                estadoPagado: false,
                nuevoSaldoAcumulado: saldoAcumulado,
                saldoPendiente: saldoAcumulado
              }
            })
            .filter(cuenta => cuenta.fecha)
            .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
          return
        }

        // Filtrar solo las cuentas que NO están pagadas
        cuentasDisponibles.value = snapshot.docs
          .map(doc => {
            const data = doc.data() || {}
            const totalGeneralVenta = data.totalGeneralVenta || 0
            const totalCobros = (data.cobros || []).reduce((sum, cobro) => sum + (parseFloat(cobro.monto) || 0), 0)
            const totalCorrecciones = (data.correcciones || []).reduce((sum, c) => sum + (parseFloat(c.monto) || 0), 0)
            const totalAbonos = (data.abonos || []).reduce((sum, abono) => sum + (parseFloat(abono.monto) || 0), 0)
            const saldoPendiente = totalGeneralVenta - totalCobros - totalCorrecciones - totalAbonos
            return {
              id: doc.id,
              fecha: data.fecha,
              totalGeneralVenta,
              fechaFormateada: formatearFecha(data.fecha),
              estadoPagado: data.estadoPagado,
              nuevoSaldoAcumulado: data.nuevoSaldoAcumulado || 0,
              saldoPendiente
            }
          })
          .filter(cuenta => {
            // Filtrar cuentas que NO estén pagadas y tengan saldo pendiente en la nota
            return !cuenta.estadoPagado && cuenta.saldoPendiente > 0
          })
          .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
      } catch (error) {
        console.error('Error cargando cuentas disponibles:', error)
      }
    }
    
    const formatearFechaDescripcion = (fechaISO) => {
      if (!fechaISO) return ''
      const [year, month, day] = fechaISO.split('-')
      return `${day}/${month}/${year}`
    }

    const construirDescripcionAutomatica = () => {
      const fechaISO = nuevoAbono.value.fecha || obtenerFechaLocal()
      const fechaFormateada = formatearFechaDescripcion(fechaISO)
      const metodo = (nuevoAbono.value.metodo || '').trim()
      return metodo ? `${fechaFormateada} - ${metodo}` : `${fechaFormateada}`
    }

    const actualizarDescripcionAutomatica = () => {
      nuevoAbono.value.descripcion = construirDescripcionAutomatica()
      nuevoAbono.value.esEfectivo = nuevoAbono.value.metodo === 'Efectivo'
    }

    const agregarAlStash = async () => {
      if (props.cliente === 'catarro' && !montoValidoCatarro(nuevoAbono.value.monto)) {
        alert('Ingresa un importe positivo con hasta dos decimales.')
        return
      }
      if (!nuevoAbono.value.fecha || !nuevoAbono.value.descripcion || !nuevoAbono.value.monto) {
        alert('Por favor complete todos los campos')
        return
      }
      
      try {
        const fechaNormalizada = normalizarFechaSeleccionada(nuevoAbono.value.fecha)
        const docRef = await addDoc(collection(db, `stash_${props.cliente}`), {
          fecha: nuevoAbono.value.fecha,
          descripcion: nuevoAbono.value.descripcion,
          monto: Number(nuevoAbono.value.monto),
          fechaCreacion: fechaNormalizada,
          esEfectivo: !!nuevoAbono.value.esEfectivo,
          metodo: nuevoAbono.value.metodo || ''
        })
        
        const nuevoItem = {
          id: docRef.id,
          fecha: nuevoAbono.value.fecha,
          descripcion: nuevoAbono.value.descripcion,
          monto: Number(nuevoAbono.value.monto),
          esEfectivo: !!nuevoAbono.value.esEfectivo,
          metodo: nuevoAbono.value.metodo || ''
        }
        
        stashItems.value.unshift(nuevoItem)
        
        // Inicializar fecha de aplicación para el nuevo item
        fechasAplicacion.value[docRef.id] = ''
        
        // Limpiar formulario
        nuevoAbono.value = {
          fecha: obtenerFechaLocal(),
          metodo: metodosPago[0],
          descripcion: '',
          monto: null,
          esEfectivo: false
        }

        actualizarDescripcionAutomatica()
        
        alert('Abono agregado al stash')
      } catch (error) {
        console.error('Error agregando al stash:', error)
        alert('Error al agregar el abono')
      }
    }
    
    const eliminarDelStash = async (id) => {
      if (!confirm('¿Eliminar este abono del stash?')) return
      
      try {
        await deleteDoc(doc(db, `stash_${props.cliente}`, id))
        stashItems.value = stashItems.value.filter(item => item.id !== id)
        delete fechasAplicacion.value[id]
      } catch (error) {
        console.error('Error eliminando del stash:', error)
        alert('Error al eliminar')
      }
    }
    
    const validarYMostrarConfirmacion = () => {
      if (!todasFechasSeleccionadas.value) {
        alert('Por favor selecciona una fecha de aplicación para todos los abonos del stash.')
        return
      }
      mostrarConfirmacion.value = true
    }
    
    const aplicarACuentaMasAntigua = async () => {
      if (!cuentaMasAntiguaNoPagada.value) {
        alert('No hay cuentas pendientes de pago disponibles.')
        return
      }
      
      if (stashItems.value.length === 0) {
        alert('No hay abonos en el stash para aplicar.')
        return
      }
      
      const distribucion = distribucionAbonos.value
      
      // Crear mensaje de confirmación detallado
      const importe = props.cliente === 'catarro' ? distribucion.totalAplicado : totalStash.value
      let mensajeConfirmacion = `Se aplicarán $${formatNumber(importe)} del stash de la siguiente manera:\n\n`
      
      distribucion.distribucion.forEach((item, index) => {
        mensajeConfirmacion += `${index + 1}. ${item.cuenta.fechaFormateada}: $${formatNumber(item.montoAAplicar)}\n`
        mensajeConfirmacion += `   Saldo antes: $${formatNumber(item.saldoAntes)}\n`
        mensajeConfirmacion += `   Saldo después: $${formatNumber(item.saldoDespues)}\n\n`
      })
      
      if (distribucion.sobrante > 0) {
        mensajeConfirmacion += `⚠️ Sobrante sin aplicar: $${formatNumber(distribucion.sobrante)}\n`
        mensajeConfirmacion += `(No hay más cuentas pendientes)\n\n`
      }
      
      mensajeConfirmacion += '¿Continuar con la aplicación?'
      
      const confirmacion = confirm(mensajeConfirmacion)
      if (!confirmacion) return
      
      if (props.cliente === 'catarro') return aplicarCatarro(null)
      try {
        await aplicarAbonosEnCascada()
        
        let mensajeExito = `Abonos aplicados exitosamente:\n`
        distribucion.distribucion.forEach((item, index) => {
          mensajeExito += `• ${item.cuenta.fechaFormateada}: $${formatNumber(item.montoAAplicar)}\n`
        })
        
        if (distribucion.sobrante > 0) {
          mensajeExito += `\n⚠️ Sobrante: $${formatNumber(distribucion.sobrante)}`
        }
        
        alert(mensajeExito)
      } catch (error) {
        console.error('Error aplicando abonos en cascada:', error)
        alert('Error al aplicar los abonos. Por favor, intente nuevamente.')
      }
    }
    
    const aplicarAbonosEnCascada = async () => {
      if (isAplicando.value) return
      
      isAplicando.value = true
      
      try {
        const collectionName = `cuentas${props.cliente.charAt(0).toUpperCase() + props.cliente.slice(1)}`
        const abonosAplicados = []
        
        // Obtener cuentas ordenadas por fecha (más antigua primero)
        const cuentasOrdenadas = [...cuentasOrdenadasPorFecha.value]
        
        // Crear una cola de abonos pendientes (copiar el stash)
        const abonosPendientes = stashItems.value.map(item => ({
          ...item,
          montoRestante: item.monto
        }))
        
        console.log('Iniciando aplicación en cascada:', {
          totalStash: totalStash.value,
          cuentasDisponibles: cuentasOrdenadas.length,
          abonosPendientes: abonosPendientes.length
        })
        
        // Procesar cada cuenta secuencialmente
        for (const cuenta of cuentasOrdenadas) {
          // Si ya no hay abonos pendientes, terminar
          if (abonosPendientes.length === 0) break
          
          // Obtener el saldo actual de la cuenta desde la base de datos
          const cuentaRef = doc(db, collectionName, cuenta.id)
          const cuentaDoc = await getDoc(cuentaRef)
          
          if (!cuentaDoc.exists()) {
            console.warn(`Cuenta ${cuenta.id} no encontrada, saltando...`)
            continue
          }
          
          const cuentaData = cuentaDoc.data()
          
          // Recalcular el saldo pendiente de esta nota
          const totalAbonos = (cuentaData.abonos || []).reduce((sum, abono) => sum + (abono.monto || 0), 0)
          const totalCobros = (cuentaData.cobros || []).reduce((sum, cobro) => sum + (cobro.monto || 0), 0)
          const totalCorrecciones = (cuentaData.correcciones || []).reduce((sum, c) => sum + (c.monto || 0), 0)
          const totalDia = (cuentaData.totalGeneralVenta || 0) - totalCobros - totalCorrecciones - totalAbonos
          let saldoActualCuenta = totalDia
          
          console.log(`Procesando cuenta ${cuenta.id}:`, {
            fechaCuenta: cuenta.fecha,
            saldoInicial: saldoActualCuenta,
            abonosPendientes: abonosPendientes.length
          })
          
          // Si la cuenta ya está pagada (saldo <= 0), saltar
          if (saldoActualCuenta <= 0) {
            console.log(`Cuenta ${cuenta.id} ya está pagada, saltando...`)
            continue
          }
          
          // Aplicar abonos completos secuencialmente hasta que la cuenta esté pagada o se acaben los abonos
          const abonosParaCuenta = []
          let totalAplicadoCuenta = 0
          
          let i = 0
          while (i < abonosPendientes.length && saldoActualCuenta > 0) {
            const abonoActual = abonosPendientes[i]
            
            // Determinar cuánto aplicar de este abono
            const montoAAplicar = Math.min(abonoActual.montoRestante, saldoActualCuenta)
            
            if (montoAAplicar > 0.01) {
              // Crear el abono para esta cuenta
              abonosParaCuenta.push({
                descripcion: abonoActual.descripcion,
                monto: Math.round(montoAAplicar * 100) / 100,
                fecha: normalizarFechaSeleccionada(abonoActual.fecha),
                fechaOriginalStash: abonoActual.fecha,
                esEfectivo: !!abonoActual.esEfectivo,
                stashItemId: abonoActual.id
              })
              
              totalAplicadoCuenta += Math.round(montoAAplicar * 100) / 100
              saldoActualCuenta -= Math.round(montoAAplicar * 100) / 100
              abonoActual.montoRestante -= Math.round(montoAAplicar * 100) / 100
              
              console.log(`  Aplicando ${montoAAplicar} de abono "${abonoActual.descripcion}"`, {
                montoRestanteAbono: abonoActual.montoRestante,
                saldoRestanteCuenta: saldoActualCuenta
              })
            }
            
            // Si este abono se agotó completamente, eliminarlo de la cola
            if (abonoActual.montoRestante <= 0.01) {
              abonosPendientes.splice(i, 1)
              // No incrementar i porque el siguiente abono ahora está en la misma posición
            } else {
              // Si el abono aún tiene saldo, pasar al siguiente (la cuenta se pagó)
              i++
            }
          }
          
          // Aplicar los abonos a esta cuenta específica
          if (abonosParaCuenta.length > 0) {
            const saldoAntes = (cuentaData.saldoAcumuladoAnterior || 0) + totalDia
            const saldoDespues = saldoAntes - totalAplicadoCuenta
            
            console.log(`Aplicando ${abonosParaCuenta.length} abonos a cuenta ${cuenta.id}:`, {
              totalAplicado: totalAplicadoCuenta,
              saldoAntes: saldoAntes,
              saldoDespues: saldoDespues
            })
            
            await aplicarAbonosACuenta(cuenta.id, abonosParaCuenta, collectionName)
            
            abonosAplicados.push({
              cuentaId: cuenta.id,
              fecha: cuenta.fecha,
              abonos: abonosParaCuenta,
              totalAplicado: totalAplicadoCuenta,
              saldoAntes: saldoAntes,
              saldoDespues: Math.max(0, saldoDespues)
            })
          }
        }
        
        const totalAplicado = abonosAplicados.reduce((sum, item) => sum + item.totalAplicado, 0)
        const sobrante = abonosPendientes.reduce((sum, abono) => sum + abono.montoRestante, 0)
        
        console.log('Aplicación en cascada completada:', {
          totalAplicado: totalAplicado,
          sobrante: sobrante,
          cuentasAfectadas: abonosAplicados.length
        })
        
        // Registrar en el historial
        await registrarEnHistorial(abonosAplicados, 'cascada')
        
        // Limpiar el stash
        await limpiarStash()
        
        // Recargar datos
        await Promise.all([
          cargarStash(),
          cargarSaldoActual(),
          cargarCuentasDisponibles()
        ])
        
      } catch (error) {
        console.error('Error en aplicación en cascada:', error)
        throw error
      } finally {
        isAplicando.value = false
      }
    }
    
    const aplicarAbonosACuenta = async (cuentaId, abonos, collectionName) => {
      const cuentaRef = doc(db, collectionName, cuentaId)
      const cuentaDoc = await getDoc(cuentaRef)
      
      if (!cuentaDoc.exists()) {
        throw new Error(`Cuenta ${cuentaId} no encontrada`)
      }
      
      const cuentaData = cuentaDoc.data()
      const abonosExistentes = cuentaData.abonos || []
      const nuevosAbonos = [...abonosExistentes, ...abonos]
      
      // Calcular nuevo saldo
      const totalAbonos = nuevosAbonos.reduce((sum, abono) => sum + (abono.monto || 0), 0)
      const totalCobros = (cuentaData.cobros || []).reduce((sum, cobro) => sum + (cobro.monto || 0), 0)
      const totalCorrecciones = (cuentaData.correcciones || []).reduce((sum, c) => sum + (c.monto || 0), 0)
      const totalDia = (cuentaData.totalGeneralVenta || 0) - totalCobros - totalCorrecciones - totalAbonos
      const nuevoSaldoAcumulado = (cuentaData.saldoAcumuladoAnterior || 0) + totalDia
      
      await updateDoc(cuentaRef, {
        abonos: nuevosAbonos,
        nuevoSaldoAcumulado: Math.max(0, nuevoSaldoAcumulado),
        estadoPagado: nuevoSaldoAcumulado <= 0.01,
        ultimaActualizacion: new Date().toISOString()
      })
    }

    const obtenerCollectionNameCuentas = () =>
      `cuentas${props.cliente.charAt(0).toUpperCase() + props.cliente.slice(1)}`

    const redondearMonto = (monto) => Math.round((Number(monto) || 0) * 100) / 100

    const obtenerTiempoFecha = (fecha) => {
      const fechaParseada = parseFechaLocalSeguro(fecha)
      return fechaParseada ? fechaParseada.getTime() : 0
    }

    const calcularTotalAbonos = (abonos = []) =>
      abonos.reduce((sum, abono) => sum + (parseFloat(abono.monto) || 0), 0)

    const calcularTotalCobros = (cobros = []) =>
      cobros.reduce((sum, cobro) => sum + (parseFloat(cobro.monto) || 0), 0)

    const calcularSaldoPendienteNota = (cuentaData) => {
      const totalGeneralVenta = parseFloat(cuentaData.totalGeneralVenta) || 0
      const totalCorrecciones = (cuentaData.correcciones || []).reduce((sum, c) => sum + (parseFloat(c.monto) || 0), 0)
      return redondearMonto(totalGeneralVenta - calcularTotalCobros(cuentaData.cobros) - totalCorrecciones - calcularTotalAbonos(cuentaData.abonos))
    }

    const clonarAbono = (abono = {}) => ({
      ...abono,
      monto: redondearMonto(abono.monto)
    })

    const obtenerFechaOrdenAbono = (abono = {}, fechaCuenta = '') =>
      abono.fechaOriginalStash || abono.fecha || abono.fechaAplicacion || fechaCuenta || ''

    const crearClaveAbonoObjetivo = (abono) => {
      if (!abono || !abono.cuentaId) return ''
      if (abono.abonoId) return `${abono.cuentaId}::id::${abono.abonoId}`
      if (typeof abono.abonoIndex === 'number') return `${abono.cuentaId}::index::${abono.abonoIndex}`
      return `${abono.cuentaId}::fallback::${abono.descripcion || ''}::${abono.monto || 0}::${abono.fechaAplicacion || abono.fechaOriginal || ''}`
    }

    const abonoCoincideConObjetivo = (cuentaId, abono, index, objetivosPorClave, objetivosFallback) => {
      const claveId = abono?.id ? `${cuentaId}::id::${abono.id}` : ''
      if (claveId && objetivosPorClave.has(claveId)) {
        const objetivo = objetivosPorClave.get(claveId)
        objetivosPorClave.delete(claveId)
        return objetivo
      }

      const claveIndex = `${cuentaId}::index::${index}`
      if (objetivosPorClave.has(claveIndex)) {
        const objetivo = objetivosPorClave.get(claveIndex)
        objetivosPorClave.delete(claveIndex)
        return objetivo
      }

      const fallbackIndex = objetivosFallback.findIndex(objetivo =>
        objetivo.cuentaId === cuentaId &&
        redondearMonto(objetivo.monto) === redondearMonto(abono?.monto) &&
        (objetivo.descripcion || '') === (abono?.descripcion || 'Sin descripción')
      )

      if (fallbackIndex === -1) return null
      const [objetivo] = objetivosFallback.splice(fallbackIndex, 1)
      return objetivo
    }

    const prepararObjetivosEliminacion = (abonos = []) => {
      const objetivosPorClave = new Map()
      const objetivosFallback = []

      abonos.forEach(abono => {
        const clave = crearClaveAbonoObjetivo(abono)
        if (clave.includes('::fallback::')) {
          objetivosFallback.push(abono)
        } else if (clave) {
          objetivosPorClave.set(clave, abono)
        }
      })

      return { objetivosPorClave, objetivosFallback }
    }

    const crearAbonoRedistribuido = (abonoOriginal, monto, contexto) => {
      const montoRedondeado = redondearMonto(monto)
      const abonoRedistribuido = {
        ...abonoOriginal,
        monto: montoRedondeado,
        redistribuidoAutomaticamente: true,
        redistribuidoEn: contexto.fechaRedistribucion,
        redistribuidoDesdeCuentaId: contexto.cuentaOrigenId
      }

      if (contexto.requiereNuevoId && abonoRedistribuido.id) {
        abonoRedistribuido.id = `${abonoRedistribuido.id}_redistribuido_${contexto.indicePieza}`
      }

      return abonoRedistribuido
    }

    const recalcularSaldosAcumulados = (cuentas) => {
      let saldoAcumulado = 0

      return cuentas.map(cuenta => {
        const saldoAnterior = saldoAcumulado
        const totalDia = calcularSaldoPendienteNota(cuenta.data)
        saldoAcumulado = redondearMonto(saldoAcumulado + totalDia)
        const estadoPagado = saldoAcumulado <= 0.01
        const nuevoSaldoAcumulado = estadoPagado ? 0 : saldoAcumulado

        if (estadoPagado) {
          saldoAcumulado = 0
        }

        return {
          ...cuenta,
          data: {
            ...cuenta.data,
            saldoAcumuladoAnterior: saldoAnterior,
            nuevoSaldoAcumulado,
            estadoPagado
          }
        }
      })
    }

    const hayCambioNumerico = (actual, siguiente) =>
      Math.abs((Number(actual) || 0) - (Number(siguiente) || 0)) > 0.01

    const cuentaNecesitaUpdate = (cuentaOriginal, cuentaActualizada, idsConAbonosModificados) =>
      idsConAbonosModificados.has(cuentaActualizada.id) ||
      hayCambioNumerico(cuentaOriginal.data.saldoAcumuladoAnterior, cuentaActualizada.data.saldoAcumuladoAnterior) ||
      hayCambioNumerico(cuentaOriginal.data.nuevoSaldoAcumulado, cuentaActualizada.data.nuevoSaldoAcumulado) ||
      cuentaOriginal.data.estadoPagado !== cuentaActualizada.data.estadoPagado

    const aplicarBatchActualizaciones = async (cuentasOriginales, cuentasActualizadas, idsConAbonosModificados, collectionName) => {
      const ahoraIso = new Date().toISOString()
      const actualizaciones = []

      cuentasActualizadas.forEach((cuentaActualizada, index) => {
        const cuentaOriginal = cuentasOriginales[index]
        if (!cuentaNecesitaUpdate(cuentaOriginal, cuentaActualizada, idsConAbonosModificados)) return

        const updates = {
          saldoAcumuladoAnterior: cuentaActualizada.data.saldoAcumuladoAnterior,
          nuevoSaldoAcumulado: cuentaActualizada.data.nuevoSaldoAcumulado,
          estadoPagado: cuentaActualizada.data.estadoPagado,
          ultimaActualizacion: ahoraIso
        }

        if (idsConAbonosModificados.has(cuentaActualizada.id)) {
          updates.abonos = cuentaActualizada.data.abonos || []
        }

        actualizaciones.push({ id: cuentaActualizada.id, updates })
      })

      const TAMANO_LOTE = 400
      for (let i = 0; i < actualizaciones.length; i += TAMANO_LOTE) {
        const batch = writeBatch(db)
        actualizaciones.slice(i, i + TAMANO_LOTE).forEach(({ id, updates }) => {
          batch.update(doc(db, collectionName, id), updates)
        })
        await batch.commit()
      }
    }

    const redistribuirAbonosDespuesDeEliminar = async (abonosAEliminar = []) => {
      if (!abonosAEliminar.length) {
        return {
          abonosEliminados: [],
          abonosRedistribuidos: [],
          cuentasAfectadas: [],
          montoRedistribuido: 0,
          montoSinAplicar: 0,
          abonosDevueltosAlStash: []
        }
      }

      const collectionName = obtenerCollectionNameCuentas()
      const cuentasSnap = await getDocs(query(collection(db, collectionName), orderBy('fecha', 'asc')))
      const cuentasOriginales = cuentasSnap.docs.map(docSnap => ({
        id: docSnap.id,
        data: {
          ...docSnap.data(),
          abonos: [...(docSnap.data().abonos || [])]
        }
      }))

      const cuentas = cuentasOriginales.map(cuenta => ({
        id: cuenta.id,
        data: {
          ...cuenta.data,
          abonos: [...(cuenta.data.abonos || [])]
        }
      }))

      const indicesPorCuenta = new Map(cuentas.map((cuenta, index) => [cuenta.id, index]))
      const indicesObjetivo = abonosAEliminar
        .map(abono => indicesPorCuenta.get(abono.cuentaId))
        .filter(index => typeof index === 'number')

      if (!indicesObjetivo.length) {
        throw new Error('No se encontraron las cuentas de los abonos a eliminar.')
      }

      const indiceInicio = Math.min(...indicesObjetivo)
      const { objetivosPorClave, objetivosFallback } = prepararObjetivosEliminacion(abonosAEliminar)
      const abonosEliminados = []
      const abonosParaRedistribuir = []
      const idsConAbonosModificados = new Set()

      cuentas.forEach((cuenta, indiceCuenta) => {
        if (indiceCuenta < indiceInicio) return

        const abonosOriginales = cuenta.data.abonos || []
        const abonosConservar = []
        let primerIndiceEliminado = indiceCuenta === indiceInicio ? Infinity : 0

        abonosOriginales.forEach((abono, index) => {
          const objetivoEliminado = abonoCoincideConObjetivo(
            cuenta.id,
            abono,
            index,
            objetivosPorClave,
            objetivosFallback
          )

          if (objetivoEliminado) {
            primerIndiceEliminado = Math.min(primerIndiceEliminado, index)
            idsConAbonosModificados.add(cuenta.id)
            abonosEliminados.push({
              ...objetivoEliminado,
              cuentaId: cuenta.id,
              monto: redondearMonto(abono.monto),
              descripcion: abono.descripcion || objetivoEliminado.descripcion || 'Sin descripción',
              fechaCuenta: cuenta.data.fecha,
              fechaCuentaFormateada: formatearFecha(cuenta.data.fecha)
            })
            return
          }

          const esPosterior =
            indiceCuenta > indiceInicio ||
            (indiceCuenta === indiceInicio && index > primerIndiceEliminado)

          if (esPosterior) {
            idsConAbonosModificados.add(cuenta.id)
            abonosParaRedistribuir.push({
              abono: clonarAbono(abono),
              cuentaOrigenId: cuenta.id,
              fechaCuentaOrigen: cuenta.data.fecha,
              indiceCuenta,
              indiceAbono: index,
              fechaOrden: obtenerFechaOrdenAbono(abono, cuenta.data.fecha)
            })
          } else {
            abonosConservar.push(abono)
          }
        })

        if (indiceCuenta > indiceInicio || Number.isFinite(primerIndiceEliminado)) {
          cuenta.data.abonos = abonosConservar
        }
      })

      if (abonosEliminados.length !== abonosAEliminar.length) {
        throw new Error('No se pudieron encontrar todos los abonos seleccionados para eliminar.')
      }

      abonosParaRedistribuir.sort((a, b) => {
        if (a.indiceCuenta !== b.indiceCuenta) return a.indiceCuenta - b.indiceCuenta
        const diferenciaFecha = obtenerTiempoFecha(a.fechaOrden) - obtenerTiempoFecha(b.fechaOrden)
        if (diferenciaFecha !== 0) return diferenciaFecha
        return a.indiceAbono - b.indiceAbono
      })

      const abonosRedistribuidos = []
      const abonosDevueltosAlStash = []
      let indicePieza = 0
      const fechaRedistribucion = new Date().toISOString()

      for (const item of abonosParaRedistribuir) {
        let montoRestante = redondearMonto(item.abono.monto)
        let piezasCreadas = 0

        for (let indiceCuenta = indiceInicio; indiceCuenta < cuentas.length && montoRestante > 0.01; indiceCuenta++) {
          const cuentaDestino = cuentas[indiceCuenta]
          const saldoPendiente = calcularSaldoPendienteNota(cuentaDestino.data)
          const montoAAplicar = redondearMonto(Math.min(montoRestante, saldoPendiente))

          if (montoAAplicar <= 0.01) continue

          indicePieza += 1
          piezasCreadas += 1
          const requiereNuevoId = montoAAplicar !== redondearMonto(item.abono.monto) || piezasCreadas > 1
          const abonoRedistribuido = crearAbonoRedistribuido(item.abono, montoAAplicar, {
            cuentaOrigenId: item.cuentaOrigenId,
            fechaRedistribucion,
            indicePieza,
            requiereNuevoId
          })

          cuentaDestino.data.abonos = [...(cuentaDestino.data.abonos || []), abonoRedistribuido]
          idsConAbonosModificados.add(cuentaDestino.id)
          abonosRedistribuidos.push({
            descripcion: abonoRedistribuido.descripcion || 'Sin descripción',
            monto: montoAAplicar,
            cuentaOrigenId: item.cuentaOrigenId,
            cuentaDestinoId: cuentaDestino.id,
            fechaCuentaOrigen: item.fechaCuentaOrigen,
            fechaCuentaDestino: cuentaDestino.data.fecha
          })

          montoRestante = redondearMonto(montoRestante - montoAAplicar)
        }

        if (montoRestante > 0.01) {
          abonosDevueltosAlStash.push({
            fecha: normalizarFechaSeleccionada(obtenerFechaOrdenAbono(item.abono, item.fechaCuentaOrigen)),
            descripcion: `${item.abono.descripcion || 'Sin descripción'} (sobrante redistribución)`,
            monto: montoRestante,
            esEfectivo: !!item.abono.esEfectivo,
            stashItemIdOriginal: item.abono.stashItemId || null,
            redistribuidoDesdeCuentaId: item.cuentaOrigenId,
            creadoPorRedistribucion: true,
            fechaCreacion: fechaRedistribucion
          })

          abonosRedistribuidos.push({
            descripcion: item.abono.descripcion || 'Sin descripción',
            monto: montoRestante,
            cuentaOrigenId: item.cuentaOrigenId,
            cuentaDestinoId: null,
            fechaCuentaOrigen: item.fechaCuentaOrigen,
            fechaCuentaDestino: null,
            sinAplicar: true
          })
        }
      }

      const cuentasRecalculadas = recalcularSaldosAcumulados(cuentas)
      await aplicarBatchActualizaciones(cuentasOriginales, cuentasRecalculadas, idsConAbonosModificados, collectionName)

      if (abonosDevueltosAlStash.length > 0) {
        await Promise.all(
          abonosDevueltosAlStash.map(abonoStash =>
            addDoc(collection(db, `stash_${props.cliente}`), abonoStash)
          )
        )
      }

      const montoRedistribuido = abonosRedistribuidos
        .filter(abono => !abono.sinAplicar)
        .reduce((sum, abono) => sum + (abono.monto || 0), 0)
      const montoSinAplicar = abonosRedistribuidos
        .filter(abono => abono.sinAplicar)
        .reduce((sum, abono) => sum + (abono.monto || 0), 0)

      return {
        abonosEliminados,
        abonosRedistribuidos,
        cuentasAfectadas: Array.from(idsConAbonosModificados),
        montoRedistribuido: redondearMonto(montoRedistribuido),
        montoSinAplicar: redondearMonto(montoSinAplicar),
        abonosDevueltosAlStash
      }
    }
    
    const registrarEnHistorial = async (abonosAplicados, tipo = 'cascada') => {
      try {
        await addDoc(collection(db, `historial_aplicaciones_${props.cliente}`), {
          tipo,
          fecha: new Date().toISOString(),
          abonosAplicados,
          totalAplicado: abonosAplicados.reduce((sum, item) => sum + item.totalAplicado, 0),
          cuentasAfectadas: abonosAplicados.length,
          descripcion: `Aplicación en ${tipo} a ${abonosAplicados.length} cuenta(s)`
        })
      } catch (error) {
        console.error('Error registrando en historial:', error)
      }
    }
    
    const limpiarStash = async () => {
      try {
        // Eliminar todos los items del stash
        await Promise.all(
          stashItems.value.map(item => 
            deleteDoc(doc(db, `stash_${props.cliente}`, item.id))
          )
        )
        
        // Limpiar el estado local
        stashItems.value = []
        fechasAplicacion.value = {}
      } catch (error) {
        console.error('Error limpiando stash:', error)
        throw error
      }
    }
    
    const aplicarAbonosIndividuales = async () => {
      if (props.cliente === 'catarro') return aplicarCatarro(fechasAplicacion.value)
      if (isAplicando.value) return
      
      isAplicando.value = true
      mostrarConfirmacion.value = false
      
      try {
        const collectionName = `cuentas${props.cliente.charAt(0).toUpperCase() + props.cliente.slice(1)}`
        const abonosAplicados = []
        const cuentasAfectadas = []
        
        // Agrupar abonos por cuenta de destino
        const abonosPorCuenta = {}
        stashItems.value.forEach(item => {
          const cuentaId = fechasAplicacion.value[item.id]
          if (!abonosPorCuenta[cuentaId]) {
            abonosPorCuenta[cuentaId] = []
          }
          abonosPorCuenta[cuentaId].push(item)
        })
        
        // Aplicar abonos a cada cuenta
        for (const [cuentaId, abonos] of Object.entries(abonosPorCuenta)) {
          const cuentaRef = doc(db, collectionName, cuentaId)
          const cuentaDoc = await getDoc(cuentaRef)
          
          if (!cuentaDoc.exists()) {
            throw new Error(`No se encontró la cuenta con ID: ${cuentaId}`)
          }
          
          const cuentaData = cuentaDoc.data()
          
          // Crear abonos individuales para esta cuenta
          const nuevosAbonos = [...(cuentaData.abonos || [])]
          
          abonos.forEach(item => {
            const abonoId = `stash_individual_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
            const abonoIndividual = {
              id: abonoId,
              descripcion: `${item.descripcion} (Aplicación Individual)`,
              monto: item.monto,
              fecha: normalizarFechaSeleccionada(item.fecha),
              fechaOriginalStash: item.fecha,
              esAplicacionIndividual: true,
              esEfectivo: !!item.esEfectivo,
              stashItemId: item.id
            }
            
            nuevosAbonos.push(abonoIndividual)
            abonosAplicados.push({
              ...item,
              abonoId: abonoId,
              cuentaId: cuentaId,
              fechaAplicacion: cuentaData.fecha
            })
          })
          
          // Actualizar la cuenta
          await updateDoc(cuentaRef, {
            abonos: nuevosAbonos,
            ultimaActualizacion: new Date().toISOString()
          })
          
          cuentasAfectadas.push({
            id: cuentaId,
            fecha: cuentaData.fecha,
            abonos: abonos.length
          })
        }
        
        // Registrar en historial
        await addDoc(collection(db, `historial_aplicaciones_${props.cliente}`), {
          fechaAplicacion: new Date().toISOString(),
          modo: 'individual',
          montoTotal: totalStash.value,
          items: abonosAplicados,
          cuentasAfectadas: cuentasAfectadas,
          exitoso: true,
          saldoAnterior: saldoActual.value,
          saldoNuevo: saldoResultante.value
        })
        
        // Limpiar stash
        for (const item of stashItems.value) {
          await deleteDoc(doc(db, `stash_${props.cliente}`, item.id))
        }
        
        stashItems.value = []
        fechasAplicacion.value = {}
        await cargarSaldoActual()
        await cargarHistorial()
        
        alert(`✅ Abonos aplicados correctamente de forma individual\n\nTotal aplicado: $${formatNumber(totalStash.value)}\nAplicados a ${Object.keys(abonosPorCuenta).length} cuentas diferentes\nNuevo saldo: $${formatNumber(saldoActual.value)}`)
        
      } catch (error) {
        console.error('Error aplicando abonos individuales:', error)
        alert('Error al aplicar los abonos: ' + error.message)
        
        // Registrar error en historial
        await addDoc(collection(db, `historial_aplicaciones_${props.cliente}`), {
          fechaAplicacion: new Date().toISOString(),
          modo: 'individual',
          montoTotal: totalStash.value,
          items: stashItems.value,
          exitoso: false,
          error: error.message
        })
      } finally {
        isAplicando.value = false
      }
    }
    
    const eliminarDelHistorial = async (registro) => {
      const esIndividual = registro.modo === 'individual'
      const mensaje = esIndividual
        ? `¿Eliminar este registro del historial y revertir los abonos individuales?\n\nEsto eliminará ${registro.items?.length || 0} abonos de las cuentas afectadas.`
        : `¿Eliminar este registro del historial y revertir el abono de $${formatNumber(registro.montoTotal)}?\n\nEsto eliminará el abono de la cuenta y actualizará el saldo.`
      
      if (!confirm(mensaje)) {
        return
      }
      
      try {
        const collectionName = `cuentas${props.cliente.charAt(0).toUpperCase() + props.cliente.slice(1)}`
        
        if (esIndividual && registro.items) {
          // Revertir abonos individuales
          for (const item of registro.items) {
            if (item.cuentaId && item.abonoId) {
              const cuentaRef = doc(db, collectionName, item.cuentaId)
              const cuentaDoc = await getDoc(cuentaRef)
              
              if (cuentaDoc.exists()) {
                const cuentaData = cuentaDoc.data()
                const nuevosAbonos = (cuentaData.abonos || []).filter(
                  abono => abono.id !== item.abonoId
                )
                
                await updateDoc(cuentaRef, {
                  abonos: nuevosAbonos,
                  ultimaActualizacion: new Date().toISOString()
                })
              }
            }
          }
        } else if (registro.cuentaAfectada && registro.abonoId) {
          // Revertir abono consolidado (modo anterior)
          const cuentaRef = doc(db, collectionName, registro.cuentaAfectada)
          const cuentaDoc = await getDoc(cuentaRef)
          
          if (cuentaDoc.exists()) {
            const cuentaData = cuentaDoc.data()
            const nuevosAbonos = (cuentaData.abonos || []).filter(
              abono => abono.id !== registro.abonoId
            )
            
            await updateDoc(cuentaRef, {
              abonos: nuevosAbonos,
              ultimaActualizacion: new Date().toISOString()
            })
          }
        }
        
        // Eliminar el registro del historial
        await deleteDoc(doc(db, `historial_aplicaciones_${props.cliente}`, registro.id))
        
        // Recargar datos
        await cargarSaldoActual()
        await cargarHistorial()
        
        const mensajeExito = esIndividual
          ? `✅ Registro eliminado del historial y abonos individuales revertidos\n\nMonto revertido: $${formatNumber(registro.montoTotal)}`
          : `✅ Registro eliminado del historial y abono revertido\n\nMonto revertido: $${formatNumber(registro.montoTotal)}`
        
        alert(mensajeExito)
        
      } catch (error) {
        console.error('Error eliminando del historial:', error)
        alert('Error al eliminar el registro: ' + error.message)
      }
    }
    
    const eliminarAbonoIndividual = async (abono) => {
      if (props.cliente === 'catarro') return borrarAbonosCatarro([abono])
      const confirmacion = confirm(
        `¿Eliminar este abono?\n\n` +
        `Cuenta: ${abono.fechaCuentaFormateada}\n` +
        `Descripción: ${abono.descripcion}\n` +
        `Monto: $${formatNumber(abono.monto)}\n\n` +
        `Esta acción actualizará el saldo y recorrerá automáticamente los abonos siguientes.`
      )
      
      if (!confirmacion) return
      
      try {
        const resultadoRedistribucion = await redistribuirAbonosDespuesDeEliminar([abono])
        
        // Registrar la eliminación en el historial
        await addDoc(collection(db, `historial_aplicaciones_${props.cliente}`), {
          fechaAplicacion: new Date().toISOString(),
          modo: 'eliminacion_abono_redistribucion',
          abonoEliminado: {
            descripcion: abono.descripcion,
            monto: abono.monto,
            fechaCuenta: abono.fechaCuenta,
            fechaCuentaFormateada: abono.fechaCuentaFormateada
          },
          cuentaAfectada: abono.cuentaId,
          redistribucionAutomatica: {
            abonosRedistribuidos: resultadoRedistribucion.abonosRedistribuidos,
            cuentasAfectadas: resultadoRedistribucion.cuentasAfectadas,
            montoRedistribuido: resultadoRedistribucion.montoRedistribuido,
            montoSinAplicar: resultadoRedistribucion.montoSinAplicar,
            abonosDevueltosAlStash: resultadoRedistribucion.abonosDevueltosAlStash
          },
          exitoso: true
        })
        
        // Recargar datos
        await Promise.all([
          cargarStash(),
          cargarTodosLosAbonos(),
          cargarHistorial(),
          cargarSaldoActual(),
          cargarCuentasDisponibles()
        ])

        const mensajeSinAplicar = resultadoRedistribucion.montoSinAplicar > 0
          ? `\n\nMonto devuelto al stash: $${formatNumber(resultadoRedistribucion.montoSinAplicar)}`
          : ''

        alert(
          `✅ Abono eliminado y abonos siguientes redistribuidos\n\n` +
          `Se eliminó: $${formatNumber(abono.monto)}\n` +
          `De la cuenta: ${abono.fechaCuentaFormateada}\n` +
          `Monto redistribuido: $${formatNumber(resultadoRedistribucion.montoRedistribuido)}` +
          mensajeSinAplicar
        )

      } catch (error) {
        console.error('Error eliminando abono:', error)
        alert('Error al eliminar el abono: ' + error.message)
      }
    }

    const eliminarGrupoAbonos = async (grupo) => {
      if (!grupo || !grupo.abonos || grupo.abonos.length === 0) return

      if (props.cliente === 'catarro') return borrarAbonosCatarro(grupo.abonos)
      const cantidadAbonos = grupo.abonos.length
      const cantidadNotas = (grupo.cuentas && grupo.cuentas.length) || new Set(grupo.abonos.map(a => a.cuentaId)).size

      const confirmacion = confirm(
        `¿Eliminar TODOS los abonos de este grupo?\n\n` +
        `Fecha: ${grupo.fechaLabel}\n` +
        `Abonos: ${cantidadAbonos}\n` +
        `Notas afectadas: ${cantidadNotas}\n` +
        `Monto total: $${formatNumber(grupo.totalMonto)}\n\n` +
        `Esta acción actualizará el saldo de todas las notas afectadas, recorrerá automáticamente los abonos siguientes y no se puede deshacer.`
      )

      if (!confirmacion) return

      try {
        const resultadoRedistribucion = await redistribuirAbonosDespuesDeEliminar(grupo.abonos)
        const abonosEliminadosLog = resultadoRedistribucion.abonosEliminados.map(abonoEliminado => ({
          descripcion: abonoEliminado.descripcion,
          monto: abonoEliminado.monto,
          cuentaId: abonoEliminado.cuentaId,
          fechaCuenta: abonoEliminado.fechaCuenta,
          fechaCuentaFormateada: abonoEliminado.fechaCuentaFormateada
        }))

        await addDoc(collection(db, `historial_aplicaciones_${props.cliente}`), {
          fechaAplicacion: new Date().toISOString(),
          modo: 'eliminacion_grupo_abonos_redistribucion',
          grupoFecha: grupo.id,
          grupoFechaLabel: grupo.fechaLabel,
          cantidadAbonos: abonosEliminadosLog.length,
          montoTotal: abonosEliminadosLog.reduce((sum, a) => sum + (a.monto || 0), 0),
          abonosEliminados: abonosEliminadosLog,
          redistribucionAutomatica: {
            abonosRedistribuidos: resultadoRedistribucion.abonosRedistribuidos,
            cuentasAfectadas: resultadoRedistribucion.cuentasAfectadas,
            montoRedistribuido: resultadoRedistribucion.montoRedistribuido,
            montoSinAplicar: resultadoRedistribucion.montoSinAplicar,
            abonosDevueltosAlStash: resultadoRedistribucion.abonosDevueltosAlStash
          },
          exitoso: true
        })

        await Promise.all([
          cargarStash(),
          cargarTodosLosAbonos(),
          cargarHistorial(),
          cargarSaldoActual(),
          cargarCuentasDisponibles()
        ])

        const mensajeSinAplicar = resultadoRedistribucion.montoSinAplicar > 0
          ? `\nMonto devuelto al stash: $${formatNumber(resultadoRedistribucion.montoSinAplicar)}`
          : ''

        alert(
          `✅ Se eliminaron ${abonosEliminadosLog.length} abonos del grupo ${grupo.fechaLabel}\n\n` +
          `Monto total eliminado: $${formatNumber(grupo.totalMonto)}\n` +
          `Monto redistribuido: $${formatNumber(resultadoRedistribucion.montoRedistribuido)}` +
          mensajeSinAplicar
        )

      } catch (error) {
        console.error('Error eliminando grupo de abonos:', error)
        alert('Error al eliminar el grupo de abonos: ' + error.message)
        try {
          await Promise.all([
            cargarStash(),
            cargarTodosLosAbonos(),
            cargarHistorial(),
            cargarSaldoActual(),
            cargarCuentasDisponibles()
          ])
        } catch (_) {}
      }
    }

    const historialGruposExpandidos = ref({})
    const historialDepositosExpandidos = ref({})

    const iniciarEdicionDeposito = (deposito) => {
      deposito.editando = true
      deposito.guardando = false
      deposito.fechaEditable = formatearFechaHoraEditable(deposito.fechaISO)
      deposito.descripcionEditable = deposito.descripcion
      deposito.montoEditable = redondearMonto(deposito.totalMonto)
    }

    const cancelarEdicionDeposito = (deposito) => {
      deposito.editando = false
      deposito.guardando = false
      deposito.fechaEditable = formatearFechaHoraEditable(deposito.fechaISO)
      deposito.descripcionEditable = deposito.descripcion
      deposito.montoEditable = redondearMonto(deposito.totalMonto)
    }

    const distribuirMontoDeposito = (aplicaciones, nuevoTotal) => {
      const totalActual = aplicaciones.reduce((sum, abono) => sum + (Number(abono.monto) || 0), 0)
      let montoRestante = redondearMonto(nuevoTotal)

      return aplicaciones.map((abono, index) => {
        if (index === aplicaciones.length - 1) {
          return montoRestante
        }

        const proporcion = totalActual > 0
          ? (Number(abono.monto) || 0) / totalActual
          : 1 / aplicaciones.length
        const monto = redondearMonto(nuevoTotal * proporcion)
        montoRestante = redondearMonto(montoRestante - monto)
        return monto
      })
    }

    const buscarIndiceAbonoEnCuenta = (abonosCuenta, abono) => {
      if (abono.abonoId) {
        const indicePorId = abonosCuenta.findIndex(item => item.id === abono.abonoId)
        if (indicePorId !== -1) return indicePorId
      }

      if (typeof abono.abonoIndex === 'number' && abonosCuenta[abono.abonoIndex]) {
        return abono.abonoIndex
      }

      return abonosCuenta.findIndex(item =>
        redondearMonto(item.monto) === redondearMonto(abono.monto) &&
        (item.descripcion || 'Sin descripción') === (abono.descripcion || 'Sin descripción')
      )
    }

    const guardarDepositoHistorial = async (deposito) => {
      if (!deposito || deposito.guardando) return

      const nuevoTotal = redondearMonto(deposito.montoEditable)
      if (!deposito.fechaEditable || !deposito.descripcionEditable || nuevoTotal <= 0) {
        alert('Completa fecha, descripción y monto para guardar el depósito.')
        return
      }

      const fechaValidacion = new Date(deposito.fechaEditable)
      if (Number.isNaN(fechaValidacion.getTime())) {
        alert('La fecha ingresada no es válida.')
        return
      }

      if (props.cliente === 'catarro') {
        return guardarMovimientoCatarro(
          () => modificarAbonosCatarro(db, originalesCatarro, deposito.aplicaciones, {
            fecha: normalizarFechaSeleccionada(deposito.fechaEditable), dia: deposito.fechaEditable.slice(0, 10),
            descripcion: deposito.descripcionEditable.trim(), monto: deposito.montoEditable
          }), () => 'Depósito actualizado en las notas correspondientes.'
        )
      }
      deposito.guardando = true

      try {
        const fechaNormalizada = normalizarFechaSeleccionada(deposito.fechaEditable)
        const descripcionNormalizada = deposito.descripcionEditable.trim()
        const montosDistribuidos = distribuirMontoDeposito(deposito.aplicaciones, nuevoTotal)
        const collectionName = obtenerCollectionNameCuentas()
        const cuentasSnap = await getDocs(query(collection(db, collectionName), orderBy('fecha', 'asc')))
        const cuentasOriginales = cuentasSnap.docs.map(docSnap => ({
          id: docSnap.id,
          data: {
            ...docSnap.data(),
            abonos: [...(docSnap.data().abonos || [])]
          }
        }))
        const cuentasActualizadas = cuentasOriginales.map(cuenta => ({
          id: cuenta.id,
          data: {
            ...cuenta.data,
            abonos: [...(cuenta.data.abonos || [])]
          }
        }))
        const cuentasPorId = new Map(cuentasActualizadas.map(cuenta => [cuenta.id, cuenta]))
        const idsConAbonosModificados = new Set()
        const aplicacionesEditadas = []

        deposito.aplicaciones.forEach((abono, index) => {
          const cuenta = cuentasPorId.get(abono.cuentaId)
          if (!cuenta) {
            throw new Error(`No se encontró la cuenta ${abono.cuentaId}`)
          }

          const indiceAbono = buscarIndiceAbonoEnCuenta(cuenta.data.abonos, abono)
          if (indiceAbono < 0 || !cuenta.data.abonos[indiceAbono]) {
            throw new Error(`No se pudo localizar un abono en ${abono.fechaCuentaFormateada || 'la cuenta'}`)
          }

          const abonoOriginal = cuenta.data.abonos[indiceAbono]
          const abonoActualizado = {
            ...abonoOriginal,
            descripcion: descripcionNormalizada,
            monto: montosDistribuidos[index],
            fecha: fechaNormalizada,
            fechaAplicacion: fechaNormalizada,
            fechaOriginalStash: fechaNormalizada
          }

          cuenta.data.abonos.splice(indiceAbono, 1, abonoActualizado)
          idsConAbonosModificados.add(cuenta.id)
          aplicacionesEditadas.push({
            cuentaId: cuenta.id,
            fechaCuenta: cuenta.data.fecha,
            descripcionAnterior: abonoOriginal.descripcion || 'Sin descripción',
            montoAnterior: redondearMonto(abonoOriginal.monto),
            montoNuevo: montosDistribuidos[index]
          })
        })

        const cuentasRecalculadas = recalcularSaldosAcumulados(cuentasActualizadas)
        await aplicarBatchActualizaciones(cuentasOriginales, cuentasRecalculadas, idsConAbonosModificados, collectionName)

        await addDoc(collection(db, `historial_aplicaciones_${props.cliente}`), {
          fechaAplicacion: new Date().toISOString(),
          modo: 'edicion_deposito_historial',
          depositoId: deposito.id,
          descripcionAnterior: deposito.descripcion,
          descripcionNueva: descripcionNormalizada,
          montoAnterior: redondearMonto(deposito.totalMonto),
          montoNuevo: nuevoTotal,
          fechaAnterior: deposito.fechaISO,
          fechaNueva: fechaNormalizada,
          aplicacionesEditadas,
          exitoso: true
        })

        await Promise.all([
          cargarHistorial(),
          cargarTodosLosAbonos(),
          cargarSaldoActual(),
          cargarCuentasDisponibles()
        ])

        alert('Depósito actualizado en las notas correspondientes.')
      } catch (error) {
        console.error('Error al editar depósito del historial:', error)
        alert('No fue posible editar el depósito: ' + error.message)
      } finally {
        deposito.guardando = false
      }
    }

    const iniciarEdicionFechaHistorial = (abono) => {
      abono.editandoFecha = true
      abono.guardandoFecha = false
      abono.fechaEditable = formatearFechaHoraEditable(abono.fechaAplicacion)
    }

    const cancelarEdicionFechaHistorial = (abono) => {
      abono.editandoFecha = false
      abono.guardandoFecha = false
      abono.fechaEditable = formatearFechaHoraEditable(abono.fechaAplicacion)
    }

    const guardarFechaHistorial = async (abono) => {
      if (!abono || !abono.cuentaId) {
        alert('No se pudo identificar la cuenta del abono.')
        return
      }

      if (!abono.fechaEditable) {
        alert('Selecciona una fecha y hora válidas.')
        return
      }

      const fechaValidacion = new Date(abono.fechaEditable)
      if (Number.isNaN(fechaValidacion.getTime())) {
        alert('La fecha ingresada no es válida.')
        return
      }

      if (abono.guardandoFecha) return

      if (props.cliente === 'catarro') {
        return guardarMovimientoCatarro(
          () => modificarAbonosCatarro(db, originalesCatarro, [abono], {
            fecha: normalizarFechaSeleccionada(abono.fechaEditable), dia: abono.fechaEditable.slice(0, 10)
          }), () => 'Fecha de registro actualizada.'
        )
      }
      abono.guardandoFecha = true

      try {
        const fechaNormalizada = normalizarFechaSeleccionada(abono.fechaEditable)
        const collectionName = `cuentas${props.cliente.charAt(0).toUpperCase() + props.cliente.slice(1)}`
        const cuentaRef = doc(db, collectionName, abono.cuentaId)
        const cuentaDoc = await getDoc(cuentaRef)

        if (!cuentaDoc.exists()) {
          throw new Error('No se encontró la cuenta asociada al abono.')
        }

        const cuentaData = cuentaDoc.data()
        const abonosCuenta = [...(cuentaData.abonos || [])]

        let indiceAbono = -1
        if (abono.abonoId) {
          indiceAbono = abonosCuenta.findIndex(item => item.id === abono.abonoId)
        }

        if (indiceAbono === -1) {
          indiceAbono = abono.abonoIndex ?? -1
        }

        if (indiceAbono < 0 || !abonosCuenta[indiceAbono]) {
          throw new Error('No se pudo localizar el abono dentro de la cuenta.')
        }

        const abonoActualizado = {
          ...abonosCuenta[indiceAbono],
          fecha: fechaNormalizada,
          fechaAplicacion: fechaNormalizada
        }

        abonosCuenta.splice(indiceAbono, 1, abonoActualizado)

        await updateDoc(cuentaRef, {
          abonos: abonosCuenta,
          ultimaActualizacion: new Date().toISOString()
        })

        abono.fechaAplicacion = fechaNormalizada
        abono.fechaOriginal = fechaNormalizada
        abono.fechaEditable = formatearFechaHoraEditable(fechaNormalizada)
        abono.editandoFecha = false

        // Reordenar historial para reflejar la nueva fecha
        todosLosAbonos.value = [...todosLosAbonos.value]
          .map(item => item.uniqueId === abono.uniqueId ? { ...item, ...abono } : item)
          .sort((a, b) => new Date(b.fechaAplicacion) - new Date(a.fechaAplicacion))

        alert('Fecha de registro actualizada.')
      } catch (error) {
        console.error('Error al actualizar la fecha del abono:', error)
        alert('No fue posible actualizar la fecha. Intenta nuevamente.')
      } finally {
        abono.guardandoFecha = false
      }
    }

    const toggleGrupoHistorial = (grupoId) => {
      const actual = !!historialGruposExpandidos.value[grupoId]
      historialGruposExpandidos.value = {
        ...historialGruposExpandidos.value,
        [grupoId]: !actual
      }
    }

    const esGrupoExpandido = (grupoId) => !!historialGruposExpandidos.value[grupoId]

    const toggleDepositoHistorial = (depositoId) => {
      const actual = !!historialDepositosExpandidos.value[depositoId]
      historialDepositosExpandidos.value = {
        ...historialDepositosExpandidos.value,
        [depositoId]: !actual
      }
    }

    const esDepositoExpandido = (depositoId) => !!historialDepositosExpandidos.value[depositoId]

    const cambiarPagina = (numeroPagina) => {
      if (numeroPagina >= 1 && numeroPagina <= totalPaginas.value) {
        paginaActual.value = numeroPagina
      }
    }

    const paginaAnterior = () => {
      if (paginaActual.value > 1) {
        paginaActual.value--
      }
    }

    const paginaSiguiente = () => {
      if (paginaActual.value < totalPaginas.value) {
        paginaActual.value++
      }
    }

    const abrirModal = async () => {
      if (props.antesDeAbrir && !(await props.antesDeAbrir())) return
      if (props.cliente === 'catarro') {
        try {
          await cargarCatarro()
        } catch (error) {
          alert('No se pudieron verificar los saldos de Catarro. Intenta de nuevo.')
          return
        }
      }
      showModal.value = true;
      // Bloquear scroll del fondo mientras el modal está abierto
      try {
        const body = document && document.body
        if (body) {
          body.dataset.prevOverflow = body.style.overflow || ''
          body.style.overflow = 'hidden'
        }
      } catch (e) {
        // no-op en entornos sin document
      }
      if (props.cliente === 'catarro') return
      try {
        await Promise.all([
          cargarStash(),
          cargarSaldoActual(),
          cargarCuentasDisponibles(),
          cargarTodosLosAbonos(),
          cargarHistorial()
        ])
      } catch (error) {
        console.error('Error al preparar el modal de stash:', error)
      }
    }

    const cerrarModal = () => {
      showModal.value = false
      mostrarConfirmacion.value = false
      verHistorial.value = false
      paginaActual.value = 1 // Resetear paginación al cerrar
      // Restaurar scroll del fondo
      try {
        const body = document && document.body
        if (body) {
          body.style.overflow = body.dataset.prevOverflow || ''
          delete body.dataset.prevOverflow
        }
      } catch (e) {
        // no-op en entornos sin document
      }
    }
    
    // Cargar datos al abrir
    onMounted(() => {
      if (props.cliente === 'catarro') return
      cargarStash()
      cargarSaldoActual()
      cargarHistorial()
      cargarCuentasDisponibles()
      cargarTodosLosAbonos()
    })

    watch(
      () => [nuevoAbono.value.fecha, nuevoAbono.value.metodo],
      () => {
        actualizarDescripcionAutomatica()
      },
      { immediate: true }
    )
    
    
    return {
      // Estados
      showModal,
      mostrarConfirmacion,
      verHistorial,
      isAplicando,
      mostrarSeleccionFechas,
      
      // Datos
      stashItems,
      saldoActual,
      historialAplicaciones,
      cuentasDisponibles,
      fechasAplicacion,
      nuevoAbono,
      todosLosAbonos,
      metodosPago,
      
      // Computed
      clienteNombre,
      totalStash,
      saldoResultante,
      todasFechasSeleccionadas,
      cuentaMasAntiguaNoPagada,
      cuentasOrdenadasPorFecha,
      distribucionAbonos,
      historialPorFecha,
      historialPaginado,
      totalPaginas,
      paginaActual,
      
      // Métodos
      formatNumber,
      formatearFecha,
      formatearFechaHora,
      formatearFechaHistorialCabecera,
      formatearFechaDia,
      formatearHora,
      verDetalleHistorial,
      obtenerFechaCuenta,
      onFechaAplicacionChange,
      cargarStash,
      cargarSaldoActual,
      cargarCuentasDisponibles,
      construirDescripcionAutomatica,
      actualizarDescripcionAutomatica,
      agregarAlStash,
      eliminarDelStash,
      validarYMostrarConfirmacion,
      aplicarACuentaMasAntigua,
      aplicarAbonosIndividuales,
      eliminarDelHistorial,
      eliminarAbonoIndividual,
      eliminarGrupoAbonos,
      iniciarEdicionDeposito,
      cancelarEdicionDeposito,
      guardarDepositoHistorial,
      iniciarEdicionFechaHistorial,
      cancelarEdicionFechaHistorial,
      guardarFechaHistorial,
      toggleGrupoHistorial,
      esGrupoExpandido,
      toggleDepositoHistorial,
      esDepositoExpandido,
      cargarTodosLosAbonos,
      abrirModal,
      cerrarModal,
      cambiarPagina,
      paginaAnterior,
      paginaSiguiente
    }
  }
}
</script>

<style scoped>
.stash-button {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  padding: 12px 24px;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-size: 16px;
  font-weight: 600;
  transition: transform 0.2s, box-shadow 0.2s;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  width: 100%;
}

.stash-button:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 12px rgba(0, 0, 0, 0.15);
}

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 10000;
  animation: fadeIn 0.3s ease;
  padding: 20px;
  overflow-y: auto;
  overflow-x: hidden;
  box-sizing: border-box;
  overscroll-behavior: contain;
}

.modal-content {
  background: white;
  border-radius: 12px;
  padding: 24px;
  width: 90%;
  max-width: 800px;
  max-height: 90vh;
  overflow-y: auto;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
  margin: auto;
  position: relative;
}

.modal-content.confirmacion {
  max-width: 600px;
}

/* Header del modal con botón de cerrar */
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 2px solid #f0f0f0;
}

h3 {
  margin: 0;
  color: #333;
  font-size: 24px;
}

.btn-close-modal {
  background: #f5f5f5;
  border: none;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  font-size: 24px;
  color: #666;
  cursor: pointer;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  line-height: 1;
}

.btn-close-modal:hover {
  background: #e0e0e0;
  color: #333;
  transform: rotate(90deg);
}

h4 {
  margin: 20px 0 12px 0;
  color: #555;
  font-size: 18px;
  border-bottom: 2px solid #f0f0f0;
  padding-bottom: 8px;
}

/* Estado actual */
.estado-actual {
  background: #f8f9fa;
  border-radius: 8px;
  padding: 16px;
  margin-bottom: 20px;
}

.estado-cards {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-top: 12px;
}

.card-estado {
  background: white;
  padding: 12px;
  border-radius: 8px;
  text-align: center;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
}

.card-estado .label {
  display: block;
  font-size: 12px;
  color: #666;
  margin-bottom: 4px;
}

.card-estado .value {
  display: block;
  font-size: 20px;
  font-weight: bold;
}

.value.negativo { color: #d32f2f; }
.value.positivo { color: #2e7d32; }
.value.verde { color: #2e7d32; }
.value.pagado { color: #2e7d32; }
.value.pendiente { color: #ff9800; }

/* Formularios */
.form-row {
  display: flex;
  gap: 10px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.checkbox-field {
  display: flex;
  align-items: center;
  min-width: 140px;
}

.checkbox-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  background: #f8f9fa;
  color: #333;
  font-size: 14px;
  user-select: none;
}

.checkbox-input {
  width: 16px;
  height: 16px;
}

.badge-efectivo {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(76, 175, 80, 0.12);
  border: 1px solid rgba(76, 175, 80, 0.35);
  color: #2e7d32;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.input-field {
  flex: 1;
  min-width: 150px;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 6px;
  font-size: 14px;
}

.input-field:focus {
  outline: none;
  border-color: #667eea;
}

/* Botones */
.btn-primary {
  background: #667eea;
  color: white;
  padding: 10px 20px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 600;
  transition: background 0.2s;
}

.btn-primary:hover {
  background: #5a67d8;
}

.btn-secondary {
  background: #6c757d;
  color: white;
  padding: 10px 20px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  margin: 0 5px;
}

.btn-danger {
  background: #dc3545;
  color: white;
  padding: 10px 20px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

.btn-danger-small {
  background: #dc3545;
  color: white;
  border: none;
  border-radius: 4px;
  padding: 4px 8px;
  cursor: pointer;
  font-size: 12px;
}

.btn-aplicar {
  background: linear-gradient(135deg, #2e7d32 0%, #43a047 100%);
  color: white;
  padding: 12px 24px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 600;
  font-size: 16px;
}

.btn-aplicar:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-auto-aplicar {
  background: linear-gradient(135deg, #FF9800 0%, #F57C00 100%);
  color: white;
  padding: 12px 24px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 16px;
  font-weight: 600;
  transition: all 0.3s ease;
  min-width: 220px;
  box-shadow: 0 4px 6px rgba(255, 152, 0, 0.3);
}

.btn-auto-aplicar:hover:not(:disabled) {
  background: linear-gradient(135deg, #F57C00 0%, #E65100 100%);
  transform: translateY(-2px);
  box-shadow: 0 6px 12px rgba(255, 152, 0, 0.4);
}

.btn-auto-aplicar:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
  box-shadow: 0 4px 6px rgba(255, 152, 0, 0.2);
}

.cuenta-mas-antigua-info {
  background: linear-gradient(135deg, #fff3e0 0%, #ffe0b2 100%);
  border: 2px solid #FF9800;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 15px;
  box-shadow: 0 2px 4px rgba(255, 152, 0, 0.1);
}

.cuenta-mas-antigua-info .info-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.cuenta-mas-antigua-info .icono {
  font-size: 18px;
  color: #FF9800;
}

.cuenta-mas-antigua-info .texto {
  font-weight: 600;
  color: #E65100;
  font-size: 14px;
}

.cuenta-mas-antigua-info .info-detalle {
  color: #BF360C;
  font-size: 14px;
  padding-left: 26px;
}

.distribucion-cascada-info {
  background: linear-gradient(135deg, #e3f2fd 0%, #bbdefb 100%);
  border: 2px solid #2196F3;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 15px;
  box-shadow: 0 2px 4px rgba(33, 150, 243, 0.1);
}

.distribucion-cascada-info .info-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.distribucion-cascada-info .icono {
  font-size: 18px;
  color: #2196F3;
}

.distribucion-cascada-info .texto {
  font-weight: 600;
  color: #1565C0;
  font-size: 14px;
}

.distribucion-lista {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.distribucion-item {
  background: rgba(255, 255, 255, 0.7);
  border-radius: 6px;
  padding: 8px;
  border-left: 3px solid #2196F3;
}

.distribucion-cuenta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
  color: #1565C0;
  margin-bottom: 4px;
}

.distribucion-cuenta .fecha {
  font-size: 14px;
}

.distribucion-cuenta .monto {
  font-size: 14px;
  color: #2E7D32;
}

.distribucion-detalle {
  font-size: 12px;
  color: #666;
  font-style: italic;
}

.sobrante-info {
  background: rgba(255, 193, 7, 0.2);
  border: 1px solid #FFC107;
  border-radius: 4px;
  padding: 8px;
  margin-top: 8px;
  color: #F57F17;
  font-weight: 600;
  font-size: 12px;
  text-align: center;
}

.cascada-count {
  font-size: 12px;
  opacity: 0.8;
  font-weight: normal;
}

/* Pestañas del historial */
.historial-tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 20px;
  border-bottom: 2px solid #f0f0f0;
}

.tab-button {
  background: none;
  border: none;
  padding: 12px 20px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  color: #666;
  border-bottom: 2px solid transparent;
  transition: all 0.3s ease;
}

.tab-button:hover {
  background: rgba(33, 150, 243, 0.1);
  color: #2196F3;
}

.tab-button.active {
  color: #2196F3;
  border-bottom-color: #2196F3;
  background: rgba(33, 150, 243, 0.05);
}

/* Lista de abonos individuales */
.abonos-list {
  max-height: 400px;
  overflow-y: auto;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 8px;
}

.abono-item {
  background: #f8f9fa;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 8px;
  border-left: 4px solid #2196F3;
  transition: all 0.3s ease;
}

.abono-item:hover {
  background: #e3f2fd;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.deposito-item {
  background: #ffffff;
  border-radius: 10px;
  padding: 12px;
  border-left: 4px solid #1976d2;
  box-shadow: 0 2px 8px rgba(21, 101, 192, 0.08);
}

.deposito-expandido {
  border-left-color: #2e7d32;
}

.deposito-main {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.deposito-edit-form {
  display: grid;
  grid-template-columns: repeat(3, minmax(140px, 1fr));
  gap: 10px;
  width: 100%;
}

.deposito-edit-form label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: #546e7a;
  font-size: 12px;
  font-weight: 600;
}

.input-deposito-edit {
  padding: 6px 10px;
  border: 1px solid #cfd8dc;
  border-radius: 6px;
  font-size: 12px;
}

.input-deposito-edit:focus {
  outline: none;
  border-color: #5c6bc0;
  box-shadow: 0 0 0 2px rgba(92, 107, 192, 0.15);
}

.abono-main {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.abono-left {
  flex: 1;
  min-width: 0;
}

.abono-fecha {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 8px;
}

.fecha-cuenta {
  font-weight: 600;
  color: #1565C0;
  font-size: 14px;
}

.fecha-aplicacion {
  font-size: 12px;
  color: #666;
  font-style: italic;
}

.historial-fecha-aplicacion {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #666;
  font-style: italic;
}

.historial-fecha-aplicacion span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.btn-editar-fecha {
  padding: 4px 10px;
  border: 1px solid #b0bec5;
  border-radius: 14px;
  background: #eceff1;
  color: #455a64;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-editar-fecha:hover {
  background: #dfe6eb;
  border-color: #78909c;
}

.editar-fecha-label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 11px;
  color: #607d8b;
}

.input-fecha-registro {
  padding: 6px 10px;
  border: 1px solid #cfd8dc;
  border-radius: 6px;
  font-size: 12px;
}

.input-fecha-registro:focus {
  outline: none;
  border-color: #5c6bc0;
  box-shadow: 0 0 0 2px rgba(92, 107, 192, 0.15);
}

.acciones-edicion-fecha {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.btn-guardar-fecha,
.btn-cancelar-fecha {
  padding: 5px 12px;
  border: none;
  border-radius: 14px;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-guardar-fecha {
  background: linear-gradient(135deg, #43a047, #2e7d32);
  color: white;
  box-shadow: 0 2px 6px rgba(46, 125, 50, 0.3);
}

.btn-guardar-fecha:disabled {
  background: #a5d6a7;
  cursor: not-allowed;
  box-shadow: none;
}

.btn-guardar-fecha:not(:disabled):hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 10px rgba(46, 125, 50, 0.35);
}

.btn-cancelar-fecha {
  background: #eceff1;
  color: #546e7a;
}

.btn-cancelar-fecha:hover {
  transform: translateY(-1px);
  box-shadow: 0 3px 8px rgba(84, 110, 122, 0.25);
}

.historial-grupos {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.historial-grupo {
  border: 1px solid #e1e5ee;
  border-radius: 10px;
  overflow: hidden;
  background: #fff;
  transition: box-shadow 0.2s ease, border-color 0.2s ease;
}

.historial-grupo.grupo-expandido {
  border-color: #5c6bc0;
  box-shadow: 0 6px 18px rgba(92, 107, 192, 0.18);
}

.grupo-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  background: linear-gradient(135deg, #f4f7fb, #eceff5);
  cursor: pointer;
  gap: 12px;
}

.grupo-fecha {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.grupo-fecha-texto {
  font-weight: 700;
  color: #1e3c72;
  font-size: 15px;
}

.grupo-meta {
  font-size: 12px;
  color: #607d8b;
}

.grupo-total {
  font-weight: 700;
  color: #2e7d32;
  font-size: 16px;
}

.grupo-toggle {
  border: none;
  background: #fff;
  color: #5c6bc0;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(92, 107, 192, 0.25);
  transition: transform 0.2s ease;
}

.grupo-toggle:hover {
  transform: translateY(-2px);
}

.grupo-detalle {
  padding: 16px 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.grupo-resumen {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}

.grupo-resumen-item {
  background: #f1f4fb;
  border: 1px solid #d8deed;
  border-radius: 8px;
  padding: 10px 12px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.resumen-cuenta-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: #455a64;
  font-size: 12px;
}

.resumen-cuenta-fecha {
  font-weight: 600;
  color: #1e3c72;
  font-size: 13px;
}

.resumen-cuenta-saldo {
  font-size: 11px;
}

.resumen-cuenta-monto {
  font-weight: 700;
  color: #2e7d32;
  font-size: 15px;
}

.grupo-abonos {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.deposito-desglose {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed #cfd8dc;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.abono-desglose-item {
  margin-bottom: 0;
  border-left-color: #90caf9;
  background: #f7fbff;
}

.abono-origen {
  font-size: 11px;
  color: #78909c;
  background: #eceff1;
  padding: 4px 8px;
  border-radius: 12px;
  width: fit-content;
}

.abono-descripcion {
  color: #333;
  font-size: 14px;
  word-wrap: break-word;
  line-height: 1.4;
}
.abono-aplicacion {
  font-size: 12px;
  color: #2e7d32;
  margin: 4px 0;
  font-weight: 600;
}

.abono-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  flex-shrink: 0;
}

.abono-monto {
  font-weight: 600;
  color: #2E7D32;
  font-size: 16px;
}

.btn-eliminar-abono {
  background: #f44336;
  color: white;
  border: none;
  border-radius: 50%;
  width: 32px;
  height: 32px;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-eliminar-abono:hover {
  background: #d32f2f;
  transform: scale(1.1);
}

.btn-desglosar-deposito {
  background: #eceff1;
  color: #455a64;
  border: 1px solid #b0bec5;
  border-radius: 14px;
  padding: 5px 12px;
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.btn-desglosar-deposito:hover {
  background: #dfe6eb;
  transform: translateY(-1px);
}

.btn-eliminar-grupo {
  background: #f44336;
  color: white;
  border: none;
  border-radius: 6px;
  padding: 6px 12px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  transition: all 0.2s ease;
  margin-right: 8px;
  white-space: nowrap;
}

.btn-eliminar-grupo:hover {
  background: #d32f2f;
  transform: translateY(-1px);
}

/* Listas del Stash con selección de fechas */
.stash-list {
  max-height: 300px;
  overflow-y: auto;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  padding: 8px;
}

.stash-item {
  background: #f8f9fa;
  border-radius: 8px;
  padding: 12px;
  margin-bottom: 8px;
  border: 1px solid #e8e8e8;
}

.item-info {
  display: flex;
  gap: 16px;
  align-items: center;
  margin-bottom: 8px;
}

.item-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.fecha-aplicacion {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}

.fecha-label {
  font-size: 12px;
  color: #666;
  font-weight: 500;
  min-width: 60px;
}

.select-fecha {
  flex: 1;
  padding: 6px 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 12px;
  background: white;
}

.select-fecha:focus {
  outline: none;
  border-color: #667eea;
}

.fecha {
  font-size: 13px;
  color: #666;
  min-width: 100px;
}

.descripcion {
  flex: 1;
  font-weight: 500;
}

.monto {
  font-weight: bold;
  color: #2e7d32;
}

/* Vista previa con aplicaciones individuales */
.preview-info {
  background: #f0f7ff;
  border: 1px solid #bbdefb;
  border-radius: 8px;
  padding: 16px;
}

.aplicaciones-preview {
  margin: 12px 0;
  background: white;
  border-radius: 6px;
  padding: 8px;
  border: 1px solid #e0e0e0;
}

.aplicacion-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px;
  border-bottom: 1px solid #f0f0f0;
}

.aplicacion-item:last-child {
  border-bottom: none;
}

.aplicacion-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.aplicacion-descripcion {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.aplicacion-monto {
  font-size: 16px;
  font-weight: bold;
  color: #2e7d32;
}

.aplicacion-fecha {
  text-align: right;
}

.fecha-seleccionada {
  font-size: 12px;
  color: #2e7d32;
  font-weight: 500;
}

.fecha-pendiente {
  font-size: 12px;
  color: #ff9800;
  font-weight: 500;
}

.preview-calc {
  margin: 12px 0;
}

.calc-row {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid #e0e0e0;
}

.calc-row.resultado {
  border-bottom: none;
  border-top: 2px solid #333;
  margin-top: 8px;
  padding-top: 12px;
  font-weight: bold;
  font-size: 18px;
}

.warning-box {
  background: #fff3cd;
  border: 1px solid #ffc107;
  border-radius: 4px;
  padding: 8px 12px;
  margin-top: 12px;
  color: #856404;
}

/* Confirmación mejorada */
.confirmacion-detalle {
  margin: 20px 0;
}

.lista-confirmacion {
  background: #f8f9fa;
  border-radius: 6px;
  padding: 12px;
  margin: 12px 0;
  max-height: 200px;
  overflow-y: auto;
}

.item-confirmacion {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid #e0e0e0;
}

.item-confirmacion:last-child {
  border-bottom: none;
}

.confirmacion-item-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}

.confirmacion-fecha-aplicacion {
  font-size: 12px;
  color: #2e7d32;
  font-style: italic;
}

.resumen-confirmacion {
  background: #e3f2fd;
  border-radius: 6px;
  padding: 12px;
  margin: 16px 0;
}

.resumen-confirmacion ul {
  margin: 8px 0;
  padding-left: 20px;
}

/* Modal actions */
.modal-actions {
  display: flex;
  justify-content: center;
  gap: 10px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid #e0e0e0;
}

.confirmacion-actions {
  display: flex;
  justify-content: space-between;
  margin-top: 20px;
}

/* Historial mejorado */
.historial-list {
  max-height: 500px;
  overflow-y: auto;
  padding: 4px;
}

.historial-item {
  background: white;
  border: 1px solid #e8e8e8;
  border-radius: 12px;
  margin-bottom: 12px;
  overflow: hidden;
  transition: all 0.3s ease;
}

.historial-item:hover {
  border-color: #d0d0d0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

.historial-main {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  gap: 16px;
}

.historial-left {
  flex: 1;
  display: flex;
  gap: 24px;
  align-items: center;
}

.historial-fecha {
  display: flex;
  flex-direction: column;
  min-width: 80px;
}

.fecha-dia {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  line-height: 1.2;
}

.fecha-hora {
  font-size: 12px;
  color: #999;
  margin-top: 2px;
}

.historial-monto-wrapper {
  display: flex;
  align-items: center;
  gap: 12px;
}

.historial-monto {
  font-size: 22px;
  font-weight: 700;
  color: #2e7d32;
}

.historial-estado {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  font-size: 16px;
}

.historial-estado.exitoso {
  background: #e8f5e9;
  color: #2e7d32;
}

.historial-estado.error {
  background: #ffebee;
  color: #c62828;
}

.historial-right {
  display: flex;
  gap: 8px;
}

.btn-detalle,
.btn-eliminar-hist {
  padding: 8px 16px;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: all 0.2s;
}

.btn-detalle {
  background: #f0f0f0;
  color: #555;
}

.btn-detalle:hover {
  background: #e0e0e0;
}

.btn-eliminar-hist {
  background: #ffebee;
  color: #c62828;
}

.btn-eliminar-hist:hover {
  background: #ffcdd2;
}

.desktop-text {
  display: inline;
}

.mobile-text {
  display: none;
  font-size: 18px;
}

/* Detalles expandidos mejorados */
.historial-detalle-expandido {
  background: #f8f9fa;
  padding: 16px;
  border-top: 1px solid #e0e0e0;
  animation: slideDown 0.3s ease;
}

@keyframes slideDown {
  from {
    opacity: 0;
    max-height: 0;
  }
  to {
    opacity: 1;
    max-height: 500px;
  }
}

.detalle-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}

.detalle-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detalle-label {
  font-size: 12px;
  color: #888;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.detalle-valor {
  font-size: 14px;
  color: #333;
  font-weight: 500;
}

.items-aplicados {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #e0e0e0;
}

.items-titulo {
  font-size: 13px;
  font-weight: 600;
  color: #555;
  margin-bottom: 8px;
}

.item-aplicado {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px;
  background: white;
  border-radius: 6px;
  margin-bottom: 6px;
  border: 1px solid #f0f0f0;
  transition: all 0.2s ease;
}

.item-aplicado:hover {
  border-color: #e0e0e0;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.item-info-detalle {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
}

.item-fecha {
  font-size: 11px;
  color: #888;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.3px;
}

.item-descripcion {
  font-size: 13px;
  color: #555;
  font-weight: 500;
}

.item-fecha-aplicacion {
  font-size: 11px;
  color: #2e7d32;
  font-weight: 500;
  font-style: italic;
}

.item-monto {
  font-weight: 700;
  color: #2e7d32;
  font-size: 14px;
  white-space: nowrap;
}

/* Información del historial */
.historial-info {
  background: #f8f9fa;
  border-radius: 6px;
  padding: 10px 16px;
  margin-bottom: 16px;
  text-align: center;
}

.historial-info p {
  margin: 0;
  color: #666;
  font-size: 14px;
  font-weight: 500;
}

/* Paginación */
.paginacion {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 2px solid #f0f0f0;
  flex-wrap: wrap;
}

.btn-paginacion {
  background: #667eea;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 600;
  font-size: 14px;
  transition: all 0.3s ease;
  min-width: 100px;
}

.btn-paginacion:hover:not(:disabled) {
  background: #5a67d8;
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(102, 126, 234, 0.3);
}

.btn-paginacion:disabled {
  background: #ccc;
  cursor: not-allowed;
  opacity: 0.5;
}

.paginas-numeros {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: center;
}

.btn-numero-pagina {
  background: white;
  color: #667eea;
  border: 2px solid #667eea;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  cursor: pointer;
  font-weight: 600;
  font-size: 14px;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-numero-pagina:hover {
  background: #f0f4ff;
  transform: scale(1.1);
}

.btn-numero-pagina.activa {
  background: #667eea;
  color: white;
  transform: scale(1.15);
  box-shadow: 0 4px 8px rgba(102, 126, 234, 0.4);
}

/* Estados vacíos */
.empty-state {
  text-align: center;
  padding: 40px;
  color: #999;
}

/* Animaciones */
@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

/* Responsive */
@media (max-width: 768px) {
  .modal-content {
    width: 95%;
    padding: 16px;
    max-height: 90vh;
  }
  
  .estado-cards {
    grid-template-columns: 1fr;
  }
  
  .form-row {
    flex-direction: column;
  }
  
  .input-field {
    width: 100%;
  }
  
  .item-actions {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .grupo-header {
    flex-direction: column;
    align-items: flex-start;
  }

  .grupo-total {
    font-size: 14px;
  }

  .grupo-resumen {
    grid-template-columns: 1fr;
  }

  .grupo-toggle {
    align-self: flex-end;
  }

  .fecha-aplicacion {
    flex-direction: column;
    align-items: stretch;
  }
  
  .fecha-label {
    min-width: auto;
  }
  
  .aplicacion-item {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  
  .aplicacion-fecha {
    text-align: left;
  }
  
  .historial-main {
    padding: 12px;
    flex-direction: column;
    gap: 12px;
  }
  
  .historial-left {
    width: 100%;
    justify-content: space-between;
  }
  
  .historial-right {
    width: 100%;
    justify-content: center;
  }
  
  .desktop-text {
    display: none;
  }
  
  .mobile-text {
    display: inline;
  }
  
  .btn-detalle,
  .btn-eliminar-hist {
    padding: 8px;
  }
  
  .btn-auto-aplicar {
    min-width: auto;
    font-size: 14px;
    padding: 10px 16px;
  }
  
  .cuenta-mas-antigua-info .info-detalle {
    padding-left: 0;
    margin-top: 5px;
  }
  
  .distribucion-cascada-info {
    padding: 10px;
  }
  
  .distribucion-cuenta {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
  
  .distribucion-cuenta .fecha,
  .distribucion-cuenta .monto {
    font-size: 13px;
  }
  
  .cascada-count {
    display: block;
    margin-top: 2px;
  }
  
  .historial-tabs {
    flex-direction: column;
    gap: 8px;
  }
  
  .tab-button {
    padding: 10px 16px;
    font-size: 14px;
  }
  
  .abono-main {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .deposito-main {
    flex-direction: column;
    align-items: stretch;
  }

  .deposito-edit-form {
    grid-template-columns: 1fr;
  }
  
  .abono-right {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
  
  .abono-monto {
    font-size: 15px;
  }
  
  .btn-eliminar-abono {
    width: 28px;
    height: 28px;
    font-size: 12px;
    min-width: 40px;
  }
  
  .detalle-grid {
    grid-template-columns: 1fr;
  }

  .modal-header {
    flex-direction: row;
    align-items: center;
    padding-bottom: 8px;
  }

  .modal-header h3 {
    font-size: 20px;
  }

  .btn-close-modal {
    width: 32px;
    height: 32px;
    font-size: 20px;
  }

  .paginacion {
    gap: 8px;
    padding-top: 12px;
  }

  .btn-paginacion {
    font-size: 12px;
    padding: 8px 12px;
    min-width: 80px;
  }

  .btn-numero-pagina {
    width: 36px;
    height: 36px;
    font-size: 13px;
  }

  .historial-info p {
    font-size: 13px;
  }
}
</style>
