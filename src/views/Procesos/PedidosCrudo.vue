<template>
  <div class="pedidos-crudo-container">
    <h2>Pedido de Camarón Crudo</h2>
    
    <div class="fecha-container">
      <label for="fecha">Fecha:</label>
      <input 
        type="date" 
        id="fecha" 
        v-model="fecha" 
        required
        :max="fechaMaxima">
    </div>

    <div class="agregar-columna">
      <input 
        type="text" 
        v-model="nuevaColumna" 
        aria-label="Nombre de la nueva columna"
        placeholder="Nombre de columna"
        class="input-nueva-columna">
      <button @click="agregarColumna" class="btn-agregar-columna">
        Agregar Columna
      </button>
    </div>

    <p class="ayuda-hilos">Selecciona el nombre del cliente para asignar hilos por medida.</p>
    <div class="tabla-pedidos">
      <table>
        <thead>
          <tr>
            <th>Cliente</th>
            <th v-for="columna in columnas" :key="columna">
              {{ formatearMedidaPedidoCrudo(columna) }}
              <button
                v-if="!columnasBase.includes(columna)"
                type="button"
                :aria-label="'Eliminar columna ' + formatearMedidaPedidoCrudo(columna)"
                class="eliminar-columna"
                @click="eliminarColumna(columna)"
              >
                ×
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="cliente in clientes" :key="cliente" v-color-cliente="cliente">
            <th scope="row" class="rp-cliente" :class="'cliente-' + cliente.toLowerCase()"
                @contextmenu.prevent="abrirHilos(cliente)">
              <button type="button" class="nombre-cliente" aria-haspopup="dialog"
                      :title="'Asignar hilos de ' + cliente" @click="abrirHilos(cliente)">
                {{ cliente }}
              </button>
            </th>
            <td v-for="columna in columnas" :key="columna">
              <input 
                type="number" inputmode="decimal"
                v-model.number="pedidos[cliente][columna.toLowerCase()]" 
                class="numero-input"
                :aria-label="cliente + ', ' + formatearMedidaPedidoCrudo(columna)"
                @input="handleInputChange(cliente, columna, $event)">
              <small v-if="hilosActivos[cliente] && hilosActivos[cliente][columna.toLowerCase()]"
                     class="hilo-asignado">{{ hilosActivos[cliente][columna.toLowerCase()] }}</small>
            </td>
          </tr>
          <tr class="fila-totales fila-total-taras">
            <td><strong>Taras</strong></td>
            <td v-for="columna in columnas" :key="columna + '-total'">
              {{ totalesColumnas[columna.toLowerCase()].taras }}
            </td>
          </tr>
          <tr class="fila-totales fila-total-kilos">
            <td><strong>Kilos</strong></td>
            <td v-for="columna in columnas" :key="columna + '-kilos'">
              {{ totalesColumnas[columna.toLowerCase()].kilos }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <dialog v-if="edicionHilos" ref="dialogoHilos" class="dialogo-hilos" aria-labelledby="titulo-hilos"
            @close="edicionHilos = null" @click.self="$refs.dialogoHilos.close()">
      <form @submit.prevent="aplicarHilos">
        <h3 id="titulo-hilos">Hilos de {{ edicionHilos.cliente }}</h3>
        <template v-if="edicionHilos.medidas.length">
          <p class="ayuda-hilos">El color aparecerá en la nota PDF al guardar el pedido. Deja el campo vacío para quitarlo.</p>
          <div class="medidas-hilos">
            <label v-for="medida in edicionHilos.medidas" :key="medida.clave">
              <span>{{ formatearMedidaPedidoCrudo(medida.columna) }}
                <small>{{ medida.taras }} {{ medida.taras === 1 ? 'tara' : 'taras' }}</small>
              </span>
              <input v-model="medida.hilo" type="text" placeholder="Color del hilo" maxlength="50"
                     :aria-label="'Hilo de ' + formatearMedidaPedidoCrudo(medida.columna)">
            </label>
          </div>
        </template>
        <p v-else>Este cliente aún no tiene medidas pedidas.</p>
        <div class="acciones-hilos">
          <button type="button" class="btn-cancelar" @click="$refs.dialogoHilos.close()">
            {{ edicionHilos.medidas.length ? 'Cancelar' : 'Cerrar' }}
          </button>
          <button v-if="edicionHilos.medidas.length" type="submit" class="btn-guardar">Aplicar</button>
        </div>
      </form>
    </dialog>

    <div class="kilos-info">
      <h3>Total Kilos de Crudo: <span>{{ Math.floor(kilosCrudo) }} kg</span></h3>
      <h3>Total Taras de Crudo: <span>{{ Math.floor(tarasCrudo) }} T</span></h3>
    </div>

    <DisponibilidadCrudos :columnas="columnas" :totales="totalesColumnas" />

    <!-- <div class="desglose-medida">
      <h2>Desglose por Medida</h2>
      <table class="tabla-desglose">
        <thead>
          <tr>
            <th>Medida</th>
            <th>Cliente</th>
            <th>Barco</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="medida in columnas">
            <template v-if="clientesConPedidoPorMedida(medida).length > 0">
              <tr v-for="(cliente, index) in clientesConPedidoPorMedida(medida)" 
                  :key="medida + cliente"
                  class="fila-desglose">
                <td class="medida-cell" v-if="index === 0" :rowspan="clientesConPedidoPorMedida(medida).length">
                  {{ medida }}
                </td>
                <td :class="'cliente-' + cliente.toLowerCase()">{{ cliente }}</td>
                <td>
                  <input 
                    type="text" 
                    v-model="barcosPorPedido[cliente][medida.toLowerCase()]" 
                    class="input-barco"
                    placeholder="Nombre del barco">
                </td>
              </tr>
            </template>
          </template>
        </tbody>
      </table>
    </div> -->

    <div class="buttons-container">
      <button
        v-if="mostrarBotonRegresar"
        @click="regresarAImpresionLimpio"
        class="btn-regresar"
      >
        Regresar a Limpio
      </button>
      <button @click="guardarPedido" class="btn-guardar">Guardar Pedido</button>
      <button @click="imprimirPedido" class="btn-imprimir">Imprimir</button>
      <button @click="$router.push('/procesos/pedidos')" class="btn-cancelar">Cancelar</button>
    </div>
  </div>
</template>

<script>
import DisponibilidadCrudos from '@/components/Existencias/DisponibilidadCrudos.vue'
import { calcularTotalesPedidosCrudo } from '@/utils/pedidosCrudoTotales'
import { db } from '@/firebase'
import { formatearMedidaPedidoCrudo } from '@/utils/medidasPedidoCrudo'
import { collection, addDoc, Timestamp, doc, getDoc, updateDoc } from 'firebase/firestore'

export default {
  name: 'PedidosCrudo',
  components: { DisponibilidadCrudos },
  data() {
    return {
      fecha: new Date().toISOString().split('T')[0],
      clientes: ['8a', 'Catarro', 'Otilio', 'Ozuna', 'Veronica'],
      columnasBase: ['Med', 'Med-Esp', 'Med-gde', 'Gde', 'Extra', 'Jumbo', 'Cam s/c'],
      columnasAdicionales: [],
      nuevaColumna: '',
      pedidos: {},
      barcosPorPedido: {},
      hilosPorPedido: {},
      edicionHilos: null,
      isEditing: false,
      pedidoId: null
    }
  },
  computed: {
    fechaMinima() {
      const hoy = new Date()
      return hoy.toISOString().split('T')[0]
    },
    fechaMaxima() {
      const maxDate = new Date()
      maxDate.setMonth(maxDate.getMonth() + 3)
      return maxDate.toISOString().split('T')[0]
    },
    mostrarBotonRegresar() {
      return this.$route.query.origen === 'limpio'
    },
    columnas() {
      return [...this.columnasBase, ...this.columnasAdicionales]
    },
    hilosActivos() {
      // Conservar el color al corregir una cantidad, pero no guardar hilos sin pedido.
      const activos = {}
      for (const [cliente, hilos] of Object.entries(this.hilosPorPedido)) {
        const medidas = Object.entries(hilos).filter(([clave]) => this.pedidos[cliente]?.[clave] > 0)
        if (medidas.length) activos[cliente] = Object.fromEntries(medidas)
      }
      return activos
    },
    kilosCrudo() {
      return this.tarasCrudo * 19
    },
    totalesColumnas() {
      return calcularTotalesPedidosCrudo(this.pedidos, this.columnas)
    },
    tarasCrudo() {
      return Object.values(this.totalesColumnas).reduce((total, medida) => total + medida.taras, 0)
    }
  },
  methods: {
    async regresarAImpresionLimpio() {
      try {
        await this.guardarPedidoParaRegreso()
      } catch (error) {
        console.error('Error al guardar antes de regresar a limpio:', error)
        alert(`No se pudo guardar el pedido antes de regresar: ${error.message}`)
        return
      }

      const { limpioId, limpioFecha } = this.$route.query
      if (limpioId) {
        this.$router.push({
          path: '/procesos/pedidos/limpio',
          query: { edit: 'true', id: limpioId, fecha: limpioFecha || this.fecha, preview: 'true' }
        })
        return
      }

      if (window.history.length > 1) {
        this.$router.back()
      } else if (limpioFecha) {
        this.$router.push({
          path: '/procesos/pedidos/limpio',
          query: { fecha: limpioFecha }
        })
      } else {
        this.$router.push('/procesos/pedidos')
      }
    },
    formatearMedidaPedidoCrudo,
    normalizarNombreColumna(columna) {
      return columna.toLowerCase();
    },
    abrirHilos(cliente) {
      const medidas = this.columnas.map(columna => {
        const clave = this.normalizarNombreColumna(columna)
        return {
          columna, clave, taras: this.pedidos[cliente][clave],
          hilo: this.hilosPorPedido[cliente]?.[clave] || ''
        }
      }).filter(medida => medida.taras > 0)
      this.edicionHilos = { cliente, medidas }
      this.$nextTick(() => this.$refs.dialogoHilos.showModal())
    },
    aplicarHilos() {
      const { cliente, medidas } = this.edicionHilos
      const hilos = {}
      for (const { clave, hilo } of medidas) {
        if (hilo.trim()) hilos[clave] = hilo.trim()
      }
      this.$set(this.hilosPorPedido, cliente, hilos)
      this.$refs.dialogoHilos.close()
    },
    handleInputChange(cliente, columna, event) {
      const value = event.target.value;
      const columnaNormalizada = columna.toLowerCase();
      
      // Si el campo está vacío, establecer como string vacío en lugar de 0
      if (value === '' || value === null || value === undefined) {
        this.$set(this.pedidos[cliente], columnaNormalizada, '');
      }
    },
    agregarColumna() {
      if (!this.nuevaColumna.trim()) {
        alert('Por favor ingresa un nombre para la columna')
        return
      }

      const nombreColumna = this.nuevaColumna.trim()
      if (this.columnas.some(c => c.toLowerCase() === nombreColumna.toLowerCase())) {
        alert('Esta columna ya existe')
        return
      }

      // Agregar columna a las adicionales
      this.columnasAdicionales.push(nombreColumna)

      // Inicializar la propiedad en cada cliente usando $set para reactividad
      const nombreProp = this.normalizarNombreColumna(nombreColumna)
      this.clientes.forEach(cliente => {
        // Usar $set para asegurar reactividad en Vue 2, inicializar con string vacío
        this.$set(this.pedidos[cliente], nombreProp, '')
        // También inicializar en barcosPorPedido si es necesario
        this.$set(this.barcosPorPedido[cliente], nombreProp, '')
      })

      this.nuevaColumna = ''
    },
    eliminarColumna(columna) {
      const index = this.columnasAdicionales.indexOf(columna)
      if (index > -1) {
        this.columnasAdicionales.splice(index, 1)
        
        const nombreProp = this.normalizarNombreColumna(columna)
        this.clientes.forEach(cliente => {
          this.$delete(this.pedidos[cliente], nombreProp)
          if (this.hilosPorPedido[cliente]) this.$delete(this.hilosPorPedido[cliente], nombreProp)
        })
      }
    },
    clientesConPedidoPorMedida(medida) {
      return this.clientes.filter(cliente => {
        const cantidad = this.pedidos[cliente][medida.toLowerCase()]
        return cantidad && cantidad > 0
      })
    },
    tienePedidosIngresados() {
      for (const cliente in this.pedidos) {
        for (const columna in this.pedidos[cliente]) {
          const valor = this.pedidos[cliente][columna]
          if (valor && !isNaN(valor) && parseFloat(valor) > 0) {
            return true
          }
        }
      }
      return false
    },
    construirPedidosLimpios() {
      const pedidosLimpios = {}
      for (const cliente in this.pedidos) {
        pedidosLimpios[cliente] = {}
        for (const columna in this.pedidos[cliente]) {
          const valor = this.pedidos[cliente][columna]
          pedidosLimpios[cliente][columna] = (valor && !isNaN(valor)) ? parseFloat(valor) : 0
        }
      }
      return pedidosLimpios
    },
    construirPedidoData() {
      return {
        fecha: this.fecha,
        pedidos: this.construirPedidosLimpios(),
        barcosPorPedido: this.barcosPorPedido,
        hilosPorPedido: this.hilosActivos,
        columnas: this.columnas,
        columnasAdicionales: this.columnasAdicionales,
        tipo: 'crudo',
        kilos: Math.floor(this.kilosCrudo),
        taras: Math.floor(this.tarasCrudo),
        createdAt: Timestamp.now()
      }
    },
    async guardarPedidoParaRegreso() {
      const hayPedidos = this.tienePedidosIngresados()
      const puedeActualizarExistente = this.isEditing && this.pedidoId

      // Si es un pedido nuevo y no hay datos, evitamos crear un documento vacío.
      // Si ya existe, sí guardamos para persistir cambios (incluyendo limpiar cantidades).
      if (!hayPedidos && !puedeActualizarExistente) {
        return
      }

      const pedidoData = this.construirPedidoData()
      if (this.isEditing && this.pedidoId) {
        const pedidoRef = doc(db, 'pedidos', this.pedidoId)
        await updateDoc(pedidoRef, pedidoData)
      } else {
        const docRef = await addDoc(collection(db, 'pedidos'), pedidoData)
        this.isEditing = true
        this.pedidoId = docRef.id
      }
    },
    async guardarPedido() {
      try {
        if (!this.tienePedidosIngresados()) {
          alert('Por favor ingresa al menos un pedido antes de guardar');
          return;
        }

        const pedidoData = this.construirPedidoData()

        console.log('Guardando pedido:', pedidoData);
        
        if (this.isEditing && this.pedidoId) {
          // Actualizar pedido existente
          const pedidoRef = doc(db, 'pedidos', this.pedidoId)
          await updateDoc(pedidoRef, pedidoData)
          alert('Pedido actualizado exitosamente')
        } else {
          // Crear nuevo pedido
          await addDoc(collection(db, 'pedidos'), pedidoData)
          alert('Pedido guardado exitosamente')
        }
        
        this.$router.push('/procesos/pedidos')
      } catch (error) {
        console.error('Error al guardar el pedido:', error)
        alert(`Error al guardar el pedido: ${error.message}. Por favor intente nuevamente.`)
      }
    },
    async cargarPedido(id) {
      try {
        const pedidoRef = doc(db, 'pedidos', id)
        const pedidoDoc = await getDoc(pedidoRef)
        
        if (pedidoDoc.exists()) {
          const data = pedidoDoc.data()
          console.log('Cargando pedido:', data);
          
          this.fecha = data.fecha
          
          // Cargar columnas adicionales primero
          this.columnasAdicionales = data.columnasAdicionales || 
                                      data.columnas?.filter(col => !this.columnasBase.includes(col)) || 
                                      []
          
          // Incluir también clientes adicionales que ya vengan en el pedido.
          this.clientes = [...new Set([...this.clientes, ...Object.keys(data.pedidos || {})])]
          this.hilosPorPedido = data.hilosPorPedido || {}

               // Reinicializar pedidos con todas las columnas (base + adicionales)
               this.clientes.forEach(cliente => {
                 const pedidosCliente = {};

                 // Inicializar columnas base con string vacío
                 this.columnasBase.forEach(columna => {
                   const columnaNormalizada = this.normalizarNombreColumna(columna);
                   pedidosCliente[columnaNormalizada] = '';
                 });

                 // Inicializar columnas adicionales con string vacío
                 this.columnasAdicionales.forEach(columna => {
                   const columnaNormalizada = this.normalizarNombreColumna(columna);
                   pedidosCliente[columnaNormalizada] = '';
                 });

                 this.$set(this.pedidos, cliente, pedidosCliente);
               });

               // Cargar los valores guardados
               if (data.pedidos) {
                 for (const cliente in data.pedidos) {
                   if (this.pedidos[cliente]) {
                     for (const columna in data.pedidos[cliente]) {
                       const valor = data.pedidos[cliente][columna];
                       // Solo establecer si el valor es un número válido mayor a 0
                       this.$set(this.pedidos[cliente], columna, (valor && valor > 0) ? valor : '');
                     }
                   }
                 }
               }
          
          this.barcosPorPedido = { ...this.initializeBarcosPorPedido(), ...data.barcosPorPedido }
        } else {
          alert('El pedido no existe')
          this.$router.push('/procesos/pedidos')
        }
      } catch (error) {
        console.error('Error al cargar el pedido:', error)
        alert('Error al cargar el pedido')
        this.$router.push('/procesos/pedidos')
      }
    },
    initializeBarcosPorPedido() {
      const barcos = {}
      this.clientes.forEach(cliente => {
        barcos[cliente] = {}
      })
      return barcos
    },
    imprimirPedido() {
      // Filtrar clientes que tienen al menos un pedido (valor > 0)
      const pedidosConDatos = {};
      
      for (const cliente in this.pedidos) {
        let tieneValores = false;
        
        // Revisar si el cliente tiene al menos un valor mayor a 0
        for (const columna in this.pedidos[cliente]) {
          const valor = this.pedidos[cliente][columna];
          if (valor && !isNaN(valor) && parseFloat(valor) > 0) {
            tieneValores = true;
            break;
          }
        }
        
        // Solo incluir el cliente si tiene valores
        if (tieneValores) {
          pedidosConDatos[cliente] = this.pedidos[cliente];
        }
      }
      
      this.$router.push({
        name: 'PedidoCrudosImpresion',
        query: this.pedidoId ? { id: this.pedidoId } : {},
        params: {
          fecha: this.fecha,
          pedidos: pedidosConDatos,
          columnas: this.columnas,
          barcosPorPedido: this.barcosPorPedido
        }
      })
    }
  },
  created() {
    // Inicializar pedidos con todas las propiedades base usando string vacío
    this.clientes.forEach(cliente => {
      const pedidosCliente = {};
      this.columnasBase.forEach(columna => {
        const columnaNormalizada = this.normalizarNombreColumna(columna);
        pedidosCliente[columnaNormalizada] = ''; // String vacío en lugar de null
      });
      this.$set(this.pedidos, cliente, pedidosCliente);
    });

    // Inicializar barcosPorPedido
    this.clientes.forEach(cliente => {
      this.$set(this.barcosPorPedido, cliente, {});
    });

    // Verificar si estamos en modo edición
    const { edit, id, fecha } = this.$route.query;
    if (edit === 'true' && id) {
      this.isEditing = true;
      this.pedidoId = id;
      this.cargarPedido(id);
    } else if (fecha) {
      this.fecha = fecha;
    }
  }
}
</script>

<style scoped>
.pedidos-crudo-container {
  min-width: 0;
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
  font-size: 16px;
}

.fecha-container {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 20px;
}

.agregar-columna {
  display: flex;
  gap: 10px;
  margin-bottom: 20px;
}

.input-nueva-columna {
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 4px;
  flex: 1;
  max-width: 260px;
  font-size: 1rem;
}

.btn-agregar-columna {
  padding: 10px 16px;
  background-color: #2ecc71;
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.3s ease;
  font-size: 1rem;
}

.btn-agregar-columna:hover {
  background-color: #27ae60;
}

.eliminar-columna {
  display: inline-block;
  margin-left: 5px;
  background: transparent;
  border: 1px solid currentColor;
  border-radius: 4px;
  min-width: 32px;
  min-height: 32px;
  font-size: 1.2rem;
  color: var(--rp-rojo, #a91f27);
  cursor: pointer;
  font-weight: bold;
}

.eliminar-columna:hover {
  background: #391f36;
  color: white;
}

.tabla-pedidos {
  margin-top: 8px;
  max-width: 100%;
  min-width: 0;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.ayuda-hilos,
.medidas-hilos small {
  color: var(--rp-suave);
  font-size: .9rem;
  line-height: 1.4;
  margin: 0;
}

.nombre-cliente {
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.nombre-cliente:hover,
.nombre-cliente:focus-visible {
  text-decoration: underline;
}

.hilo-asignado {
  display: block;
  max-width: 7rem;
  margin: 4px auto 0;
  overflow-wrap: anywhere;
  font-weight: 600;
  font-size: .86rem;
}

.dialogo-hilos {
  width: min(400px, 94vw);
  box-sizing: border-box;
  padding: 0;
  border: 1px solid var(--rp-borde);
  border-radius: 12px;
  background: var(--rp-panel);
  color: var(--rp-texto);
  box-shadow: 0 16px 50px #0005;
}

.dialogo-hilos::backdrop { background: #05091a99; }
.dialogo-hilos form {
  padding: 18px;
  display: grid;
  gap: 14px;
  overflow-wrap: anywhere;
}

.dialogo-hilos h3 { margin: 0; font-size: 1.2rem; }
.medidas-hilos { max-height: 45vh; overflow-y: auto; }
.medidas-hilos label {
  display: grid;
  grid-template-columns: 2fr 3fr;
  align-items: center;
  gap: 10px;
  padding: 10px 6px;
  border-top: 1px solid var(--rp-borde);
  font-weight: 600;
}

.medidas-hilos small { display: block; font-weight: 400; }
.medidas-hilos input {
  min-width: 0;
  font-size: 1rem;
  padding: 10px;
  border: 1px solid var(--rp-linea);
  border-radius: 6px;
  color: var(--rp-texto);
  background: var(--rp-tinta);
}

.acciones-hilos { display: flex; justify-content: flex-end; gap: 10px; }
.acciones-hilos button { width: auto; margin: 0; padding: 10px 16px; font-size: 1rem; }

table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 20px;
}

th, td {
  border: 1px solid #ddd;
  padding: 12px;
  text-align: center;
  font-size: 1.05rem;
}

th {
  background-color: #f2f2f2;
  font-weight: bold;
}

input[type="number"] {
  width: 80px;
  padding: 8px;
  text-align: center;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1.1rem;
  font-weight: bold;
  color: black;
}

/* Eliminar flechas de incremento/decremento en Chrome, Safari, Edge, Opera */
input[type="number"]::-webkit-inner-spin-button,
input[type="number"]::-webkit-outer-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

/* Eliminar flechas de incremento/decremento en Firefox */
input[type="number"] {
  -moz-appearance: textfield;
}

.buttons-container {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 20px;
}

.btn-guardar,
.btn-cancelar,
.btn-regresar {
  padding: 12px 24px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1.1rem;
  transition: background-color 0.3s ease;
}

.btn-guardar {
  background-color: #3498db;
  color: white;
}

.btn-guardar:hover {
  background-color: #2980b9;
}

.btn-cancelar {
  background-color: #95a5a6;
  color: white;
}

.btn-cancelar:hover {
  background-color: #7f8c8d;
}

.btn-regresar {
  background: linear-gradient(135deg, #16a085 0%, #1abc9c 100%);
  color: #fff;
}

.btn-regresar:hover {
  background: linear-gradient(135deg, #138d75 0%, #17a589 100%);
}

.btn-imprimir {
  background-color: #9b59b6;
  color: white;
}

.btn-imprimir:hover {
  background-color: #8e44ad;
}

/* Identificar la fila también al desplazarse por las medidas en móvil. */
.tabla-pedidos tr > :first-child {
  position: sticky;
  left: 0;
  z-index: 1;
}

#app .tabla-pedidos tr .numero-input[type=number] {
  border-color: var(--cliente-color);
  background: color-mix(in srgb, var(--cliente-color) 9%, var(--rp-tinta));
}

#app .tabla-pedidos tr .numero-input[type=number]:focus {
  box-shadow: inset 0 -3px var(--cliente-color);
}

.kilos-info {
  margin: 20px 0;
  padding: 15px;
  background-color: #f8f9fa;
  border-radius: 8px;
  text-align: center;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.kilos-info h3 {
  color: #2c3e50;
  margin: 0;
  font-size: 1.3rem;
}

.kilos-info span {
  color: var(--rp-menta, #176350);
  font-weight: bold;
  font-size: 1.4rem;
}

.fila-totales {
  font-weight: bold;
}

.fila-total-taras {
  background-color: #dbeafe;
  color: #1e3a8a;
}

.fila-total-kilos {
  background-color: #fef3c7;
  color: #78350f;
}

.fila-totales td {
  padding: 4px 8px;
  height: auto;
  line-height: 1.2;
  font-size: 0.9rem;
  border: 2px solid #2c3e50 !important;
}

.desglose-medida {
  margin: 30px 0;
  padding: 20px;
  background-color: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.desglose-medida h2 {
  text-align: center;
  margin-bottom: 20px;
  color: #2c3e50;
  font-size: 1.4rem;
}

.tabla-desglose {
  width: 100%;
  border-collapse: collapse;
  margin-top: 15px;
}

.tabla-desglose th {
  background-color: #f8f9fa;
  padding: 12px;
  text-align: left;
  font-weight: bold;
  border: 1px solid #dee2e6;
}

.tabla-desglose td {
  padding: 12px;
  border: 1px solid #dee2e6;
  vertical-align: middle;
}

.medida-cell {
  font-weight: bold;
  background-color: #f8f9fa;
  text-align: center;
  font-size: 1.1rem;
}

.fila-desglose td {
  border-bottom: 1px solid #dee2e6;
}

.fila-desglose:last-child td {
  border-bottom: 1px solid #dee2e6;
}

.input-barco {
  width: 100%;
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 1rem;
  background-color: white;
}

.input-barco:focus {
  outline: none;
  border-color: #3498db;
  box-shadow: 0 0 0 2px rgba(52, 152, 219, 0.3);
}

/* Media queries para responsividad */
@media (max-width: 768px) {
  .pedidos-crudo-container {
    padding: 10px;
    width: 100%;
    box-sizing: border-box;
  }

  .input-nueva-columna {
    min-width: 0;
    box-sizing: border-box;
  }
  
  .agregar-columna {
    flex-direction: column;
  }
  
  .input-nueva-columna {
    max-width: 100%;
  }
  
  .buttons-container {
    flex-direction: column;
  }
  
  .btn-guardar,
  .btn-cancelar,
  .btn-imprimir,
  .btn-regresar {
    width: 100%;
    margin-bottom: 10px;
  }
  
  /* Mejoras para tablas responsivas */
  .tabla-pedidos {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }
  
  table {
    min-width: 600px; /* Asegura que la tabla tenga un ancho mínimo */
  }
  
  th, td {
    padding: 8px;
    font-size: 0.95rem;
  }
  
  .fila-totales td {
    padding: 3px 6px;
    font-size: 0.85rem;
  }

  input[type="number"] {
    width: 60px;
    padding: 6px;
    font-size: 0.95rem;
  }
  
  .desglose-medida {
    padding: 10px;
    margin: 15px 0;
  }
  
  .desglose-medida h2 {
    font-size: 1.2rem;
    margin-bottom: 10px;
  }
  
  .tabla-desglose {
    min-width: 500px;
  }
  
  .tabla-desglose th,
  .tabla-desglose td {
    padding: 8px;
    font-size: 0.95rem;
  }
  
  .input-barco {
    padding: 6px;
    font-size: 0.95rem;
  }
  
  .kilos-info {
    padding: 10px;
    margin: 15px 0;
  }
  
  .kilos-info h3 {
    font-size: 1.1rem;
  }
  
  .kilos-info span {
    font-size: 1.2rem;
  }
}
</style>
