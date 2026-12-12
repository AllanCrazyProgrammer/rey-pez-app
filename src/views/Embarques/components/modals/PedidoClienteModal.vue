<template>
  <!-- Al montar y retirar el diálogo, el navegador gestiona el foco del editor. -->
  <transition appear :css="false" @enter="dialogo => dialogo.showModal()" @leave="dialogo => dialogo.close()">
    <dialog v-if="mostrar" class="modal-pedido-overlay" aria-labelledby="titulo-pedido-cliente"
      @click.self="cerrarModal" @cancel.prevent="cerrarModal">
      <div class="modal-pedido-content">
        <header class="modal-pedido-header">
          <div>
            <time :datetime="fechaEmbarque">{{ fechaEmbarque }}</time>
            <h2 id="titulo-pedido-cliente">Pedidos de <span v-color-cliente="nombreCliente" class="rp-cliente rp-etiqueta">{{ nombreCliente }}</span></h2>
          </div>
          <button type="button" class="btn-cerrar-modal" aria-label="Cerrar pedidos del cliente" @click="cerrarModal">
            <i class="fas fa-times" aria-hidden="true"></i>
          </button>
        </header>

        <div class="modal-pedido-body" :aria-busy="cargandoPedidos ? 'true' : 'false'">
          <div v-if="cargandoPedidos" class="cargando-pedidos" role="status">
            <div class="spinner" aria-hidden="true"></div>
            <p>Cargando pedidos del cliente…</p>
          </div>

          <div v-else-if="!pedidoLimpio && !pedidoCrudo" class="sin-pedidos-cliente">
            <i class="fas fa-clipboard-list" aria-hidden="true"></i>
            <p>No hay pedidos registrados para {{ nombreCliente }} el {{ fechaEmbarque }}.</p>
            <div class="acciones-sin-pedidos">
              <button type="button" @click="crearPedidoCrudo" class="btn-crear-pedido crudo">
                <i class="fas fa-plus" aria-hidden="true"></i> Crear pedido crudo
              </button>
              <button type="button" @click="crearPedidoLimpio" class="btn-crear-pedido limpio">
                <i class="fas fa-plus" aria-hidden="true"></i> Crear pedido limpio
              </button>
            </div>
          </div>

          <div v-else class="pedidos-cliente-contenedor">
            <section v-if="pedidoLimpio" class="pedido-seccion limpio">
              <header class="pedido-seccion-header">
                <h3>Limpio</h3>
                <div class="pedido-totales">
                  <span>{{ calcularKilosPedidoLimpio }} kg</span>
                  <span>{{ calcularTarasPedidoLimpio }} T</span>
                </div>
                <button type="button" @click="editarPedido(pedidoLimpio)" class="btn-editar-pedido" aria-label="Editar pedido limpio">
                  <i class="fas fa-pen" aria-hidden="true"></i> Editar
                </button>
              </header>
              <div class="items-lista">
                <label v-for="(item, index) in itemsPedidoLimpio" :key="index" class="item-pedido">
                  <input type="checkbox"
                    :checked="getItemCompletadoState(pedidoLimpio.id, 'limpio', nombreClienteEncontradoLimpio, index)"
                    @change="toggleItemCompletado(pedidoLimpio.id, 'limpio', nombreClienteEncontradoLimpio, index, $event.target.checked)"
                  >
                  <span class="item-texto">
                    <strong>{{ item.kilos }}{{ item.esTara ? ' T' : ' kg' }}</strong>
                    {{ item.medida || 'Sin medida' }}
                    <span class="tipo-producto" :class="{ 'no-sh20': item.tipo && item.tipo !== 'S/H20' }">
                      {{ item.tipo || 'Sin tipo' }}
                    </span>
                  </span>
                </label>
              </div>
            </section>

            <section v-if="pedidoCrudo" class="pedido-seccion crudo">
              <header class="pedido-seccion-header">
                <h3>Crudo</h3>
                <div class="pedido-totales">
                  <span>{{ calcularKilosPedidoCrudo }} kg</span>
                  <span>{{ calcularTarasPedidoCrudo }} T</span>
                </div>
                <button type="button" @click="editarPedido(pedidoCrudo)" class="btn-editar-pedido" aria-label="Editar pedido crudo">
                  <i class="fas fa-pen" aria-hidden="true"></i> Editar
                </button>
              </header>
              <div class="columnas-crudo">
                <template v-for="(valor, columna) in itemsPedidoCrudo">
                  <label v-if="valor" :key="columna" class="columna-item">
                    <input type="checkbox"
                      :checked="getItemCompletadoState(pedidoCrudo.id, 'crudo', nombreClienteEncontradoCrudo, columna)"
                      @change="toggleItemCompletado(pedidoCrudo.id, 'crudo', nombreClienteEncontradoCrudo, columna, $event.target.checked)"
                    >
                    <span class="columna-texto">{{ columna }} <strong>{{ valor }}</strong></span>
                  </label>
                </template>
              </div>
            </section>
          </div>
        </div>

        <footer class="modal-pedido-footer">
          <button type="button" @click="cerrarModal" class="btn-cerrar-footer">Cerrar</button>
        </footer>
      </div>
    </dialog>
  </transition>
</template>

<script>
import { getFirestore, collection, getDocs, query, where, doc, updateDoc } from 'firebase/firestore';
import { kilosPorTaraCliente } from '@/utils/calculosPedidoLimpio';
import { factorAgua } from '@/utils/factorAgua';

export default {
  name: 'PedidoClienteModal',
  props: {
    mostrar: {
      type: Boolean,
      default: false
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
  data() {
    return {
      pedidoLimpio: null,
      pedidoCrudo: null,
      cargandoPedidos: false,
      itemsCompletados: {},
      nombreClienteEncontradoLimpio: null, // Nombre exacto encontrado en Firebase para limpio
      nombreClienteEncontradoCrudo: null  // Nombre exacto encontrado en Firebase para crudo
    };
  },
  computed: {
    clienteKey() {
      // Normalizar el nombre del cliente a minúsculas para coincidir con la estructura de Firebase
      return this.nombreCliente ? this.nombreCliente.toLowerCase() : '';
    },
    posiblesNombresCliente() {
      // Si no hay nombre de cliente, retornar array vacío
      if (!this.nombreCliente || this.nombreCliente.trim() === '') {
        return [];
      }
      
      // Generar array de posibles variaciones del nombre del cliente
      const nombres = [];
      const nombreOriginal = this.nombreCliente;
      
      // Agregar el nombre original
      nombres.push(nombreOriginal);
      
      // Agregar en minúsculas
      nombres.push(nombreOriginal.toLowerCase());
      
      // Agregar capitalizado (Primera letra mayúscula)
      nombres.push(nombreOriginal.charAt(0).toUpperCase() + nombreOriginal.slice(1).toLowerCase());
      
      // Para Veronica/Lorena, agregar ambas variaciones
      if (nombreOriginal.toLowerCase().includes('veronica') || nombreOriginal.toLowerCase().includes('lorena')) {
        nombres.push('Veronica', 'veronica', 'Lorena', 'lorena');
      }
      
      // Para Joselito/8a, agregar ambas variaciones (son la misma persona)
      if (nombreOriginal.toLowerCase().includes('joselito') || nombreOriginal.toLowerCase() === '8a') {
        nombres.push('Joselito', 'joselito', '8a', '8A');
      }
      
      // Retornar array único de nombres
      return [...new Set(nombres)];
    },
    itemsPedidoLimpio() {
      if (!this.pedidoLimpio) return [];
      
      // Buscar usando todas las variaciones posibles del nombre
      for (const nombreVariacion of this.posiblesNombresCliente) {
        if (this.pedidoLimpio[nombreVariacion] && this.pedidoLimpio[nombreVariacion].length > 0) {
          return this.pedidoLimpio[nombreVariacion];
        }
      }
      
      // Buscar en clientesTemporales con comparación flexible
      if (this.pedidoLimpio.clientesTemporales) {
        for (const id in this.pedidoLimpio.clientesTemporales) {
          const cliente = this.pedidoLimpio.clientesTemporales[id];
          if (cliente.nombre) {
            // Comparar de forma case-insensitive
            const nombreClienteTemporal = cliente.nombre.toLowerCase();
            for (const nombreVariacion of this.posiblesNombresCliente) {
              if (nombreClienteTemporal === nombreVariacion.toLowerCase()) {
                return cliente.pedidos || [];
              }
            }
          }
        }
      }
      
      return [];
    },
    itemsPedidoCrudo() {
      if (!this.pedidoCrudo || !this.pedidoCrudo.pedidos) return {};
      
      // Buscar usando todas las variaciones posibles del nombre
      for (const nombreVariacion of this.posiblesNombresCliente) {
        if (this.pedidoCrudo.pedidos[nombreVariacion]) {
          return this.pedidoCrudo.pedidos[nombreVariacion];
        }
      }
      
      return {};
    },
    calcularKilosPedidoLimpio() {
      let totalKilos = 0;
      const clienteEncontrado = Object.keys(this.pedidoLimpio || {}).find(id =>
        Array.isArray(this.pedidoLimpio[id]) && this.pedidoLimpio[id] === this.itemsPedidoLimpio
      ) || 'temporal';
      const clienteNormalizado = clienteEncontrado.trim().toLowerCase();
      const clienteId = { '8a': 'joselito', veronica: 'lorena' }[clienteNormalizado] || clienteNormalizado;
      this.itemsPedidoLimpio.forEach(item => {
        if (item.kilos) {
          if (item.esTara) {
            if (item.tipo === 'C/H20') {
              totalKilos += Number(item.kilos) * kilosPorTaraCliente(item, clienteId) * factorAgua(item);
            } else if (item.tipo === '1.35 y .15' || item.tipo === '1.3 y .2') {
              totalKilos += Number(item.kilos) * kilosPorTaraCliente(item, clienteId);
            } else {
              totalKilos += Number(item.kilos) * kilosPorTaraCliente(item, clienteId);
            }
          } else if (item.tipo === 'S/H20') {
            totalKilos += Number(item.kilos);
          } else if (item.tipo === 'C/H20') {
            totalKilos += Number(item.kilos);
          } else if (item.tipo === '1.35 y .15') {
            totalKilos += Number(item.kilos) * 1.35;
          } else if (item.tipo === '1.3 y .2') {
            totalKilos += Number(item.kilos) * 1.3;
          } else if (item.tipo === '.7 y .3') {
            totalKilos += Number(item.kilos) * 0.7;
          }
        }
      });
      return Math.round(totalKilos).toString();
    },
    calcularTarasPedidoLimpio() {
      let totalTaras = 0;
      let kilosSinH2O = 0;
      let kilos135 = 0;
      let kilos13y2 = 0;

      this.itemsPedidoLimpio.forEach(item => {
        if (item.kilos) {
          if (item.esTara) {
            totalTaras += Number(item.kilos);
          } else if (item.tipo === 'S/H20') {
            kilosSinH2O += Number(item.kilos);
          } else if (item.tipo === '1.35 y .15') {
            kilos135 += Number(item.kilos);
          } else if (item.tipo === '1.3 y .2') {
            kilos13y2 += Number(item.kilos);
          }
        }
      });

      const tarasPorKilos = kilosSinH2O / 25;
      const tarasPor135 = kilos135 / (1.35 * 25);
      const tarasPor13y2 = kilos13y2 / (1.3 * 25);

      return Math.round(totalTaras + tarasPorKilos + tarasPor135 + tarasPor13y2).toString();
    },
    calcularKilosPedidoCrudo() {
      let totalPiezas = 0;
      for (const columna in this.itemsPedidoCrudo) {
        const valor = this.itemsPedidoCrudo[columna];
        if (valor && !isNaN(valor)) {
          totalPiezas += parseFloat(valor);
        }
      }
      return (totalPiezas * 19).toFixed(0);
    },
    calcularTarasPedidoCrudo() {
      const kilos = parseFloat(this.calcularKilosPedidoCrudo);
      return Math.round(kilos / 19).toString();
    }
  },
  watch: {
    mostrar(newVal) {
      if (newVal) {
        this.cargarPedidosCliente();
      }
    }
  },
  methods: {
    async cargarPedidosCliente() {
      // No cargar si no hay nombre de cliente
      if (!this.nombreCliente || this.nombreCliente.trim() === '') {
        return;
      }
      
      this.cargandoPedidos = true;
      try {
        const db = getFirestore();
        const pedidosRef = collection(db, 'pedidos');
        const q = query(pedidosRef, where('fecha', '==', this.fechaEmbarque));
        const snapshot = await getDocs(q);

        this.pedidoLimpio = null;
        this.pedidoCrudo = null;
        this.itemsCompletados = {};
        this.nombreClienteEncontradoLimpio = null;
        this.nombreClienteEncontradoCrudo = null;
        
        snapshot.docs.forEach(docSnap => {
          const data = docSnap.data();
          
          if (data.tipo === 'limpio') {
            // Verificar si este pedido limpio contiene datos para el cliente usando todas las variaciones
            let nombreEncontrado = null;
            
            // Buscar en las propiedades directas del pedido
            for (const nombreVariacion of this.posiblesNombresCliente) {
              if (data[nombreVariacion] && data[nombreVariacion].length > 0) {
                nombreEncontrado = nombreVariacion;
                break;
              }
            }
            
            // También verificar en clientesTemporales
            if (!nombreEncontrado && data.clientesTemporales) {
              for (const id in data.clientesTemporales) {
                const cliente = data.clientesTemporales[id];
                if (cliente.nombre) {
                  const nombreClienteTemporal = cliente.nombre.toLowerCase();
                  for (const nombreVariacion of this.posiblesNombresCliente) {
                    if (nombreClienteTemporal === nombreVariacion.toLowerCase()) {
                      nombreEncontrado = cliente.nombre; // Usar el nombre tal como está en Firebase
                      break;
                    }
                  }
                  if (nombreEncontrado) break;
                }
              }
            }
            
            if (nombreEncontrado) {
              this.pedidoLimpio = {
                id: docSnap.id,
                ...data
              };
              this.nombreClienteEncontradoLimpio = nombreEncontrado;
              this.cargarEstadosCompletados(docSnap.id, data, 'limpio');
            }
          } else if (data.tipo === 'crudo') {
            // Verificar si este pedido crudo contiene datos para el cliente usando todas las variaciones
            let nombreEncontrado = null;
            if (data.pedidos) {
              for (const nombreVariacion of this.posiblesNombresCliente) {
                if (data.pedidos[nombreVariacion]) {
                  nombreEncontrado = nombreVariacion;
                  break;
                }
              }
            }
            
            if (nombreEncontrado) {
              this.pedidoCrudo = {
                id: docSnap.id,
                ...data
              };
              this.nombreClienteEncontradoCrudo = nombreEncontrado;
              this.cargarEstadosCompletados(docSnap.id, data, 'crudo');
            }
          }
        });
      } catch (error) {
        console.error("Error al cargar los pedidos del cliente:", error);
        alert('Hubo un error al cargar los pedidos del cliente. Por favor, intente de nuevo.');
      } finally {
        this.cargandoPedidos = false;
      }
    },
    cargarEstadosCompletados(pedidoId, data, tipo) {
      this.$set(this.itemsCompletados, pedidoId, {});
      
      if (!data.itemsCompletados) return;
      
      if (tipo === 'limpio') {
        // Usar el nombre encontrado guardado en lugar de buscar nuevamente
        const nombreEncontrado = this.nombreClienteEncontradoLimpio;
        
        // Cargar estados de items del cliente usando el nombre encontrado
        if (nombreEncontrado && data[nombreEncontrado]) {
          data[nombreEncontrado].forEach((item, index) => {
            const itemKey = `limpio-${nombreEncontrado}-${index}`;
            if (data.itemsCompletados[itemKey]) {
              this.$set(this.itemsCompletados[pedidoId], itemKey, data.itemsCompletados[itemKey]);
            }
          });
        }
        
        // Cargar estados de clientes temporales
        if (data.clientesTemporales) {
          for (const id in data.clientesTemporales) {
            const cliente = data.clientesTemporales[id];
            if (cliente.nombre === nombreEncontrado && cliente.pedidos) {
              cliente.pedidos.forEach((item, index) => {
                const itemKey = `limpio-${id}-${index}`;
                if (data.itemsCompletados[itemKey]) {
                  this.$set(this.itemsCompletados[pedidoId], itemKey, data.itemsCompletados[itemKey]);
                }
              });
            }
          }
        }
      } else if (tipo === 'crudo') {
        // Usar el nombre encontrado guardado en lugar de buscar nuevamente
        const nombreEncontrado = this.nombreClienteEncontradoCrudo;
        
        // Cargar estados de items crudo usando el nombre encontrado
        if (nombreEncontrado && data.pedidos && data.pedidos[nombreEncontrado]) {
          for (const columna in data.pedidos[nombreEncontrado]) {
            const itemKey = `crudo-${nombreEncontrado}-${columna}`;
            if (data.itemsCompletados[itemKey]) {
              this.$set(this.itemsCompletados[pedidoId], itemKey, data.itemsCompletados[itemKey]);
            }
          }
        }
      }
    },
    async toggleItemCompletado(pedidoId, tipo, cliente, itemKey, completado) {
      try {
        const uniqueKey = `${tipo}-${cliente}-${itemKey}`;
        
        if (!this.itemsCompletados[pedidoId]) {
          this.$set(this.itemsCompletados, pedidoId, {});
        }
        this.$set(this.itemsCompletados[pedidoId], uniqueKey, completado);
        
        const db = getFirestore();
        const pedidoRef = doc(db, 'pedidos', pedidoId);
        
        await updateDoc(pedidoRef, {
          [`itemsCompletados.${uniqueKey}`]: completado,
          [`itemsCompletados.${uniqueKey}_fecha`]: completado ? new Date().toISOString() : null
        });
        
        console.log(`Item ${uniqueKey} marcado como ${completado ? 'completado' : 'pendiente'}`);
      } catch (error) {
        console.error('Error al actualizar estado del item:', error);
        const uniqueKey = `${tipo}-${cliente}-${itemKey}`;
        this.$set(this.itemsCompletados[pedidoId], uniqueKey, !completado);
        alert('Error al actualizar el estado del item. Por favor, intente de nuevo.');
      }
    },
    getItemCompletadoState(pedidoId, tipo, cliente, itemKey) {
      const uniqueKey = `${tipo}-${cliente}-${itemKey}`;
      return this.itemsCompletados[pedidoId] && this.itemsCompletados[pedidoId][uniqueKey] || false;
    },
    editarPedido(pedido) {
      const ruta = pedido.tipo === 'crudo' ? '/procesos/pedidos/crudo' : '/procesos/pedidos/limpio';
      this.$router.push({
        path: ruta,
        query: { edit: 'true', id: pedido.id, fecha: pedido.fecha }
      });
      this.cerrarModal();
    },
    crearPedidoCrudo() {
      this.$router.push({
        path: '/procesos/pedidos/crudo',
        query: { fecha: this.fechaEmbarque }
      });
      this.cerrarModal();
    },
    crearPedidoLimpio() {
      this.$router.push({
        path: '/procesos/pedidos/limpio',
        query: { fecha: this.fechaEmbarque }
      });
      this.cerrarModal();
    },
    cerrarModal() {
      this.$emit('cerrar');
      this.pedidoLimpio = null;
      this.pedidoCrudo = null;
      this.itemsCompletados = {};
      this.nombreClienteEncontradoLimpio = null;
      this.nombreClienteEncontradoCrudo = null;
    }
  }
};
</script>

<style scoped>
.modal-pedido-overlay {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom));
  color-scheme: dark;
  color: var(--texto);
  background: transparent;
  border: 0;
  font: 1rem/1.4 system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  text-align: left;
  overscroll-behavior: contain;
}
.modal-pedido-overlay[open] { display: grid; place-items: center; grid-template-rows: minmax(0, 1fr); }
.modal-pedido-overlay::backdrop { background: #05091bd6; }
.modal-pedido-content {
  display: flex;
  flex-direction: column;
  width: min(100%, 760px);
  max-height: 100%;
  overflow-y: auto;
  overflow-wrap: anywhere;
  border: 2px solid var(--borde);
  border-radius: 10px;
  box-shadow: 0 5px #040719, 0 14px 60px #05091b85;
  background: var(--panel);
}
.modal-pedido-header, .modal-pedido-footer {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px clamp(12px, 3vw, 20px);
}
.modal-pedido-header {
  border-bottom: 1px solid var(--borde);
  background: var(--panel-claro);
  box-shadow: inset 0 2px #455984;
}
.modal-pedido-header time { color: var(--embarque-etiquetas, #d2deff); font: 16px 'Share Tech Mono', monospace; }
.modal-pedido-header h2, .pedido-seccion-header h3 {
  margin: 0;
  font-size: clamp(1.1rem, 3.4vw, 1.45rem);
  font-style: italic;
  font-weight: 900;
  text-transform: uppercase;
  text-shadow: 0 3px var(--bg-profundo);
}
.modal-pedido-header h2::before {
  content: '';
  display: inline-block;
  vertical-align: -.04em;
  width: 17px;
  height: .84em;
  margin: 0 11px 0 3px;
  transform: skew(-16deg);
  background: repeating-linear-gradient(90deg, var(--oro) 0 4px, transparent 4px 6px);
}
.modal-pedido-body { min-height: min(115px, 35vh); padding: clamp(10px, 3vw, 20px); overflow-y: auto; }
.modal-pedido-footer { background: #131b36; border-top: 1px solid var(--borde); justify-content: flex-end; }
.modal-pedido-content button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 7px 14px;
  border: 1px solid #62739c;
  border-radius: 6px;
  color: var(--texto);
  background: #273559;
  box-shadow: inset 0 1px #d1ebff26, 0 2px #080d20;
  font-size: 15px;
  font-weight: 700;
}
.modal-pedido-content .btn-cerrar-modal { flex: none; width: 44px; font-size: 18px; padding: 0; }
.modal-pedido-content .btn-cerrar-footer {
  min-width: 110px;
  color: #10162b;
  background: var(--oro);
  border-color: #ffdc66;
  box-shadow: inset 0 2px #ffef9d, 0 3px #c57124;
}
.modal-pedido-content button:hover { filter: brightness(1.15); }
.modal-pedido-content :focus-visible { outline: 3px solid #fff4a9; outline-offset: 3px; }

.cargando-pedidos, .sin-pedidos-cliente {
  display: grid;
  place-items: center;
  text-align: center;
  gap: 14px;
  padding: clamp(10px, 5vw, 28px) 0;
}
.sin-pedidos-cliente > i { color: var(--cian); font-size: 30px; }
.modal-pedido-body p { margin: 0; }
.acciones-sin-pedidos { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
.spinner {
  width: 36px;
  height: 36px;
  border: 4px solid var(--borde);
  border-radius: 50%;
  border-top-color: var(--cian);
}
@media (prefers-reduced-motion: no-preference) {
  .spinner { animation: spin .9s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
}

.pedidos-cliente-contenedor { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
.limpio { --tipo: var(--cian); }
.crudo { --tipo: var(--violeta); }
.pedido-seccion {
  background: var(--bg-profundo);
  border: 1px solid var(--borde);
  border-radius: 8px;
  box-shadow: 0 3px #080d20;
}
.pedido-seccion-header {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 6px 16px;
  padding: 8px 12px;
  border-radius: 7px 7px 0 0;
  border-left: 5px solid var(--tipo);
  border-bottom: 1px solid var(--borde);
  background: var(--panel-claro);
}
.pedido-seccion-header h3 { font-size: 18px; }
.pedido-totales { display: flex; flex-wrap: wrap; gap: 0 12px; font-weight: 800; }
.btn-crear-pedido i, .btn-editar-pedido i { color: var(--tipo); }
.item-pedido, .columna-item {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0;
  min-height: 50px;
  padding: 9px 14px;
  cursor: pointer;
}
.item-pedido + .item-pedido, .columna-item + .columna-item { border-top: 1px solid var(--borde); }
.item-pedido:hover, .columna-item:hover { background: #202b4c; }
.pedido-seccion input { margin: 0; flex: none; width: 22px; height: 22px; accent-color: var(--tipo); cursor: pointer; }
.pedido-seccion input:checked + span { text-decoration: line-through; color: var(--texto-suave); }
.item-texto, .columna-texto {
  display: flex;
  flex: 1;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  font-weight: 600;
}
.pedido-seccion strong { font-weight: 800; }
.item-texto strong { min-width: 70px; }
.tipo-producto, .columna-texto strong {
  margin-left: auto;
  font: 15px 'Share Tech Mono', monospace;
  padding: 3px 7px;
  color: #d8fdf4;
  background: #143742;
  border-radius: 4px;
}
.tipo-producto.no-sh20 { color: #bfeaff; background: #154a76; }
.columna-texto strong { color: #e7dcff; background: #342659; }

@media (max-width: 500px) {
  .modal-pedido-header, .modal-pedido-footer { padding: 10px 12px; }
  .btn-cerrar-footer, .btn-crear-pedido { width: 100%; }
  .acciones-sin-pedidos { width: 100%; }
  .pedido-seccion-header { grid-template-columns: 1fr auto; gap: 2px 6px; padding: 9px; }
  .btn-editar-pedido { grid-column: 2; grid-row: 1/3; }
  .pedido-totales { font-size: 15px; }
  .item-pedido, .columna-item { gap: 8px; padding: 10px; }
  .item-texto strong { min-width: auto; }
}
</style>
