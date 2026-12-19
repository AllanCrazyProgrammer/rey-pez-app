<template>
  <section class="surtido">
    <header>
      <h3>Disponibilidad de crudos</h3>
      <button type="button" :disabled="!listo" @click="abrir">Asociar medidas</button>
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
      <dialog ref="modal" aria-labelledby="titulo-asociar" @cancel.prevent="cerrar">
        <form @submit.prevent="guardar(false)">
          <h3 id="titulo-asociar">Asociar medidas</h3>
          <p v-if="aviso" role="alert">{{ aviso }}</p>
          <p v-if="cargando && !inventario.length">Cargando medidas…</p>
          <p v-else-if="!inventario.length">Sin productos de crudos registrados.</p>
          <template v-else>
            <label>Proveedor
              <select v-model="proveedor" :disabled="guardando" @change="seleccionar('')" required>
                <option value="" disabled>Elige un proveedor</option>
                <option v-for="nombre in proveedores" :key="nombre" :value="nombre">{{ nombre }}</option>
              </select>
            </label>
            <label>Medida en existencias
              <select v-model="producto" :disabled="!proveedor || guardando" @change="seleccionar(producto)" required>
                <option value="" disabled>Elige una medida</option>
                <option v-for="item in productos" :key="item.id" :value="item.id">
                  {{ item.nombre }} · {{ kg(item.kilos) }}{{ asociaciones[item.id] ? ' → ' + asociaciones[item.id] : '' }}
                </option>
              </select>
            </label>
            <template v-if="producto">
              <label>Medida del pedido
                <select v-model="destino" :disabled="guardando">
                  <option value="" disabled>Elige una medida</option>
                  <option v-for="nombre in opciones" :key="nombre" :value="nombre">{{ formatear(nombre) }}</option>
                  <option :value="null">Otra medida…</option>
                </select>
              </label>
              <label v-if="destino === null">Nueva medida del pedido
                <input v-model.trim="personalizada" :disabled="guardando" maxlength="100" required placeholder="Ej. Especial">
              </label>
              <p>La asociación se guarda para todos los pedidos.</p>
            </template>
          </template>
          <p v-if="enCache">Espera la sincronización para guardar.</p>
          <footer>
            <button type="submit" :disabled="!puedeGuardar">{{ guardando ? 'Guardando…' : 'Guardar asociación' }}</button>
            <button type="button" :disabled="guardando" @click="cerrar">Cancelar</button>
            <button v-if="producto && asociaciones[producto]" class="quitar" type="button"
              :disabled="guardando || enCache" @click="guardar(true)">Quitar asociación</button>
          </footer>
        </form>
      </dialog>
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
      registros: null, asociaciones: null, catalogo: [], cargando: false,
      proveedor: '', producto: '', destino: '', personalizada: '',
      inventarioLocal: true, configLocal: true, guardando: false,
      error: '', aviso: ''
    }
  },
  computed: {
    listo() { return !!(this.registros && this.asociaciones && !this.error) },
    enCache() { return this.inventarioLocal || this.configLocal },
    inventario() { return inventarioCrudos(this.registros || [], this.catalogo) },
    proveedores() { return [...new Set(this.inventario.map(item => item.proveedor))] },
    productos() { return this.inventario.filter(item => item.proveedor === this.proveedor) },
    nombreDestino() { return this.destino === null ? this.personalizada.trim() : this.destino },
    puedeGuardar() {
      return !this.guardando && !this.enCache && !!this.nombreDestino &&
        this.productos.some(item => item.id === this.producto)
    },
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
      this.proveedor = ''
      this.seleccionar('')
      this.$refs.modal.showModal()
      if (this.cargando) return
      this.cargando = true
      try {
        const [proveedores, medidas] = await Promise.all(['proveedoresCrudos', 'medidasCrudos']
          .map(nombre => getDocs(collection(db, nombre))))
        const nombres = new Map(proveedores.docs.map(d => [d.id, d.data().nombre]))
        this.catalogo = medidas.docs.map(d => ({
          proveedor: nombres.get(d.data().proveedorId), nombre: d.data().nombre
        }))
      } catch {
        this.aviso = 'No se pudo consultar el catálogo. Se muestran los productos con movimientos.'
      } finally {
        this.cargando = false
      }
    },
    cerrar() {
      if (!this.guardando) this.$refs.modal.close()
    },
    seleccionar(id) {
      this.producto = id
      this.destino = this.asociaciones[id] || ''
      this.personalizada = ''
    },
    async guardar(quitar) {
      if (this.guardando || this.enCache || !this.producto || (!quitar && !this.puedeGuardar)) return
      const medidas = { [this.producto]: quitar ? deleteField() : this.nombreDestino }
      this.guardando = true
      try {
        await setDoc(referencia(), { medidas }, { merge: true })
        this.$refs.modal?.close()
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
dialog {
  width: min(420px, 92vw);
  max-height: 88vh;
  margin: auto;
  padding: 20px;
  box-sizing: border-box;
  border: 1px solid var(--rp-borde, #94a3b8);
  border-radius: 16px;
  background: var(--rp-panel, white);
  color: var(--rp-texto, #172033);
  text-align: left;
  overscroll-behavior: contain;
}
dialog::backdrop { background: #020617aa; }
dialog label { display: block; margin-top: 16px; font-weight: 600; }
dialog select, dialog input {
  display: block;
  width: 100%;
  margin-top: 6px;
  min-height: 44px;
  color: inherit;
  background: var(--rp-control, white);
  border: 1px solid var(--rp-linea, #94a3b8);
  font-weight: normal;
}
dialog p { font-size: .9rem; }
dialog button { min-height: 44px; flex: 1 0 auto; }
dialog .quitar { flex-basis: 100%; background: transparent; color: inherit; text-decoration: underline; }
footer { margin-top: 14px; }
button, input, select { padding: 10px; border-radius: 7px; font: inherit; max-width: 100%; box-sizing: border-box; }
button { background: #075985; color: white; border: 0; cursor: pointer; }
button:disabled { opacity: .6; }
input { border: 1px solid #94a3b8; }
.falta, .suficiente { display: inline-block; padding: 4px 8px; border-radius: 6px; }
.falta { color: #991b1b; background: #fee2e2; }
.suficiente { color: #166534; background: #dcfce7; }
@media print { .surtido, dialog { display: none !important; } }
</style>
