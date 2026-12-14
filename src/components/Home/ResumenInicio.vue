<template>
  <div class="resumen-inicio">
    <div v-if="conError || locales.length" class="aviso" role="status">
      <span v-if="conError">No se pudieron consultar todos los datos.</span>
      <span v-if="locales.length">Datos locales, pueden estar incompletos · {{ locales.join(', ') }}</span>
      <button v-if="conError" type="button" class="rp-boton" @click="conectar">Reintentar</button>
    </div>

    <section class="panel proveedores">
      <h2>
        <router-link to="/cuentas-allan?seccion=proveedores">
          <i class="fas fa-truck" aria-hidden="true"></i> Proveedores de Allan
          <i class="fas fa-angle-right" aria-hidden="true"></i>
        </router-link>
      </h2>
      <template v-if="proveedores">
        <div class="cifra">{{ dinero(proveedores.total) }} <small>por pagar</small></div>
        <ul v-if="proveedores.filas.length" class="filas">
          <li v-for="fila in filasVisibles(proveedores.filas, 'proveedores')" :key="fila.nombre">
            <span>{{ fila.nombre }}</span><strong>{{ dinero(fila.deuda) }}</strong>
          </li>
        </ul>
        <p v-else>Compras liquidadas</p>
        <button v-if="proveedores.filas.length > limite" class="ver-mas" type="button"
          :aria-expanded="String(abierto.proveedores)" @click="abierto.proveedores = !abierto.proveedores">
          {{ abierto.proveedores ? 'Ver menos' : 'Ver los ' + proveedores.filas.length + ' proveedores' }}
        </button>
      </template>
      <p v-else>{{ estado('proveedores') }}</p>
    </section>

    <section class="panel saldos">
      <h2><i class="fas fa-wallet" aria-hidden="true"></i> Saldo acumulado</h2>
      <router-link v-for="cliente in $options.clientes" :key="cliente.id" v-color-cliente="cliente.id"
        :to="cliente.ruta" class="cuenta">
        <span>{{ cliente.nombre }}</span>
        <strong v-if="datos[cliente.id].valor">{{ dinero(datos[cliente.id].valor.saldo) }}</strong>
        <small v-else>{{ estado(cliente.id) }}</small>
        <i class="fas fa-angle-right" aria-hidden="true"></i>
      </router-link>
    </section>

    <section class="panel abonos">
      <h2><i class="fas fa-hand-holding-dollar" aria-hidden="true"></i> Abonos de hoy</h2>
      <template v-if="abonos">
        <div class="cifra">{{ dinero(abonos.total) }} <small>recibidos</small></div>
        <ul v-if="abonos.filas.length" class="filas">
          <li v-for="(abono, i) in filasVisibles(abonos.filas, 'abonos')" :key="i">
            <span v-color-cliente="abono.cliente" class="nombre-cliente">{{ abono.cliente }}</span>
            <span class="detalle">{{ abono.detalle }}</span>
            <strong>{{ dinero(abono.monto) }}</strong>
          </li>
        </ul>
        <p v-else>Sin abonos de Ozuna ni Lorena</p>
        <button v-if="abonos.filas.length > limite" class="ver-mas" type="button"
          :aria-expanded="String(abierto.abonos)" @click="abierto.abonos = !abierto.abonos">
          {{ abierto.abonos ? 'Ver menos' : 'Ver los ' + abonos.filas.length + ' abonos' }}
        </button>
      </template>
      <p v-else>{{ estado(datos.ozuna.valor ? 'lorena' : 'ozuna') }}</p>
    </section>

    <section class="panel pedidos">
      <div class="encabezado">
        <h2>
          <router-link to="/procesos/pedidos">
            <i class="fas fa-clipboard-list" aria-hidden="true"></i> Pedidos de hoy
            <i class="fas fa-angle-right" aria-hidden="true"></i>
          </router-link>
        </h2>
        <div class="selector" role="group" aria-label="Desglose de los pedidos">
          <button v-for="(texto, clave) in $options.vistas" :key="clave" type="button"
            :aria-pressed="String(vista === clave)" @click="vista = clave">{{ texto }}</button>
        </div>
      </div>
      <div v-if="datos.pedidos.valor" class="tipos">
        <div v-for="pedido in datos.pedidos.valor" :key="pedido.tipo" :class="pedido.tipo">
          <h3>
            {{ pedido.tipo === 'limpio' ? 'Limpios' : 'Crudos' }}
            <span v-if="pedido.clientes.length">{{ numero(pedido.kilos) }} kg <b>·</b> {{ numero(pedido.taras) }} taras</span>
          </h3>
          <table v-if="pedido.clientes.length" :aria-label="'Pedido ' + pedido.tipo + ' ' + $options.vistas[vista]">
            <thead>
              <tr><th scope="col">{{ vista === 'clientes' ? 'Cliente' : 'Medida' }}</th>
                <th scope="col">Kilos</th><th scope="col">Taras</th></tr>
            </thead>
            <tbody>
              <tr v-for="fila in pedido[vista]" :key="fila.nombre" class="seleccionable"
                @click="verDetalle(pedido.tipo, vista, fila.nombre)">
                <th scope="row">
                  <button type="button" aria-haspopup="dialog" :aria-label="'Desglose de ' + fila.nombre + ' · ' + pedido.tipo">
                    <span v-if="vista === 'clientes'" v-color-cliente="fila.nombre" class="nombre-cliente">{{ fila.nombre }}</span>
                    <template v-else>{{ fila.nombre }}</template>
                    <i class="fas fa-angle-right" aria-hidden="true"></i>
                  </button>
                </th>
                <td>{{ numero(fila.kilos) }}</td><td>{{ numero(fila.taras) }}</td>
              </tr>
            </tbody>
          </table>
          <p v-else>Sin pedido para hoy</p>
          <button v-if="pedido.medidas.length" type="button" class="por-medida" aria-haspopup="dialog"
            :aria-label="'Desglose por medida · ' + pedido.tipo" @click="verDetalle(pedido.tipo, 'medidas')">
            <i class="fas fa-list" aria-hidden="true"></i> Desglose por medida
          </button>
          <small v-if="vista === 'medidas' && pedido.tipo === 'limpio' && hayFracciones" class="nota">
            El total de limpios se redondea por cliente. Las medidas conservan decimales.
          </small>
        </div>
      </div>
      <p v-else>{{ estado('pedidos') }}</p>
    </section>

    <DetallePedidoInicio v-if="seleccion" :pedido="pedidoSeleccionado" :seleccion="seleccion" @cerrar="seleccion = null" />

    <section class="panel despique">
      <h2>
        <router-link :to="'/pesadas/' + hoy">
          <i class="fas fa-scale-balanced" aria-hidden="true"></i> Despique de hoy
          <i class="fas fa-angle-right" aria-hidden="true"></i>
        </router-link>
      </h2>
      <template v-if="despique">
        <div class="cifra" aria-live="polite">{{ numero(despique.kilos) }} kg <small>despicados</small></div>
        <ul v-if="despique.medidas.length" class="filas" aria-label="Kilos despicados por medida">
          <li v-for="fila in filasVisibles(despique.medidas, 'despique')" :key="fila.medida">
            <span>{{ fila.medida }}</span><strong>{{ numero(fila.kilos) }} kg</strong>
          </li>
        </ul>
        <p v-else>Aún no hay pesadas individuales</p>
        <button v-if="despique.medidas.length > limite" class="ver-mas" type="button"
          :aria-expanded="String(abierto.despique)" @click="abierto.despique = !abierto.despique">
          {{ abierto.despique ? 'Ver menos' : 'Ver las ' + despique.medidas.length + ' medidas' }}
        </button>
      </template>
      <p v-else>{{ estado('despique') }}</p>
    </section>
  </div>
</template>

<script>
import DetallePedidoInicio from './DetallePedidoInicio.vue';
import { observarInicio } from '@/services/inicio';
import { formatearMoneda, formatearNumeroMx } from '@/utils/formatters';
import { sumarMontos } from '@/utils/dinero';

const secciones = {
  proveedores: 'proveedores', ozuna: 'Ozuna', lorena: 'Lorena', pedidos: 'pedidos', despique: 'despique'
};
const iniciales = () => Object.fromEntries(Object.keys(secciones).map(k => [k, {}]));

export default {
  name: 'ResumenInicio',
  components: { DetallePedidoInicio },
  props: { hoy: { type: String, required: true } },
  clientes: [
    { id: 'ozuna', nombre: 'Ozuna', ruta: '/cuentas-ozuna' },
    { id: 'lorena', nombre: 'Lorena', ruta: '/cuentas-veronica' }
  ],
  vistas: { clientes: 'Por cliente', medidas: 'Por medida' },
  data: () => ({
    datos: iniciales(), seleccion: null, vista: 'clientes', limite: 4,
    abierto: { proveedores: false, abonos: false, despique: false }
  }),
  computed: {
    pedidoSeleccionado() {
      return this.datos.pedidos.valor?.find(p => p.tipo === this.seleccion.tipo);
    },
    proveedores() { return this.datos.proveedores.valor; },
    despique() { return this.datos.despique.valor; },
    abonos() {
      const { ozuna, lorena } = this.datos;
      if (!ozuna.valor || !lorena.valor) return null;
      const filas = [...ozuna.valor.abonos, ...lorena.valor.abonos];
      return { filas, total: sumarMontos(filas.map(f => f.monto)) };
    },
    hayFracciones() {
      const limpio = this.datos.pedidos.valor?.find(p => p.tipo === 'limpio');
      return limpio?.medidas.some(m => !Number.isInteger(m.taras) || !Number.isInteger(m.kilos));
    },
    conError() { return Object.values(this.datos).some(d => d.error); },
    locales() { return Object.keys(secciones).filter(k => this.datos[k].local).map(k => secciones[k]); }
  },
  mounted() { this.conectar(); },
  beforeDestroy() { this.desconectar(); },
  methods: {
    verDetalle(tipo, vista, nombre = '') {
      this.seleccion = { tipo, vista, nombre };
    },
    dinero: formatearMoneda,
    numero: formatearNumeroMx,
    filasVisibles(filas, clave) {
      return this.abierto[clave] ? filas : filas.slice(0, this.limite);
    },
    estado(clave) {
      const dato = this.datos[clave];
      if (dato.error) return 'No disponible';
      return dato.local ? 'Esperando datos…' : 'Cargando…';
    },
    conectar() {
      this.desconectar?.();
      this.datos = iniciales();
      this.desconectar = observarInicio(this.hoy, (clave, estado) => { this.datos[clave] = estado; });
    }
  }
};
</script>

<style scoped>
.resumen-inicio {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: start;
  gap: 16px;
  margin-top: 18px;
  text-align: left;
}
.aviso {
  grid-column: 1 / -1;
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  font-size: .9rem; color: var(--rp-oro);
}
.panel {
  min-width: 0;
  padding: 17px 19px 13px;
  border: 1px solid var(--rp-borde);
  border-radius: 12px;
  background: linear-gradient(150deg, #1c274a, var(--rp-panel) 70%);
  box-shadow: var(--rp-sombra);
}
.proveedores, .saldos, .abonos { align-self: stretch; }
.proveedores { --tono: var(--rp-oro); }
.saldos { --tono: #bea4ff; }
.abonos { --tono: var(--rp-menta); }
.despique { --tono: #82d4ff; }
.pedidos { --tono: var(--rp-oro); grid-column: span 2; }
h2, h2 a, .cuenta, .filas li, .encabezado, h3 {
  display: flex; align-items: center; gap: 10px;
}
h2 { margin: 0; font-size: 1.02rem; font-weight: 750; min-height: 30px; }
h2 a { width: 100%; min-height: 34px; }
a { color: inherit; text-decoration: none; }
a:hover { color: var(--tono); }
h2 i:first-child { color: var(--tono); font-size: 1.08rem; }
.fa-angle-right { font-size: .9rem; color: var(--rp-suave); margin-left: auto; }
.cifra {
  display: flex; flex-wrap: wrap; gap: 2px 8px; align-items: baseline;
  margin: 6px 0 10px; font-size: clamp(1.45rem, 2.2vw, 2rem);
  font-weight: 800; line-height: 1.25; letter-spacing: -.03em;
  color: var(--tono); overflow-wrap: anywhere;
}
.cifra small, .nota, .detalle, p, .cuenta small {
  font: 500 .82rem/1.4 var(--rp-fuente); color: var(--rp-suave); letter-spacing: normal;
}
p { margin: 12px 0 6px; }
.filas { list-style: none; padding: 0; margin: 0; }
.filas li { justify-content: space-between; border-top: 1px solid #344267; min-height: 38px; padding: 6px 0; font-size: .91rem; }
.filas span { overflow-wrap: anywhere; }
.detalle { flex: 1; }
.ver-mas {
  width: 100%; min-height: 42px; padding: 8px; background: transparent; border: 0;
  border-top: 1px solid #344267; color: var(--tono); font-size: .85rem; font-weight: 700;
}
.ver-mas:hover { background: var(--rp-control); }
.cuenta { padding: 14px 0; font-weight: 650; flex-wrap: wrap; gap: 4px 10px; }
.cuenta + .cuenta { border-top: 1px solid #344267; }
.cuenta strong, .cuenta small { margin-left: auto; }
.cuenta strong { font-size: clamp(1.08rem, 1.4vw, 1.32rem); letter-spacing: -.02em; }
.cuenta i { margin-left: 0; }
.cuenta span, .nombre-cliente { display: inline-flex; align-items: center; gap: 8px; }
.cuenta span::before, .nombre-cliente::before {
  content: ''; width: 9px; height: 9px; border-radius: 3px;
  background: var(--cliente-color); flex: none;
}
.encabezado { flex-wrap: wrap; justify-content: space-between; margin-bottom: 12px; }
.selector { display: flex; padding: 3px; background: var(--rp-tinta); border-radius: 8px; }
.selector button {
  border: 0; border-radius: 6px; min-height: 36px; flex: 1; padding: 6px 13px;
  white-space: nowrap; background: transparent; color: var(--rp-suave); font: 700 .87rem var(--rp-fuente);
}
.selector button[aria-pressed=true] { background: var(--rp-oro); color: var(--rp-tinta); }
.selector button[aria-pressed=false]:hover { background: var(--rp-control); color: white; }
.tipos { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 22px; }
.limpio { --color: var(--rp-menta); --fondo: #103840; }
.crudo { --color: #d0baff; --fondo: #312858; }
h3 {
  flex-wrap: wrap; justify-content: space-between; gap: 3px 8px;
  background: var(--fondo); color: var(--color); border-radius: 6px;
  font: 750 .98rem/1.4 var(--rp-fuente); padding: 9px 11px; margin: 0;
}
h3 span { color: white; font-size: .94rem; }
h3 b { padding: 0 3px; color: var(--color); }
table { width: 100%; text-align: right; font-size: .92rem; }
th, td { padding: 8px; }
th { font-weight: 600; }
th:first-child { text-align: left; overflow-wrap: anywhere; }
thead th { color: var(--rp-suave); font-size: .8rem; font-weight: 600; }
.seleccionable { cursor: pointer; }
.seleccionable:hover, .seleccionable:focus-within { background: var(--rp-control); }
.seleccionable th { padding-block: 0; }
.seleccionable button, .por-medida {
  font: inherit; color: inherit; border: 0; padding: 0; background: transparent;
  text-align: left; min-height: 42px; overflow-wrap: anywhere;
}
.seleccionable i { color: var(--color); margin-left: 4px; font-size: .8rem; }
.por-medida {
  margin-top: 8px; padding: 8px; display: flex; gap: 8px; align-items: center;
  justify-content: center; width: 100%; color: var(--color); background: var(--fondo);
  font-size: .87rem; font-weight: 700; border: 1px solid #ffffff24; border-radius: 7px;
}
.por-medida:hover { border-color: currentColor; }
tbody tr { border-top: 1px solid #344267; }
.nota { display: block; font-size: .76rem; margin: 6px 8px; }
@media (max-width: 1020px) {
  .resumen-inicio { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .pedidos { order: 1; }
  .panel { padding: 12px 14px; }
}
@media (max-width: 700px) {
  .resumen-inicio, .tipos { grid-template-columns: minmax(0, 1fr); }
  .pedidos { grid-column: auto; }
  .despique .filas { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); column-gap: 16px; }
  .despique .filas li { font-size: .84rem; gap: 4px; flex-wrap: wrap; }
  .resumen-inicio { margin-top: 12px; gap: 10px; }
  .panel { padding: 10px 14px; }
  .selector { width: 100%; }
  .selector button { min-height: 40px; }
  .cuenta { padding: 9px 0; }
  .cifra { margin-top: 2px; }
  .tipos { gap: 14px; }
  .filas li { min-height: 34px; }
}
</style>
