<template>
  <aside class="sidebar-clientes" :class="{ 'sidebar-collapsed': sidebarCollapsed }" aria-label="Clientes del embarque">
    <div class="sidebar-header">
      <h3><i class="fas fa-users" aria-hidden="true"></i> Clientes</h3>
      <button type="button" @click="toggleSidebar" class="toggle-sidebar-btn"
        :aria-expanded="sidebarCollapsed ? 'false' : 'true'"
        aria-controls="panel-clientes resumen-clientes"
        :aria-label="sidebarCollapsed ? 'Expandir clientes' : 'Contraer clientes'"
        :title="sidebarCollapsed ? 'Expandir' : 'Contraer'">
        <i class="fas" :class="sidebarCollapsed ? 'fa-chevron-right' : 'fa-chevron-left'" aria-hidden="true"></i>
      </button>
    </div>
    <div id="panel-clientes" class="sidebar-clientes-contenido">
      <button
        v-for="cliente in clientesPredefinidos"
        :key="'predefinido-' + cliente.id"
        type="button"
        @click="seleccionarCliente(cliente.id.toString())"
        class="btn-nota-cliente"
        :class="{ 'activo': clienteActivoLocal === cliente.id.toString() }"
        :style="{ '--cliente-color': cliente.color, '--cliente-text': cliente.textColor }"
        :title="cliente.nombre"
        :aria-label="cliente.nombre"
        :aria-pressed="clienteActivoLocal === cliente.id.toString() ? 'true' : 'false'"
      >
        <span class="cliente-emblema" aria-hidden="true">{{ cliente.nombre.slice(0, 2) }}</span>
        <span class="cliente-boton-contenido">{{ cliente.nombre }}</span>
      </button>

      <button
        v-for="cliente in clientesPersonalizadosEmbarque"
        :key="'personalizado-' + cliente.id"
        type="button"
        @click="seleccionarCliente(cliente.id.toString())"
        class="btn-nota-cliente cliente-personalizado"
        :class="{ 'activo': clienteActivoLocal === cliente.id.toString() }"
        :style="{ '--cliente-color': obtenerColorCliente(cliente.nombre), '--cliente-text': obtenerColorTextoCliente(cliente.nombre) }"
        :title="cliente.nombre"
        :aria-label="cliente.nombre"
        :aria-pressed="clienteActivoLocal === cliente.id.toString() ? 'true' : 'false'"
      >
        <span class="cliente-emblema" aria-hidden="true">{{ (cliente.nombre || '').slice(0, 2) }}</span>
        <span class="cliente-boton-contenido">{{ cliente.nombre }}</span>
      </button>

      <button
        type="button"
        @click="mostrarModalNuevoCliente"
        class="btn-agregar-cliente"
        aria-label="Agregar cliente"
        title="Agregar cliente"
      >
        <i class="fas fa-plus" aria-hidden="true"></i>
        <span>Agregar cliente</span>
      </button>
    </div>

    <div id="resumen-clientes" class="sidebar-resumen" :class="{ 'resumen-collapsed': sidebarCollapsed }">
      <table>
        <caption>Predefinidos</caption>
        <thead>
          <tr>
            <th scope="col">Tipo</th>
            <th scope="col">Taras</th>
            <th scope="col">kg</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Limpio</th>
            <td>{{ calcularTarasLimpio() }}</td>
            <td>{{ Math.floor(calcularKilosLimpio()) }}</td>
          </tr>
          <tr>
            <th scope="row">Crudo</th>
            <td>{{ calcularTarasCrudo() }}</td>
            <td>{{ calcularKilosCrudo() }}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            <td>{{ calcularTotalTaras() }}</td>
            <td>{{ Math.floor(calcularTotalKilos()) }}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </aside>
</template>

<script>
export default {
  name: 'Sidebar',
  props: {
    embarque: {
      type: Object,
      required: true
    },
    clientesPredefinidos: {
      type: Array,
      required: true
    },
    clientesPersonalizadosEmbarque: {
      type: Array,
      required: true
    },
    clienteCrudos: {
      type: Object,
      required: true
    },
    clienteActivo: {
      type: String,
      default: null
    }
  },
  data() {
    return {
      sidebarCollapsed: false,
      clienteActivoLocal: null,
    };
  },
  created() {
    // Inicializar clienteActivoLocal con el valor del prop
    this.clienteActivoLocal = this.clienteActivo;
  },
  watch: {
    // Observar cambios en el prop para actualizar la variable local
    clienteActivo(newVal) {
      this.clienteActivoLocal = newVal;
    }
  },
  methods: {
    toggleSidebar() {
      this.sidebarCollapsed = !this.sidebarCollapsed;
      this.$emit('toggle-sidebar', this.sidebarCollapsed);
    },
    seleccionarCliente(clienteId) {
      this.clienteActivoLocal = clienteId;
      this.$emit('seleccionar-cliente', clienteId);
    },
    mostrarModalNuevoCliente() {
      this.$emit('mostrar-modal-nuevo-cliente');
    },
    obtenerColorCliente(nombreCliente) {
      // Lógica para obtener color del cliente según el nombre
      const colores = {
        'Joselito': '#3498db',
        'Catarro': '#e74c3c',
        'Otilio': '#f1c40f',
        'Ozuna': '#2ecc71',
        'Canelo': '#9b59b6'
      };
      return colores[nombreCliente] || '#95a5a6'; // Color por defecto
    },
    obtenerColorTextoCliente(nombreCliente) {
      // Lógica para obtener color del texto según el nombre del cliente
      const coloresTexto = {
        'Otilio': 'black'
      };
      return coloresTexto[nombreCliente] || 'white'; // Color por defecto
    },
    calcularTarasLimpio() {
      return this.embarque.productos.reduce((total, producto) => {
        // Verificar si el cliente es uno de los predefinidos
        const clienteId = producto.clienteId;
        const clientePredefinido = this.clientesPredefinidos.find(c => c.id.toString() === clienteId.toString());
        
        // Solo sumar si es un cliente predefinido
        if (clientePredefinido) {
          return total + this.totalTaras(producto);
        }
        return total;
      }, 0);
    },
    calcularTarasCrudo() {
      return Object.entries(this.clienteCrudos).reduce((total, [clienteId, crudos]) => {
        // Verificar si el cliente es uno de los predefinidos
        const clientePredefinido = this.clientesPredefinidos.find(c => c.id.toString() === clienteId.toString());
        
        // Solo sumar si es un cliente predefinido
        if (clientePredefinido) {
          return total + crudos.reduce((clienteTotal, crudo) => {
            return clienteTotal + this.calcularTotalCrudos(crudo);
          }, 0);
        }
        return total;
      }, 0);
    },
    calcularTotalTaras() {
      return this.calcularTarasLimpio() + this.calcularTarasCrudo();
    },
    calcularKilosLimpio() {
      return this.embarque.productos.reduce((total, producto) => {
        // Solo sumamos productos de clientes predefinidos
        const clienteId = producto.clienteId;
        const clientePredefinido = this.clientesPredefinidos.find(c => c.id.toString() === clienteId.toString());
        
        if (!clientePredefinido) return total;
        
        if (producto.tipo === 'c/h20') {
          // Para productos c/h20, calcular la suma de (taras * bolsa) para cada grupo
          const reporteTaras = producto.reporteTaras || [];
          const reporteBolsas = producto.reporteBolsas || [];
          let sumaTotalKilos = 0;

          for (let i = 0; i < reporteTaras.length; i++) {
            const taras = parseInt(reporteTaras[i]) || 0;
            const bolsa = parseInt(reporteBolsas[i]) || 0;
            sumaTotalKilos += taras * bolsa;
          }

          // Multiplicar por el valor neto (0.65 por defecto)
          const kilosReales = sumaTotalKilos * (producto.camaronNeto || 0.65);
          return total + kilosReales;
        } else {
          // Para otros productos, mantener el cálculo original
          return total + this.totalKilos(producto);
        }
      }, 0);
    },
    calcularKilosCrudo() {
      return Object.entries(this.clienteCrudos).reduce((total, [clienteId, crudos]) => {
        // Verificar si el cliente es uno de los predefinidos
        const clientePredefinido = this.clientesPredefinidos.find(c => c.id.toString() === clienteId.toString());
        
        // Solo sumar si es un cliente predefinido
        if (clientePredefinido) {
          return total + crudos.reduce((clienteTotal, crudo) => {
            if (!crudo || !crudo.items || !Array.isArray(crudo.items)) {
              return clienteTotal;
            }
            return clienteTotal + crudo.items.reduce((itemTotal, item) => {
              return itemTotal + this.calcularKilosCrudos(item);
            }, 0);
          }, 0);
        }
        return total;
      }, 0);
    },
    calcularTotalKilos() {
      const kilosLimpio = parseFloat(this.calcularKilosLimpio());
      const kilosCrudo = parseFloat(this.calcularKilosCrudo());
      return (kilosLimpio + kilosCrudo);
    },
    totalTaras(producto) {
      const tarasNormales = (producto.taras || []).reduce((sum, tara) => sum + (tara || 0), 0);
      const tarasExtra = (producto.tarasExtra || []).reduce((sum, tara) => sum + (tara || 0), 0);
      return tarasNormales + tarasExtra;
    },
    totalKilos(producto) {
      const sumaKilos = (producto.kilos || []).reduce((sum, kilo) => sum + (kilo || 0), 0);
      const sumaTarasNormales = (producto.taras || []).reduce((sum, tara) => sum + (tara || 0), 0);
      // No incluimos las taras extra en el descuento
      const descuentoTaras = producto.restarTaras ? sumaTarasNormales * 3 : 0;
      return Number((sumaKilos - descuentoTaras).toFixed(1));
    },
    calcularTotalCrudos(crudo) {
      if (!crudo || !crudo.items || !Array.isArray(crudo.items)) {
        return 0;
      }
      return crudo.items.reduce((total, item) => {
        let taras = this.extraerNumero(item.taras);
        let sobrante = this.extraerNumero(item.sobrante);
        let sobrante2 = this.extraerNumero(item.sobrante2);
        return total + taras + sobrante + sobrante2;
      }, 0);
    },
    calcularKilosCrudos(item) {
      let kilosTotales = 0;
      
      // Procesar taras
      if (item.taras) {
        // Verificar si la tara tiene formato "5-19" o similar
        const formatoGuion = /^(\d+)-(\d+)$/.exec(item.taras);
        if (formatoGuion) {
          const cantidad = parseInt(formatoGuion[1]) || 0;
          let medida = parseInt(formatoGuion[2]) || 0;
          
          // Si la medida es 19, sustituirla por 20
          if (medida === 19) {
            medida = 20;
          }
          
          kilosTotales += cantidad * medida;
        } else {
          // Formato original si no coincide con el patrón
          const [cantidad, medida] = item.taras.split('-').map(Number);
          kilosTotales += cantidad * medida;
        }
      }
      
      // Procesar sobrante
      if (item.sobrante) {
        // Verificar si el sobrante tiene formato "5-19" o similar
        const formatoGuion = /^(\d+)-(\d+)$/.exec(item.sobrante);
        if (formatoGuion) {
          const cantidadSobrante = parseInt(formatoGuion[1]) || 0;
          let medidaSobrante = parseInt(formatoGuion[2]) || 0;

          // Si la medida es 19, sustituirla por 20
          if (medidaSobrante === 19) {
            medidaSobrante = 20;
          }

          kilosTotales += cantidadSobrante * medidaSobrante;
        } else {
          // Formato original si no coincide con el patrón
          const [cantidadSobrante, medidaSobrante] = item.sobrante.split('-').map(Number);
          kilosTotales += cantidadSobrante * medidaSobrante;
        }
      }

      // Procesar segundo sobrante
      if (item.sobrante2) {
        const formatoGuion2 = /^(\d+)-(\d+)$/.exec(item.sobrante2);
        if (formatoGuion2) {
          const cantidadSobrante2 = parseInt(formatoGuion2[1]) || 0;
          let medidaSobrante2 = parseInt(formatoGuion2[2]) || 0;

          if (medidaSobrante2 === 19) {
            medidaSobrante2 = 20;
          }

          kilosTotales += cantidadSobrante2 * medidaSobrante2;
        } else {
          const [cantidadSobrante2, medidaSobrante2] = item.sobrante2.split('-').map(Number);
          kilosTotales += cantidadSobrante2 * medidaSobrante2;
        }
      }

      return kilosTotales;
    },
    extraerNumero(valor) {
      if (!valor) return 0;
      const match = valor.toString().match(/^(\d+)/);
      return match ? parseInt(match[1]) : 0;
    }
  }
};
</script>

<style scoped>
.sidebar-clientes {
  position: sticky;
  top: 0;
  align-self: flex-start;
  z-index: 1000;
  width: var(--ancho-clientes);
  height: 100vh;
  height: 100dvh;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: max(12px, env(safe-area-inset-top)) 10px max(12px, env(safe-area-inset-bottom));
  color: var(--texto);
  background: #111931;
  border-right: 1px solid var(--borde);
  box-shadow: 3px 0 #060a1a;
}
.sidebar-clientes::before {
  content: '';
  position: absolute;
  top: 0;
  right: -1px;
  width: 1px;
  height: 30%;
  background: linear-gradient(transparent, #38d9ff, transparent);
}
.sidebar-header,
.sidebar-header h3,
.sidebar-clientes button {
  display: flex;
  align-items: center;
  gap: 8px;
}
.sidebar-header { justify-content: space-between; }
.sidebar-header h3 {
  color: #e8eef9;
  margin: 0;
  font: italic 900 .95rem/1 system-ui, sans-serif;
  text-transform: uppercase;
  letter-spacing: -.02em;
}
.sidebar-header h3 i {
  display: grid;
  width: 30px;
  height: 30px;
  place-items: center;
  color: #081123;
  font-size: .875rem;
  border-radius: 5px;
  background: linear-gradient(135deg, #b8f4ff, #38d9ff 55%, #8b5cf6);
  box-shadow: 0 2px #04091b;
}
.sidebar-clientes button {
  cursor: pointer;
  flex-shrink: 0;
  min-height: 46px;
  padding: 6px 9px;
  color: #ecf2ff;
  background: var(--panel);
  border: 1px solid var(--borde);
  border-radius: 6px;
  box-shadow: 0 2px 0 #04081b, inset 0 1px #ffffff0c;
  font: 700 .92rem/1.25 system-ui, sans-serif;
  text-align: left;
}
.sidebar-clientes button:hover {
  background: #293961;
  border-color: var(--cliente-color, var(--cian));
}
.sidebar-clientes button:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 1px;
}
.sidebar-clientes .toggle-sidebar-btn {
  justify-content: center;
  width: 38px;
  min-height: 38px;
  color: var(--texto-suave);
}
.sidebar-clientes-contenido {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  margin-inline: -6px;
  padding: 4px 6px;
  overflow: auto;
  gap: 9px;
  scrollbar-width: thin;
  scrollbar-color: #596889 transparent;
}
.cliente-emblema {
  display: grid;
  flex: 0 0 30px;
  min-height: 30px;
  place-items: center;
  color: #fff;
  background: var(--bg-profundo);
  border: 2px solid var(--cliente-color);
  border-bottom-width: 4px;
  border-radius: 4px;
  font: 1rem/1 'Share Tech Mono', monospace;
  text-transform: uppercase;
}
.cliente-boton-contenido { overflow-wrap: anywhere; }
.sidebar-clientes .activo,
.sidebar-clientes .activo:hover {
  background: #303c64;
  border-color: var(--oro);
  box-shadow: inset 3px 0 var(--oro), 0 2px #050615;
}
.activo::after {
  content: '';
  margin-left: auto;
  width: 0;
  height: 0;
  border-block: 6px solid transparent;
  border-left: 7px solid var(--oro);
}
.sidebar-clientes .btn-agregar-cliente {
  justify-content: center;
  font-size: .86rem;
  color: var(--embarque-acento, #b8f4ff);
  border: 1px dashed var(--embarque-acento, rgba(56, 217, 255, .34));
  background: #132840;
}
.sidebar-clientes .btn-agregar-cliente:hover {
  color: var(--embarque-acento-texto, #06101c);
  background: var(--cian);
}
.sidebar-resumen {
  max-height: 44%;
  overflow: auto;
  background: var(--bg-profundo);
  border: 1px solid var(--borde);
  border-radius: 8px;
}
.sidebar-resumen table {
  width: 100%;
  border-collapse: collapse;
  font: .94rem/1.2 'Share Tech Mono', monospace;
  font-variant-numeric: tabular-nums;
}
.sidebar-resumen caption {
  caption-side: top;
  padding: 8px;
  color: var(--embarque-etiquetas, #8da0bd);
  border-bottom: 1px solid var(--borde);
  text-transform: uppercase;
  font-size: .94rem;
  letter-spacing: .07em;
}
.sidebar-resumen td,
.sidebar-resumen th {
  padding: 6px 4px;
  text-align: right;
  font-weight: 400;
}
.sidebar-resumen th:first-child { text-align: left; }
.sidebar-resumen thead { color: var(--texto-suave); }
.sidebar-resumen tbody tr:first-child th { color: var(--cian); }
.sidebar-resumen tbody tr:last-child th { color: var(--violeta); }
.sidebar-resumen tfoot {
  color: var(--oro);
  background: var(--panel-claro);
  font-size: 1.05rem;
}

@media (min-width: 769px) {
  .sidebar-collapsed { width: var(--ancho-clientes-compacto); }
  .sidebar-collapsed .sidebar-header h3,
  .sidebar-collapsed .cliente-boton-contenido,
  .sidebar-collapsed .activo::after,
  .sidebar-collapsed .btn-agregar-cliente span,
  .resumen-collapsed { display: none; }
  .sidebar-collapsed .sidebar-header,
  .sidebar-collapsed button { justify-content: center; }
}
@media (max-width: 768px) {
  .sidebar-clientes {
    position: fixed;
    top: auto;
    bottom: 0;
    inset-inline: 0;
    width: auto;
    height: auto;
    padding: 6px 10px calc(6px + env(safe-area-inset-bottom));
    border-top: 1px solid #586791;
    border-right: 0;
    box-shadow: 0 -4px #05091b;
  }
  .sidebar-header,
  .sidebar-clientes::before,
  .sidebar-resumen,
  .activo::after,
  .btn-agregar-cliente span { display: none; }
  .sidebar-clientes-contenido {
    flex-direction: row;
    align-items: center;
    gap: 8px;
    scrollbar-width: none;
    scroll-padding-inline: 6px;
  }
  .sidebar-clientes button { min-height: 48px; }
  .sidebar-clientes .btn-agregar-cliente { width: 48px; }
  .sidebar-clientes .activo { box-shadow: inset 0 -3px var(--oro), 0 2px #050615; }
  .cliente-emblema {
    flex-basis: 10px;
    min-height: 10px;
    background: var(--cliente-color);
    border: 1px solid #ffffff77;
    border-radius: 2px;
    font-size: 0;
  }
}
</style>

<style>
/* La barra lateral debe seguir al viewport, sin quedar anclada al contenedor
   con overflow oculto cuando se activa también la navegación principal. */
.app--embarques .content-wrapper:has(> .nuevo-embarque-container) { overflow: clip; }
body.mobile-menu-open .sidebar-clientes { display: none; }
</style>
