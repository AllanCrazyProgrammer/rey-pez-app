<template>
    <div v-if="visible" class="crudo">
        <div v-for="(item, itemIndex) in crudoData.items || []" :key="item.id"
            class="crudo-item" :data-item-id="item.id" @focusin="$emit('enfocar', item.id)">
            <div class="talla-campo">
                <div class="etiqueta">
                    Talla
                    <PedidoReferencia compacto :pedido-referencia="{ taras: celda(item).pedido }"
                        :total-taras="celda(item).taras" />
                </div>
                <select :value="item.talla || item.medida || ''" v-campo-colaborativo="presenciaCampo(item, 'talla')"
                    class="form-control talla-select" aria-label="Talla" @change="seleccionarTalla(item, $event)"
                    :disabled="embarqueBloqueado">
                    <option value="">Elige talla</option>
                    <option v-for="talla in tallasDisponibles" :key="talla" :value="talla">
                        {{ talla === 'Gde c/ Extra' ? 'Gde c/ Extra c/c' : talla }}
                    </option>
                    <option value="__otra_medida__">Otra medida…</option>
                </select>
            </div>
            <label class="barco-campo">Barco
                <input type="text" v-model="item.barco" v-campo-colaborativo="presenciaCampo(item, 'barco')"
                    class="form-control barco-input" placeholder="Barco" :title="item.barco || 'Barco'"
                    :disabled="embarqueBloqueado" @input="actualizarCrudo">
            </label>
            <div class="precio-campo">
                Precio
                <button type="button" @click="abrirModalPrecio(item)" class="btn-precio"
                    :aria-label="'Precio de ' + (item.talla || 'crudo')" :class="{ 'tiene-precio': item.precio != null }"
                    :disabled="embarqueBloqueado">${{ item.precio }}</button>
            </div>
            <div class="taras-wrapper">
                <label>Taras
                    <input type="text" v-model="item.taras" v-campo-colaborativo="presenciaCampo(item, 'taras')"
                        class="form-control taras-input" placeholder="Ej. 5-19" @input="actualizarCrudo" :disabled="embarqueBloqueado">
                </label>
                <label v-if="item.mostrarSobrante">Sobrante
                    <input type="text" v-model="item.sobrante" v-campo-colaborativo="presenciaCampo(item, 'sobrante')"
                        class="form-control" placeholder="Ej. 1-10" @input="actualizarCrudo" :disabled="embarqueBloqueado">
                </label>
                <label v-if="item.mostrarSobrante2">Sobrante 2
                    <input type="text" v-model="item.sobrante2" v-campo-colaborativo="presenciaCampo(item, 'sobrante2')"
                        class="form-control" placeholder="Ej. 1-10" @input="actualizarCrudo" :disabled="embarqueBloqueado">
                </label>
            </div>
            <div class="botones-talla">
                <button type="button" @click="toggleSobrante(itemIndex)" class="agregar-sobrante"
                    :aria-label="item.mostrarSobrante2 ? 'Quitar sobrantes' : 'Agregar sobrante'"
                    :title="item.mostrarSobrante2 ? 'Quitar sobrantes' : 'Agregar sobrante'" :disabled="embarqueBloqueado">
                    {{ item.mostrarSobrante2 ? '↺' : '+' }}
                </button>
                <button type="button" @click="eliminarCrudoItem(itemIndex)" class="eliminar-crudo-item"
                    aria-label="Eliminar talla" title="Eliminar talla" :disabled="embarqueBloqueado">−</button>
            </div>
            <div v-if="itemEditandoMedida === item" class="medida-personalizada">
                <input ref="nombreMedidaInput" v-model="nombreMedida" v-campo-colaborativo="presenciaCampo(item, 'talla')"
                    type="text" class="form-control" aria-label="Nombre de la medida"
                    placeholder="Nombre de la medida" :disabled="embarqueBloqueado"
                    @keydown.enter.prevent="guardarMedidaPersonalizada(item)"
                    @keydown.esc.prevent.stop="cancelarMedidaPersonalizada">
                <button type="button" :disabled="embarqueBloqueado || !nombreMedida.trim() || nombreMedida.trim() === '__otra_medida__'"
                    @click="guardarMedidaPersonalizada(item)">Usar medida</button>
                <button type="button" @click="cancelarMedidaPersonalizada">Cancelar</button>
            </div>
        </div>
        <div class="crudo-footer">
            <button type="button" @click="$emit('agregar-crudo-item')" :disabled="embarqueBloqueado">+ Agregar talla/taras</button>
            <span v-if="variosGrupos">Crudo {{ crudoIndex + 1 }} · {{ calcularTotalCrudos }} T</span>
            <button type="button" @click="eliminarCrudo" class="eliminar-crudo" :disabled="embarqueBloqueado">Eliminar crudo</button>
        </div>
    </div>
</template>

<script>
import { claveCrudo, TALLAS_CRUDO } from '@/utils/embarqueCrudos';
import { totalesCrudo } from '@/utils/embarqueTotales';
import campoColaborativo from '@/directives/campoColaborativo';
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
        visible: Boolean,
        variosGrupos: Boolean,
        resumen: { type: Map, default: () => new Map() },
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
        }
    },

    emits: [
        'update:crudo',
        'eliminar-crudo',
        'enfocar',
        'agregar-crudo-item',
        'mostrar-modal-precio'
    ],

    data() {
        return {
            crudoData: this.crudo || { items: [] },
            itemEditandoMedida: null,
            nombreMedida: '',
            tallasBase: TALLAS_CRUDO
        };
    },

    watch: {
        crudo: {
            handler(newVal) {
                this.crudoData = newVal || { items: [] };
                
                // Reintentar asignación de precios cuando cambie el objeto crudo
                this.asignarPrecioAutomaticoCrudo();
            },
            immediate: true
        },
        visible(visible) {
            if (!visible) this.cancelarMedidaPersonalizada();
        },
        embarqueBloqueado(bloqueado) {
            if (!bloqueado) this.asignarPrecioAutomaticoCrudo();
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
        tallasDisponibles() {
            return [...new Set([...this.tallasBase,
                ...(this.crudoData.items || []).map(item => item.talla || item.medida).filter(Boolean)])];
        },
        calcularTotalCrudos() {
            return totalesCrudo([this.crudoData]).taras;
        },
        isClienteOzuna() {
            return String(this.clienteId) === '4' || this.nombreCliente.toLowerCase().includes('ozuna');
        }
    },

    methods: {
        celda(item) {
            return this.resumen.get(claveCrudo(item.talla || item.medida)) || {};
        },
        presenciaCampo(item, campo) {
            return { campo: { tipo: 'crudo', crudoId: this.crudo.id, itemId: item.id, campo }, editores: this.editoresColaboracion };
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
                event.target.value = item.talla || item.medida || '';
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
            // Al mover una fila no trasladar a otra talla el pedido de la anterior.
            const pedido = this.resumen.get(claveCrudo(item.talla))?.pedido;
            this.$set(item, 'pedidoReferencia', pedido ? { taras: pedido } : null);
            this.$set(item, 'medida', item.talla);
            // Permitir nueva asignación automática si se cambió la talla
            if (item.precioBorradoManualmente) {
                this.$set(item, 'precioBorradoManualmente', false);
            }
            this.asignarPrecioAutomaticoCrudo(item);
            this.actualizarCrudo();
        },

        eliminarCrudoItem(itemIndex) {
            if (this.embarqueBloqueado) return;
            if (this.crudoData.items && this.crudoData.items.length > itemIndex) {
                if (this.itemEditandoMedida === this.crudoData.items[itemIndex]) this.cancelarMedidaPersonalizada();
                this.crudoData.items.splice(itemIndex, 1);
                
                // Actualizar el componente padre
                this.actualizarCrudo();
            }
        },

        eliminarCrudo() {
            if (this.embarqueBloqueado) return;
            if (this.crudoData.items?.length && !window.confirm('¿Eliminar este bloque de crudos de ' + this.nombreCliente + ' con todas sus tallas?')) return;
            this.$emit('eliminar-crudo', this.crudoIndex, this.clienteId);
        },

        toggleSobrante(itemIndex) {
            // Permite hasta 2 sobrantes por item, ciclando 0 -> 1 -> 2 -> 0
            if (this.embarqueBloqueado || !this.crudoData.items || this.crudoData.items.length <= itemIndex) return;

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
                if (!item || this.embarqueBloqueado) return;
                if (this.isClienteOzuna && !item.esVenta) this.$set(item, 'esVenta', true);
                const medida = item.medida || item.talla || '';
                if (!medida || (!itemRef && !this.preciosActuales?.length)) return;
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
.crudo + .crudo { border-top: 2px solid var(--borde); margin-top: 12px; }
.crudo-item {
    display: grid;
    grid-template-columns: minmax(175px, 1fr) 1.4fr minmax(80px, auto) 1.5fr auto;
    gap: 10px;
    align-items: end;
    padding: 8px;
    border: 1px solid transparent;
    border-radius: 7px;
}
.crudo-item:focus-within { background: var(--panel-claro); border-color: var(--violeta); }
.crudo-item > div, .crudo-item label { min-width: 0; margin: 0; }
.crudo-item label, .precio-campo, .etiqueta {
    display: flex;
    flex-direction: column;
    gap: 5px;
    color: var(--texto-suave);
    font: 650 14px/1.2 system-ui, sans-serif;
}
.crudo-item .etiqueta { flex-direction: row; align-items: center; justify-content: space-between; margin-bottom: 5px; }
.crudo .form-control {
    width: 100%;
    min-width: 0;
    height: 44px;
    padding: 6px 9px;
    border: 1px solid #7386b3;
    border-radius: 6px;
    background: var(--bg-profundo);
    color: var(--texto);
    color-scheme: dark;
    font: 700 16px/1.25 system-ui, sans-serif;
}
.crudo .form-control::placeholder { color: #aab9d9; font-weight: 400; }
.crudo .talla-select { appearance: auto; }
.taras-wrapper { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 6px; }
.crudo .taras-input { font-size: 18px; }
.botones-talla, .crudo-footer, .medida-personalizada { display: flex; align-items: center; gap: 7px; }
.medida-personalizada { grid-column: 1 / -1; flex-wrap: wrap; }
.medida-personalizada input { flex: 1 1 180px; }
.crudo button {
    min-height: 44px;
    border-radius: 6px;
    padding: 6px 12px;
    font-weight: 700;
    line-height: 1.2;
    border: 1px solid #9075d2;
    color: #e5d9ff;
    background: #372957;
}
.crudo .btn-precio { font-size: 17px; }
.btn-precio.tiene-precio { color: #06101c; background: var(--listo); border-color: var(--listo); }
.botones-talla button { width: 44px; padding: 0; font-size: 22px; }
.crudo .agregar-sobrante { color: #99ffe7; background: #153d46; border-color: #2c9488; }
.crudo .eliminar-crudo-item, .crudo .eliminar-crudo { color: #ffadba; background: #3d203a; border-color: #a04e68; }
.crudo-footer { flex-wrap: wrap; padding: 8px; font-size: 14px; }
.crudo-footer .eliminar-crudo { margin-left: auto; }
@media (min-width: 961px) {
    .crudo-item { padding-block: 3px; }
    .crudo-item .etiqueta { margin-bottom: 3px; }
    .crudo-item label, .precio-campo { gap: 3px; }
}
@media (max-width: 960px) {
    .crudo-item { grid-template-columns: minmax(175px, 1fr) 1fr auto; }
    .taras-wrapper { grid-column: 1 / 3; }
    .botones-talla { justify-content: flex-end; }
}
@media (max-width: 540px) {
    .crudo-item { grid-template-columns: 1fr auto; gap: 7px; padding: 8px 4px; }
    .precio-campo { grid-area: 1 / 2; }
    .barco-campo { grid-column: 1 / -1; }
    .taras-wrapper { grid-column: 1; }
    .taras-wrapper:has(label:nth-child(3)) { grid-column: 1 / -1; }
    .taras-wrapper:has(label:nth-child(3)) + .botones-talla { grid-column: 1 / -1; }
    .crudo-footer { padding: 6px 0; }
    .crudo-footer button { flex: 1 1 auto; padding-inline: 5px; }
    .taras-wrapper .form-control { padding-inline: 4px; }
}
</style>
