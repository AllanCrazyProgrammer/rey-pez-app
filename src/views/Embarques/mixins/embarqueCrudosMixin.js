import { nuevoIdEdicion } from '@/utils/embarqueColaboracion';
import { resumenCrudosCliente } from '@/utils/embarqueCrudos';
import { crearNuevoCrudoItem } from '@/constants/embarque';

export const embarqueCrudosMixin = {
  computed: {
    estadoGuardadoCrudos() {
      if (!this.redDisponible) return 'Sin conexión';
      if (this.errorSincronizacion) return 'Reintentando';
      if (this.isSyncing || this.subiendoEnVivo) return 'Guardando…';
      if (this.hasPendingChanges) return 'Pendiente';
      return this.embarqueId && this.embarqueId !== 'nuevo' ? 'Guardado' : 'Sin guardar';
    },
    clientesParaCrudos() {
      const clientes = {};
      const ids = new Set([...Object.keys(this.productosPorCliente), ...Object.keys(this.clienteCrudos)]);
      for (const id of ids) {
        const grupos = this.clienteCrudos[id] || [];
        clientes[id] = {
          id, nombre: this.obtenerNombreCliente(id), color: this.fichaColorCliente(id).color,
          grupos, resumen: resumenCrudosCliente(grupos, this.pedidoReferenciaCrudosPorCliente[id])
        };
      }
      return clientes;
    }
  },
  methods: {
    agregarCrudoItem(clienteId, index, talla = '', pedido = 0, { taras = null, barco = '' } = {}) {
      if (this.embarqueBloqueado) return;
      const grupos = [...(this.clienteCrudos[clienteId] || [])];
      if (index > grupos.length || index < 0) return;
      if (index === grupos.length) grupos.push({ id: nuevoIdEdicion(), items: [] });
      const grupo = grupos[index];
      if (!Array.isArray(grupo.items)) this.$set(grupo, 'items', []);
      grupo.items.push({
        ...crearNuevoCrudoItem(), talla, medida: talla, taras, barco, precio: null,
        esVenta: String(clienteId) === '4',
        pedidoReferencia: pedido > 0 ? { taras: pedido } : null
      });
      this.actualizarCrudosCliente(clienteId, grupos);
    },

    eliminarCrudo(index, clienteId) {
      if (this.embarqueBloqueado || !this.clienteCrudos[clienteId]?.[index]) return;
      const grupos = [...this.clienteCrudos[clienteId]];
      grupos.splice(index, 1);
      this.actualizarCrudosCliente(clienteId, grupos);
    },

    onRestarTarasChange(producto) {
      this.$nextTick(() => {
        this.actualizarProducto(producto);
      });
    },

    handleJuntarMedidasChange(clienteId, checked) {
      this.$set(this.clientesJuntarMedidas, clienteId, checked);
      if (this.modoEdicion && this.embarqueId) this.guardarCambiosEnTiempoReal();
    },

    handleReglaOtilioChange(clienteId, checked) {
      this.$set(this.clientesReglaOtilio, clienteId, checked);
      if (this.modoEdicion && this.embarqueId) this.guardarCambiosEnTiempoReal();
    },

    handleIncluirPreciosChange(clienteId, checked) {
      this.$set(this.clientesIncluirPrecios, clienteId, checked);
      if (!checked && this.clientesCuentaEnPdf[clienteId]) {
        this.$set(this.clientesCuentaEnPdf, clienteId, false);
      }
      if (this.modoEdicion && this.embarqueId) this.guardarCambiosEnTiempoReal();
    },

    handleCuentaEnPdfChange(clienteId, checked) {
      this.$set(this.clientesCuentaEnPdf, clienteId, checked);
      if (this.modoEdicion && this.embarqueId) this.guardarCambiosEnTiempoReal();
    },

    handleSumarKgCatarroChange(clienteId, checked) {
      this.$set(this.clientesSumarKgCatarro, clienteId, checked);
      if (this.modoEdicion && this.embarqueId) this.guardarCambiosEnTiempoReal();
    },
  },
};
