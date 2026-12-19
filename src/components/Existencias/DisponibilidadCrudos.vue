<template>
  <section class="surtido">
    <header>
      <h3>Disponibilidad de crudos</h3>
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
          <button type="button" aria-haspopup="dialog"
            :aria-label="(fila.asociada ? 'Asociar otra a ' : 'Asociar ') + formatear(fila.columna)"
            @click="abrir(fila.columna)">{{ fila.asociada ? 'Asociar otra' : 'Asociar' }}</button>
        </div>
      </template>
      <dialog ref="modal" aria-labelledby="titulo-asociar" @cancel.prevent="cerrar">
        <form @submit.prevent="guardar()">
          <h3 id="titulo-asociar">Asociar {{ formatear(destino) }}</h3>
          <p v-if="aviso" role="alert">{{ aviso }}</p>
          <section v-if="vinculadas.length">
            <h4>Medidas asociadas</h4>
            <div v-for="item in vinculadas" :key="item.id" class="vinculo">
              <span><b>{{ item.nombre }}</b> · {{ item.proveedor }}<br>{{ kg(item.kilos) }}</span>
              <button type="button" :disabled="guardando || enCache"
                :aria-label="'Quitar ' + item.nombre + ' de ' + item.proveedor" @click="guardar(item.id)">Quitar</button>
            </div>
          </section>
          <p v-if="!inventario.length">No hay medidas con existencias disponibles.</p>
          <p v-else-if="!opciones.length">Ya asociaste todas las medidas disponibles.</p>
          <template v-else>
            <label>Proveedor
              <select v-model="proveedor" :disabled="guardando" @change="producto = ''" required>
                <option value="" disabled>Elige un proveedor</option>
                <option v-for="nombre in proveedores" :key="nombre" :value="nombre">{{ nombre }}</option>
              </select>
            </label>
            <label>Medida en existencias
              <select v-model="producto" :disabled="!proveedor || guardando" required>
                <option value="" disabled>Elige una medida</option>
                <option v-for="item in productos" :key="item.id" :value="item.id">
                  {{ item.nombre }} · {{ kg(item.kilos) }}{{ asociaciones[item.id] ? ' → ' + asociaciones[item.id] : '' }}
                </option>
              </select>
            </label>
            <p v-if="actual">Al guardar, esta medida pasará de {{ formatear(actual) }} a {{ formatear(destino) }} en todos los pedidos.</p>
            <p v-else-if="vinculadas.length">Los kilos de la nueva medida se sumarán a los de las anteriores en todos los pedidos.</p>
            <p v-else>La asociación se guarda para todos los pedidos.</p>
          </template>
          <p v-if="enCache">Espera la sincronización para guardar.</p>
          <footer>
            <button v-if="opciones.length" type="submit" :disabled="!puedeGuardar">{{ guardando ? 'Guardando…' : 'Guardar asociación' }}</button>
            <button type="button" :disabled="guardando" @click="cerrar">Cancelar</button>
          </footer>
        </form>
      </dialog>
    </template>
  </section>
</template>

<script>
import { collection, doc, onSnapshot, setDoc, deleteField } from 'firebase/firestore'
import { db } from '@/firebase'
import { inventarioCrudos, compararPedido, claveMedida } from '@/utils/disponibilidadCrudos'
import { formatearMedidaPedidoCrudo } from '@/utils/medidasPedidoCrudo'

const referencia = () => doc(db, 'configuracion', 'asociacionesPedidosCrudos')

export default {
  name: 'DisponibilidadCrudos',
  props: { columnas: Array, totales: Object },
  data() {
    return {
      registros: null, asociaciones: null,
      proveedor: '', producto: '', destino: '',
      inventarioLocal: true, configLocal: true, guardando: false,
      error: '', aviso: ''
    }
  },
  computed: {
    listo() { return !!(this.registros && this.asociaciones && !this.error) },
    enCache() { return this.inventarioLocal || this.configLocal },
    existencias() { return inventarioCrudos(this.registros || []) },
    inventario() { return this.existencias.filter(item => item.kilos > 0) },
    vinculadas() {
      if (!this.destino) return []
      const destino = claveMedida(this.destino)
      return this.existencias.filter(({ id }) => this.asociaciones[id] && claveMedida(this.asociaciones[id]) === destino)
    },
    opciones() {
      const usadas = new Set(this.vinculadas.map(item => item.id))
      return this.inventario.filter(item => !usadas.has(item.id))
    },
    proveedores() { return [...new Set(this.opciones.map(item => item.proveedor))] },
    productos() { return this.opciones.filter(item => item.proveedor === this.proveedor) },
    actual() { return this.asociaciones?.[this.producto] || '' },
    puedeGuardar() {
      return !this.guardando && !this.enCache && !!this.destino &&
        this.productos.some(item => item.id === this.producto)
    },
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
    abrir(columna) {
      this.aviso = ''
      this.destino = columna
      this.proveedor = ''
      this.producto = ''
      this.$nextTick(() => this.$refs.modal.showModal())
    },
    cerrar() {
      if (!this.guardando) this.$refs.modal.close()
    },
    async guardar(idQuitar = null) {
      if (this.guardando || this.enCache) return
      if (idQuitar ? !this.vinculadas.some(item => item.id === idQuitar) : !this.puedeGuardar) return
      const medidas = { [idQuitar || this.producto]: idQuitar ? deleteField() : this.destino }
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
dialog select {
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
.vinculo { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid #94a3b866; }
.vinculo span { flex: 1; overflow-wrap: anywhere; }
.vinculo button { flex: none; background: transparent; color: inherit; text-decoration: underline; }
footer { margin-top: 14px; }
button, select { padding: 10px; border-radius: 7px; font: inherit; max-width: 100%; box-sizing: border-box; }
button { background: #075985; color: white; border: 0; cursor: pointer; }
button:disabled { opacity: .6; }
@media (max-width: 640px) {
  .fila { display: grid; grid-template-columns: minmax(0, 1fr) auto; justify-items: start; }
  .fila button { grid-area: 1 / 2 / 3 / 3; min-height: 44px; }
}
.falta, .suficiente { display: inline-block; padding: 4px 8px; border-radius: 6px; }
.falta { color: #991b1b; background: #fee2e2; }
.suficiente { color: #166534; background: #dcfce7; }
@media print { .surtido, dialog { display: none !important; } }
</style>
