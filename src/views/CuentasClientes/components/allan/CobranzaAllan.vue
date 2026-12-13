<template>
  <section class="cobranza" aria-labelledby="titulo-cobranza">
    <div class="encabezado">
      <h2 id="titulo-cobranza">Cobranza por cliente</h2>
      <label class="buscador">
        <i class="fas fa-search" aria-hidden="true"></i>
        <input v-model.trim="busqueda" type="search" aria-label="Buscar cliente" placeholder="Buscar cliente" />
      </label>
    </div>

    <div class="estados" role="group" aria-label="Filtrar ventas por estado de cobro">
      <button
        v-for="(nombre, clave) in $options.filtros"
        :key="clave"
        type="button"
        :aria-pressed="filtro === clave ? 'true' : 'false'"
        @click="filtro = clave"
      >{{ nombre }}</button>
    </div>
    <p v-if="haySinConfirmar" class="aclaracion">
      Las ventas por confirmar quedan fuera del saldo por cobrar hasta que revises si ya se pagaron.
    </p>

    <p class="resultado" role="status">
      <template v-if="!ventas.length">Aquí aparecerán los cobros cuando registres una venta.</template>
      <template v-else-if="!grupos.length">No hay ventas que coincidan con la búsqueda y el filtro.</template>
      <template v-else>
        {{ grupos.length }} {{ grupos.length === 1 ? 'cliente' : 'clientes' }} ·
        {{ visibles.length }} {{ visibles.length === 1 ? 'venta' : 'ventas' }}
        <span v-if="filtro !== 'todas'"> · Subtotales de las ventas filtradas</span>
      </template>
    </p>
    <button v-if="ventas.length && !grupos.length" type="button" @click="restablecer">Ver todas las ventas</button>

    <details v-for="(grupo, indice) in grupos" :key="grupo.clave" class="cliente" :open="indice === 0">
      <summary class="resumen">
        <span class="nombre">
          <i class="fas fa-chevron-right" aria-hidden="true"></i>
          <strong>{{ grupo.nombre }}</strong>
          <small>{{ grupo.ventas.length }} {{ grupo.ventas.length === 1 ? 'venta' : 'ventas' }}</small>
        </span>
        <span>Por cobrar <strong class="pendiente">{{ moneda(grupo.pendiente) }}</strong></span>
        <span>Cobrado <strong class="cobrada">{{ moneda(grupo.cobrado) }}</strong></span>
        <span>Por confirmar <strong class="revision">{{ moneda(grupo.revision) }}</strong></span>
      </summary>

      <article v-for="venta in grupo.ventas" :key="venta.id" class="venta">
        <div class="datos-venta">
          <div class="producto">
            <h3>{{ venta.producto }}</h3>
            <span>{{ fecha(venta.fecha) || 'Sin fecha' }} · {{ venta.folio ? 'Lote #' + venta.folio : 'Sin folio de lote' }}</span>
            <span>{{ numero(venta.kilos) }} kg × {{ moneda(venta.totalVenta) }}/kg</span>
            <span v-if="venta.notas">{{ venta.notas }}</span>
          </div>
          <dl class="importes">
            <div><dt>Importe</dt><dd>{{ moneda(venta.importe) }}</dd></div>
            <div><dt>Cobrado</dt><dd>{{ moneda(venta.cobrado) }}</dd></div>
            <div :class="estado(venta)">
              <dt>{{ venta.cobranzaConfirmada ? 'Saldo' : 'Por confirmar' }}</dt>
              <dd>{{ moneda(venta.saldo) }}</dd>
            </div>
          </dl>
          <div class="opciones">
            <button
              v-if="!venta.cobranzaConfirmada || venta.saldo > 0"
              type="button"
              :class="venta.cobranzaConfirmada ? 'cobrar' : 'revisar'"
              :disabled="guardando"
              :aria-label="(venta.cobranzaConfirmada ? 'Registrar cobro' : 'Revisar venta') + ' de ' + referencia(venta)"
              @click="$emit('cobrar', venta)"
            >{{ venta.cobranzaConfirmada ? 'Registrar cobro' : 'Revisar venta' }}</button>
            <strong v-else-if="venta.saldo < 0" class="exceso">Cobro en exceso</strong>
            <strong v-else-if="!venta.importe">Sin importe</strong>
            <strong v-else class="cobrada"><i class="fas fa-check" aria-hidden="true"></i> Cobrada</strong>
            <button
              v-if="venta.cobranzaConfirmada && !venta.cobros.length && venta.importe > 0"
              type="button"
              class="corregir"
              :disabled="guardando"
              :aria-label="'Marcar por confirmar la venta de ' + referencia(venta)"
              @click="$emit('desconfirmar', venta)"
            >Marcar por confirmar</button>
          </div>
        </div>
        <details v-if="venta.cobros.length" class="historial">
          <summary>Historial de cobros ({{ venta.cobros.length }})</summary>
          <ul>
            <li v-for="cobro in venta.cobros" :key="cobro.id">
              <div>
                {{ fecha(cobro.fecha) || 'Sin fecha' }} · {{ cobro.metodo }}
                <span v-if="cobro.notas">{{ cobro.notas }}</span>
              </div>
              <strong class="cobrada">{{ moneda(cobro.monto) }}</strong>
              <button
                type="button"
                class="quitar"
                :disabled="guardando"
                :aria-label="'Quitar cobro de ' + moneda(cobro.monto) + ' del ' + fecha(cobro.fecha) + ' a ' + grupo.nombre"
                @click="$emit('quitar-cobro', { venta, cobro })"
              >Quitar cobro</button>
            </li>
          </ul>
        </details>
      </article>
    </details>
  </section>
</template>

<script>
import { formatearFechaCorta, formatearMoneda, formatearNumeroMx } from '@/utils/formatters';
import { pesos } from '@/utils/cuentasAllan';

function estado(venta) {
  if (!venta.cobranzaConfirmada) return 'revision';
  return venta.saldo > 0 ? 'pendiente' : 'cobrada';
}

function claveCliente(nombre) {
  return nombre.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');
}

export default {
  name: 'CobranzaAllan',
  props: {
    ventas: { type: Array, required: true },
    guardando: { type: Boolean, default: false }
  },
  filtros: { todas: 'Todas', pendiente: 'Por cobrar', revision: 'Por confirmar', cobrada: 'Cobradas' },
  data() {
    return { busqueda: '', filtro: 'todas' };
  },
  computed: {
    haySinConfirmar() {
      return this.ventas.some(venta => !venta.cobranzaConfirmada);
    },
    visibles() {
      const texto = claveCliente(this.busqueda);
      return this.ventas.filter(venta =>
        (this.filtro === 'todas' || estado(venta) === this.filtro)
        && claveCliente(venta.cliente).includes(texto)
      );
    },
    grupos() {
      const clientes = new Map();
      for (const venta of this.visibles) {
        const clave = claveCliente(venta.cliente);
        if (!clientes.has(clave)) {
          clientes.set(clave, { clave, nombre: venta.cliente.trim(), ventas: [], pendiente: 0, cobrado: 0, revision: 0 });
        }
        const grupo = clientes.get(clave);
        grupo.ventas.push(venta);
        grupo.cobrado = pesos(grupo.cobrado + venta.cobrado);
        if (venta.cobranzaConfirmada) grupo.pendiente = pesos(grupo.pendiente + Math.max(0, venta.saldo));
        else grupo.revision = pesos(grupo.revision + venta.saldo);
      }
      return Array.from(clientes.values()).sort((a, b) =>
        b.pendiente - a.pendiente || b.revision - a.revision || a.nombre.localeCompare(b.nombre, 'es')
      );
    }
  },
  methods: {
    moneda: formatearMoneda,
    numero: formatearNumeroMx,
    fecha: formatearFechaCorta,
    estado,
    referencia(venta) {
      return [venta.cliente, venta.producto, this.fecha(venta.fecha), venta.folio].filter(Boolean).join(', ');
    },
    restablecer() {
      this.filtro = 'todas';
      this.busqueda = '';
    }
  }
};
</script>

<style scoped>
.cobranza {
  margin-top: 20px;
  color: var(--rp-texto);
  font: 1rem/1.4 var(--rp-fuente);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.cobranza *, .cobranza *::before { box-sizing: border-box; }
h2, h3, p, ul, dl, dd { margin: 0; }
h2 { font-size: 1.35rem; }
h3 { font-size: 1.05rem; }
button, input {
  min-height: 44px;
  padding: 8px 14px;
  background: var(--rp-control);
  color: var(--rp-texto);
  border: 1px solid var(--rp-linea);
  border-radius: 6px;
  font: inherit;
}
button, summary { cursor: pointer; font-weight: 700; }
button:disabled { opacity: .62; cursor: not-allowed; }
button:enabled:hover { border-color: var(--rp-texto); }
button:focus-visible, input:focus-visible, summary:focus-visible { outline: 3px solid var(--rp-oro); outline-offset: 2px; }
.encabezado, .estados, .historial li { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.encabezado { justify-content: space-between; }
.buscador { position: relative; width: min(100%, 20rem); }
.buscador i { position: absolute; top: 50%; left: 14px; transform: translateY(-50%); color: var(--rp-suave); }
input { width: 100%; padding-left: 42px; background: var(--rp-panel); }
input::placeholder { color: var(--rp-suave); }
.estados { margin-top: 14px; }
.estados button[aria-pressed="true"] { color: var(--rp-menta); border-color: currentColor; box-shadow: inset 0 -3px currentColor; }
.aclaracion { color: var(--rp-lila); margin-top: 12px; }
.resultado { margin: 12px 0; color: var(--rp-suave); font-size: .94rem; }
.cliente { margin-bottom: 12px; border: 1px solid var(--rp-linea); border-radius: 9px; background: var(--rp-panel); }
.resumen {
  display: grid;
  grid-template-columns: 1.55fr repeat(3, 1fr);
  gap: 12px;
  align-items: center;
  padding: 14px 18px;
  color: var(--rp-suave);
  background: var(--rp-control);
  border-radius: 8px;
  font-size: .89rem;
  font-weight: 500;
  text-align: right;
  list-style: none;
}
.resumen::-webkit-details-marker { display: none; }
.resumen strong { display: block; font-size: 1.14rem; font-weight: 750; }
.nombre { display: grid; grid-template-columns: auto 1fr; column-gap: 12px; align-items: center; text-align: left; }
.nombre i { grid-row: span 2; color: var(--rp-menta); }
.cliente[open] .nombre i { transform: rotate(90deg); }
.nombre strong { color: var(--rp-texto); }
.nombre small { font-size: inherit; }
.pendiente { color: var(--rp-oro); }
.cobrada { color: var(--rp-menta); }
.revision { color: var(--rp-lila); }
.exceso { color: var(--rp-rojo); }
.venta { padding: 16px 18px; }
.venta + .venta, .historial li { border-top: 1px solid var(--rp-linea); }
.datos-venta { display: grid; grid-template-columns: 1fr 1.6fr 12rem; align-items: center; gap: 18px; }
.producto span, .historial li span { display: block; color: var(--rp-suave); font-size: .93rem; }
.importes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); text-align: right; gap: 10px; }
dt { font-size: .9rem; }
dd { font-weight: 750; }
.opciones { display: grid; text-align: center; gap: 4px; }
.cobrar, .revisar { color: var(--rp-panel); background: var(--rp-menta); border-color: transparent; }
.revisar { background: var(--rp-lila); }
.corregir { color: var(--rp-suave); background: transparent; border-color: transparent; font-size: .91rem; }
.historial { margin-top: 4px; }
.historial summary { width: fit-content; padding: 11px 0; color: var(--rp-menta); font-size: .95rem; }
.historial ul { list-style: none; padding: 0; }
.historial li { padding: 10px 0; }
.historial li div { flex: 1 1 14rem; }
.quitar { color: var(--rp-rojo); background: transparent; font-size: .92rem; }
@media (max-width: 900px) {
  .datos-venta { grid-template-columns: 1fr auto; gap: 12px; }
  .importes { grid-row: 2; grid-column: 1 / -1; }
  .importes div:first-child { text-align: left; }
  .importes div:nth-child(2) { text-align: center; }
}
@media (max-width: 680px) {
  .buscador { width: 100%; }
  .estados { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .estados button { padding-inline: 4px; font-size: .93rem; }
  .resumen, .venta { padding: 12px; }
  .resumen { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; font-size: .84rem; }
  .nombre { grid-column: 1 / -1; grid-template-columns: auto 1fr auto; }
  .nombre i { grid-row: auto; }
  .resumen > span:nth-child(2) { text-align: left; }
  .resumen > span:nth-child(3) { text-align: center; }
  .resumen > span:not(.nombre) strong { font-size: 1rem; }
  .datos-venta { grid-template-columns: 1fr; }
  .opciones { display: flex; flex-wrap: wrap; align-items: center; }
  .opciones button { flex: 1 1 9rem; padding-inline: 5px; }
  .historial li div { flex-basis: 100%; }
  .quitar { margin-left: auto; }
}
@media (max-width: 420px) {
  .resumen, .importes { grid-template-columns: 1fr; gap: 4px; }
  .resumen > span:not(.nombre), .importes div { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; }
  .nombre { margin-bottom: 4px; }
}
</style>
