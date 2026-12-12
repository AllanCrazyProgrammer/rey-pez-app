<template>
    <div class="producto crudo" :class="{'crudo-ozuna': isClienteOzuna}" :style="{ '--ancho-crudo': anchoCrudo }">
        <h3 class="crudo-header">
            Crudos
            <span v-if="isClienteOzuna">Venta</span>
        </h3>

        <div class="crudo-items">
            <div v-for="(item, itemIndex) in crudoData.items || []" :key="item.id" class="crudo-item" :class="{ 'fuera-medida-movil': itemMovilActivo && item.id !== itemMovilActivo }"
                :data-es-venta="item.esVenta">
                <div class="crudo-talla-container">
                    <button @click="abrirModalPrecio(item)" class="btn-precio" title="Precio" :aria-label="'Precio de ' + (item.talla || 'crudo')" :class="{ 'tiene-precio': item.precio }"
                        :disabled="embarqueBloqueado">
                        $
                    </button>
                    <div class="talla-referencia" :style="{ width: anchoTalla(item.talla) + 'px' }">
                        <PedidoReferencia compacto
                            :pedido-referencia="pedidoReferenciaCrudos && item.talla ? (pedidoReferenciaCrudos[item.talla] || item.pedidoReferencia) : item.pedidoReferencia"
                            :total-taras="totalTarasPorTalla[item.talla] || 0"
                        />
                        <select :value="item.talla" v-campo-colaborativo="presenciaCampo(item, 'talla')" class="form-control talla-select" aria-label="Talla" @change="seleccionarTalla(item, $event)"
                            :disabled="embarqueBloqueado">
                            <option value="">Elige talla</option>
                            <option v-for="talla in tallasDisponibles" :key="talla" :value="talla">
                                {{ talla === 'Gde c/ Extra' ? 'Gde c/ Extra c/c' : talla }}
                            </option>
                            <option value="__otra_medida__">Otra medida…</option>
                        </select>
                    </div>

                    <!-- Checkbox de venta para Ozuna -->
                    <div v-if="isClienteOzuna" class="venta-checkbox-container" style="display: none;">
                        <input type="checkbox" v-model="item.esVenta" v-campo-colaborativo="presenciaCampo(item, 'esVenta')" class="form-check-input venta-checkbox"
                            :id="'ventaCrudo-' + crudoIndex + '-' + itemIndex" :disabled="embarqueBloqueado" @change="actualizarCrudo">
                        <label :for="'ventaCrudo-' + crudoIndex + '-' + itemIndex">Venta</label>
                    </div>

                    <input type="text" v-model="item.barco" v-campo-colaborativo="presenciaCampo(item, 'barco')" class="form-control barco-input" placeholder="Barco" aria-label="Barco"
                        :style="{ width: anchoBarco(item.barco) + 'px' }" :title="item.barco || 'Barco'"
                        :disabled="embarqueBloqueado" @input="actualizarCrudo">
                </div>

                <span v-if="item.precio" class="precio-tag precio-crudo">${{ item.precio }}</span>

                <div v-if="itemEditandoMedida === item" class="medida-personalizada">
                    <label :for="'medida-crudo-' + clienteId + '-' + crudoIndex + '-' + itemIndex">Nombre de la medida</label>
                    <input :id="'medida-crudo-' + clienteId + '-' + crudoIndex + '-' + itemIndex"
                        ref="nombreMedidaInput" v-model="nombreMedida" v-campo-colaborativo="presenciaCampo(item, 'talla')" type="text" class="form-control"
                        placeholder="Escribe el nombre" :disabled="embarqueBloqueado"
                        @keydown.enter.prevent="guardarMedidaPersonalizada(item)"
                        @keydown.esc.prevent="cancelarMedidaPersonalizada">
                    <div class="medida-acciones">
                        <button type="button" class="btn agregar-crudo-item"
                            :disabled="embarqueBloqueado || !nombreMedida.trim() || nombreMedida.trim() === '__otra_medida__'"
                            @click="guardarMedidaPersonalizada(item)">Usar medida</button>
                        <button type="button" class="btn" @click="cancelarMedidaPersonalizada">Cancelar</button>
                    </div>
                </div>

                <div class="crudo-taras-container">
                    <div class="taras-wrapper">
                        <input type="text" v-model="item.taras" v-campo-colaborativo="presenciaCampo(item, 'taras')" class="form-control taras-input" placeholder="Taras" aria-label="Taras"
                            @input="actualizarCrudo" :disabled="embarqueBloqueado">
                        <input v-if="item.mostrarSobrante" type="text" v-model="item.sobrante" v-campo-colaborativo="presenciaCampo(item, 'sobrante')"
                            class="form-control taras-input" placeholder="Sbrte" aria-label="Sobrante" @input="actualizarCrudo"
                            :disabled="embarqueBloqueado">
                        <input v-if="item.mostrarSobrante2" type="text" v-model="item.sobrante2" v-campo-colaborativo="presenciaCampo(item, 'sobrante2')"
                            class="form-control taras-input" placeholder="Sbrte 2" aria-label="Segundo sobrante" @input="actualizarCrudo"
                            :disabled="embarqueBloqueado">
                    </div>
                    <div class="buttons-wrapper">
                        <button type="button" @click="eliminarCrudoItem(itemIndex)"
                            class="btn btn-danger btn-sm eliminar-crudo-item" aria-label="Eliminar talla" title="Eliminar talla" :disabled="embarqueBloqueado">-</button>
                        <button type="button" @click="toggleSobrante(itemIndex)"
                            class="btn btn-success btn-sm agregar-sobrante" aria-label="Sobrante" title="Sobrante" :disabled="embarqueBloqueado">+</button>
                    </div>
                </div>
            </div>
        </div>

        <div class="crudo-footer">
            <button type="button" @click="agregarCrudoItem" class="btn btn-primary btn-sm agregar-crudo-item"
                :disabled="embarqueBloqueado">+ Agregar talla/taras</button>
            <button type="button" @click="eliminarCrudo" class="btn btn-danger btn-sm eliminar-crudo"
                :disabled="embarqueBloqueado">Eliminar crudo</button>
            <div class="total-crudos">Total de taras: {{ calcularTotalCrudos }}</div>
        </div>
    </div>
</template>

<script>
import { tarasCrudoPorTalla } from '@/utils/embarquePedidoEstado';
import campoColaborativo from '@/directives/campoColaborativo';
import { nuevoIdEdicion } from '@/utils/embarqueColaboracion';
import PedidoReferencia from './PedidoReferencia.vue';
import { obtenerDetallePrecioParaMedida, normalizarMedida } from '@/utils/preciosHistoricos';
import { normalizarFechaISO, obtenerFechaActualISO } from '@/utils/dateUtils';

export default {
    directives: { campoColaborativo },
    name: 'CrudoItem',
    components: {
        PedidoReferencia
    },
    props: {
        itemMovilActivo: { type: String, default: null },
        editoresColaboracion: { type: Array, default: () => [] },
        crudo: {
            type: Object,
            default: () => ({ items: [] })
        },
        embarqueBloqueado: {
            type: Boolean,
            default: false
        },
        clienteId: {
            type: [String, Number],
            required: true
        },
        crudoIndex: {
            type: Number,
            required: true
        },
        preciosActuales: {
            type: Array,
            default: () => []
        },
        fechaEmbarque: {
            type: String,
            default: ''
        },
        nombreCliente: {
            type: String,
            default: ''
        },
        pedidoReferenciaCrudos: {
            type: Object,
            default: null
        }
    },

    emits: [
        'update:crudo',
        'eliminar-crudo',
        'eliminar-crudo-item',
        'agregar-crudo-item',
        'toggle-sobrante',
        'mostrar-modal-precio'
    ],

    data() {
        return {
            crudoData: this.crudo || { items: [] },
            itemEditandoMedida: null,
            nombreMedida: '',
            tallasBase: ['Med c/c', 'Med-Esp c/c', 'Lag gde c/c', 'Med-Gde c/c',
                'Gde c/c', 'Extra c/c', 'Chico c/c', 'Gde c/ Extra', 'Jumbo c/c',
                'Linea', 'Acamaya', 'Cam s/c', 'Rechazo']
        };
    },

    watch: {
        crudo: {
            handler(newVal) {
                this.crudoData = newVal || { items: [] };
                
                // Si es cliente Ozuna, forzar esVenta=true para todos los items
                if (this.isClienteOzuna && this.crudoData.items) {
                    this.crudoData.items.forEach(item => {
                        if (item) {
                            this.$set(item, 'esVenta', true);
                        }
                    });
                }
                // Reintentar asignación de precios cuando cambie el objeto crudo
                this.asignarPrecioAutomaticoCrudo();
            },
            immediate: true
        },
        'crudo.items.length'(cantidad, cantidadAnterior) {
            // El esqueleto añade filas al bloque existente sin cambiar su prop.
            // Resolver solo las altas; no recalcular los precios ya capturados.
            if (cantidad > cantidadAnterior && this.crudo && Array.isArray(this.crudo.items)) {
                this.crudo.items.slice(cantidadAnterior).forEach(item => {
                    this.asignarPrecioAutomaticoCrudo(item);
                });
            }
        },
        preciosActuales: {
            handler() {
                this.asignarPrecioAutomaticoCrudo();
            },
            deep: true
        },
        fechaEmbarque(newVal) {
            if (newVal) {
                this.asignarPrecioAutomaticoCrudo();
            }
        }
    },

    computed: {
        anchoCrudo() {
            const anchos = (this.crudoData.items || []).map(item =>
                this.anchoTalla(item.talla) + this.anchoBarco(item.barco));
            return `${90 + Math.max(160, ...anchos)}px`;
        },
        tallasDisponibles() {
            return [...new Set([...this.tallasBase,
                ...(this.crudoData.items || []).map(item => item.talla).filter(Boolean)])];
        },

        calcularTotalCrudos() {
            if (!this.crudoData || !this.crudoData.items || !Array.isArray(this.crudoData.items)) {
                return 0;
            }
            return this.crudoData.items.reduce((total, item) => {
                let taras = this.extraerNumero(item.taras);
                let sobrante = this.extraerNumero(item.sobrante);
                let sobrante2 = this.extraerNumero(item.sobrante2);
                return total + taras + sobrante + sobrante2;
            }, 0);
        },

        // Verificar si el cliente es Ozuna
        isClienteOzuna() {
            return this.clienteId === '4' || this.clienteId === 4 || 
                   (this.$parent && this.$parent.nombreCliente && 
                    this.$parent.nombreCliente.toLowerCase().includes('ozuna'));
        },

        // Suma de taras (+ sobrante) por talla para todos los items del crudo
        totalTarasPorTalla() { return tarasCrudoPorTalla(this.crudoData.items); }
    },

    methods: {
        presenciaCampo(item, campo) {
            return { campo: { tipo: 'crudo', crudoId: this.crudo.id, itemId: item.id, campo }, editores: this.editoresColaboracion };
        },
        medirTextoCampo(texto) {
            // Medir los glifos evita crecer antes de que se agote el espacio del campo.
            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            const familia = getComputedStyle(this.$el || document.body).fontFamily;
            context.font = `700 14px ${familia}`;
            return Math.ceil(context.measureText(texto).width);
        },

        anchoTalla(talla) {
            const etiqueta = talla === 'Gde c/ Extra' ? 'Gde c/ Extra c/c' : (talla || 'Elige talla');
            return Math.max(96, this.medirTextoCampo(etiqueta) + 32);
        },

        anchoBarco(nombre) {
            return Math.max(64, this.medirTextoCampo(nombre || 'Barco') + 22);
        },

        extraerNumero(valor) {
            if (!valor) return 0;
            const match = valor.toString().match(/^(\d+)/);
            return match ? parseInt(match[1]) : 0;
        },

        actualizarCrudo() {
            this.$emit('update:crudo', this.crudoData);
        },

        abrirModalPrecio(item) {
            this.$emit('mostrar-modal-precio', item);
        },

        seleccionarTalla(item, event) {
            if (this.embarqueBloqueado) return;
            const talla = event.target.value;
            if (talla === '__otra_medida__') {
                event.target.value = item.talla || '';
                this.itemEditandoMedida = item;
                this.nombreMedida = this.tallasBase.includes(item.talla) ? '' : (item.talla || '');
                this.$nextTick(() => {
                    const inputs = this.$refs.nombreMedidaInput;
                    const input = Array.isArray(inputs) ? inputs[0] : inputs;
                    if (input) input.focus();
                });
                return;
            }
            this.cancelarMedidaPersonalizada();
            this.$set(item, 'talla', talla);
            this.onTallaCrudoChange(item);
        },

        guardarMedidaPersonalizada(item) {
            const nombre = this.nombreMedida.trim();
            if (this.embarqueBloqueado || !nombre || nombre === '__otra_medida__') return;
            const existente = this.tallasDisponibles.find(talla => talla.toLowerCase() === nombre.toLowerCase());
            this.$set(item, 'talla', existente || nombre);
            this.cancelarMedidaPersonalizada();
            this.onTallaCrudoChange(item);
        },

        cancelarMedidaPersonalizada() {
            this.itemEditandoMedida = null;
            this.nombreMedida = '';
        },

        onTallaCrudoChange(item) {
            // Sincronizar medida con la talla seleccionada siempre
            this.$set(item, 'medida', item.talla);
            // Permitir nueva asignación automática si se cambió la talla
            if (item.precioBorradoManualmente) {
                this.$set(item, 'precioBorradoManualmente', false);
            }
            this.asignarPrecioAutomaticoCrudo(item);
            this.actualizarCrudo();
        },

        agregarCrudoItem() {
            // Agregar nuevo elemento vacío al array
            if (!this.crudoData.items) {
                this.crudoData.items = [];
            }
            
            const nuevoItem = {
                id: nuevoIdEdicion(),
                talla: '',
                barco: '',
                taras: '',
                sobrante: '',
                sobrante2: '',
                precio: null,
                mostrarSobrante: false,
                mostrarSobrante2: false,
                esVenta: this.isClienteOzuna, // Auto-establecer esVenta a true para Ozuna
                pedidoReferencia: null
            };
            
            this.crudoData.items.push(nuevoItem);
            
            // Actualizar el componente padre
            this.actualizarCrudo();
        },

        eliminarCrudoItem(itemIndex) {
            // Eliminar el elemento del array
            if (this.crudoData.items && this.crudoData.items.length > itemIndex) {
                this.crudoData.items.splice(itemIndex, 1);
                
                // Actualizar el componente padre
                this.actualizarCrudo();
            }
        },

        eliminarCrudo() {
            this.$emit('eliminar-crudo', this.crudoIndex, this.clienteId);
        },

        toggleSobrante(itemIndex) {
            // Permite hasta 2 sobrantes por item, ciclando 0 -> 1 -> 2 -> 0
            if (!this.crudoData.items || this.crudoData.items.length <= itemIndex) return;

            const item = this.crudoData.items[itemIndex];
            const nivel = (item.mostrarSobrante ? 1 : 0) + (item.mostrarSobrante2 ? 1 : 0);

            if (nivel === 0) {
                this.$set(item, 'mostrarSobrante', true);
            } else if (nivel === 1) {
                this.$set(item, 'mostrarSobrante2', true);
            } else {
                this.$set(item, 'mostrarSobrante', false);
                this.$set(item, 'mostrarSobrante2', false);
                item.sobrante = '';
                item.sobrante2 = '';
            }

            // Actualizar el componente padre
            this.actualizarCrudo();
        },

        asignarPrecioAutomaticoCrudo(itemRef = null) {
            const nombre = (this.nombreCliente || '').trim().toLowerCase();
            const clienteIdMap = { 
                catarro: 'catarro', 
                joselito: 'joselito', 
                otilio: 'otilio', 
                ozuna: 'ozuna',
                veronica: 'veronica',
                lorena: 'veronica'  // Lorena es la misma que Verónica
            };
            const clienteId = clienteIdMap[nombre] || null;
            const fechaParaPrecios = this.fechaEmbarque ? normalizarFechaISO(this.fechaEmbarque) : obtenerFechaActualISO();

            const aplicar = (item) => {
                if (!item) return;
                const medida = item.medida || item.talla || '';
                if (!medida) return;
                if (item.precioBorradoManualmente) return;

                const esManualMismaMedida = item.precioOrigen === 'manual' &&
                    normalizarMedida(item.precioMedidaBase) === normalizarMedida(medida);
                if (esManualMismaMedida) return;

                const detalle = obtenerDetallePrecioParaMedida(this.preciosActuales, medida, fechaParaPrecios, clienteId);
                if (detalle && detalle.precio !== null && detalle.precio !== undefined) {
                    this.$set(item, 'precio', detalle.precio);
                    this.$set(item, 'precioOrigen', detalle.origen);
                    this.$set(item, 'precioFecha', detalle.fecha);
                    this.$set(item, 'precioClienteId', detalle.clienteId);
                    this.$set(item, 'precioMedidaBase', medida);
                } else if (item.precio !== null && item.precio !== undefined) {
                    // Limpiar precio si no existe para la nueva talla para evitar valores obsoletos
                    this.$set(item, 'precio', null);
                    ['precioOrigen', 'precioFecha', 'precioClienteId', 'precioMedidaBase'].forEach((campo) => {
                        this.$delete(item, campo);
                    });
                }
            };

            if (itemRef) {
                aplicar(itemRef);
            } else if (this.crudoData && Array.isArray(this.crudoData.items)) {
                this.crudoData.items.forEach(aplicar);
            }
        }
    }
}

</script>

<style scoped>
.crudo { container: crudo / inline-size; }
.crudo-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 10px;
    padding: 4px 8px;
    border-left: 5px solid var(--violeta);
    background: linear-gradient(100deg, var(--panel-claro), transparent);
    color: var(--texto);
    font-size: 19px;
    font-style: italic;
    font-weight: 900;
    text-transform: uppercase;
}
.crudo-header span {
    margin-left: auto;
    padding: 2px 5px;
    border-radius: 4px;
    color: var(--listo);
    font: 14px var(--mono);
    background: #163c3e;
}
.crudo-items, .crudo-item, .talla-referencia, .medida-personalizada {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 8px;
}
.crudo-item {
    padding: 7px;
    border: 1px solid var(--borde);
    border-radius: 7px;
    background: #121a36;
}
.crudo-item:focus-within { border-color: var(--violeta); }
.crudo-item[data-es-venta="true"] { border-left: 4px solid var(--listo); }
.crudo-talla-container, .crudo-taras-container, .buttons-wrapper {
    display: flex;
    align-items: flex-end;
    gap: 6px;
}

/* Mantener talla y barco juntos con los anchos medidos para el texto de cada fila. */
.talla-referencia { flex: 1 1 auto; gap: 4px; }
.barco-input { flex: 1 2 auto; }
.talla-select, .barco-input {
    --tamano-campo: 14px;
    --espacio-campo: 5px;
    max-width: 100%;
}
.talla-select, .taras-input { width: 100%; }
.precio-tag {
    align-self: flex-start;
    padding: 2px 7px;
    border-radius: 4px;
    color: #91ffd8;
    background: #123943;
    font-size: 15px;
    font-weight: 700;
}
.medida-personalizada { border-top: 1px solid var(--borde); padding-top: 8px; }
.medida-personalizada label { margin: 0; font-size: 14px; color: var(--etiqueta); }
.medida-acciones {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
}
.crudo-taras-container { align-items: flex-start; }
.taras-wrapper {
    display: grid;
    flex: 1;
    gap: 6px;
    min-width: 0;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 80px), 1fr));
}
.crudo .btn, .btn-precio {
    min-height: var(--alto-control);
    padding: 5px 8px;
    border: 1px solid var(--linea-campo);
    border-radius: 5px;
    background: var(--panel-claro);
    color: var(--texto);
    box-shadow: var(--sombra);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.25;
}
.btn-precio, .buttons-wrapper .btn {
    width: var(--alto-control);
    flex: none;
    font-size: 18px;
}
.btn-precio.tiene-precio { color: #06101c; background: var(--listo); }
.crudo .btn-success { color: #99ffe7; background: #153d46; border-color: #2c9488; }
.crudo .btn-danger { color: #ffadba; background: #3d203a; border-color: #a04e68; }
.crudo .agregar-crudo-item { color: #e5d9ff; background: #372957; border-color: #9075d2; }
.crudo-footer {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
}
.crudo-footer .btn { flex-grow: 1; }
.total-crudos {
    flex-basis: 100%;
    padding: 7px;
    border-radius: 5px;
    color: #ebdeff;
    background: #342659;
    font-weight: 800;
    text-align: center;
}
@container crudo (max-width: 230px) {
    .crudo-taras-container { flex-wrap: wrap; }
    .taras-wrapper { flex-basis: 100%; }
    .buttons-wrapper { width: 100%; justify-content: flex-end; }
}
@media (max-width: 768px) {
    .crudo-items > .fuera-medida-movil { display: none; }
    .talla-select, .barco-input { --tamano-campo: 16px; }
}
</style>
