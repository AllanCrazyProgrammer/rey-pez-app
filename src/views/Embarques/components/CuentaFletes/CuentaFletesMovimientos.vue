<template>
  <section class="movimientos-panel" aria-labelledby="movimientos-title">
    <div class="panel-heading">
      <div class="movimientos-contador">
        <h2 id="movimientos-title">Movimientos</h2>
        <span>{{ items.length }} {{ items.length === 1 ? 'registro' : 'registros' }}</span>
      </div>
      <slot></slot>
    </div>

    <!-- La tabla y las tarjetas comparten una sola fila de datos y controles. -->
    <div class="tabla-contenedor">
      <table role="table" aria-labelledby="movimientos-title">
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">Fecha</th>
            <th scope="col" role="columnheader">Tipo</th>
            <th scope="col" role="columnheader" v-color-cliente="'joselito'" class="rp-cliente">Joselito <small>Limpio / Crudo</small></th>
            <th scope="col" role="columnheader" v-color-cliente="'lorena'" class="rp-cliente">Lorena <small>Limpio / Crudo</small></th>
            <th scope="col" role="columnheader">Taras</th>
            <th scope="col" role="columnheader" class="importe">Monto</th>
            <th scope="col" role="columnheader" class="importe">Saldo</th>
            <th scope="col" role="columnheader">Estado</th>
            <th scope="col" role="columnheader">Acción</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          <tr
            v-for="item in items"
            :key="item.id"
            role="row"
            :class="{ abono: item.tipo === 'abono', pagado: item.pagado }"
          >
            <th scope="row" role="rowheader" class="fecha">{{ formatearFecha(item.fecha) }}</th>
            <td role="cell" class="tipo">{{ etiquetaTipo(item) }}</td>
            <td v-if="item.tipo === 'abono'" role="cell" colspan="3" class="descripcion">
              <span class="nombre-campo">Descripción</span>
              {{ item.descripcion || 'Abono realizado' }}
            </td>
            <template v-else>
              <td role="cell" class="cliente">
                <span v-color-cliente="'joselito'" class="nombre-campo rp-cliente" aria-hidden="true">Joselito · Limpio / Crudo</span>
                {{ item.tarasLimpioJoselito }} / {{ item.tarasCrudoJoselito }}
              </td>
              <td role="cell" class="cliente">
                <span v-color-cliente="'lorena'" class="nombre-campo rp-cliente" aria-hidden="true">Lorena · Limpio / Crudo</span>
                {{ item.tarasLimpioVeronica || 0 }} / {{ item.tarasCrudoVeronica || 0 }}
              </td>
              <td role="cell" class="taras">
                <span class="nombre-campo" aria-hidden="true">Total de taras</span>
                {{ obtenerTotalTaras(item) }}
              </td>
            </template>
            <td role="cell" class="importe monto">
              <span class="nombre-campo" aria-hidden="true">Monto</span>
              {{ formatearMonto(montoMovimiento(item)) }}
            </td>
            <td role="cell" class="importe saldo">
              <span class="nombre-campo" aria-hidden="true">Saldo</span>
              {{ formatearMonto(deudaAcumuladaPorId[item.id] || 0) }}
            </td>
            <td role="cell" class="estado">
              <span :class="['estado-flete', estadoClase(item)]">{{ etiquetaEstado(item) }}</span>
            </td>
            <td role="cell" class="accion">
              <button
                v-if="item.tipo === 'flete'"
                type="button"
                class="fletes-btn action-btn"
                :disabled="procesandoPagoPorId[item.id]"
                :aria-busy="procesandoPagoPorId[item.id] ? 'true' : 'false'"
                :aria-label="(item.pagado ? 'Marcar pendiente' : 'Marcar pagado') + ' el flete del ' + formatearFecha(item.fecha)"
                @click="$emit('toggle-pago', item)"
              >
                <i class="fas" :class="item.pagado ? 'fa-rotate-left' : 'fa-check'" aria-hidden="true"></i>
                {{ procesandoPagoPorId[item.id] ? 'Guardando…' : (item.pagado ? 'Marcar pendiente' : 'Marcar pagado') }}
              </button>
              <button
                v-else
                type="button"
                class="fletes-btn action-btn danger"
                :disabled="eliminandoAbonoPorId[item.id]"
                :aria-busy="eliminandoAbonoPorId[item.id] ? 'true' : 'false'"
                :aria-label="'Eliminar abono de ' + formatearMonto(item.monto) + ' del ' + formatearFecha(item.fecha)"
                @click="$emit('eliminar-abono', item)"
              >
                <i class="fas fa-trash-can" aria-hidden="true"></i>
                {{ eliminandoAbonoPorId[item.id] ? 'Eliminando…' : 'Eliminar abono' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script>
export default {
  name: 'CuentaFletesMovimientos',
  props: {
    items: {
      type: Array,
      required: true
    },
    deudaAcumuladaPorId: {
      type: Object,
      required: true
    },
    procesandoPagoPorId: {
      type: Object,
      default: () => ({})
    },
    eliminandoAbonoPorId: {
      type: Object,
      default: () => ({})
    },
    formatearFecha: {
      type: Function,
      required: true
    },
    formatearMonto: {
      type: Function,
      required: true
    },
    calcularMontoDia: {
      type: Function,
      required: true
    },
    obtenerTotalTaras: {
      type: Function,
      required: true
    }
  },
  methods: {
    etiquetaTipo(item) {
      return item.tipo === 'abono' ? 'Abono' : 'Flete';
    },
    etiquetaEstado(item) {
      if (item.tipo === 'abono') return 'Aplicado';
      return item.pagado ? 'Pagado' : 'Pendiente';
    },
    estadoClase(item) {
      if (item.tipo === 'abono') return 'info';
      return item.pagado ? 'success' : 'danger';
    },
    montoMovimiento(item) {
      return item.tipo === 'abono'
        ? -(Number(item.monto) || 0)
        : this.calcularMontoDia(item);
    }
  }
}
</script>

<style scoped>
.panel-heading, .movimientos-contador {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.panel-heading { justify-content: space-between; margin: 4px 0 16px; }
.movimientos-contador span { color: var(--suave); font: 1rem 'Share Tech Mono', monospace; }
.tabla-contenedor {
  overflow: auto;
  background: var(--panel);
  border: 1px solid var(--borde);
  border-radius: 10px;
  box-shadow: 0 4px #060918;
}
table {
  width: 100%;
  border-collapse: collapse;
  text-align: center;
  font-size: .93rem;
}
th, td { padding: 10px clamp(6px, .7vw, 12px); }
thead th {
  background: #222d50;
  font-size: .9rem;
  color: #dee7ff;
  font-weight: 700;
}
thead small { display: block; color: var(--suave); font-weight: 500; white-space: nowrap; font-size: .82rem; }
tbody tr { border-top: 1px solid var(--borde); }
tbody tr:hover, tbody tr:focus-within { background: #202d50; }
tbody .abono { background: #132c3d; }
.fecha { font-weight: 650; overflow-wrap: normal; }
.fecha, thead th:first-child { text-align: left; padding-left: 16px; }
.nombre-campo { display: none; }
th.rp-cliente small { color: inherit; }
.nombre-campo.rp-cliente { padding: 3px 6px; border-radius: 4px; }
.descripcion { text-align: left; max-width: 220px; color: var(--suave); }
.importe { text-align: right; }
td.importe { font-weight: 700; }
.saldo { color: #ffdf80; }
.abono .monto { color: var(--menta); }
.estado-flete {
  display: inline-block;
  font-size: .85rem;
  line-height: 1.3;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 5px;
}
.estado-flete.success { color: var(--menta); background: #0b383a; }
.estado-flete.info { color: #b1d5ff; background: #1c3b64; }
.estado-flete.danger { color: #ffdc7c; background: #45351f; }
.accion { width: 190px; padding-right: 16px; }
.accion .action-btn { width: 100%; font-size: .875rem; padding: 6px; color: var(--menta); }
.pagado .action-btn { color: #e2ebff; }
.abono .action-btn { color: #ffa4af; background: #381e35; border-color: #b75a74; }
.abono .action-btn:hover:enabled { background: #57283d; border-color: var(--coral); }

@media (min-width: 1041px) {
  table { overflow-wrap: normal; }
  .estado-flete, .importe { white-space: nowrap; }
  .descripcion { overflow-wrap: anywhere; }
}

@media (max-width: 1040px) {
  .tabla-contenedor {
    border: 0;
    overflow: visible;
    background: none;
    box-shadow: none;
  }
  table { display: block; text-align: left; }
  thead {
    position: absolute;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
    white-space: nowrap;
    overflow: hidden;
  }
  tbody {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
  tbody tr {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto auto auto auto auto 1fr auto;
    gap: 10px;
    padding: 14px;
    background: var(--panel);
    border: 1px solid var(--borde);
    border-radius: 10px;
    box-shadow: inset 0 2px #c9dcff12, 0 4px #060918;
  }
  tbody :is(th, td) { display: block; padding: 0; }
  .fecha { grid-area: 1 / 1 / 2 / -1; font-size: 1.1rem; font-weight: 800; padding: 0; }
  .tipo { grid-area: 2 / 1; font-weight: 700; font-style: italic; }
  .estado { grid-area: 2 / 2; text-align: right; }
  .taras { grid-area: 4 / 1 / 5 / -1; }
  .taras .nombre-campo { display: inline; margin-right: 6px; }
  .descripcion { grid-area: 3 / 1 / 5 / -1; max-width: none; }
  .nombre-campo { display: block; color: var(--suave); font-size: .84rem; font-weight: 500; }
  .cliente { grid-row: 3; }
  td.importe { grid-row: 5; border-top: 1px solid var(--borde); padding-top: 8px; text-align: left; font-size: 1.12rem; }
  .accion { grid-area: 7 / 1 / 8 / -1; width: auto; }
}
@media (max-width: 660px) {
  tbody { grid-template-columns: minmax(0, 1fr); }
  tbody tr { grid-template-rows: repeat(6, auto); }
  .accion { grid-row: 6; }
  .panel-heading { justify-content: center; }
  .movimientos-contador { width: 100%; justify-content: space-between; }
}
</style>
