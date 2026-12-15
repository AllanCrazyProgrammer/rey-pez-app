import { aplicarPrecioCrudo } from '@/utils/precioCrudoEmbarque';
import { nuevoIdEdicion } from '@/utils/embarqueColaboracion';
import { claveCrudo, omitirCrudo, resumenCrudosCliente, tablaCrudos, tallaDeEmbarque } from '@/utils/embarqueCrudos';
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
    pedidoCrudosEmbarque() {
      const omisiones = this.embarque?.omisionesCrudos;
      const pedidos = this.pedidoReferenciaCrudosPorCliente || {};
      const columnas = this.embarque?.columnasCrudos;
      if (!omisiones && !columnas) return pedidos;
      return Object.fromEntries(Object.entries(pedidos).map(([id, referencias]) => {
        const resultado = {};
        for (const [talla, referencia] of Object.entries(referencias)) {
          const destino = tallaDeEmbarque(talla, columnas);
          if (!destino || omitirCrudo(omisiones, id, claveCrudo(destino))) continue;
          if (!Object.hasOwn(resultado, destino) || referencia.taras > resultado[destino].taras) {
            resultado[destino] = referencia;
          }
        }
        return [id, resultado];
      }));
    },
    clientesParaCrudos() {
      const clientes = {};
      const ids = new Set([...Object.keys(this.productosPorCliente), ...Object.keys(this.clienteCrudos)]);
      for (const id of ids) {
        const grupos = this.clienteCrudos[id] || [];
        clientes[id] = {
          id, nombre: this.obtenerNombreCliente(id), color: this.fichaColorCliente(id).color,
          grupos, resumen: resumenCrudosCliente(grupos, this.pedidoCrudosEmbarque[id], this.pedidoReferenciaConfirmado)
        };
      }
      return clientes;
    }
  },
  methods: {
    agregarColumnaCrudo(talla) {
      const clave = claveCrudo(talla);
      if (this.embarqueBloqueado || !clave) return;
      const columnas = { ...this.embarque.columnasCrudos, [JSON.stringify(clave)]: talla.trim() };
      this.$set(this.embarque, 'columnasCrudos', columnas);
      const omisiones = this.embarque.omisionesCrudos;
      if (omisiones) this.$delete(omisiones, JSON.stringify([null, clave]));
    },
    cambiarColumnaCrudo(clave, talla) {
      const destino = claveCrudo(talla);
      if (this.embarqueBloqueado || !destino || destino === clave) return;
      const columnas = { ...this.embarque.columnasCrudos };
      const omisiones = { ...this.embarque.omisionesCrudos };
      const actuales = tablaCrudos(Object.values(this.clientesParaCrudos), omisiones, columnas).columnas;
      if (!actuales.some(c => c.clave === clave) || actuales.some(c => c.clave === destino)) return;
      const origen = columnas[JSON.stringify(clave)]?.origen ?? clave;
      delete columnas[JSON.stringify(clave)];
      columnas[JSON.stringify(destino)] = origen === destino ? talla : { talla, origen };
      omisiones[JSON.stringify([null, clave])] = true;
      delete omisiones[JSON.stringify([null, destino])];
      for (const id of Object.keys(this.clientesParaCrudos)) {
        const anterior = JSON.stringify([id, clave]);
        const nueva = JSON.stringify([id, destino]);
        if (omisiones[anterior]) omisiones[nueva] = true;
        else delete omisiones[nueva];
        delete omisiones[anterior];
      }
      this.$set(this.embarque, 'columnasCrudos', columnas);
      this.$set(this.embarque, 'omisionesCrudos', omisiones);
      for (const [id, grupos] of Object.entries(this.clienteCrudos)) {
        grupos.forEach((grupo, index) => {
          if (!grupo.items?.some(item => claveCrudo(item.talla || item.medida) === clave)) return;
          const items = grupo.items.map(item => {
            if (claveCrudo(item.talla || item.medida) !== clave) return item;
            const nuevo = { ...item, talla, medida: talla };
            if (item.precioOrigen === 'manual') nuevo.precioMedidaBase = talla;
            else if (this.preciosActuales?.length || item.precioOrigen) {
              aplicarPrecioCrudo(nuevo, this.obtenerNombreCliente(id), this.embarque.fecha, this.preciosActuales || [], this.$set, this.$delete);
            }
            return nuevo;
          });
          this.$set(grupos, index, { ...grupo, items });
          this.$set(this.clientesModificados, id, true);
        });
      }
    },
    quitarBarcoCrudo(id, itemId) {
      const grupos = this.clienteCrudos[id];
      if (this.embarqueBloqueado || !itemId || !grupos) return;
      const index = grupos.findIndex(g => g.items?.some(item => item.id === itemId));
      if (index < 0) return;
      const barco = grupos[index].items.find(item => item.id === itemId);
      const items = grupos[index].items.filter(item => item.id !== itemId);
      // Sin conexión, el barco puede contener la única copia del pedido.
      const clave = claveCrudo(barco.talla || barco.medida);
      if (!this.pedidoReferenciaConfirmado && barco.pedidoReferencia?.taras && !resumenCrudosCliente([], this.pedidoCrudosEmbarque[id]).has(clave)) {
        const otro = grupos.flatMap(g => g.items || []).find(item =>
          item.id !== itemId && claveCrudo(item.talla || item.medida) === clave);
        if (!otro) {
          items.push({ ...crearNuevoCrudoItem(), talla: barco.talla, medida: barco.medida,
            pedidoReferencia: barco.pedidoReferencia, esVenta: id === '4' });
        } else if (!otro.pedidoReferencia?.taras) {
          this.$set(otro, 'pedidoReferencia', barco.pedidoReferencia);
        }
      }
      if (!items.length) return this.eliminarCrudo(index, id);
      this.$set(grupos[index], 'items', items);
      this.actualizarCrudosCliente(id, grupos);
    },
    quitarPedidoCrudo(clave, clienteId = null) {
      if (this.embarqueBloqueado) return;
      if (clienteId === null && this.embarque.columnasCrudos) {
        this.$delete(this.embarque.columnasCrudos, JSON.stringify(clave));
      }
      const omisiones = { ...this.embarque.omisionesCrudos, [JSON.stringify([clienteId, clave])]: true };
      this.$set(this.embarque, 'omisionesCrudos', omisiones);
      for (const [id, grupos] of Object.entries(this.clienteCrudos)) {
        if (clienteId !== null && clienteId !== id) continue;
        let cambio = false;
        const restantes = grupos.filter(grupo => {
          if (!grupo.items?.length) return true;
          const items = grupo.items.filter(item => claveCrudo(item.talla || item.medida) !== clave);
          if (items.length === grupo.items.length) return true;
          cambio = true;
          this.$set(grupo, 'items', items);
          return items.length > 0;
        });
        if (cambio) {
          this.$set(this.clienteCrudos, id, restantes);
          this.$set(this.clientesModificados, id, true);
        }
      }
      // Los watchers de embarque y clienteCrudos registran el cambio como una sola edición.
    },
    agregarCrudoItem(clienteId, index, talla = '', pedido = 0, { taras = null, barco = '', sobrante = null, precio = null } = {}) {
      if (this.embarqueBloqueado) return;
      const grupos = [...(this.clienteCrudos[clienteId] || [])];
      if (index > grupos.length || index < 0) return;
      if (index === grupos.length) grupos.push({ id: nuevoIdEdicion(), items: [] });
      const grupo = grupos[index];
      if (!Array.isArray(grupo.items)) this.$set(grupo, 'items', []);
      const nuevo = {
        ...crearNuevoCrudoItem(), talla, medida: talla, taras, barco, sobrante, mostrarSobrante: Boolean(sobrante), precio,
        ...(precio != null && { precioOrigen: 'manual', precioMedidaBase: talla, precioClienteId: clienteId, precioFecha: null }),
        esVenta: String(clienteId) === '4',
        pedidoReferencia: pedido > 0 ? { taras: pedido } : null
      };
      if (this.preciosActuales?.length) {
        aplicarPrecioCrudo(nuevo, this.obtenerNombreCliente(clienteId), this.embarque.fecha, this.preciosActuales, this.$set, this.$delete);
      }
      grupo.items.push(nuevo);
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
