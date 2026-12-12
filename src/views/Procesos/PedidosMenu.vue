<template>
  <div class="pedidos-menu-container rp-pagina">
    <PortadaPuerto titulo="Pedidos" detalle="Crudos y limpios" fondo="almacen" compacta />
    <div class="rp-acciones">
      <router-link to="/procesos/pedidos/crudo" class="btn-nuevo-pedido crudo">
        <i class="fas fa-plus" aria-hidden="true"></i> Nuevo pedido crudo
      </router-link>
      <router-link to="/procesos/pedidos/limpio" class="btn-nuevo-pedido limpio">
        <i class="fas fa-plus" aria-hidden="true"></i> Nuevo pedido limpio
      </router-link>
      <button type="button" class="btn-analisis-pedidos" @click="mostrarAnalisisLimpio = true" aria-haspopup="dialog">
        <img src="@/assets/embarques/rendimientos.svg" alt=""> Análisis de pedido limpio
      </button>
    </div>
    <div class="pedidos-list">
      <h2 class="rp-titulo">Historial de pedidos</h2>
      <div class="filtros">
        <div class="filtro-tipo">
          <label for="filtro-pedido-tipo">Tipo</label>
          <select id="filtro-pedido-tipo" v-model="filtroTipo">
            <option value="todos">Todos</option>
            <option value="crudo">Crudo</option>
            <option value="limpio">Limpio</option>
          </select>
        </div>
        <div class="filtro-fecha">
          <label for="filtro-pedido-fecha">Fecha</label>
          <input id="filtro-pedido-fecha" type="date" v-model="filtroFecha">
        </div>
      </div>

      <div class="tabla-pedidos" v-if="pedidosFiltrados.length > 0">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Detalles</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="grupo in pedidosFiltrados" :key="grupo.fecha">
              <td class="fecha-celda">
                <div class="fecha-container">
                  <div class="fecha-dia">{{ obtenerDia(grupo.fecha) }}</div>
                  <div class="fecha-mes-ano">
                    <span class="mes">{{ obtenerMes(grupo.fecha) }}</span>
                    <span class="ano">{{ obtenerAno(grupo.fecha) }}</span>
                  </div>
                  <div class="totales-dia">
                    <div>{{ calcularTotalesDia(grupo.pedidos).taras }} T</div>
                    <div>{{ calcularTotalesDia(grupo.pedidos).kilos }} Kg</div>
                  </div>
                </div>
              </td>
              <td class="detalles-celda">
                <div v-for="pedido in grupo.pedidos" :key="pedido.id" class="tipo-acciones">
                  <span class="tipo-badge" :class="pedido.tipo">
                    {{ capitalizarPrimeraLetra(pedido.tipo) }}
                  </span>
                  <span :class="['kilos-badge', pedido.tipo]">
                    <div class="kilos-taras-container">
                      <div>{{ pedido.tipo === 'crudo' ? formatearNumero(Math.round(calcularKilos(pedido))) : formatearNumero(Math.round(calcularKilosLimpio(pedido))) }} Kg</div>
                      <div>{{ pedido.tipo === 'crudo' ? Math.round(calcularTaras(pedido)) : Math.round(calcularTarasLimpio(pedido)) }} T</div>
                    </div>
                  </span>
                  <div class="acciones">
                    <button @click="editarPedido(pedido)" class="btn-editar" title="Ver">
                      Ver
                    </button>
                    <button @click="imprimirPedido(pedido)" class="btn-imprimir" title="Imprimir">
                      <i class="fas fa-print"></i>
                      Imprimir
                    </button>
                    <button @click="eliminarPedido(pedido)" class="btn-eliminar" aria-label="Eliminar pedido" title="Eliminar">
                      <i class="fas fa-trash"></i>
                    </button>
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="no-pedidos rp-vacio">
        No hay pedidos que coincidan con los filtros seleccionados
      </div>
    </div>

    <AnalisisPedidoLimpioModal
      :mostrar="mostrarAnalisisLimpio"
      :pedidos="pedidos"
      @cerrar="mostrarAnalisisLimpio = false"
    />
  </div>
</template>

<script>
import PortadaPuerto from '@/components/layout/PortadaPuerto.vue';
import { db } from '@/firebase'
import { collection, query, orderBy, onSnapshot, deleteDoc, doc } from 'firebase/firestore'
import { formatearFecha } from '@/utils/formatters';
import { calcularTotalesPedidoLimpio } from '@/utils/calculosPedidoLimpio'
import AnalisisPedidoLimpioModal from './components/AnalisisPedidoLimpioModal.vue'

export default {
  name: 'PedidosMenu',
  components: {
    PortadaPuerto,
    AnalisisPedidoLimpioModal
  },
  data() {
    return {
      pedidos: [],
      filtroTipo: 'todos',
      filtroFecha: '',
      mostrarAnalisisLimpio: false
    }
  },
  computed: {
    pedidosFiltrados() {
      // Primero filtramos los pedidos según los criterios
      const pedidosFiltrados = this.pedidos.filter(pedido => {
        const cumpleTipo = this.filtroTipo === 'todos' || pedido.tipo === this.filtroTipo
        const cumpleFecha = !this.filtroFecha || pedido.fecha === this.filtroFecha
        return cumpleTipo && cumpleFecha
      })

      // Agrupamos los pedidos por fecha
      const pedidosAgrupados = pedidosFiltrados.reduce((acc, pedido) => {
        if (!acc[pedido.fecha]) {
          acc[pedido.fecha] = {
            fecha: pedido.fecha,
            pedidos: []
          }
        }
        acc[pedido.fecha].pedidos.push(pedido)
        return acc
      }, {})

      // Convertimos el objeto en array y ordenamos por fecha descendente
      return Object.values(pedidosAgrupados)
        .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
    }
  },
  methods: {
    formatearFecha,
    formatearNumero(numero) {
      return numero.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    },
    obtenerDia(fecha) {
      const date = new Date(fecha + 'T00:00:00')
      return date.getDate().toString().padStart(2, '0')
    },
    obtenerMes(fecha) {
      const date = new Date(fecha + 'T00:00:00')
      const meses = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC']
      return meses[date.getMonth()]
    },
    obtenerAno(fecha) {
      const date = new Date(fecha + 'T00:00:00')
      return date.getFullYear()
    },
    capitalizarPrimeraLetra(texto) {
      return texto.charAt(0).toUpperCase() + texto.slice(1)
    },
    calcularKilos(pedido) {
      let totalPiezas = 0;
      if (pedido.pedidos) {
        for (const cliente in pedido.pedidos) {
          for (const columna in pedido.pedidos[cliente]) {
            const valor = pedido.pedidos[cliente][columna];
            if (valor && !isNaN(valor)) {
              totalPiezas += parseFloat(valor);
            }
          }
        }
      }
      return (totalPiezas * 19).toFixed(2);
    },
    calcularTaras(pedido) {
      const kilos = parseFloat(this.calcularKilos(pedido));
      return (kilos / 19).toFixed(2);
    },
    calcularKilosLimpio(pedido) {
      return calcularTotalesPedidoLimpio(pedido).kilosTotal
    },
    calcularTarasLimpio(pedido) {
      return calcularTotalesPedidoLimpio(pedido).tarasTotal
    },
    imprimirPedido(pedido) {
      if (pedido.tipo === 'crudo') {
        // Replicar la misma lógica de filtrado que en la vista de crudos
        // para que la vista previa sea idéntica al botón de imprimir interno
        const pedidosConDatos = {};

        for (const cliente in pedido.pedidos) {
          let tieneValores = false;

          for (const columna in pedido.pedidos[cliente]) {
            const valor = pedido.pedidos[cliente][columna];
            if (valor && !isNaN(valor) && parseFloat(valor) > 0) {
              tieneValores = true;
              break;
            }
          }

          if (tieneValores) {
            pedidosConDatos[cliente] = pedido.pedidos[cliente];
          }
        }

        this.$router.push({
          name: 'PedidoCrudosImpresion',
          query: pedido.id ? { id: pedido.id } : {},
          params: {
            fecha: pedido.fecha,
            pedidos: pedidosConDatos,
            columnas: pedido.columnas,
            barcosPorPedido: pedido.barcosPorPedido || {}
          }
        });
      } else {
        // Para pedidos limpios - ir directamente a la vista previa
        this.$router.push({
          name: 'PedidoLimpioImpresion',
          params: {
            fecha: pedido.fecha,
            id: pedido.id,
            pedidoOtilio: pedido.otilio || [],
            pedidoCatarro: pedido.catarro || [],
            pedidoJoselito: pedido.joselito || [],
            pedidoOzuna: pedido.ozuna || [],
            pedidoLorena: pedido.lorena || [],
            clientesTemporales: pedido.clientesTemporales || {},
            etiquetasPedido: Array.isArray(pedido.etiquetas) ? pedido.etiquetas : [],
            etiquetasColoresPedido: pedido.etiquetasColores && typeof pedido.etiquetasColores === 'object'
              ? pedido.etiquetasColores
              : {},
            rendimientosGuardados: pedido.rendimientos || {},
            divisoresGuardados: pedido.divisores || {},
            completadosGuardados: pedido.completados || {},
            kilosRefrigeradosGuardados: pedido.kilosRefrigerados || {}
          }
        });
      }
    },
    editarPedido(pedido) {
      const ruta = pedido.tipo === 'crudo' ? '/procesos/pedidos/crudo' : '/procesos/pedidos/limpio'
      this.$router.push({
        path: ruta,
        query: { edit: 'true', id: pedido.id, fecha: pedido.fecha }
      })
    },
    async eliminarPedido(pedido) {
      try {
        const confirmar = window.confirm('¿Está seguro que desea eliminar este pedido? Esta acción no se puede deshacer.')
        if (confirmar) {
          await deleteDoc(doc(db, 'pedidos', pedido.id))
          alert('Pedido eliminado exitosamente')
        }
      } catch (error) {
        console.error('Error al eliminar el pedido:', error)
        alert('Error al eliminar el pedido. Por favor intente nuevamente.')
      }
    },
    calcularTotalesDia(pedidos) {
      let totalKilos = 0;
      let totalTaras = 0;

      pedidos.forEach(pedido => {
        if (pedido.tipo === 'crudo') {
          totalKilos += Math.round(parseFloat(this.calcularKilos(pedido)));
          totalTaras += Math.round(parseFloat(this.calcularTaras(pedido)));
        } else if (pedido.tipo === 'limpio') {
          totalKilos += Math.round(this.calcularKilosLimpio(pedido));
          totalTaras += Math.round(this.calcularTarasLimpio(pedido));
        }
      });

      return {
        kilos: this.formatearNumero(totalKilos),
        taras: totalTaras
      };
    }
  },
  created() {
    const q = query(collection(db, 'pedidos'), orderBy('createdAt', 'desc'))
    this.unsubscribe = onSnapshot(q, (snapshot) => {
      this.pedidos = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }))
    })
  },
  beforeDestroy() {
    if (this.unsubscribe) {
      this.unsubscribe()
    }
  }
}
</script>

<style scoped>
.crudo i, .tipo-badge.crudo { color: var(--rp-lila); }
.tipo-badge.limpio { color: var(--rp-menta); }
.filtros, .filtros > div, .tipo-acciones, .acciones { display: flex; align-items: center; gap: 10px; }
.filtros { margin-bottom: 16px; flex-wrap: wrap; }
.filtros > div { flex-wrap: wrap; }
.filtros label { font-weight: 650; color: var(--rp-suave); }
select, input, .acciones button { color: white; background: var(--rp-tinta); border: 1px solid var(--rp-linea); padding: 8px 14px; border-radius: 6px; min-height: 44px; }
.acciones button { background: var(--rp-control); font-size: .9rem; font-weight: 700; }
.acciones .btn-eliminar { color: var(--rp-rojo); background: #391f36; border-color: #9c506b; }
.acciones button:hover { border-color: var(--rp-oro); }
.tabla-pedidos { border-radius: 10px; border: 1px solid var(--rp-borde); background: var(--rp-panel); box-shadow: var(--rp-sombra); }
table { width: 100%; }
th, td { padding: 12px 18px; border-bottom: 1px solid var(--rp-borde); }
th { color: var(--rp-suave); font: 1rem var(--rp-mono); text-transform: uppercase; }
.fecha-celda { width: 24%; background: #101833; }
.fecha-container { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.fecha-dia { font-weight: 900; font-size: 1.7rem; color: var(--rp-oro); }
.fecha-mes-ano, .totales-dia { display: grid; font-size: .92rem; font-weight: 650; }
.totales-dia { margin-left: auto; }
.tipo-acciones { justify-content: space-between; flex-wrap: wrap; font-weight: 750; }
.tipo-acciones + .tipo-acciones { border-top: 1px solid var(--rp-borde); margin-top: 10px; padding-top: 10px; }
.kilos-taras-container { display: flex; gap: 16px; }
@media(max-width: 760px) {
  table, tbody, tr, td { display: block; }
  thead { display: none; }
  .fecha-celda { width: 100%; }
  .fecha-mes-ano, .totales-dia { display: flex; gap: 6px; }
  td { padding: 10px; }
  .filtros > div { flex: 1; min-width: 0; }
  .filtros select, .filtros input { width: 100%; min-width: 0; padding-inline: 5px; }
  .acciones { flex: 1 1 100%; }
  .acciones button { flex: 1; padding-inline: 6px; }
  .acciones .btn-eliminar { flex: 0 0 44px; }
}
</style>
