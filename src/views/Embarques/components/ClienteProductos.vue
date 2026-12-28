<template>
    <section class="cliente-grupo" tabindex="-1" :aria-label="nombreCliente || 'Cliente desconocido'"
        :class="{ 'menu-cliente-abierto': menuClienteAbierto }"
        v-show="clienteActivo === clienteId || clienteActivo === null"
        @keydown.enter="$event.target.tagName === 'BUTTON' && $event.stopPropagation()">
        <div class="cliente-header sticky-header" :data-cliente="nombreCliente">
            <div class="cliente-info">
                <h2>
                    <svg class="cliente-indicador" viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
                        <path fill="currentColor" d="M2 0h12v2h2v12h-2v2H2v-2H0V2h2z"/>
                        <path fill="#0b1024" d="M6 3h4v1h1v4h-1v1H6V8H5V4h1zM5 10h6v1h2v3H3v-3h2z"/>
                        <path fill="white" opacity=".6" d="M2 1h12v1H2zM1 2h1v5H1z"/>
                    </svg>
                    <span class="cliente-nombre rp-cliente rp-etiqueta" :tabindex="embarqueBloqueado ? null : 0"
                        title="Clic derecho, pulsación larga o Intro para cambiar el nombre"
                        @keydown.enter.stop.prevent="!embarqueBloqueado && pedirCambiarNombreCliente()"
                        @contextmenu.prevent="abrirMenuCliente($event)"
                        @touchstart="iniciarPulsacionCliente($event)"
                        @touchend="cancelarPulsacionCliente"
                        @touchmove="cancelarPulsacionCliente">{{ nombreCliente || 'Cliente Desconocido' }}</span>
                    <button @click.stop="$emit('ver-pedido-cliente')" class="btn-pedido-mini"
                        :aria-label="'Ver pedidos de ' + nombreCliente" title="Ver pedidos del cliente">
                        <i class="fas fa-clipboard-list" aria-hidden="true"></i> Pedido
                    </button>
                </h2>
                <div class="cliente-totales">
                    <span><b>Limpio</b> {{ calcularTotalLimpioCliente }} T / {{ formatearKilos(calcularKilosLimpioCliente) }} kg</span>
                    <span><b>Crudo</b> {{ calcularTotalCrudoCliente }} T / {{ formatearKilos(calcularKilosCrudoCliente) }} kg</span>
                </div>
            </div>
            <button type="button" class="menu-cliente-toggle" :aria-expanded="menuClienteAbierto ? 'true' : 'false'"
                :aria-controls="'cliente-opciones-' + clienteId" :aria-label="(menuClienteAbierto ? 'Cerrar opciones de ' : 'Opciones de ') + nombreCliente"
                @click="menuClienteAbierto = !menuClienteAbierto">
                <i class="fas" :class="menuClienteAbierto ? 'fa-times' : 'fa-sliders-h'" aria-hidden="true"></i>
                {{ menuClienteAbierto ? 'Cerrar opciones' : 'Opciones' }}
            </button>
            <div class="cliente-header-controls" :id="'cliente-opciones-' + clienteId">
                <div class="ajustes-cliente">
                    <div class="juntar-medidas-checkbox">
                        <input type="checkbox" :id="'juntar-medidas-' + clienteId"
                            v-model="clientesJuntarMedidas[clienteId]" @change="handleJuntarMedidasChange" @click.stop
                            :disabled="embarqueBloqueado">
                        <label :for="'juntar-medidas-' + clienteId" @click.stop>Juntar medidas</label>
                    </div>

                    <!-- Checkbox para regla de Otilio (sumar 0.5 kg por cada 100 kg) -->
                    <div v-if="esClienteOtilio" class="regla-otilio-checkbox">
                        <input type="checkbox" :id="'regla-otilio-' + clienteId"
                            v-model="clientesReglaOtilio[clienteId]" @change="handleReglaOtilioChange" @click.stop
                            :disabled="embarqueBloqueado">
                        <label :for="'regla-otilio-' + clienteId" @click.stop>Sumar 0.5 kg por cada 100 kg</label>
                    </div>

                    <!-- Checkbox para incluir precios en PDF (específico para Catarro) -->
                    <div class="incluir-precios-checkbox">
                        <input type="checkbox" :id="'incluir-precios-' + clienteId"
                            v-model="clientesIncluirPrecios[clienteId]" @change="handleIncluirPreciosChange" @click.stop
                            :disabled="embarqueBloqueado">
                        <label :for="'incluir-precios-' + clienteId" @click.stop>Incluir precios en PDF</label>
                    </div>

                    <!-- Checkbox para hacer cálculos en PDF (solo si incluir precios está activado) -->
                    <div v-if="clientesIncluirPrecios[clienteId]" class="cuenta-en-pdf-checkbox">
                        <input type="checkbox" :id="'cuenta-en-pdf-' + clienteId"
                            v-model="clientesCuentaEnPdf[clienteId]" @change="handleCuentaEnPdfChange" @click.stop
                            :disabled="embarqueBloqueado">
                        <label :for="'cuenta-en-pdf-' + clienteId" @click.stop>Cuenta en PDF</label>
                    </div>

                    <!-- Checkbox para sumar 1 kg (específico para Catarro) -->
                    <div v-if="esClienteCatarro" class="sumar-kg-catarro-checkbox">
                        <input type="checkbox" :id="'sumar-kg-catarro-' + clienteId"
                            v-model="clientesSumarKgCatarro[clienteId]" @change="handleSumarKgCatarroChange" @click.stop
                            :disabled="embarqueBloqueado">
                        <label :for="'sumar-kg-catarro-' + clienteId" @click.stop>Sumar 1 kg</label>
                    </div>
                </div>
                <button type="button" @click.stop="$emit('generar-pdf', 'cliente', clienteId)"
                    data-sonido="explosion"
                    class="btn btn-primary btn-sm generar-pdf-cliente" title="Generar Nota de Venta PDF (incluye página sin precios)"
                    :disabled="isGeneratingPdf">
                    <span v-if="isGeneratingPdf && pdfType === 'cliente-' + clienteId" class="loader-inline"></span>
                    <i v-else class="fas fa-file-pdf"></i> Generar nota PDF
                </button>
                <!-- Botón para crear cuenta de Joselito -->
                <button v-if="esClienteJoselito" type="button" @click.stop="crearCuentaJoselito"
                    class="btn btn-success btn-sm crear-cuenta-joselito" title="Crear Cuenta para Joselito"
                    :disabled="isCreatingAccount">
                    <span v-if="isCreatingAccount" class="loader-inline"></span>
                    <i v-else class="fas fa-plus-circle"></i> Crear cuenta
                </button>

                <!-- Botón para crear cuenta de Catarro -->
                <button v-if="esClienteCatarro" type="button" @click.stop="crearCuentaCatarro"
                    class="btn btn-success btn-sm crear-cuenta-catarro" title="Crear Cuenta para Catarro"
                    :disabled="isCreatingAccount">
                    <span v-if="isCreatingAccount" class="loader-inline"></span>
                    <i v-else class="fas fa-plus-circle"></i> Crear cuenta
                </button>

                <!-- Botón para crear cuenta de Ozuna -->
                <button v-if="esClienteOzuna" type="button" @click.stop="crearCuentaOzuna"
                    class="btn btn-success btn-sm crear-cuenta-ozuna" title="Crear Cuenta para Ozuna"
                    :disabled="isCreatingAccount">
                    <span v-if="isCreatingAccount" class="loader-inline"></span>
                    <i v-else class="fas fa-plus-circle"></i> Crear cuenta
                </button>

                <!-- Botón para crear cuenta de Otilio -->
                <button v-if="esClienteOtilio" type="button" @click.stop="crearCuentaOtilio"
                    class="btn btn-success btn-sm crear-cuenta-otilio" title="Crear Cuenta para Otilio"
                    :disabled="isCreatingAccount">
                    <span v-if="isCreatingAccount" class="loader-inline"></span>
                    <i v-else class="fas fa-plus-circle"></i> Crear cuenta
                </button>

                <!-- Botón para crear cuenta de Veronica -->
                <button v-if="esClienteVeronica" type="button" @click.stop="crearCuentaVeronica"
                    class="btn btn-success btn-sm crear-cuenta-veronica" title="Crear Cuenta para Veronica"
                    :disabled="isCreatingAccount">
                    <span v-if="isCreatingAccount" class="loader-inline"></span>
                    <i v-else class="fas fa-plus-circle"></i> Crear cuenta
                </button>

                <button type="button" @click.stop="$emit('eliminar-cliente', clienteId)"
                    class="btn btn-danger btn-sm eliminar-cliente" :disabled="embarqueBloqueado">
                    <i class="fas fa-trash-can" aria-hidden="true"></i> Eliminar cliente
                </button>
            </div>
        </div>

        <section class="medidas-movil" :aria-label="'Medidas del pedido de ' + nombreCliente">
            <h3 class="medidas-movil-titulo">Medidas del pedido <span>{{ opcionesMedidasMovil.length }}</span></h3>
            <div v-if="opcionesMedidasMovil.length" class="medidas-movil-lista">
                <button type="button" class="medida-movil-chip" :aria-pressed="!medidaMovilSeleccionada ? 'true' : 'false'"
                    @click="medidaMovilActiva = null">Todas</button>
                <button v-for="opcion in opcionesMedidasMovil" :key="opcion.clave" type="button" class="medida-movil-chip"
                    :class="{ hecho: 'medida-cubierta', 'falta-reportar': 'medida-falta-reportar', incompleto: 'medida-incompleto', pendiente: 'medida-pendiente' }[opcion.grupo]"
                    :aria-pressed="medidaMovilActiva === opcion.clave ? 'true' : 'false'" @click="seleccionarMedidaMovil(opcion)"
                    @contextmenu.prevent="abrirMenuMedida($event, opcion)"
                    @touchstart="iniciarPulsacionMedida($event, opcion)"
                    @touchend="cancelarPulsacionMedida"
                    @touchmove="cancelarPulsacionMedida">
                    <span>{{ opcion.medida }}</span>
                    <small class="medida-tipo" :class="'tipo-' + opcion.categoria">{{ opcion.tipo }}</small>
                    <small class="medida-estado">{{ opcion.cubierto ? '✓ ' : '' }}{{ opcion.etiqueta || (opcion.cubierto ? 'Completo' : opcion.tieneReferencia ? 'Pendiente' : 'Sin referencia') }}</small>
                </button>
            </div>
            <p v-else>Agrega un producto o genera el esqueleto para ver sus medidas aquí.</p>
        </section>

        <!-- Menú del chip: clic derecho (escritorio) o pulsación larga (móvil). -->
        <div v-if="menuMedida" class="menu-medida-fondo" @click="cerrarMenuMedida" @contextmenu.prevent="cerrarMenuMedida">
            <div class="menu-medida" :style="{ left: menuMedida.x + 'px', top: menuMedida.y + 'px' }" @click.stop>
                <div class="menu-medida-titulo">{{ menuMedida.opcion.medida }} · {{ menuMedida.opcion.tipo }}</div>
                <button v-if="menuMedida.accion === 'completar'" type="button" class="menu-medida-boton" @click="marcarMedidaCompleta(menuMedida.opcion)">✓ Marcar como completo</button>
                <button v-else-if="menuMedida.accion === 'quitar'" type="button" class="menu-medida-boton menu-medida-boton-quitar" @click="quitarMarcaCompleto(menuMedida.opcion)">↩ Quitar marca de completo</button>
                <div v-else class="menu-medida-nada">{{ menuMedida.motivo }}</div>
            </div>
        </div>

        <!-- Menú del cliente: clic derecho (escritorio) o pulsación larga (móvil) sobre el nombre. -->
        <div v-if="menuCliente" class="menu-medida-fondo" @click="cerrarMenuCliente" @contextmenu.prevent="cerrarMenuCliente">
            <div class="menu-medida" :style="{ left: menuCliente.x + 'px', top: menuCliente.y + 'px' }" @click.stop>
                <div class="menu-medida-titulo">{{ nombreCliente }}</div>
                <button type="button" class="menu-medida-boton" @click="pedirCambiarNombreCliente"><i class="fas fa-pen" aria-hidden="true"></i> Cambiar nombre</button>
            </div>
        </div>

        <div class="productos-container" :class="{ 'captura-individual': medidaMovilSeleccionada || productos.length + (resumenCrudos.size ? 1 : 0) === 1 }">
            <!-- Lista de productos -->
            <!-- Key por id estable (no por índice): si otro editor inserta un
                 producto y la lista se recorre, el key por índice re-enlazaba
                 el input con foco a OTRO producto y lo tecleado "desaparecía". -->
            <ProductoItem ref="tarjetasProducto" tabindex="-1" :class="{ 'fuera-medida-movil': medidaMovilSeleccionada && medidaMovilSeleccionada.productoId !== producto.id }" :editores-colaboracion="editoresColaboracion" v-for="(producto, index) in productos" :key="producto.id || ('idx-' + index)" :producto="producto"
                :embarque-bloqueado="embarqueBloqueado" :medidas-usadas="medidasUsadas" :medidas-configuracion="medidasConfiguracion" :nombre-cliente="nombreCliente"
                :pedido-referencia-cliente="pedidoReferenciaPorCliente[clienteId] || null"
                :totales-agrupados-por-clave="totalesAgrupadosPorClave"
                :precios-actuales="preciosActuales"
                :precio-maquila-ozuna-default="precioMaquilaOzunaDefault"
                :fecha-embarque="fechaEmbarque"
                @update:producto="actualizarProducto" @eliminar-producto="$emit('eliminar-producto', producto)"
                @mostrar-modal-precio="$emit('mostrar-modal-precio', $event)"
                @mostrar-modal-hilos="$emit('mostrar-modal-hilos', $event)"
                @mostrar-modal-nota="$emit('mostrar-modal-nota', $event)"
                @mostrar-modal-nombre-alternativo="$emit('mostrar-modal-nombre-alternativo', $event)"
                @mostrar-modal-alt="$emit('mostrar-modal-alt', $event)" @seleccionar-medida="seleccionarMedida"
                @activar-incluir-precios-catarro="activarIncluirPreciosCatarro" />

            <section v-if="resumenCrudos.size" class="producto resumen-crudos"
                :class="{ 'fuera-medida-movil': medidaMovilSeleccionada && !medidaMovilSeleccionada.esGrupoCrudos }"
                :aria-label="'Resumen de crudos de ' + nombreCliente">
                <h3>Crudos <span>{{ calcularTotalCrudoCliente }} T · {{ formatearKilos(calcularKilosCrudoCliente) }} kg</span></h3>
                <ul v-if="crudosParaResumen.length">
                    <li v-for="celda in crudosParaResumen" :key="celda.clave">
                        <strong>{{ celda.talla || 'Sin talla' }}</strong>
                        <span>{{ celda.taras }}<template v-if="celda.pedido"> / {{ celda.pedido }}</template> T</span>
                        <span class="kilos">{{ formatearKilos(celda.kilos) }} kg</span>
                        <div v-if="celda.faltan || celda.hilo || celda.precios.length" class="detalle-crudo">
                            <span v-if="celda.faltan" class="faltante" :class="{ parcial: celda.taras }">{{ textoFaltantes(celda.faltan) }}</span>
                            <span v-for="precio in celda.precios" :key="precio" class="precio-crudo">${{ precio }}</span>
                            <span v-if="celda.hilo" class="hilo-crudo">Hilo: {{ celda.hilo }}</span>
                        </div>
                    </li>
                </ul>
                <p v-else>Sin crudos cargados.</p>
            </section>
        </div>

        <div class="botones-agregar">
            <button ref="agregar" type="button" @click="$emit('agregar-producto', clienteId, abrirSelectorMedida)"
                class="btn btn-primary btn-sm agregar-producto" :disabled="embarqueBloqueado">
                <i class="fas fa-plus" aria-hidden="true"></i> Agregar producto
            </button>
            <button type="button" @click="$emit('abrir-crudos')" class="btn btn-info btn-sm agregar-crudo" aria-haspopup="dialog">
                <i class="fas fa-table" aria-hidden="true"></i> {{ embarqueBloqueado ? 'Ver crudos' : 'Llenar crudos' }}
            </button>
        </div>
    </section>
</template>

<script>
import { v4 as uuid } from 'uuid';
import { ordenarMedidasMovil } from '@/utils/medidasMovilOrden';
import { claveReferenciaProducto, estadoMedidaProducto, referenciaPedidoProducto } from '@/utils/embarquePedidoEstado';
import { calcularTotalesPesadas } from '@/utils/embarquePesadas';
import { textoFaltantes } from '@/utils/embarqueCrudos';
import { tienePrecioVenta } from '@/utils/preciosHistoricos';
import { totalesLimpio, totalesCrudo, formatearKilos } from '@/utils/embarqueTotales';

import ProductoItem from './ProductoItem.vue';
import { esClienteCatarro as clienteEsCatarro } from '@/constants/clientesConfig';

export default {
    name: 'ClienteProductos',
    components: {
        ProductoItem
    },
    props: {
        editoresColaboracion: { type: Array, default: () => [] },
        clienteId: {
            type: [String, Number],
            required: true
        },
        productos: {
            type: Array,
            default: () => []
        },
        crudos: {
            type: Array,
            default: () => []
        },
        clientesJuntarMedidas: {
            type: Object,
            default: () => ({})
        },
        clientesReglaOtilio: {
            type: Object,
            default: () => ({})
        },
        clientesIncluirPrecios: {
            type: Object,
            default: () => ({})
        },
        clientesCuentaEnPdf: {
            type: Object,
            default: () => ({})
        },
        clientesSumarKgCatarro: {
            type: Object,
            default: () => ({})
        },
        nombreCliente: {
            type: String,
            required: true,
            default: 'Cliente Desconocido'
        },
        clienteActivo: {
            type: [String, Number, null],
            default: null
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
        pedidoReferenciaPorCliente: {
            type: Object,
            default: () => ({})
        },
        resumenCrudos: {
            type: Map,
            default: () => new Map()
        },
        hilosCrudos: Map,
        isGeneratingPdf: {
            type: Boolean,
            default: false
        },
        pdfType: {
            type: String,
            default: ''
        },
        isCreatingAccount: {
            type: Boolean,
            default: false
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
            default: 21
        }
    },

    emits: [
        'update:productos',
        'abrir-crudos',
        'juntarMedidas-change',
        'reglaOtilio-change',
        'incluirPrecios-change',
        'sumarKgCatarro-change',
        'eliminar-cliente',
        'eliminar-producto',
        'agregar-producto',
        'mostrar-modal-precio',
        'mostrar-modal-hilos',
        'mostrar-modal-nota',
        'mostrar-modal-nombre-alternativo',
        'mostrar-modal-alt',
        'seleccionar-medida',
        'generar-pdf',
        'crear-cuenta-joselito',
        'crear-cuenta-catarro',
        'crear-cuenta-ozuna',
        'crear-cuenta-otilio',
        'ver-pedido-cliente',
        'abrir-modal-pdf-fecha',
        'renombrar-cliente'
    ],

    data() { return { menuClienteAbierto: false, medidaMovilActiva: null, menuMedida: null, temporizadorPulsacionMedida: null, pulsacionLargaMedida: false, menuCliente: null, temporizadorPulsacionCliente: null, pulsacionLargaCliente: false }; },
    computed: {
        opcionesMedidasMovil() {
            const productos = this.productos.filter(p => p.id).map(p => ({
                clave: 'producto:' + p.id, productoId: p.id,
                medida: p.nombreAlternativoPDF || p.medida || 'Producto nuevo',
                ...estadoMedidaProducto(p, calcularTotalesPesadas(p), this.totalesAgrupadosPorClave[claveReferenciaProducto(p, this.pedidoReferenciaPorCliente?.[this.clienteId])] || calcularTotalesPesadas(p), referenciaPedidoProducto(p, this.pedidoReferenciaPorCliente?.[this.clienteId])),
                categoria: /^s\/h2[o0]$/i.test(p.tipo || '') ? 'sin-agua' : /^c\/h2[o0]$/i.test(p.tipo || '') ? 'con-agua' : 'otro',
                tipo: p.tipo === 'otro' ? (p.tipoPersonalizado || 'Otro') : (p.tipo || 'Limpio'),
            }));
            const celdas = Array.from(this.resumenCrudos?.values() || []);
            const pedidas = celdas.filter(celda => celda.pedido > 0);
            const cubierto = pedidas.length > 0 && pedidas.every(celda => celda.cubierto);
            const faltan = pedidas.reduce((suma, celda) => suma + celda.faltan, 0);
            const crudos = celdas.length ? [{
                clave: 'crudos', esGrupoCrudos: true,
                medida: 'Crudos', tipo: 'Crudo', categoria: 'crudo',
                tieneReferencia: pedidas.length > 0, cubierto, pedidoCubierto: cubierto,
                etiqueta: faltan ? textoFaltantes(faltan, true) : '',
                sinPesar: !this.crudosCargados.length,
            }] : [];
            return ordenarMedidasMovil([...productos, ...crudos]);
        },
        medidaMovilSeleccionada() {
            return this.opcionesMedidasMovil.find(o => o.clave === this.medidaMovilActiva) || null;
        },
        // Verificar si el cliente es Joselito
        esClienteJoselito() {
            return this.nombreCliente && this.nombreCliente.toLowerCase().includes('joselito');
        },

        // Verificar si el cliente es Catarro por su id fijo, no por el nombre.
        esClienteCatarro() {
            return clienteEsCatarro(this.clienteId);
        },

        // Verificar si el cliente es Ozuna
        esClienteOzuna() {
            return this.nombreCliente && this.nombreCliente.toLowerCase().includes('ozuna');
        },

        // Verificar si el cliente es Otilio
        esClienteOtilio() {
            return this.nombreCliente && this.nombreCliente.toLowerCase().includes('otilio');
        },

        // Verificar si el cliente es Veronica
        esClienteVeronica() {
            return this.nombreCliente && (this.nombreCliente.toLowerCase().includes('veronica') || this.nombreCliente.toLowerCase().includes('lorena'));
        },

        // Una interpretación compartida para el resumen y los pedidos agrupados.
        pesadasPorProducto() { return this.productos.map(calcularTotalesPesadas); },
        totalesLimpioCliente() { return totalesLimpio(this.productos, this.pesadasPorProducto); },
        calcularTotalLimpioCliente() { return this.totalesLimpioCliente.taras; },
        calcularKilosLimpioCliente() { return this.totalesLimpioCliente.kilos; },
        crudosCargados() {
            return [...this.resumenCrudos.values()].filter(celda => celda.taras > 0);
        },
        crudosParaResumen() {
            const filas = [];
            for (const celda of this.resumenCrudos.values()) {
                // Una talla puede reunir varios barcos y pedidos. Como en la nota,
                // el hilo manual se usa cuando el pedido no tiene color.
                const origenes = this.hilosCrudos?.get(celda.clave) || [];
                const colores = new Set(origenes.map(origen => origen.hilo).filter(Boolean));
                const hilo = [...colores].join(' / ') || celda.hiloManual;
                const precios = [...new Set(celda.items.map(item => item.precio).filter(tienePrecioVenta).map(Number))];
                if (celda.taras > 0 || celda.faltan || hilo || precios.length) {
                    filas.push({ ...celda, hilo, precios });
                }
            }
            return filas;
        },
        totalesCrudoCliente() { return totalesCrudo(this.crudos); },
        calcularTotalCrudoCliente() { return this.totalesCrudoCliente.taras; },
        calcularKilosCrudoCliente() { return this.totalesCrudoCliente.kilos; },

        totalesAgrupadosPorClave() {
            const mapa = {};

            this.productos.forEach((producto, indice) => {
                if (!producto || (!producto.medida && !producto.nombreAlternativoPDF)) return;

                const clave = claveReferenciaProducto(producto, this.pedidoReferenciaPorCliente?.[this.clienteId]);
                if (!clave) return;

                const { totalTaras, totalKilos } = this.pesadasPorProducto[indice];

                if (!mapa[clave]) {
                    mapa[clave] = { totalKilos: 0, totalTaras: 0 };
                }
                mapa[clave].totalKilos = Number((mapa[clave].totalKilos + totalKilos).toFixed(1));
                mapa[clave].totalTaras += totalTaras;
            });

            return mapa;
        }
    },

    methods: {
        textoFaltantes,
        actualizarProducto(producto) {
            this.$emit('update:productos', this.productos.map(p =>
                p.id === producto.id ? producto : p
            ));
        },

        localizarProducto(id) {
            const tarjeta = id && this.$refs.tarjetasProducto?.find(item => item.producto.id === id);
            this.medidaMovilActiva = tarjeta ? 'producto:' + id : null;
            this.$nextTick(() => {
                const destino = tarjeta?.$el || (this.embarqueBloqueado ? this.$el : this.$refs.agregar);
                destino.focus({ preventScroll: true });
                destino.scrollIntoView({ block: 'center', inline: 'nearest' });
            });
        },

        abrirSelectorMedida(id) {
            this.medidaMovilActiva = 'producto:' + id;
            this.$nextTick(() => {
                const tarjeta = this.$refs.tarjetasProducto?.find(item => item.producto.id === id);
                tarjeta?.abrirSelectorMedida();
            });
        },

        seleccionarMedida(producto, medida) {
            producto.medida = medida;
            this.actualizarProducto(producto);
            this.$emit('seleccionar-medida', producto, medida);
        },

        // Menú del chip de medida: clic derecho en escritorio, pulsación larga
        // en móvil. El menú siempre aparece en chips de productos limpios:
        // - Con taras pesadas sin completar ('Pendiente · Reportado' o 'Falta
        //   reportar'): botón «Marcar como completo», que además llena el
        //   reporte si falta. El chip pasa a verde (marca manual, sin tocar
        //   kilos ni pedido) y el menú luego ofrece quitar la marca.
        // - En los demás estados el menú explica por qué no hay nada que marcar.
        abrirMenuMedida(event, opcion) {
            if (!opcion.productoId) return;
            const motivos = {
                'Reportado': 'Ya está reportado',
                'Pendiente': 'Nada pesado todavía',
                'Sin referencia': 'Sin referencia de pedido',
                'Completo': 'Ya está completo',
            };
            let accion = '';
            if (opcion.completadoManual) accion = 'quitar';
            else if (opcion.etiqueta === 'Pendiente · Reportado' || opcion.etiqueta === 'Falta reportar') accion = 'completar';
            const x = event.clientX != null ? event.clientX : 0;
            const y = event.clientY != null ? event.clientY : 0;
            this.menuMedida = {
                opcion,
                accion,
                motivo: motivos[opcion.etiqueta] || 'Nada que marcar',
                x: Math.max(8, Math.min(x, window.innerWidth - 240)),
                y: Math.max(8, Math.min(y, window.innerHeight - 110)),
            };
        },
        cerrarMenuMedida() {
            this.menuMedida = null;
        },
        iniciarPulsacionMedida(event, opcion) {
            this.cancelarPulsacionMedida();
            if (!opcion.productoId) return;
            const touch = event.touches && event.touches[0];
            const x = touch ? touch.clientX : 0;
            const y = touch ? touch.clientY : 0;
            this.temporizadorPulsacionMedida = setTimeout(() => {
                this.pulsacionLargaMedida = true;
                if (navigator.vibrate) navigator.vibrate(15);
                this.abrirMenuMedida({ clientX: x, clientY: y }, opcion);
            }, 600);
        },
        cancelarPulsacionMedida() {
            if (this.temporizadorPulsacionMedida) {
                clearTimeout(this.temporizadorPulsacionMedida);
                this.temporizadorPulsacionMedida = null;
            }
        },
        seleccionarMedidaMovil(opcion) {
            // El clic que sigue a una pulsación larga no cambia el filtro.
            if (this.pulsacionLargaMedida) {
                this.pulsacionLargaMedida = false;
                return;
            }
            this.medidaMovilActiva = opcion.clave;
        },
        marcarMedidaCompleta(opcion) {
            const producto = this.productos.find(p => p.id === opcion.productoId);
            if (!producto) return;
            // Si faltan taras por reportar, primero se llena el reporte con
            // las taras pesadas, para que el reporte también quede completo.
            if (opcion.etiqueta === 'Falta reportar') {
                const valores = [...(producto.taras || []), ...(producto.tarasExtra || [])]
                    .map(valor => parseInt(valor, 10))
                    .filter(valor => Number.isFinite(valor) && valor > 0);
                if (valores.length === 0) return;
                this.$set(producto, 'reporteTaras', valores);
                this.$set(producto, 'reporteBolsas', valores.map(() => ''));
                this.$set(producto, 'reportesIds', valores.map(() => uuid()));
            }
            this.$set(producto, 'completadoManual', true);
            this.actualizarProducto(producto);
            this.cerrarMenuMedida();
        },
        quitarMarcaCompleto(opcion) {
            const producto = this.productos.find(p => p.id === opcion.productoId);
            if (!producto) return;
            this.$set(producto, 'completadoManual', false);
            this.actualizarProducto(producto);
            this.cerrarMenuMedida();
        },

        // Menú del cliente: clic derecho en escritorio, pulsación larga en
        // móvil, sobre el nombre del cliente. Ofrece cambiar el nombre.
        abrirMenuCliente(event) {
            if (this.embarqueBloqueado) return;
            const x = event.clientX != null ? event.clientX : 0;
            const y = event.clientY != null ? event.clientY : 0;
            this.menuCliente = {
                x: Math.max(8, Math.min(x, window.innerWidth - 240)),
                y: Math.max(8, Math.min(y, window.innerHeight - 110)),
            };
        },
        cerrarMenuCliente() {
            this.menuCliente = null;
        },
        iniciarPulsacionCliente(event) {
            this.cancelarPulsacionCliente();
            if (this.embarqueBloqueado) return;
            const touch = event.touches && event.touches[0];
            const x = touch ? touch.clientX : 0;
            const y = touch ? touch.clientY : 0;
            this.temporizadorPulsacionCliente = setTimeout(() => {
                this.pulsacionLargaCliente = true;
                if (navigator.vibrate) navigator.vibrate(15);
                this.abrirMenuCliente({ clientX: x, clientY: y });
            }, 600);
        },
        cancelarPulsacionCliente() {
            if (this.temporizadorPulsacionCliente) {
                clearTimeout(this.temporizadorPulsacionCliente);
                this.temporizadorPulsacionCliente = null;
            }
        },
        pedirCambiarNombreCliente() {
            this.cerrarMenuCliente();
            this.$emit('renombrar-cliente', this.clienteId);
        },

        formatearKilos(kilos) { return formatearKilos(kilos); },

        handleJuntarMedidasChange(event) {
            this.$emit('juntarMedidas-change', this.clienteId, event.target.checked);
        },

        handleReglaOtilioChange(event) {
            this.$emit('reglaOtilio-change', this.clienteId, event.target.checked);
        },

        handleIncluirPreciosChange(event) {
            this.$emit('incluirPrecios-change', this.clienteId, event.target.checked);
        },

        handleCuentaEnPdfChange(event) {
            this.$emit('cuentaEnPdf-change', this.clienteId, event.target.checked);
        },

        handleSumarKgCatarroChange(event) {
            console.log('[DEBUG] Checkbox Sumar Kg Catarro cambiado:', {
                clienteId: this.clienteId,
                checked: event.target.checked,
                nombreCliente: this.nombreCliente
            });
            this.$emit('sumarKgCatarro-change', this.clienteId, event.target.checked);
        },

        crearCuentaJoselito() {
            this.$emit('crear-cuenta-joselito', this.clienteId, this.productos, this.crudos);
        },

        crearCuentaCatarro() {
            this.$emit('crear-cuenta-catarro', this.clienteId, this.productos, this.crudos);
        },

        crearCuentaOzuna() {
            this.$emit('crear-cuenta-ozuna', this.clienteId, this.productos, this.crudos);
        },

        crearCuentaOtilio() {
            this.$emit('crear-cuenta-otilio', this.clienteId, this.productos, this.crudos);
        },

        crearCuentaVeronica() {
            this.$emit('crear-cuenta-veronica', this.clienteId, this.productos, this.crudos);
        },

        activarIncluirPreciosCatarro() {
            if (this.esClienteCatarro && !this.clientesIncluirPrecios[this.clienteId]) {
                this.$set(this.clientesIncluirPrecios, this.clienteId, true);
            }
        }
    }
}

</script>

<style scoped>
.cliente-grupo {
    --espacio: clamp(10px, 1vw, 16px);
    --campo: #0a1229;
    --linea-campo: #62739c;
    --sombra: inset 0 1px #ffffff17, 0 3px #080c1c;
    --etiqueta: var(--embarque-etiquetas, var(--texto-suave));
    --mono: 'Share Tech Mono', monospace;
    --listo: #6ceda7;
    --alto-control: 38px;
    position: relative;
    margin: 0 0 22px;
    min-width: 0;
    border: 1px solid var(--borde);
    border-radius: 10px;
    background: var(--bg-profundo);
    color: var(--texto);
    font-variant-numeric: tabular-nums;
}

.cliente-header {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px var(--espacio);
    border-radius: 9px 9px 0 0;
    border-left: 5px solid var(--cliente-color);
    border-bottom: 1px solid var(--borde);
    background: var(--panel);
    background: linear-gradient(110deg, color-mix(in srgb, var(--cliente-color) 17%, var(--panel)), var(--panel) 48%);
}
.cliente-header.cliente-seleccionado { outline: 2px solid var(--cliente-color); }
.cliente-info { min-width: 0; flex: 1 1 340px; }
.cliente-info h2 {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    color: var(--texto);
    font-size: clamp(18px, 1.6vw, 23px);
}
.cliente-nombre {
    font-style: italic;
    font-weight: 900;
    text-shadow: 0 2px #080c1c;
    text-transform: uppercase;
    overflow-wrap: anywhere;
    cursor: context-menu;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
}
.cliente-indicador {
    width: 32px;
    flex: none;
    color: var(--cliente-color);
}
.cliente-totales {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 14px;
    margin-top: 6px;
    font-size: 14px;
    font-weight: 700;
}
.cliente-totales b {
    margin-right: 3px;
    color: var(--etiqueta);
    font: 14px var(--mono);
    text-transform: uppercase;
}

.menu-cliente-toggle { display: none; }
.cliente-header-controls,
.botones-agregar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}
.cliente-header-controls { justify-content: flex-end; flex: 1 1 550px; }
.ajustes-cliente {
    flex: 1 0 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 0 12px;
}
.ajustes-cliente > div {
    display: flex;
    align-items: center;
    gap: 7px;
    min-height: 32px;
    color: #e0e8ff;
    font-size: 14px;
    font-weight: 600;
}
.cliente-header-controls label { margin: 0; padding: 7px 6px 7px 0; cursor: pointer; }
.cliente-header-controls input { width: 19px; height: 19px; accent-color: var(--cian); }
.botones-agregar { padding: 0 var(--espacio) var(--espacio); }
.cliente-grupo .btn,
.btn-pedido-mini,
.menu-cliente-toggle,
.menu-medida-boton {
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: var(--alto-control);
    padding: 6px 12px;
    border: 1px solid var(--linea-campo);
    border-radius: 6px;
    color: var(--texto);
    background: var(--panel-claro);
    box-shadow: var(--sombra);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.3;
}
.cliente-grupo .btn, .btn-pedido-mini, .menu-medida-boton { display: inline-flex; }
.btn-pedido-mini { min-height: 34px; padding: 5px 9px; font-size: 13px; }
.btn-pedido-mini i, .cliente-header-controls .btn-success i { color: var(--cian); }
.cliente-grupo .eliminar-cliente,
.menu-medida-boton-quitar { color: #ffabb8; border-color: #964e65; background: #371e36; }
.cliente-grupo .agregar-producto,
.cliente-grupo .generar-pdf-cliente {
    color: #171322;
    background: var(--oro);
    border-color: #ffe397;
    box-shadow: inset 0 -2px #e9a120, 0 3px #080c1c;
}
.cliente-grupo .agregar-crudo { color: #d8caff; border-color: #927adc; }
.loader-inline {
    display: inline-block;
    width: 14px;
    height: 14px;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    animation: spin .8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.medidas-movil { padding: 12px var(--espacio) 0; }
.medidas-movil-titulo {
    display: flex;
    align-items: center;
    gap: 7px;
    margin: 0 0 7px;
    color: var(--etiqueta);
    font: 15px var(--mono);
    text-transform: uppercase;
    letter-spacing: .03em;
}
.medidas-movil-titulo span { color: var(--cian); }
.medidas-movil-titulo::after {
    content: '';
    flex: 1;
    height: 6px;
    background: repeating-linear-gradient(-60deg, var(--borde) 0 3px, transparent 3px 6px);
}
.medidas-movil-lista {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 4px;
}
.medidas-movil p { margin: 0; font-size: 14px; color: var(--texto-suave); }
.medida-movil-chip {
    flex: none;
    display: grid;
    grid-template-columns: auto auto;
    align-items: center;
    justify-content: start;
    gap: 2px 6px;
    min-height: 44px;
    max-width: 246px;
    padding: 5px 9px;
    border: 2px solid var(--borde);
    border-radius: 7px;
    background: var(--panel);
    color: var(--texto);
    text-align: left;
    font-size: 15px;
    font-weight: 800;
    overflow-wrap: anywhere;
    line-height: 1.25;
}
.medida-movil-chip[aria-pressed="true"] {
    background: var(--panel-claro);
    box-shadow: 0 0 0 2px #fff;
}
.medida-movil-chip:first-child { display: inline-flex; gap: 0; padding-inline: 14px; }
.medida-movil-chip:first-child[aria-pressed="true"] {
    background: var(--cian);
    color: var(--embarque-acento-texto, #06101c);
    border-color: transparent;
    box-shadow: inset 0 -3px #0002;
}
.medida-tipo { padding: 2px 5px; border-radius: 4px; font: 13px var(--mono); text-transform: uppercase; }
.tipo-sin-agua { color: #ede2ff; background: #553389; }
.tipo-con-agua { color: #bfeaff; background: #154a76; }
.tipo-crudo { color: #ffe7ab; background: #733c23; }
.tipo-otro { color: #e1e9ff; background: var(--borde); }
.medida-estado { grid-column: 1/-1; font-size: 12px; font-weight: 600; }
.medida-movil-chip.medida-pendiente { border-color: var(--coral); }
.medida-movil-chip.medida-cubierta { border-color: var(--listo); }
.medida-movil-chip.medida-incompleto { border-color: #ff9956; }
.medida-movil-chip.medida-falta-reportar { border: 2px solid #facc15; }
.medida-pendiente .medida-estado { color: #ffa2b1; }
.medida-cubierta .medida-estado { color: var(--listo); }
.medida-incompleto .medida-estado { color: #ffbc82; }
.medida-falta-reportar .medida-estado { color: #ffdc66; }

.menu-medida-fondo { position: fixed; inset: 0; z-index: 10001; }
.menu-medida {
    position: fixed;
    width: min(234px, 100vw - 16px);
    max-height: min(100px, 100vh - 16px);
    overflow: auto;
    padding: 8px;
    border: 1px solid var(--cian);
    border-radius: 8px;
    background: var(--panel);
    box-shadow: 0 6px 16px #0009;
}
.menu-medida-titulo { color: var(--texto); font-weight: 700; padding: 0 4px 6px; overflow-wrap: anywhere; }
.menu-medida-boton { width: 100%; }
.menu-medida-nada { color: var(--texto-suave); font-size: 14px; padding: 4px; }

/* Un solo ancho de referencia para las tarjetas, incluso al plegar la barra lateral. */
.productos-container {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: flex-start;
    padding: var(--espacio);
    container: productos / inline-size;
}
.productos-container > .fuera-medida-movil { display: none; }
.productos-container > .producto {
    position: relative;
    flex: 1 1 max(270px, (100% - 36px) / 4);
    max-width: min(100%, 470px);
    min-width: 0;
    padding: 10px;
    border: 2px solid var(--contorno, var(--borde));
    border-radius: 9px;
    background: var(--panel);
    color: var(--texto);
    box-shadow: var(--sombra);
}
.resumen-crudos h3, .resumen-crudos li {
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin: 0;
}
.resumen-crudos h3 {
    flex-wrap: wrap;
    justify-content: space-between;
    padding: 4px 8px;
    border-left: 5px solid var(--violeta);
    font-size: 18px;
    font-weight: 850;
    background: var(--panel-claro);
}
.resumen-crudos h3 span { color: #dfd2ff; font-size: 16px; }
.resumen-crudos ul { padding: 0; margin: 0; }
.resumen-crudos li { flex-wrap: wrap; row-gap: 4px; padding: 8px 4px; font-size: 15px; }
.resumen-crudos li + li { border-top: 1px solid var(--borde); }
.resumen-crudos li strong { flex: 1 1 8ch; overflow-wrap: anywhere; }
.resumen-crudos .kilos { min-width: 7ch; text-align: right; color: var(--texto-suave); }
.resumen-crudos .detalle-crudo {
    flex-basis: 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 8px;
    font-size: 14px;
    font-weight: 700;
    overflow-wrap: anywhere;
}
.resumen-crudos .faltante { color: var(--tara-pendiente, #ffadba); }
.resumen-crudos .faltante.parcial { color: var(--tara-parcial, #ffbc82); }
.resumen-crudos .precio-crudo, .resumen-crudos .hilo-crudo { padding: 2px 6px; border-radius: 4px; }
.resumen-crudos .precio-crudo { color: var(--tara-completa, #8af5bb); background: var(--tara-completa-fondo, #103628); }
.resumen-crudos .hilo-crudo { color: white; background: black; }
.resumen-crudos p { margin: 10px 4px 0; color: var(--texto-suave); }
.productos-container.captura-individual > .producto:not(.resumen-crudos) { flex-basis: 100%; max-width: none; }
.productos-container ::v-deep input:not([type="checkbox"]),
.productos-container ::v-deep select {
    min-width: 0;
    min-height: var(--alto-control);
    padding: var(--espacio-campo, 5px 8px);
    color-scheme: dark;
    color: var(--texto);
    background-color: var(--campo);
    border: 1px solid var(--linea-campo);
    border-radius: 5px;
    box-shadow: inset 0 2px 0 #050b20;
    font-size: var(--tamano-campo, 16px);
    font-weight: 700;
    line-height: 1.25;
}
.productos-container ::v-deep input::placeholder { color: #aab9d9; font-size: 14px; font-weight: 400; opacity: 1; }
.cliente-grupo ::v-deep :focus-visible { outline: 3px solid var(--oro); outline-offset: 2px; }
.cliente-grupo ::v-deep :disabled { cursor: not-allowed; opacity: .67; }
.cliente-grupo ::v-deep button,
.cliente-grupo ::v-deep input,
.cliente-grupo ::v-deep select { scroll-margin-top: 135px; scroll-margin-bottom: 88px; }
@media (hover: hover) {
    .cliente-grupo ::v-deep button:hover:not(:disabled) { border-color: #eef5ff; filter: brightness(1.13); }
}
@media (max-width: 900px) {
    .cliente-header { position: relative; flex-direction: column; align-items: stretch; gap: 6px; }
    .cliente-info, .cliente-header-controls { flex-basis: auto; }
    .cliente-header-controls, .ajustes-cliente { justify-content: flex-start; }
}
@media (pointer: coarse), (max-width: 768px) {
    .cliente-grupo { --alto-control: 44px; }
    .btn-pedido-mini { min-height: 44px; }
}
@media (max-width: 768px) {
    .cliente-grupo { --espacio: 8px; }
    .cliente-totales { font-size: 13px; }
    .cliente-header-controls .btn, .ajustes-cliente > div { flex: 1 1 128px; }
    .ajustes-cliente > div { min-height: 44px; }
    .cliente-header-controls .btn { min-height: 50px; }
    .menu-cliente-toggle { display: inline-flex; align-self: flex-start; }
    .cliente-grupo:not(.menu-cliente-abierto) .cliente-header-controls { display: none; }
    .medidas-movil-lista { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 8px; }
    .botones-agregar button { flex: 1 1 124px; }
    .productos-container > .producto { padding: 8px; }
}
@media (max-width: 580px) {
    .productos-container > .producto { max-width: 100%; }
    .botones-agregar button { padding-inline: 4px; }
}
@media (prefers-reduced-motion: reduce) {
    .loader-inline { animation: none; }
}
</style>
