<template>
    <div class="producto" :data-es-venta="producto.esVenta" @keydown="handleCalculadoraC" :class="{
        'reporte-completo': coincideTarasYBolsas,
        'reporte-incompleto': !coincideTarasYBolsas && tieneAlgunReporte,
        'taras-reportadas': totalTaras > 0 && coincideTaras,
        'taras-no-reportadas': totalTaras > 0 && !coincideTaras,
        'producto-en-cero': totalTaras === 0 && totalTarasReportadas === 0,
        'medida-vacia': !producto.medida,
        'pedido-cubierto': tienePedidoReferencia && pedidoCubierto,
        'pedido-pendiente': tienePedidoReferencia && !pedidoCubierto,
        'selector-medidas-abierto': mostrarSugerencias === true && (sugerenciasMedidas.length > 0 || medidasConfiguracion.length > 0),
        'selector-tipo-abierto': mostrarSugerencias === 'tipo'
    }">
        <div class="datos-producto">
            <!-- Checkbox de venta para Ozuna -->
            <div v-if="isClienteOzuna" class="venta-checkbox-container">
                <input type="checkbox" v-model="producto.esVenta" v-campo-colaborativo="presenciaCampo('esVenta')" class="form-check-input venta-checkbox"
                    :id="'ventaCheck-' + producto.id" :disabled="embarqueBloqueado" @change="actualizarProducto">
                <label :for="'ventaCheck-' + producto.id">Venta</label>
            </div>

            <!-- Encabezado de la medida y selección -->
            <div class="encabezado-medida">
                <h3 class="medida-texto-container">
                    <button type="button" class="medida-texto" title="Cambiar el nombre para PDF"
                        :disabled="embarqueBloqueado" @click="handleNombreAlternativoClick" :class="{
                        'disabled': embarqueBloqueado,
                        'tiene-nombre-alternativo': producto.nombreAlternativoPDF
                    }">
                        <span class="medida-identidad">
                            <span>{{ producto.nombreAlternativoPDF || producto.medida || 'Sin Medida' }}</span>
                            <span class="medida-tipo" :class="{
                                'tipo-c-h20': producto.tipo === 'c/h20',
                                'tipo-s-h20': producto.tipo === 's/h20',
                                'tipo-otro': producto.tipo === 'otro'
                            }">{{ obtenerTipoProducto }}</span>
                        </span>
                        <span v-if="producto.nombreAlternativoPDF" class="pdf-identidad"
                            title="Nombre personalizado para PDF y medida original">
                            <span class="pdf-badge">PDF</span>
                            <span class="medida-original">{{ producto.medida }}</span>
                        </span>
                        <i v-if="!embarqueBloqueado" class="fas fa-pen" aria-hidden="true"></i>
                    </button>
                </h3>
                <div class="botones-encabezado">
                    <div class="botones-fila-superior">
                        <button @click="abrirModalPrecio" class="btn-precio" :class="{ 'tiene-precio': tienePrecio }">
                            Precio
                        </button>
                        <button @click="abrirModalHilos" class="btn-hilos" :class="{ 'tiene-hilos': producto.hilos }">
                            Hilos
                        </button>
                    </div>
                    <div class="botones-fila-inferior">
                        <button @click="abrirModalNota" class="btn-nota" :class="{ 'tiene-nota': producto.nota }">
                            Nota
                        </button>
                        <div class="kg-radio" title="No sumar kilos">
                            <input type="checkbox" v-model="producto.noSumarKilos" v-campo-colaborativo="presenciaCampo('noSumarKilos')" class="kg-checkbox"
                                :id="'kg-' + producto.id" :disabled="embarqueBloqueado">
                            <label :for="'kg-' + producto.id">No sumar kg</label>
                        </div>
                    </div>
                </div>
            </div>
            <div v-if="mostrarIndicadoresProducto" class="producto-indicadores">
                <PedidoReferencia
                    :pedido-referencia="pedidoReferenciaEfectiva || {}"
                    :total-kilos="totalesCompartidos.totalKilos"
                    :total-taras="totalesCompartidos.totalTaras"
                />
                <span
                    v-if="tienePrecio"
                    class="precio-tag"
                    :class="{ 'precio-tag-especifico': producto.precioOrigen === 'especifico' }"
                >
                    <span class="precio-tag-valor">
                        <span class="precio-tag-label">Venta</span>
                        <strong>${{ producto.precio }}</strong>
                    </span>
                    <small v-if="descripcionPrecio" class="precio-tag-origen">{{ descripcionPrecio }}</small>
                </span>
            </div>
            <div class="producto-header">
                <div class="medida-input-container">
                    <input
                        type="text"
                        v-model="producto.medida" v-campo-colaborativo="presenciaCampo('medida')"
                        ref="campoMedida" class="medida-input"
                        placeholder="Medida" aria-label="Medida"
                        @input="onMedidaInput"
                        @blur="onMedidaBlur"
                        @focus="onMedidaFocus"
                        :disabled="embarqueBloqueado"
                        autocomplete="off"
                    >
                    <button @click="abrirModalAlt" class="btn-alt" title="Texto alternativo" aria-label="Texto alternativo" :class="{ 'tiene-alt': producto.textoAlternativo }"
                        :disabled="embarqueBloqueado">
                        Alt
                    </button>
                    <!-- Sugerencias de medidas personalizadas y dropdown -->
                    <div v-if="mostrarSugerencias === true && (sugerenciasMedidas.length > 0 || medidasConfiguracion.length > 0)" class="sugerencias-container">
                        <!-- Medidas configuradas que coinciden -->
                        <div v-if="medidasConfiguradas.length > 0" class="sugerencias-seccion">
                            <div class="sugerencias-titulo">Medidas configuradas:</div>
                            <div v-for="medida in medidasConfiguradas" :key="'config-' + medida" class="sugerencia-item config-medida"
                                @pointerdown.prevent="seleccionarMedida(medida)">
                                <i class="fas fa-star"></i> {{ medida }}
                            </div>
                        </div>
                        <!-- Medidas usadas anteriormente -->
                        <div v-if="sugerenciasMedidas.length > 0" class="sugerencias-seccion">
                            <div class="sugerencias-titulo">Medidas usadas anteriormente:</div>
                            <div v-for="medida in sugerenciasMedidas" :key="'hist-' + medida" class="sugerencia-item hist-medida"
                                @pointerdown.prevent="seleccionarMedida(medida)">
                                <i class="fas fa-history"></i> {{ medida }}
                            </div>
                        </div>
                        <!-- Todas las medidas configuradas cuando el campo está vacío -->
                        <div v-if="mostrarTodasLasMedidasDisponibles" class="sugerencias-seccion">
                            <div class="sugerencias-titulo">Todas las medidas disponibles:</div>
                            <div v-for="medida in medidasConfiguracion" :key="'all-' + medida" class="sugerencia-item all-medida"
                                @pointerdown.prevent="seleccionarMedida(medida)">
                                {{ medida }}
                            </div>
                        </div>
                    </div>
                </div>

                <div
                    class="tipo-dropdown" v-campo-colaborativo="presenciaCampo('tipo')"
                    :class="{
                        'tipo-c-h20': producto.tipo === 'c/h20',
                        'tipo-s-h20': producto.tipo === 's/h20',
                        'tipo-otro': producto.tipo === 'otro',
                        'abierto': mostrarSugerencias === 'tipo'
                    }"
                    @focusout="!$event.currentTarget.contains($event.relatedTarget) && (mostrarSugerencias = false)"
                    @keydown.esc.stop="mostrarSugerencias = false"
                >
                    <button
                        type="button"
                        class="tipo-trigger" title="Tipo de producto"
                        :disabled="embarqueBloqueado"
                        :aria-expanded="mostrarSugerencias === 'tipo' ? 'true' : 'false'"
                        aria-haspopup="listbox"
                        @click="mostrarSugerencias = mostrarSugerencias === 'tipo' ? false : 'tipo'"
                    >
                        <span class="tipo-dot"></span>
                        <span class="tipo-trigger-texto">
                            {{ producto.tipo === 's/h20' ? 'S/H20' : producto.tipo === 'c/h20' ? 'C/H20' : producto.tipo === 'otro' ? 'Otro' : 'Seleccionar' }}
                        </span>
                        <i class="fas fa-chevron-down tipo-chevron"></i>
                    </button>
                    <transition name="tipo-menu">
                        <div v-if="mostrarSugerencias === 'tipo'" class="tipo-menu" role="listbox" aria-label="Tipo de producto">
                            <button
                                type="button"
                                class="tipo-opcion tipo-neutro"
                                :class="{ 'activa': producto.tipo === '' }"
                                role="option"
                                :aria-selected="producto.tipo === '' ? 'true' : 'false'"
                                @click="producto.tipo = ''; mostrarSugerencias = false; onTipoChange()"
                            >
                                <span class="tipo-opcion-dot"></span>
                                <span>Seleccionar</span>
                                <i v-if="producto.tipo === ''" class="fas fa-check"></i>
                            </button>
                            <button
                                type="button"
                                class="tipo-opcion tipo-s-h20"
                                :class="{ 'activa': producto.tipo === 's/h20' }"
                                role="option"
                                :aria-selected="producto.tipo === 's/h20' ? 'true' : 'false'"
                                @click="producto.tipo = 's/h20'; mostrarSugerencias = false; onTipoChange()"
                            >
                                <span class="tipo-opcion-dot"></span>
                                <span>S/H20</span>
                                <i v-if="producto.tipo === 's/h20'" class="fas fa-check"></i>
                            </button>
                            <button
                                type="button"
                                class="tipo-opcion tipo-c-h20"
                                :class="{ 'activa': producto.tipo === 'c/h20' }"
                                role="option"
                                :aria-selected="producto.tipo === 'c/h20' ? 'true' : 'false'"
                                @click="producto.tipo = 'c/h20'; mostrarSugerencias = false; onTipoChange()"
                            >
                                <span class="tipo-opcion-dot"></span>
                                <span>C/H20</span>
                                <i v-if="producto.tipo === 'c/h20'" class="fas fa-check"></i>
                            </button>
                            <button
                                type="button"
                                class="tipo-opcion tipo-otro"
                                :class="{ 'activa': producto.tipo === 'otro' }"
                                role="option"
                                :aria-selected="producto.tipo === 'otro' ? 'true' : 'false'"
                                @click="producto.tipo = 'otro'; mostrarSugerencias = false; onTipoChange()"
                            >
                                <span class="tipo-opcion-dot"></span>
                                <span>Otro</span>
                                <i v-if="producto.tipo === 'otro'" class="fas fa-check"></i>
                            </button>
                        </div>
                    </transition>
                </div>

                <input v-if="producto.tipo === 'otro'" type="text" v-model="producto.tipoPersonalizado" v-campo-colaborativo="presenciaCampo('tipoPersonalizado')"
                    class="form-control tipo-input" placeholder="Especificar" aria-label="Tipo personalizado" :disabled="embarqueBloqueado">
                <button type="button" @click="eliminarProducto" class="btn btn-danger btn-sm eliminar-producto"
                    title="Eliminar producto" aria-label="Eliminar producto" :disabled="embarqueBloqueado">
                    <i class="fas fa-trash-can" aria-hidden="true"></i>
                </button>
            </div>

            <!-- Checkbox de refrigeración - Solo para clientes agregados -->
            <div v-if="esClienteAgregado" class="refrigeracion-checkbox-container">
                <input type="checkbox" v-model="producto.refrigerar" v-campo-colaborativo="presenciaCampo('refrigerar')" class="form-check-input refrigeracion-checkbox"
                    :id="'refrigerarCheck-' + producto.id" :disabled="embarqueBloqueado"
                    @change="actualizarProducto">
                <label :for="'refrigerarCheck-' + producto.id" class="refrigeracion-label">
                    <i class="fas fa-snowflake" aria-hidden="true"></i> Refrigerar
                </label>
            </div>

            <!-- Mostrar valor neto debajo del tipo -->
            <div v-if="producto.tipo === 'c/h20'" class="valores-container-debajo">
                <div class="valor-neto-container">
                    <label :for="'neto-' + producto.id">Valor neto</label>
                    <input :id="'neto-' + producto.id" type="number" v-model="producto.camaronNeto" v-campo-colaborativo="presenciaCampo('camaronNeto')" class="camaron-neto-input ios-numeric"
                        step="0.01" min="0" max="1" inputmode="numeric" pattern="[0-9]*" :disabled="embarqueBloqueado">
                </div>
            </div>

            <p v-if="totalesPesadas.hayValoresInvalidos" class="aviso-pesadas-invalidas" role="status">
                Revisa los campos marcados de kilos y taras: los valores no numéricos no se incluyen en los totales.
            </p>
        </div>

        <div class="sumas-verticales" role="group" aria-label="Pesadas">
            <h4>Pesadas</h4>
            <div class="columna">
                <div class="taras-header">
                    <h5>Taras</h5>
                    <div class="checkbox-container" title="Restar 3 kg por tara">
                        <input type="checkbox" :id="'restar-' + producto.id" aria-label="Restar 3 kg por tara" v-model="producto.restarTaras" v-campo-colaborativo="presenciaCampo('restarTaras')" :disabled="embarqueBloqueado">
                        <label :for="'restar-' + producto.id">−3</label>
                    </div>
                </div>
                <div v-for="(tara, taraIndex) in producto.taras" :key="producto.pesadasIds[taraIndex]" class="input-group">
                    <input v-model.number="producto.taras[taraIndex]" v-campo-colaborativo="presenciaCampo('taras', producto.pesadasIds[taraIndex])" type="tel" class="form-control tara-input"
                        ref="taraInputs" :aria-invalid="totalesPesadas.invalidos.taras.includes(taraIndex)"
                        placeholder="Tara" :aria-label="'Tara ' + (taraIndex + 1)" :size="String(producto.taras[taraIndex] || '').length || 1"
                        @focus="$event.target.select()"
                        @blur="actualizarProducto"
                        :disabled="embarqueBloqueado"
                        enterkeyhint="enter"
                        @keydown.tab="handleTaraTab($event, taraIndex)"
                        data-pesada
                        @keydown="handlePesadaEnter($event, 'tara')"
                        @keyup="handlePesadaEnter($event, 'tara')"
                        @beforeinput="handlePesadaEnter($event, 'tara')"
                        @focusout="handlePesadaSiguienteNativo($event, 'tara')">
                    <button type="button" @click="eliminarTara(taraIndex)" aria-label="Eliminar pesada" title="Eliminar pesada" class="btn btn-danger btn-sm"
                        tabindex="-1" :disabled="embarqueBloqueado">-</button>
                </div>
                <div v-for="(taraExtra, taraExtraIndex) in producto.tarasExtra" :key="producto.tarasExtraIds[taraExtraIndex]"
                    class="input-group">
                    <input v-model.number="producto.tarasExtra[taraExtraIndex]" v-campo-colaborativo="presenciaCampo('tarasExtra', producto.tarasExtraIds[taraExtraIndex])" type="tel"
                        class="form-control tara-input" placeholder="Tara Extra" :aria-label="'Tara Extra ' + (taraExtraIndex + 1)"
                        ref="taraExtraInputs" :aria-invalid="totalesPesadas.invalidos.tarasExtra.includes(taraExtraIndex)"
                        :size="String(producto.tarasExtra[taraExtraIndex] || '').length || 1"
                        @focus="$event.target.select()" :disabled="embarqueBloqueado">
                    <button type="button" @click="eliminarTaraExtra(taraExtraIndex)" aria-label="Eliminar tara extra" title="Eliminar tara extra" class="btn btn-danger btn-sm"
                        tabindex="-1" :disabled="embarqueBloqueado">-</button>
                </div>
                <div class="botones-tara">
                    <button type="button" @click="agregarTara" aria-label="Agregar pesada" title="Agregar pesada" class="btn btn-success btn-sm agregar-tara"
                        tabindex="-1" :disabled="embarqueBloqueado">+</button>
                    <button type="button" @click="agregarTaraExtra" aria-label="Agregar tara extra" title="Agregar tara extra" class="btn btn-warning btn-sm agregar-tara-extra"
                        tabindex="-1" :disabled="embarqueBloqueado">+ Extra</button>
                </div>
                <div class="total"><span>Total</span> {{ totalTaras }}</div>
            </div>
            <div class="columna">
                <h5>Kilos</h5>
                <div v-for="(kilo, kiloIndex) in producto.kilos" :key="producto.pesadasIds[kiloIndex]" class="input-group">
                    <input v-model.number="producto.kilos[kiloIndex]" v-campo-colaborativo="presenciaCampo('kilos', producto.pesadasIds[kiloIndex])" type="text" inputmode="decimal" class="form-control kilo-input"
                        @input.capture="normalizarDecimalKilos($event.target)"
                        ref="kiloInputs" :aria-invalid="totalesPesadas.invalidos.kilos.includes(kiloIndex)"
                        placeholder="Kilos" :aria-label="'Kilos ' + (kiloIndex + 1)" :size="String(producto.kilos[kiloIndex] || '').length || 1"
                        @focus="$event.target.select()"
                        @blur="actualizarProducto"
                        :disabled="embarqueBloqueado"
                        enterkeyhint="enter"
                        @bascula-registrado="actualizarProducto"
                        @keydown.tab="handleKiloTab($event, kiloIndex)"
                        data-pesada
                        :data-bascula-decimales="decimalesBascula"
                        @keydown="handlePesadaEnter($event, 'kilo')"
                        @keyup="handlePesadaEnter($event, 'kilo')"
                        @beforeinput="handlePesadaEnter($event, 'kilo')"
                        @focusout="handlePesadaSiguienteNativo($event, 'kilo')">
                </div>
                <div class="total"><span>Total</span> {{ totalKilos }}</div>
            </div>
        </div>
        <div class="reporte-taras-bolsas" role="group" aria-label="Reporte de taras y bolsas">
            <h4>Reporte</h4>
            <div class="reporte-item">
                <h5>Taras</h5>
                <div v-for="(tara, index) in producto.reporteTaras" :key="producto.reportesIds[index]" class="input-group">
                    <input type="tel" v-model="producto.reporteTaras[index]" v-campo-colaborativo="presenciaCampo('reporteTaras', producto.reportesIds[index])" class="form-control reporte-input"
                        ref="reporteTaraInputs" :aria-label="'Taras del reporte ' + (index + 1)"
                        @focus="$event.target.select()" :disabled="embarqueBloqueado" @input="actualizarProducto"
                        @keydown.tab="handleReporteTaraTab($event, index)">
                    <button type="button" @click="eliminarReporteTara(index)" aria-label="Eliminar fila de reporte" title="Eliminar fila de reporte" class="btn btn-danger btn-sm"
                        tabindex="-1" :disabled="embarqueBloqueado">-</button>
                </div>
                <button type="button" @click="agregarReporteTara" aria-label="Agregar fila de reporte" title="Agregar fila de reporte" class="btn btn-success btn-sm"
                    tabindex="-1" :disabled="embarqueBloqueado">+</button>
                <div class="total-taras-reporte" :class="{ 'coincide': coincideTaras, 'no-coincide': !coincideTaras }">
                    <i v-if="totalTaras > 0" class="fas" :class="coincideTaras ? 'fa-check' : 'fa-triangle-exclamation'"
                        role="img" :aria-label="coincideTaras ? 'Coinciden las taras' : 'No coinciden las taras'"></i>
                    Reportadas {{ totalTarasReportadas }}
                </div>
            </div>
            <div class="reporte-item">
                <h5>Bolsas</h5>
                <div v-for="(bolsa, index) in producto.reporteBolsas" :key="producto.reportesIds[index]" class="input-group">
                    <input type="tel" v-model="producto.reporteBolsas[index]" v-campo-colaborativo="presenciaCampo('reporteBolsas', producto.reportesIds[index])" class="form-control reporte-input"
                        ref="reporteBolsaInputs" :aria-label="'Bolsas del reporte ' + (index + 1)"
                        @focus="$event.target.select()" :disabled="embarqueBloqueado" @input="actualizarProducto"
                        @keydown.tab="handleReporteBolsaTab($event, index)">
                </div>
                <div class="total-bolsas-reporte">
                    Bolsas {{ totalBolsasReportadas }}
                </div>
            </div>
        </div>
        <div v-if="reporteExcedeTresParentesis" class="reporte-extenso">
            {{ generarReporteExtenso }}
        </div>
    </div>
</template>


<script>
import { claveReferenciaProducto, referenciaPedidoProducto, estadoPedido, totalTarasReportadas } from '@/utils/embarquePedidoEstado';
import { calcularTotalesPesadas } from '@/utils/embarquePesadas';
import { decimalesBasculaEmbarque } from '@/utils/basculaFlotante';
import campoColaborativo from '@/directives/campoColaborativo';
import { insertarFilaProducto, eliminarFilaProducto } from '@/utils/embarqueColaboracion';
import PedidoReferencia from './PedidoReferencia.vue';
import {
    obtenerDetallePrecioParaMedida,
    tienePrecioVenta,
    normalizarMedida,
    PRECIO_MAQUILA_OZUNA_FALLBACK
} from '@/utils/preciosHistoricos';
import { normalizarFechaISO, obtenerFechaActualISO } from '@/utils/dateUtils';
import { esEnterPesada, inputDestinoEnter, destinoSiguienteNativo, esTeclaNavegacion } from '@/utils/pesadasEnterFoco';

export default {
    directives: { campoColaborativo },
    name: 'ProductoItem',
    components: {
        PedidoReferencia
    },
    props: {
        editoresColaboracion: { type: Array, default: () => [] },
        producto: {
            type: Object,
            required: true
        },
        embarqueBloqueado: {
            type: Boolean,
            default: false
        },
        medidasUsadas: {
            type: Array,
            default: () => []
        },
        medidasConfiguracion: {
            type: Array,
            default: () => []
        },
        pedidoReferenciaCliente: {
            type: Object,
            default: null
        },
        nombreCliente: {
            type: String,
            default: ''
        },
        preciosActuales: {
            type: Array,
            default: () => []
        },
        fechaEmbarque: {
            type: String,
            default: ''
        },
        precioMaquilaOzunaDefault: {
            type: Number,
            default: PRECIO_MAQUILA_OZUNA_FALLBACK
        },
        totalesAgrupadosPorClave: {
            type: Object,
            default: () => ({})
        }
    },

    data() {
        return {
            mostrarSugerencias: false,
            sugerenciasMedidas: [],
            // El precio se busca primero con el nombre de la nota (PDF) y luego
            // con la medida operativa; esta referencia guarda esa combinación.
            medidaPrecioAnteriorNormalizada: normalizarMedida(
                String(this.producto?.nombreAlternativoPDF || '').trim() || this.producto?.medida
            )
        };
    },

    emits: [
        'update:producto',
        'eliminar-producto',
        'mostrar-modal-precio',
        'mostrar-modal-hilos',
        'mostrar-modal-nota',
        'mostrar-modal-nombre-alternativo',
        'mostrar-modal-alt',
        'actualizar-medidas-usadas',
        'seleccionar-medida',
        'activar-incluir-precios-catarro',
        'precio-asignado-automaticamente'
    ],

    computed: {
        // Detectar si el cliente es Ozuna
        isClienteOzuna() {
            return this.nombreCliente.toLowerCase() === 'ozuna';
        },

        // Medidas configuradas que coinciden con la búsqueda actual
        medidasConfiguradas() {
            if (!this.producto.medida) return [];
            const valor = this.normalizarTextoBusqueda(this.producto.medida);
            return this.medidasConfiguracion.filter(m =>
                this.medidaCoincideConBusqueda(m, valor) &&
                this.normalizarTextoBusqueda(m) !== valor
            );
        },

        mostrarTodasLasMedidasDisponibles() {
            return this.medidasConfiguracion.length > 0 &&
                (!this.producto.medida || (this.medidasConfiguradas.length === 0 && this.sugerenciasMedidas.length === 0));
        },

        // Decimales del peso de la báscula para este cliente (BasculaPesoFlotante lo lee del campo).
        decimalesBascula() {
            return decimalesBasculaEmbarque(this.nombreCliente, this.producto.tipo);
        },

        // Detectar si es un cliente agregado (no predefinido)
        esClienteAgregado() {
            const clientesPredefinidos = ['joselito', 'catarro', 'ozuna', 'otilio', 'elizabeth', 'veronica', 'lorena'];
            return !clientesPredefinidos.includes(this.nombreCliente.toLowerCase());
        },

        totalesPesadas() { return calcularTotalesPesadas(this.producto); },
        totalTaras() { return this.totalesPesadas.totalTaras; },
        totalKilos() { return this.totalesPesadas.totalKilos; },

        // Obtiene el tipo de producto
        obtenerTipoProducto() {
            if (this.producto.tipo === 'otro') {
                return this.producto.tipoPersonalizado || 'Otro';
            }
            return this.producto.tipo || 'Sin Tipo';
        },

        claveReferenciaProducto() { return claveReferenciaProducto(this.producto, this.pedidoReferenciaCliente); },

        totalesCompartidos() {
            if (!this.claveReferenciaProducto || !this.totalesAgrupadosPorClave[this.claveReferenciaProducto]) {
                return { totalKilos: this.totalKilos, totalTaras: this.totalTaras };
            }
            return this.totalesAgrupadosPorClave[this.claveReferenciaProducto];
        },

        pedidoReferenciaEfectiva() { return referenciaPedidoProducto(this.producto, this.pedidoReferenciaCliente); },
        estadoPedidoReferencia() { return estadoPedido(this.pedidoReferenciaEfectiva, this.totalesCompartidos); },
        tienePedidoReferencia() { return this.estadoPedidoReferencia.tieneReferencia; },
        pedidoCubierto() { return this.estadoPedidoReferencia.cubierto; },

        tienePrecio() { return tienePrecioVenta(this.producto.precio); },

        mostrarIndicadoresProducto() {
            return this.tienePrecio || this.tienePedidoReferencia;
        },

        descripcionPrecio() {
            const origen = this.producto.precioOrigen;
            if (origen === 'manual') return 'Manual';
            if (origen === 'maquila') return 'Maquila';

            const alcance = origen === 'especifico'
                ? 'Específico'
                : (origen === 'general' ? 'General' : '');
            const fecha = this.formatearFechaPrecio(this.producto.precioFecha);
            return [alcance, fecha].filter(Boolean).join(' · ');
        },

        // Total de taras reportadas
        totalTarasReportadas() { return totalTarasReportadas(this.producto); },

        // Total de bolsas reportadas
        totalBolsasReportadas() {
            const bolsas = Array.isArray(this.producto.reporteBolsas) ? this.producto.reporteBolsas : [];

            return (this.producto.reporteTaras || []).reduce((total, tara, index) => {
                const taraNum = parseInt(tara, 10) || 0;
                const bolsaNum = parseInt(bolsas[index], 10) || 0;
                return total + (taraNum * bolsaNum);
            }, 0);
        },

        // Verificar si las taras coinciden
        coincideTaras() {
            return this.totalTarasReportadas === this.totalTaras;
        },

        // Verificar si taras y bolsas coinciden
        coincideTarasYBolsas() {
            const totalTarasRegistradas = this.totalTaras;
            const totalTarasReportadas = this.totalTarasReportadas;

            // Si no hay taras registradas ni reportadas, considerarlo como incompleto (sin borde verde)
            if (totalTarasRegistradas === 0 && totalTarasReportadas === 0) {
                return false;
            }

            return totalTarasRegistradas === totalTarasReportadas;
        },

        // Verificar si tiene algún reporte
        tieneAlgunReporte() {
            return (this.producto.reporteTaras || []).some(tara => tara) ||
                (this.producto.reporteBolsas || []).some(bolsa => bolsa);
        },

        // Verificar si el reporte excede tres paréntesis
        reporteExcedeTresParentesis() {
            const reporte = this.combinarTarasBolsas();
            return (reporte.match(/\(/g) || []).length > 3;
        },

        // Generar reporte extenso
        generarReporteExtenso() {
            const reporte = this.combinarTarasBolsas();
            return reporte.replace(/\) /g, ')\n');
        }
    },

    beforeDestroy() {
        if (this._marcarInteraccion) {
            ['pointerdown', 'mousedown', 'touchstart', 'keydown'].forEach((tipo) => document.removeEventListener(tipo, this._marcarInteraccion, true));
        }
    },
    mounted() {
        // Marca toques/clics/Tab/Enter para distinguirlos del "siguiente" nativo de Android.
        this._ultimaInteraccion = 0;
        this._marcarInteraccion = (event) => {
            if (event.type !== 'keydown' || esTeclaNavegacion(event)) this._ultimaInteraccion = Date.now();
        };
        ['pointerdown', 'mousedown', 'touchstart', 'keydown'].forEach((tipo) => document.addEventListener(tipo, this._marcarInteraccion, true));

        // Asignar precio automático para todos los clientes
        this.asignarPrecioAutomatico();
        
        if (this.nombreCliente.trim().toLowerCase().includes('catarro')) {
            this.$emit('activar-incluir-precios-catarro');
        }
    },
    watch: {
        'producto.medida': function() {
            this.asignarPrecioAutomatico();
        },
        // El nombre de la nota (PDF) decide el precio (ej. rezaga mandada como 31/35).
        'producto.nombreAlternativoPDF': function() {
            this.asignarPrecioAutomatico();
        },
        nombreCliente: function() {
            this.asignarPrecioAutomatico();
            if (this.nombreCliente.trim().toLowerCase().includes('catarro')) {
                this.$emit('activar-incluir-precios-catarro');
            }
        },
        // The catalog is replaced atomically by the snapshot listener. Avoid
        // traversing the entire price history once per product on every update.
        preciosActuales() {
            this.asignarPrecioAutomatico();
        },
        precioMaquilaOzunaDefault() {
            if (this.isClienteOzuna) {
                this.asignarPrecioAutomatico();
            }
        },
        fechaEmbarque: {
            handler(newVal) {
                if (newVal) {
                    this.asignarPrecioAutomatico();
                }
            }
        },
        'producto.esVenta': {
            handler() {
                // Cuando cambie el estado de venta, recalcular precio automáticamente
                // Especialmente importante para Ozuna (maquila vs venta)
                if (this.isClienteOzuna) {
                    // Resetear la bandera de precio borrado manualmente para permitir reasignación
                    if (this.producto.precioBorradoManualmente) {
                        this.producto.precioBorradoManualmente = false;
                    }
                    this.asignarPrecioAutomatico();
                }
            }
        }
    },

    methods: {
        normalizarDecimalKilos(campo) {
            // Algunos teclados escriben coma. Convertirla antes de que v-model.number corte la fracción.
            const coma = campo.value.indexOf(',');
            if (coma !== -1) campo.setRangeText('.', coma, coma + 1, 'end');
        },
        presenciaCampo(campo, filaId) {
            return { campo: { tipo: 'producto', productoId: this.producto.id, campo, ...(filaId ? { filaId } : {}) }, editores: this.editoresColaboracion };
        },
        // Método para actualizar el componente padre
        actualizarProducto() {
            this.$emit('update:producto', this.producto);
        },
        formatearFechaPrecio(fecha) {
            const match = String(fecha || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
            return match ? `${match[3]}/${match[2]}/${match[1].slice(2)}` : '';
        },
        establecerDatoPrecio(campo, valor) {
            this.$set(this.producto, campo, valor);
        },
        limpiarDatosPrecioAutomatico({ conservarPrecio = false } = {}) {
            if (!conservarPrecio) {
                this.$delete(this.producto, 'precio');
            }
            ['precioOrigen', 'precioFecha', 'precioClienteId', 'precioMedidaBase'].forEach((campo) => {
                this.$delete(this.producto, campo);
            });
        },
        // Hace que Tab alterne entre la tara y el kilo de la misma fila
        enfocarInput(inputs, index) {
            const input = Array.isArray(inputs) ? inputs[index] : null;
            if (input) {
                input.focus();
            }
        },

        esTeclaAvanceCalculadora(event) {
            if (!event || event.ctrlKey || event.metaKey || event.altKey) return false;

            const tecla = String(event.key || '').toLowerCase();
            const codigo = String(event.code || '').toLowerCase();
            const codigoLegado = Number(event.keyCode || event.which || 0);
            const esUbicacionNumpad = event.location === 3 || codigo.startsWith('numpad');

            // La tecla rotulada "C" en numpads tipo calculadora no siempre
            // envía KeyC. Este dispositivo la reporta como Escape; otros
            // pueden enviarla como Clear, NumLock/Clear o 12/144.
            if (
                tecla === 'escape' || tecla === 'clear' || tecla === 'numlock' ||
                codigo === 'escape' || codigo === 'numpadclear' || codigo === 'numlock' ||
                codigoLegado === 12 || codigoLegado === 27 || codigoLegado === 144
            ) {
                return true;
            }

            // Algunos numpads económicos asignan C a borrar. Solo aceptamos
            // Backspace/Delete cuando el navegador confirma origen numérico,
            // para no alterar esas teclas en el teclado principal.
            return esUbicacionNumpad && (
                tecla === 'backspace' || tecla === 'delete' ||
                codigo === 'backspace' || codigo === 'delete' ||
                codigoLegado === 8 || codigoLegado === 46
            );
        },

        obtenerIndiceInput(inputs, inputActual) {
            if (!Array.isArray(inputs)) return -1;
            return inputs.indexOf(inputActual);
        },

        enfocarSiguienteInputNumerico(inputActual) {
            if (typeof document === 'undefined' || !inputActual) return;

            const selector = [
                '.producto .camaron-neto-input:not([disabled])',
                '.producto .tara-input:not([disabled])',
                '.producto .kilo-input:not([disabled])',
                '.producto .reporte-input:not([disabled])'
            ].join(', ');
            const inputs = Array.from(document.querySelectorAll(selector))
                .filter(input => input.offsetParent !== null);
            const indiceActual = inputs.indexOf(inputActual);
            const siguiente = indiceActual >= 0 ? inputs[indiceActual + 1] : null;

            if (siguiente) {
                siguiente.focus();
                if (typeof siguiente.select === 'function') siguiente.select();
            }
        },

        // Algunos teclados numéricos de calculadora envían "C" o "Clear".
        // En los campos de captura se interpreta como Tab y nunca se escribe.
        handleCalculadoraC(event) {
            if (!this.esTeclaAvanceCalculadora(event) || event.repeat) return;

            const inputActual = event.target;
            if (!(inputActual instanceof HTMLInputElement)) return;
            if (!inputActual.matches('.camaron-neto-input, .tara-input, .kilo-input, .reporte-input')) return;

            event.preventDefault();
            event.stopPropagation();

            const taraIndex = this.obtenerIndiceInput(this.$refs.taraInputs, inputActual);
            if (taraIndex >= 0) {
                this.enfocarInput(this.$refs.kiloInputs, taraIndex);
                return;
            }

            const kiloIndex = this.obtenerIndiceInput(this.$refs.kiloInputs, inputActual);
            if (kiloIndex >= 0) {
                const siguienteTara = kiloIndex + 1;
                if (siguienteTara < (this.producto.taras || []).length) {
                    this.enfocarInput(this.$refs.taraInputs, siguienteTara);
                } else if (Array.isArray(this.$refs.reporteTaraInputs) && this.$refs.reporteTaraInputs[0]) {
                    this.$refs.reporteTaraInputs[0].focus();
                } else {
                    this.enfocarSiguienteInputNumerico(inputActual);
                }
                return;
            }

            const reporteTaraIndex = this.obtenerIndiceInput(this.$refs.reporteTaraInputs, inputActual);
            if (reporteTaraIndex >= 0) {
                this.enfocarInput(this.$refs.reporteBolsaInputs, reporteTaraIndex);
                return;
            }

            const reporteBolsaIndex = this.obtenerIndiceInput(this.$refs.reporteBolsaInputs, inputActual);
            if (reporteBolsaIndex >= 0) {
                const siguienteReporteIndex = reporteBolsaIndex + 1;
                if (siguienteReporteIndex < (this.producto.reporteTaras || []).length) {
                    this.enfocarInput(this.$refs.reporteTaraInputs, siguienteReporteIndex);
                } else {
                    // En la última bolsa, la tecla C/Escape replica el botón "+":
                    // crea otro par Taras/Bolsas y enfoca la nueva tara.
                    this.agregarReporteTara();
                }
                return;
            }

            this.enfocarSiguienteInputNumerico(inputActual);
        },

        handleTaraTab(event, taraIndex) {
            if (event.shiftKey) {
                if (taraIndex > 0) {
                    event.preventDefault();
                    this.enfocarInput(this.$refs.kiloInputs, taraIndex - 1);
                }
                return;
            }
            event.preventDefault();
            this.enfocarInput(this.$refs.kiloInputs, taraIndex);
        },

        handlePesadaSiguienteNativo(event, campo) {
            const destino = destinoSiguienteNativo({
                contenedor: this.$el,
                campo,
                inputActual: event.target,
                relacionado: event.relatedTarget,
                msDesdeInteraccion: Date.now() - (this._ultimaInteraccion || 0)
            });
            if (!destino) return;
            // Se espera a que Chrome termine de enfocar su destino y luego se corrige.
            setTimeout(() => {
                if (document.activeElement !== event.relatedTarget) return;
                // Marca la corrección como interacción para que su propio focusout no encadene otra.
                this._ultimaInteraccion = Date.now();
                destino.focus();
            }, 0);
        },

        handlePesadaEnter(event, campo) {
            // Android: según el teclado, Enter llega como keydown 13, como keydown 229 + keyup
            // Enter, o como beforeinput insertLineBreak. Se atiende el primero que llegue.
            if (!esEnterPesada(event)) return;
            event.preventDefault();
            const input = event.target;
            const ahora = Date.now();
            if (this._ultimoEnterPesada && this._ultimoEnterPesada.input === input && ahora - this._ultimoEnterPesada.t < 400) return;
            const destino = inputDestinoEnter(this.$el, campo, input);
            if (!destino) return;
            this._ultimoEnterPesada = { input: destino, t: ahora };
            destino.focus();
        },

        handleKiloTab(event, kiloIndex) {
            if (event.shiftKey) {
                event.preventDefault();
                this.enfocarInput(this.$refs.taraInputs, kiloIndex);
                return;
            }
            const siguienteTaraIndex = kiloIndex + 1;
            if (siguienteTaraIndex < (this.producto.taras || []).length) {
                event.preventDefault();
                this.enfocarInput(this.$refs.taraInputs, siguienteTaraIndex);
                return;
            }

            // Tab desde el último campo de Kilos replica el botón "+":
            // agrega otro par Taras/Kilos y enfoca la nueva Tara.
            event.preventDefault();
            if (!event.repeat) this.agregarTara();
        },

        handleReporteTaraTab(event, index) {
            if (event.shiftKey) {
                if (index > 0) {
                    event.preventDefault();
                    this.enfocarInput(this.$refs.reporteBolsaInputs, index - 1);
                }
                return;
            }
            event.preventDefault();
            this.enfocarInput(this.$refs.reporteBolsaInputs, index);
        },

        handleReporteBolsaTab(event, index) {
            if (event.shiftKey) {
                event.preventDefault();
                this.enfocarInput(this.$refs.reporteTaraInputs, index);
                return;
            }
            const siguienteIndex = index + 1;
            if (siguienteIndex < (this.producto.reporteTaras || []).length) {
                event.preventDefault();
                this.enfocarInput(this.$refs.reporteTaraInputs, siguienteIndex);
                return;
            }

            // Tab desde la última bolsa replica el botón "+": crea el siguiente
            // par Taras/Bolsas y deja el foco en la nueva captura de Taras.
            event.preventDefault();
            if (!event.repeat) this.agregarReporteTara();
        },

        // Método para manejar el clic en el nombre para abrir el modal
        handleNombreAlternativoClick() {
            if (!this.embarqueBloqueado) {
                this.abrirModalNombreAlternativo();
            }
        },

        // Métodos para taras
        agregarTara() {
            insertarFilaProducto(this.producto, 'pesadasIds', this.$set);
            this.actualizarProducto();
            this.$nextTick(() => {
                const inputs = this.$refs.taraInputs;
                const ultimoInput = Array.isArray(inputs) ? inputs[inputs.length - 1] : inputs;
                if (ultimoInput) {
                    ultimoInput.focus();
                }
            });
        },

        eliminarTara(index) {
            eliminarFilaProducto(this.producto, 'pesadasIds', index, this.$set);
            this.actualizarProducto();
        },

        agregarTaraExtra() {
            if (!Array.isArray(this.producto.tarasExtra)) {
                this.$set(this.producto, 'tarasExtra', []);
            }
            insertarFilaProducto(this.producto, 'tarasExtraIds', this.$set);
            this.actualizarProducto();
            this.$nextTick(() => {
                const inputs = this.$refs.taraExtraInputs;
                const ultimoInput = Array.isArray(inputs) ? inputs[inputs.length - 1] : inputs;
                if (ultimoInput) {
                    ultimoInput.focus();
                }
            });
        },

        eliminarTaraExtra(index) {
            eliminarFilaProducto(this.producto, 'tarasExtraIds', index, this.$set);
            this.actualizarProducto();
        },

        // Métodos para reportes
        agregarReporteTara() {
            if (!Array.isArray(this.producto.reporteTaras)) {
                this.$set(this.producto, 'reporteTaras', []);
            }
            if (!Array.isArray(this.producto.reporteBolsas)) {
                this.$set(this.producto, 'reporteBolsas', []);
            }
            insertarFilaProducto(this.producto, 'reportesIds', this.$set);
            this.actualizarProducto();
            this.$nextTick(() => {
                const inputs = this.$refs.reporteTaraInputs;
                const ultimoInput = Array.isArray(inputs) ? inputs[inputs.length - 1] : inputs;
                if (ultimoInput) {
                    ultimoInput.focus();
                }
            });
        },

        eliminarReporteTara(index) {
            eliminarFilaProducto(this.producto, 'reportesIds', index, this.$set);
            this.actualizarProducto();
        },

        // Método para combinar taras y bolsas
        combinarTarasBolsas() {
            const combinado = {};
            const taras = this.producto.reporteTaras || [];
            const bolsas = this.producto.reporteBolsas || [];

            taras.forEach((tara, index) => {
                const bolsa = bolsas[index] || '';
                const key = bolsa;
                combinado[key] = (combinado[key] || 0) + parseInt(tara || 1);
            });

            return Object.entries(combinado)
                .map(([bolsa, count]) => `(${count}-${bolsa})`)
                .join(' ');
        },

        // Método para asignar el precio automáticamente según la medida y el cliente
        asignarPrecioAutomatico() {
            const medidaOperativa = this.producto.medida;
            // Medida de la nota PDF (ej. "31/35" en una línea de rezaga): el precio
            // es el de lo que se le manda al cliente. Sin precio para ese nombre,
            // se usa la medida operativa.
            const nombreNota = String(this.producto.nombreAlternativoPDF || '').trim();
            const medidaBasePrecio = medidaOperativa ? (nombreNota || medidaOperativa) : medidaOperativa;
            const medidaNormalizada = normalizarMedida(medidaBasePrecio);
            const medidaCambio = Boolean(
                this.medidaPrecioAnteriorNormalizada &&
                this.medidaPrecioAnteriorNormalizada !== medidaNormalizada
            );

            if (!medidaBasePrecio) {
                if (medidaCambio) this.limpiarDatosPrecioAutomatico();
                this.medidaPrecioAnteriorNormalizada = medidaNormalizada;
                return;
            }

            // Un precio capturado con el botón "$" se conserva mientras siga la
            // misma medida (de la nota o la operativa, para precios ya guardados).
            const medidaManual = normalizarMedida(this.producto.precioMedidaBase);
            const esManualMismaMedida = this.producto.precioOrigen === 'manual' &&
                (medidaManual === medidaNormalizada || medidaManual === normalizarMedida(medidaOperativa));
            if (esManualMismaMedida) {
                this.medidaPrecioAnteriorNormalizada = medidaNormalizada;
                return;
            }

            const nombreCliente = this.nombreCliente.trim().toLowerCase();
            
            // Lógica especial para Ozuna: si no es venta (maquila), usar precio por defecto configurable (modal Precios)
            // Nota: aquí NO respetamos `precioBorradoManualmente` porque en maquila queremos:
            // - Default: precioMaquilaOzunaDefault (Firestore "Precio maquila Ozuna" o fallback 21)
            // - Si el usuario editó el precio, conservarlo (persistido en `precioMaquila`)
            if (nombreCliente === 'ozuna' && !this.producto.esVenta) {
                const def = this.precioMaquilaOzunaDefault;
                // Si existe precio de maquila personalizado, usarlo
                if (this.producto.precioMaquila !== null && this.producto.precioMaquila !== undefined && this.producto.precioMaquila !== '') {
                    const pm = Number(this.producto.precioMaquila);
                    if (!Number.isNaN(pm) && pm > 0) {
                        this.producto.precio = pm;
                    } else {
                        this.producto.precio = def;
                    }
                } else {
                    this.producto.precio = def;
                    // No persistir precioMaquila aquí: si solo es el default global, las líneas
                    // siguen al precio del modal cuando cambie (ver precioMaquila en edición manual).
                }

                this.establecerDatoPrecio('precioOrigen', 'maquila');
                this.establecerDatoPrecio('precioFecha', this.fechaEmbarque || obtenerFechaActualISO());
                this.establecerDatoPrecio('precioClienteId', 'ozuna');
                this.establecerDatoPrecio('precioMedidaBase', medidaOperativa);
                this.medidaPrecioAnteriorNormalizada = medidaNormalizada;
                
                // Emitir evento para notificar que se asignó precio automáticamente
                this.$emit('precio-asignado-automaticamente', {
                    medida: this.producto.medida,
                    cliente: nombreCliente,
                    precio: this.producto.precio,
                    fecha: this.fechaEmbarque || obtenerFechaActualISO(),
                    esMaquila: true,
                    clienteId: 'ozuna'
                });
                return;
            }

            // Si el precio fue borrado manualmente por el usuario, no asignar automáticamente
            if (this.producto.precioBorradoManualmente) {
                return;
            }
            
            // Para el resto de casos (incluyendo Ozuna con venta marcada), buscar precios históricos
            const clienteIdMap = {
                'catarro': 'catarro',
                'joselito': 'joselito', 
                'otilio': 'otilio',
                'ozuna': 'ozuna',
                'veronica': 'veronica',
                'lorena': 'veronica'  // Lorena es la misma que Verónica
            };
            
            const clienteId = clienteIdMap[nombreCliente] || null;
            
            // Usar las nuevas utilidades para normalizar fecha
            const fechaParaPrecios = this.fechaEmbarque ? normalizarFechaISO(this.fechaEmbarque) : obtenerFechaActualISO();

            const buscarPrecio = (medida) => obtenerDetallePrecioParaMedida(
                this.preciosActuales,
                medida,
                fechaParaPrecios,
                clienteId
            );
            const detallePrecio = buscarPrecio(medidaBasePrecio) ||
                (medidaBasePrecio !== medidaOperativa ? buscarPrecio(medidaOperativa) : null);
            
            if (detallePrecio && detallePrecio.precio !== null && detallePrecio.precio !== undefined) {
                this.producto.precio = detallePrecio.precio;
                this.establecerDatoPrecio('precioOrigen', detallePrecio.origen);
                this.establecerDatoPrecio('precioFecha', detallePrecio.fecha);
                this.establecerDatoPrecio('precioClienteId', detallePrecio.clienteId);
                this.establecerDatoPrecio('precioMedidaBase', medidaBasePrecio);

                // Emitir evento para notificar que se asignó precio automáticamente
                this.$emit('precio-asignado-automaticamente', {
                    medida: medidaBasePrecio,
                    cliente: nombreCliente,
                    precio: detallePrecio.precio,
                    fecha: fechaParaPrecios,
                    esMismoDiaActual: fechaParaPrecios === obtenerFechaActualISO(),
                    clienteId: clienteId,
                    origen: detallePrecio.origen
                });
            } else if (medidaCambio || (this.preciosActuales.length > 0 && navigator.onLine)) {
                // Una medida sin coincidencia no debe heredar el valor de la
                // medida anterior. En modo offline se conserva el último valor
                // conocido hasta recuperar el catálogo.
                this.limpiarDatosPrecioAutomatico();
            }

            this.medidaPrecioAnteriorNormalizada = medidaNormalizada;
        },

        // Métodos para el manejo de la medida
        onMedidaInput(event) {
            const valor = this.normalizarTextoBusqueda(event.target.value);
            this.mostrarSugerencias = true;

            if (valor) {
                // Filtrar medidas usadas que coincidan (excluyendo medidas configuradas para evitar duplicados)
                this.sugerenciasMedidas = this.medidasUsadas.filter(m =>
                    this.medidaCoincideConBusqueda(m, valor) &&
                    this.normalizarTextoBusqueda(m) !== valor &&
                    !this.medidasConfiguracion.some(mc => this.normalizarTextoBusqueda(mc) === this.normalizarTextoBusqueda(m))
                );
            } else {
                this.sugerenciasMedidas = this.medidasConfiguracion.length ? [] : this.medidasUsadas.slice();
            }

            this.producto.isEditing = true;
            
            // Resetear la bandera de precio borrado manualmente cuando se cambia la medida
            // para permitir asignación automática para la nueva medida
            if (this.producto.precioBorradoManualmente) {
                this.producto.precioBorradoManualmente = false;
            }
            
            this.asignarPrecioAutomatico();
            this.actualizarProducto();
        },

        normalizarTextoBusqueda(valor) {
            return (valor || '')
                .toString()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase()
                .trim();
        },

        medidaCoincideConBusqueda(medida, busquedaNormalizada) {
            const medidaNormalizada = this.normalizarTextoBusqueda(medida);
            if (!busquedaNormalizada) return true;
            return medidaNormalizada.includes(busquedaNormalizada) ||
                busquedaNormalizada.includes(medidaNormalizada);
        },

        abrirSelectorMedida() {
            const campo = this.$refs.campoMedida;
            if (!campo || campo.disabled) return;
            campo.focus({ preventScroll: true });
            campo.select();
            campo.scrollIntoView({ block: 'center', inline: 'nearest' });
        },

        onMedidaBlur() {
            // Las opciones se eligen en pointerdown, antes de perder el foco.
            this.mostrarSugerencias = false;

            this.actualizarProducto();
        },

        onMedidaFocus() {
            this.mostrarSugerencias = true;
            // Si el campo está vacío, no filtrar las sugerencias para mostrar todas las opciones
            if (!this.producto.medida) {
                this.sugerenciasMedidas = this.medidasConfiguracion.length ? [] : this.medidasUsadas.slice();
            }
        },

        seleccionarMedida(medida) {
            this.producto.medida = medida;
            this.mostrarSugerencias = false;
            
            // Resetear la bandera de precio borrado manualmente cuando se selecciona una nueva medida
            if (this.producto.precioBorradoManualmente) {
                this.producto.precioBorradoManualmente = false;
            }
            
            this.asignarPrecioAutomatico();
            this.actualizarProducto();
            this.$emit('seleccionar-medida', this.producto, medida);
        },

        onTipoChange() {
            if (this.producto.tipo !== 'otro') {
                this.producto.tipoPersonalizado = '';
            }
            if (this.producto.tipo === 'c/h20' && !this.producto.camaronNeto) {
                this.producto.camaronNeto = 0.65;
            }
            
            // Resetear la bandera de precio borrado manualmente cuando se cambia el tipo
            // ya que esto podría afectar el precio del producto
            if (this.producto.precioBorradoManualmente) {
                this.producto.precioBorradoManualmente = false;
            }
            
            this.asignarPrecioAutomatico();
            this.actualizarProducto();
        },

        // Métodos para abrir modales
        abrirModalPrecio() {
            this.$emit('mostrar-modal-precio', this.producto);
        
        },

        abrirModalHilos() {
            this.$emit('mostrar-modal-hilos', this.producto);
        },

        abrirModalNota() {
            this.$emit('mostrar-modal-nota', this.producto);
        },

        abrirModalNombreAlternativo() {
            this.$emit('mostrar-modal-nombre-alternativo', this.producto);
        },

        abrirModalAlt() {
            this.$emit('mostrar-modal-alt', this.producto);
        },

        // Método para eliminar el producto
        eliminarProducto() {
            this.$emit('eliminar-producto', this.producto);
        }
    }
}

</script>

<style scoped>
.producto {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    align-items: start;
}

/* Al filtrar una medida la captura, las pesadas y el reporte caben lado a lado. */
@container productos (min-width: 540px) {
    .captura-individual .producto { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .captura-individual .datos-producto { grid-column: 1/-1; }
}
@container productos (min-width: 810px) {
    .captura-individual .producto { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
    .captura-individual .datos-producto { grid-column: auto; }
}

/* Los reportes tienen prioridad sobre el contorno de pedido. */
.producto.producto-en-cero, .producto.medida-vacia { --contorno: var(--coral); }
.producto.pedido-cubierto { --contorno: var(--listo); }
.producto.pedido-pendiente { --contorno: var(--coral); }
.producto.taras-no-reportadas { --contorno: var(--coral); }
.producto.taras-reportadas { --contorno: var(--listo); }
.producto[data-es-venta="true"] .venta-checkbox-container { color: var(--listo); }

.datos-producto, .encabezado-medida { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; }
.medida-texto-container { margin: 0; font-size: 19px; }
.medida-texto {
    position: relative;
    display: block;
    width: 100%;
    padding: 5px 24px 5px 10px;
    border: 0;
    border-left: 5px solid var(--cian);
    text-align: left;
    color: var(--texto);
    background: linear-gradient(100deg, var(--panel-claro), transparent);
    font-weight: 900;
    line-height: 1.2;
    font-style: italic;
    overflow-wrap: anywhere;
}
.medida-texto i { position: absolute; right: 6px; top: 10px; font-size: 12px; color: var(--texto-suave); }
/* La columna de captura cambia de ancho al colocar Pesadas y Reporte a su lado. */
.captura-individual .medida-texto-container { container-type: inline-size; }
.captura-individual .medida-texto {
    font-size: 2.5rem;
    font-size: clamp(2rem, 13cqi, 4rem);
    line-height: 1.1;
    padding-block: 8px;
}
.captura-individual .medida-identidad {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: .08em .28em;
}
.medida-tipo.tipo-c-h20 { color: #90d6ff; }
.captura-individual .medida-tipo { color: var(--tipo, var(--texto)); }
.productos-container:not(.captura-individual) .medida-tipo:not(.tipo-c-h20)::before { content: "- "; }
.medida-texto.tiene-nombre-alternativo { border-color: var(--oro); }
.pdf-identidad { display: block; margin-top: 5px; color: var(--texto-suave); font: 14px var(--mono); }
.pdf-badge { padding: 0 4px; border-radius: 3px; color: var(--oro); border: 1px solid; }
.botones-encabezado {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
    gap: 5px;
}
.botones-fila-superior, .botones-fila-inferior { display: contents; }
.botones-encabezado button, .btn-alt, .tipo-trigger, .producto .btn {
    min-height: var(--alto-control);
    padding: 5px;
    border: 1px solid var(--linea-campo);
    border-radius: 5px;
    background: var(--panel-claro);
    color: var(--texto);
    box-shadow: var(--sombra);
    font-weight: 700;
    font-size: 14px;
    line-height: 1.25;
}
.botones-encabezado .tiene-hilos { color: #15182a; background: var(--oro); }
.botones-encabezado .tiene-precio { color: #06101c; background: var(--listo); }
.botones-encabezado .tiene-nota, .btn-alt.tiene-alt { color: #120c24; background: #c5b1ff; }
.venta-checkbox-container, .refrigeracion-checkbox-container, .kg-radio, .checkbox-container, .valor-neto-container {
    display: flex;
    align-items: center;
    gap: 5px;
    color: #dee8ff;
    font-size: 14px;
    font-weight: 650;
}
.kg-radio { padding-left: 2px; font-size: 13px; }
.kg-radio label { max-width: 65px; line-height: 1.15; }
.checkbox-container { padding-right: 6px; }
.producto label { margin: 0; cursor: pointer; padding: 3px 0; }
.producto input[type="checkbox"] { margin: 0; width: 18px; height: 18px; accent-color: var(--cian); }
.refrigeracion-label i { color: #90d6ff; }
.camaron-neto-input { width: 82px; }
.producto-indicadores { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.precio-tag {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 6px;
    max-width: 100%;
    padding: 5px 7px;
    color: #91ffd8;
    background: #123943;
    border-radius: 5px;
    overflow-wrap: anywhere;
}
.precio-tag-especifico { color: #d5c3ff; background: #342659; }
.precio-tag-label, .precio-tag-origen { font-size: 12px; }
.precio-tag strong { font-size: 16px; margin-left: 3px; }

.producto-header { display: flex; flex-wrap: wrap; gap: 8px; }
.medida-input-container { flex: 1 0 100%; display: flex; position: relative; min-width: 0; gap: 5px; }
.medida-input { flex: 1; }
.btn-alt { min-width: var(--alto-control); }
.tipo-input { flex: 1 1 90px; }
.tipo-dropdown { position: relative; min-width: 0; flex: 1 1 126px; }
.tipo-trigger, .tipo-opcion, .sugerencia-item {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: var(--alto-control);
    gap: 8px;
    padding: 7px 9px;
    color: var(--texto);
    text-align: left;
}
.tipo-trigger-texto, .tipo-opcion span:nth-child(2) { flex: 1; }
.tipo-trigger { border-color: var(--tipo, var(--linea-campo)); }
.tipo-c-h20 { --tipo: #65cfff; }
.tipo-s-h20 { --tipo: var(--listo); }
.tipo-otro { --tipo: var(--violeta); }
.tipo-dot, .tipo-opcion-dot { width: 9px; height: 9px; background: var(--tipo, var(--texto-suave)); }
.tipo-chevron { font-size: 12px; }
.tipo-dropdown.abierto .tipo-chevron { transform: rotate(180deg); }
.producto.selector-medidas-abierto, .producto.selector-tipo-abierto { z-index: 5; }
.tipo-menu, .sugerencias-container {
    position: absolute;
    left: 0;
    top: calc(100% + 6px);
    z-index: 1;
    width: 100%;
    min-width: 156px;
    max-height: 245px;
    overflow-y: auto;
    border-radius: 7px;
    border: 1px solid var(--cian);
    background: #101932;
    box-shadow: 0 6px 14px #020612af;
    font-size: 14px;
}
.tipo-opcion, .sugerencia-item {
    border: 0;
    background: transparent;
    cursor: pointer;
    overflow-wrap: anywhere;
}
.tipo-opcion:hover, .tipo-opcion.activa, .sugerencia-item:hover { background: #2b3a65; }
.sugerencias-titulo {
    padding: 6px 10px;
    background: var(--panel-claro);
    color: var(--texto-suave);
    font: 14px var(--mono);
}
.sugerencia-item i { color: var(--oro); }
.hist-medida i { color: var(--texto-suave); }

.sumas-verticales, .reporte-taras-bolsas {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 4px 8px;
}
.producto h4 {
    display: flex;
    align-items: center;
    grid-column: 1/-1;
    gap: 8px;
    margin: 0;
    font: 16px/1.2 var(--mono);
    text-transform: uppercase;
    color: var(--texto);
}
.producto h4::before {
    content: '';
    width: 16px;
    height: 11px;
    transform: skew(-20deg);
    margin-left: 2px;
    background: repeating-linear-gradient(90deg, var(--cian) 0 5px, transparent 5px 8px);
}
.reporte-taras-bolsas h4::before { background: repeating-linear-gradient(90deg, var(--oro) 0 5px, transparent 5px 8px); }
.producto h4::after { content: ''; flex: 1; height: 1px; background: var(--borde); }
.columna, .reporte-item { display: flex; flex-direction: column; gap: 6px; }
.taras-header, .producto h5 {
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 26px;
    margin: 0;
    color: var(--etiqueta);
    font-size: 14px;
    font-weight: 700;
}
.producto .input-group, .botones-tara { display: flex; flex-wrap: nowrap; gap: 5px; }
.producto .input-group input { --espacio-campo: 5px; flex: 1; width: 0; border-radius: 5px; }
.producto .input-group .btn { margin: 0; border-radius: 5px; }
.producto .btn { min-width: var(--alto-control); font-size: 19px; }
.producto .btn-danger { color: #ffadba; background: #3d203a; border-color: #a04e68; }
.producto .btn-success { color: #99ffe7; background: #153d46; border-color: #2c9488; }
.producto .btn-warning { color: #ffe59a; background: #44311d; border-color: #a97b29; font-size: 13px; }
.producto .eliminar-producto { font-size: 14px; }
.reporte-item > .btn { align-self: flex-start; }
.total, .total-taras-reporte, .total-bolsas-reporte {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-height: 36px;
    margin-top: auto;
    padding: 5px 3px;
    border-radius: 5px;
    background: var(--campo);
    font-size: 13px;
    font-weight: 700;
    overflow-wrap: anywhere;
}
.total { background: #143742; color: #82ffe8; font-size: 17px; font-weight: 900; }
.total span { color: #c1e1ec; font: 14px var(--mono); text-transform: uppercase; }
.total-taras-reporte.coincide { color: var(--listo); }
.total-taras-reporte.no-coincide { color: #ffa4af; }
.reporte-extenso, .aviso-pesadas-invalidas {
    grid-column: 1/-1;
    margin: 0;
    padding: 8px;
    border-radius: 5px;
    background: var(--campo);
    color: var(--texto);
    white-space: pre-line;
    overflow-wrap: anywhere;
    font-size: 14px;
}
.aviso-pesadas-invalidas { color: #ffbac7; background: #4c1e35; }
.producto .input-group input[aria-invalid="true"] { --linea-campo: var(--coral); --campo: #4c1e35; }
</style>
