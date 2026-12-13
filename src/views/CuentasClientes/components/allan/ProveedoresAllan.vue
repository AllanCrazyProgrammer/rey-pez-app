<template>
  <section class="proveedores" aria-label="Deudas por proveedor">
    <header class="encabezado">
      <div>
        <h2>Deudas por proveedor</h2>
        <p>La antigüedad se cuenta desde la compra hasta el {{ fecha(hoy) }}.</p>
      </div>
      <div class="selector" role="group" aria-label="Filtrar compras">
        <button type="button" :aria-pressed="!todos" @click="todos = false">Con deuda</button>
        <button type="button" :aria-pressed="todos" @click="todos = true">Todos los lotes</button>
      </div>
    </header>

    <div v-if="deuda > 0" class="resumen-deuda">
      <span>Por pagar <strong class="deuda">{{ moneda(deuda) }}</strong></span>
      <span v-if="deudaAgotados">
        <i class="fas fa-box-open" aria-hidden="true"></i>
        De ese monto, <strong class="alerta">{{ moneda(deudaAgotados) }}</strong> son de lotes agotados.
      </span>
    </div>
    <p v-if="!proveedores.length" class="sin-lotes" role="status">
      {{ lotes.length ? 'Todas las compras están liquidadas.' : 'Todavía no hay compras registradas.' }}
    </p>

    <article v-for="grupo in proveedores" :key="grupo.clave" class="proveedor">
      <header class="encabezado proveedor-titulo">
        <div>
          <h3>{{ grupo.nombre }}</h3>
          <p>
            {{ grupo.lotes.length }} {{ grupo.lotes.length === 1 ? 'lote' : 'lotes' }}
            · Compras {{ moneda(grupo.compras) }} · Pagado {{ moneda(grupo.pagado) }}
          </p>
        </div>
        <strong class="subtotal" :class="grupo.deuda ? 'deuda' : 'liquidado'">
          {{ grupo.deuda ? 'Por pagar ' + moneda(grupo.deuda) : 'Liquidado' }}
        </strong>
      </header>

      <section v-for="lote in grupo.lotes" :key="lote.id" class="renglon">
        <div class="ficha">
          <div>
            <h4>{{ lote.producto }}</h4>
            <span>#{{ lote.folio }} · {{ fecha(lote.fecha) || 'Sin fecha' }}</span>
            <span v-if="lote.deuda && lote.fecha"> · {{ antiguedad(lote.fecha) }}</span>
            <strong v-if="lote.agotado && lote.deuda" class="alerta estado">Agotado con deuda</strong>
          </div>
          <dl class="importes">
            <div><dt>Compra</dt><dd>{{ moneda(lote.totalCompra) }}</dd></div>
            <div><dt>Pagado</dt><dd>{{ moneda(lote.totalAbonos) }}</dd></div>
            <div>
              <dt>Saldo</dt>
              <dd :class="lote.deuda ? 'deuda' : 'liquidado'">{{ lote.deuda ? moneda(lote.deuda) : 'Liquidado' }}</dd>
            </div>
          </dl>
          <div class="botones">
            <button
              type="button" :disabled="guardando" :aria-label="'Ver lote ' + lote.folio"
              @click="$emit('ver-lote', lote)"
            >Ver lote</button>
            <button
              v-if="lote.deuda > 0" type="button" class="abonar" :disabled="guardando"
              :aria-label="'Abonar al lote ' + lote.folio + ' de ' + grupo.nombre"
              @click="$emit('abonar', lote)"
            >Abonar</button>
          </div>
        </div>
        <details v-if="lote.pagadoInicial || lote.abonos.length">
          <summary>Historial de pagos ({{ lote.abonos.length + (lote.pagadoInicial ? 1 : 0) }})</summary>
          <ul>
            <li v-for="abono in lote.abonos" :key="abono.id">
              <span>
                {{ fecha(abono.fecha) || 'Sin fecha' }} · {{ abono.metodo }}
                <span v-if="abono.notas"> · {{ abono.notas }}</span>
              </span>
              <strong>{{ moneda(abono.monto) }}</strong>
            </li>
            <li v-if="lote.pagadoInicial">
              <span>{{ fecha(lote.fecha) || 'Sin fecha' }} · Pago al comprar</span>
              <strong>{{ moneda(lote.pagadoInicial) }}</strong>
            </li>
          </ul>
        </details>
      </section>
    </article>
  </section>
</template>

<script>
import { formatearFechaCorta, formatearMoneda } from '@/utils/formatters';

const sumar = (lotes, campo) =>
  lotes.reduce((total, lote) => total + Math.round(lote[campo] * 100), 0) / 100;

export default {
  name: 'ProveedoresAllan',
  props: {
    lotes: { type: Array, required: true },
    hoy: { type: String, required: true },
    guardando: Boolean
  },
  data() {
    return { todos: false };
  },
  computed: {
    deuda() {
      return sumar(this.lotes, 'deuda');
    },
    deudaAgotados() {
      return sumar(this.lotes.filter(lote => lote.agotado), 'deuda');
    },
    proveedores() {
      const grupos = new Map();
      for (const lote of this.lotes) {
        if (!this.todos && lote.deuda <= 0) continue;
        const nombre = lote.proveedor.trim().replace(/\s+/g, ' ');
        const clave = nombre.toLocaleLowerCase('es');
        if (!grupos.has(clave)) grupos.set(clave, { clave, nombre, lotes: [] });
        grupos.get(clave).lotes.push(lote);
      }
      return Array.from(grupos.values(), ({ clave, nombre, lotes }) => ({
        clave,
        nombre,
        lotes: lotes.sort((a, b) => Number(!a.deuda) - Number(!b.deuda) || a.fecha.localeCompare(b.fecha)),
        compras: sumar(lotes, 'totalCompra'),
        pagado: sumar(lotes, 'totalAbonos'),
        deuda: sumar(lotes, 'deuda')
      })).sort((a, b) => b.deuda - a.deuda || a.nombre.localeCompare(b.nombre, 'es'));
    }
  },
  methods: {
    moneda: formatearMoneda,
    fecha: formatearFechaCorta,
    antiguedad(fecha) {
      // Las dos fechas son YYYY-MM-DD. Se comparan en UTC sin cambios de horario local.
      const dias = (Date.parse(this.hoy) - Date.parse(fecha)) / 86400000;
      if (!Number.isInteger(dias)) return 'Sin antigüedad';
      if (dias < 0) return 'Fecha futura';
      if (dias === 0) return 'Hoy';
      return dias === 1 ? 'Hace 1 día' : `Hace ${dias} días`;
    }
  }
};
</script>

<style scoped>
.proveedores {
  display: grid;
  gap: 14px;
  font: .93rem/1.45 var(--rp-fuente);
  font-variant-numeric: tabular-nums;
  color: var(--rp-suave);
  overflow-wrap: anywhere;
}
h2, h3, h4, dl, dd, p, ul { margin: 0; }
h2 { font-size: 1.35rem; }
h3 { font-size: 1.15rem; }
h4 { font-size: 1rem; margin-bottom: 3px; }
h2, h3, h4, dd { color: var(--rp-texto); }
.encabezado, .resumen-deuda, .botones, .selector, li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 14px;
}
.selector, .botones { gap: 8px; }
button {
  min-height: 42px;
  padding: 8px 14px;
  border: 1px solid var(--rp-linea);
  border-radius: 6px;
  background: var(--rp-control);
  color: var(--rp-texto);
  font: 650 .9rem var(--rp-fuente);
  cursor: pointer;
}
button[aria-pressed=true] { color: var(--rp-menta); border-color: currentColor; }
.abonar { background: var(--rp-oro); color: var(--rp-tinta); border-color: var(--rp-oro); }
button:disabled { opacity: .55; cursor: not-allowed; }
button:hover:enabled, button:focus-visible, summary:focus-visible { outline: 2px solid var(--rp-texto); outline-offset: 2px; }
.deuda { color: var(--rp-oro); }
.liquidado { color: var(--rp-menta); }
.alerta, .resumen-deuda i { color: var(--rp-rojo); }
.resumen-deuda i { margin-right: 4px; }
.subtotal, .resumen-deuda strong { font-size: 1.06rem; }
.sin-lotes { padding: 28px 0; text-align: center; }
.proveedor { min-width: 0; border-radius: 10px; border: 1px solid var(--rp-borde); background: var(--rp-panel); }
.proveedor-titulo { padding: 14px 18px; border-radius: 9px 9px 0 0; background: var(--rp-alto); }
.renglon { border-top: 1px solid var(--rp-borde); padding: 14px 18px; }
.ficha { display: grid; align-items: center; gap: 14px; grid-template-columns: minmax(0, 1fr) 43% 12rem; }
.estado { display: block; margin-top: 2px; font-size: .85rem; }
.importes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; text-align: right; }
dt { font-size: .85rem; font-weight: 450; }
dd { font-weight: 700; }
.botones { justify-content: flex-end; }
summary { cursor: pointer; padding: 8px 0; width: fit-content; color: var(--rp-lila); font-weight: 650; }
ul { list-style: none; background: var(--rp-tinta); padding: 6px 12px; border-radius: 6px; }
li { padding: 6px 0; }
li + li { border-top: 1px solid var(--rp-borde); }
li strong { color: var(--rp-menta); }
@media (max-width: 940px) {
  .ficha { grid-template-columns: minmax(0, 1fr) auto; }
  .importes { grid-column: 1 / -1; text-align: left; }
  .botones { grid-column: 2; grid-row: 1; }
}
@media (max-width: 560px) {
  .ficha { grid-template-columns: minmax(0, 1fr); }
  .botones { grid-column: auto; grid-row: auto; }
  .renglon, .proveedor-titulo { padding: 12px; }
  .selector { width: 100%; }
  button { flex: 1; padding-inline: 6px; }
  .importes { grid-template-columns: 1fr; gap: 4px; }
  .importes div { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; }
  dd { text-align: right; }
  summary { padding: 11px 0 3px; }
}
</style>
