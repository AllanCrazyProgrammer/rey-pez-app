<script>
import { aplicarPrecioCrudo } from '@/utils/precioCrudoEmbarque';

// Observa cada grupo incluso con la tabla cerrada, por ejemplo al generar el esqueleto.
export default {
    name: 'CrudoItem',
    render(h) { return h(); },
    props: {
        crudo: { type: Object, required: true },
        embarqueBloqueado: Boolean,
        clienteId: [String, Number],
        preciosActuales: Array,
        fechaEmbarque: String,
        nombreCliente: String
    },
    data() { return { crudoData: this.crudo }; },
    watch: {
        crudo: {
            handler(newVal) {
                this.crudoData = newVal || { items: [] };
                
                // Reintentar asignación de precios cuando cambie el objeto crudo
                this.asignarPrecioAutomaticoCrudo();
            },
            immediate: true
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
        isClienteOzuna() {
            return String(this.clienteId) === '4' || (this.nombreCliente || '').toLowerCase().includes('ozuna');
        }
    },
    methods: {
        asignarPrecioAutomaticoCrudo(itemRef = null) {
            if (this.embarqueBloqueado) return;
            for (const item of itemRef ? [itemRef] : this.crudoData.items || []) {
                if (this.isClienteOzuna && !item.esVenta) this.$set(item, 'esVenta', true);
                if (itemRef || this.preciosActuales?.length) {
                    aplicarPrecioCrudo(item, this.nombreCliente, this.fechaEmbarque, this.preciosActuales, this.$set, this.$delete);
                }
            }
        }
    }
};
</script>
