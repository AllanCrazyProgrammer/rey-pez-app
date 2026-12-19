<template>
  <section class="surtido">
    <header>
      <h3>Disponibilidad de crudos</h3>
      <button v-if="!editando" type="button" :disabled="!listo" @click="abrir">Asociar medidas</button>
    </header>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-else-if="!listo">Consultando existencias…</p>
    <template v-else>
      <p v-if="enCache" role="status">Datos sin confirmar. Espera la sincronización para verificar el pedido.</p>
      <p v-else-if="!filas.length">Ingresa las taras para comprobar si alcanza.</p>
      <template v-else>
        <strong role="status" :class="{ falta: insuficiente }">{{ resumen }}</strong>
        <div v-for="fila in filas" :key="fila.columna" class="fila">
          <span><b>{{ formatear(fila.columna) }}</b> · Pedido {{ kg(fila.kilos) }}</span>
          <span v-if="!fila.asociada">Sin asociación</span>
          <template v-else>
            <span>Disponible {{ kg(fila.disponible) }}</span>
            <b :class="fila.saldo < 0 ? 'falta' : 'suficiente'">
              {{ fila.saldo < 0 ? 'Faltan ' + kg(-fila.saldo) : fila.saldo > 0 ? 'Sobran ' + kg(fila.saldo) : 'Alcanza justo' }}
            </b>
          </template>
        </div>
      </template>
      <form v-if="editando" @submit.prevent="guardar">
        <h4>Asociar medidas</h4>
        <p>Elige o escribe la medida del pedido para cada producto. Puedes usar medidas que aún no estén en la tabla. Deja el campo vacío para quitar la asociación.</p>
        <p>Los cambios se aplican a todos los pedidos al guardar.</p>
        <datalist id="medidas-pedido">
          <option v-for="nombre in opciones" :key="nombre" :value="nombre" />
        </datalist>
        <p v-if="aviso" role="alert">{{ aviso }}</p>
        <p v-if="!inventario.length">Sin productos de crudos registrados.</p>
        <div class="lista">
          <label v-for="item in inventario" :key="item.id" class="fila">
            <span><b>{{ item.nombre }}</b> · {{ kg(item.kilos) }}<br>{{ item.proveedor }}</span>
            <input v-model="cambios[item.id]" list="medidas-pedido" :disabled="guardando"
              :placeholder="asociaciones[item.id] || 'Medida del pedido'" maxlength="100">
          </label>
        </div>
        <footer>
          <button type="submit" :disabled="guardando || enCache">{{ guardando ? 'Guardando…' : 'Guardar asociaciones' }}</button>
          <button type="button" :disabled="guardando" @click="editando = false">Cancelar</button>
        </footer>
      </form>
    </template>
  </section>
</template>

<script>
import { collection, doc, getDocs, onSnapshot, setDoc, deleteField } from 'firebase/firestore'
import { db } from '@/firebase'
import { inventarioCrudos, compararPedido } from '@/utils/disponibilidadCrudos'
import { formatearMedidaPedidoCrudo } from '@/utils/medidasPedidoCrudo'

const referencia = () => doc(db, 'configuracion', 'asociacionesPedidosCrudos')

export default {
  name: 'DisponibilidadCrudos',
  props: { columnas: Array, totales: Object },
  data() {
    return {
      registros: null, asociaciones: null, catalogo: [], cambios: {},
      inventarioLocal: true, configLocal: true, editando: false, guardando: false,
      error: '', aviso: ''
    }
  },
  computed: {
    listo() { return !!(this.registros && this.asociaciones && !this.error) },
    enCache() { return this.inventarioLocal || this.configLocal },
    inventario() { return inventarioCrudos(this.registros || [], this.catalogo) },
    opciones() { return [...new Set([...this.columnas, ...Object.values(this.asociaciones)])] },
    filas() { return compararPedido(this.columnas, this.totales, this.inventario, this.asociaciones) },
    insuficiente() { return this.filas.some(f => f.asociada && f.saldo < 0) },
    resumen() {
      if (this.insuficiente) return 'No alcanza para surtir el pedido'
      if (this.filas.some(f => !f.asociada)) return 'Faltan medidas por asociar'
      return 'Alcanza para surtir todo el pedido'
    }
  },
  created() {
    const opciones = { includeMetadataChanges: true }
    const fallo = () => { this.error = 'No se pudieron consultar las existencias o asociaciones. Vuelve a abrir el pedido para reintentar.' }
    this.cancelarInventario = onSnapshot(collection(db, 'existenciasCrudos'), opciones, snap => {
      this.inventarioLocal = snap.metadata.fromCache
      this.registros = Object.freeze(snap.docs.map(d => d.data()))
    }, fallo)
    this.cancelarConfig = onSnapshot(referencia(), opciones, snap => {
      this.configLocal = snap.metadata.fromCache
      this.asociaciones = snap.data()?.medidas || {}
    }, fallo)
  },
  beforeDestroy() {
    this.cancelarInventario()
    this.cancelarConfig()
  },
  methods: {
    formatear: formatearMedidaPedidoCrudo,
    kg(valor) { return valor.toLocaleString('es-MX', { maximumFractionDigits: 6 }) + ' kg' },
    async abrir() {
      this.aviso = ''
      this.editando = true
      this.cambios = { ...this.asociaciones }
      this.originales = this.asociaciones
      try {
        const [proveedores, medidas] = await Promise.all(['proveedoresCrudos', 'medidasCrudos']
          .map(nombre => getDocs(collection(db, nombre))))
        const nombres = new Map(proveedores.docs.map(d => [d.id, d.data().nombre]))
        this.catalogo = medidas.docs.map(d => ({
          proveedor: nombres.get(d.data().proveedorId), nombre: d.data().nombre
        }))
      } catch {
        this.aviso = 'No se pudo consultar el catálogo. Se muestran los productos con movimientos.'
      }
    },
    async guardar() {
      const medidas = {}
      for (const [id, valor] of Object.entries(this.cambios)) {
        const nombre = valor.trim()
        if (nombre !== (this.originales[id] || '')) medidas[id] = nombre || deleteField()
      }
      this.guardando = true
      try {
        if (Object.keys(medidas).length) await setDoc(referencia(), { medidas }, { merge: true })
        this.editando = false
      } catch {
        this.aviso = 'No se pudieron guardar las asociaciones. Intenta de nuevo.'
      } finally {
        this.guardando = false
      }
    }
  }
}
</script>

<style scoped>
.surtido { margin: 18px 0; padding: 16px; border: 1px solid #94a3b8; border-radius: 12px; }
header, footer, .fila { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
header, .fila { justify-content: space-between; }
header { margin-bottom: 12px; }
h3 { margin: 0; font-size: 1.1rem; }
.fila { margin-top: 8px; border-top: 1px solid #94a3b866; padding: 10px 0; overflow-wrap: anywhere; }
.lista { max-height: 48vh; overflow: auto; }
footer { margin-top: 14px; }
button, input { padding: 10px; border-radius: 7px; font: inherit; max-width: 100%; box-sizing: border-box; }
button { background: #075985; color: white; border: 0; cursor: pointer; }
button:disabled { opacity: .6; }
input { border: 1px solid #94a3b8; }
.falta, .suficiente { display: inline-block; padding: 4px 8px; border-radius: 6px; }
.falta { color: #991b1b; background: #fee2e2; }
.suficiente { color: #166534; background: #dcfce7; }
@media print { .surtido { display: none !important; } }
</style>
