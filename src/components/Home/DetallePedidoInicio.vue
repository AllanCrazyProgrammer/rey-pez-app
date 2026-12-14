<template>
  <dialog ref="ventana" aria-labelledby="titulo-desglose" @close="$emit('cerrar')" @click.self="$refs.ventana.close()">
    <div>
      <header>
        <div>
          <small>Pedidos de hoy · {{ seleccion.tipo === 'limpio' ? 'Limpios' : 'Crudos' }}</small>
          <h2 id="titulo-desglose">{{ seleccion.nombre || 'Desglose por medida' }}</h2>
        </div>
        <button type="button" aria-label="Cerrar desglose" autofocus @click="$refs.ventana.close()">
          <i class="fas fa-xmark" aria-hidden="true"></i>
        </button>
      </header>
      <div class="contenido">
        <p v-if="!pedido">Pedido no disponible.</p>
        <p v-else-if="!grupos.length">Ya no hay cantidades para esta selección.</p>
        <section v-for="grupo in grupos" :key="grupo.nombre">
          <h3>
            <span>{{ seleccion.nombre ? 'Total' : grupo.nombre }}</span>
            <strong>{{ numero(grupo.kilos) }} kg · {{ numero(grupo.taras) }} taras</strong>
          </h3>
          <table :aria-label="'Desglose de ' + grupo.nombre">
            <thead>
              <tr><th scope="col">{{ porCliente ? 'Medida' : 'Cliente' }}</th>
                <th scope="col">Kilos</th><th scope="col">Taras</th></tr>
            </thead>
            <tbody>
              <tr v-for="(linea, i) in grupo.lineas" :key="i">
                <th scope="row">
                  <template v-if="porCliente">{{ linea.medida }}</template>
                  <span v-else v-color-cliente="linea.cliente" class="cliente">{{ linea.cliente }}</span>
                  <small v-if="linea.unidad">Pedido · {{ numero(linea.pedido) }} {{ linea.unidad }}
                    <template v-if="linea.detalle"> · {{ linea.detalle }}</template>
                  </small>
                </th>
                <td>{{ numero(linea.kilos) }}</td><td>{{ numero(linea.taras) }}</td>
              </tr>
            </tbody>
          </table>
        </section>
        <small v-if="porCliente && seleccion.tipo === 'limpio' && grupos.length">
          El total se redondea por cliente en cada pedido.
        </small>
      </div>
    </div>
  </dialog>
</template>

<script>
import { desglosePedido } from '@/utils/inicio';
import { formatearNumeroMx } from '@/utils/formatters';

export default {
  name: 'DetallePedidoInicio',
  props: { pedido: Object, seleccion: { type: Object, required: true } },
  computed: {
    porCliente() { return this.seleccion.vista === 'clientes'; },
    grupos() {
      return this.pedido ? desglosePedido(this.pedido, this.seleccion.vista, this.seleccion.nombre) : [];
    }
  },
  mounted() { this.$refs.ventana.showModal(); },
  methods: { numero: formatearNumeroMx }
};
</script>

<style scoped>
dialog {
  width: min(94vw, 560px); max-width: none; max-height: 86vh; margin: auto; padding: 0;
  overscroll-behavior: contain; color: var(--rp-texto); background: var(--rp-panel);
  border: 1px solid var(--rp-linea); border-radius: 14px; text-align: left;
}
dialog::backdrop { background: #030719d9; }
header, h3 { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
header { padding: 16px; background: var(--rp-alto); position: sticky; top: 0; border-bottom: 1px solid var(--rp-borde); }
small { display: block; color: var(--rp-suave); font-size: .8rem; font-weight: 500; }
h2 { font-size: 1.3rem; color: var(--rp-oro); margin: 3px 0 0; font-weight: 800; overflow-wrap: anywhere; }
button {
  flex: none; width: 44px; height: 44px; border-radius: 8px; font-size: 1.2rem;
  background: var(--rp-control); color: white; border: 1px solid var(--rp-linea);
}
.contenido { padding: 14px; }
section + section { margin-top: 18px; }
h3 {
  font: 700 .97rem/1.4 var(--rp-fuente); color: var(--rp-menta); flex-wrap: wrap;
  background: var(--rp-tinta); border-radius: 6px; padding: 10px; margin: 0; overflow-wrap: anywhere;
}
table { width: 100%; font-size: .93rem; }
th, td { padding: 10px 6px; text-align: right; vertical-align: top; }
th:first-child { text-align: left; overflow-wrap: anywhere; }
thead th { color: var(--rp-suave); font-size: .8rem; }
tbody tr { border-top: 1px solid var(--rp-borde); }
.cliente { border-left: 4px solid var(--cliente-color); padding-left: 7px; }
th small { margin-top: 4px; }
</style>
