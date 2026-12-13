<template>
  <section class="rentabilidad" aria-labelledby="titulo-rentabilidad">
    <header class="cabecera-rentabilidad">
      <h2 id="titulo-rentabilidad">Rentabilidad</h2>
      <label>
        Agrupar por
        <select v-model="agrupacion">
          <option v-for="(nombre, clave) in grupos" :key="clave" :value="clave">{{ nombre }}</option>
        </select>
      </label>
    </header>

    <template v-if="reporte.filas.length">
      <p class="criterio">{{ criterio }}</p>
      <div class="desglose">
        <table :aria-label="'Rentabilidad por ' + agrupacion">
          <thead>
            <tr>
              <th scope="col">{{ grupos[agrupacion] }}</th>
              <th v-for="col in columnas" :key="col.campo" scope="col">{{ col.titulo }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(fila, indice) in [reporte.totales, ...reporte.filas]"
              :key="indice === 0 ? 'total' : agrupacion + '-' + fila.clave"
              :class="{ total: indice === 0 }"
            >
              <th scope="row">{{ etiqueta(fila) }}</th>
              <td
                v-for="col in columnas"
                :key="col.campo"
                :class="[col.campo, { perdida: fila[col.campo] < 0 }]"
              >
                <span aria-hidden="true">{{ col.titulo }}</span>
                {{ valor(fila[col.campo], col.tipo) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <details>
        <summary>Cómo se calcula</summary>
        <p>
          Solo se incluyen ventas con costo asignado. La utilidad bruta descuenta el costo del crudo utilizado.
          La utilidad neta descuenta también los gastos registrados, incluso los de lotes aún sin vender.
        </p>
        <p>
          El margen neto divide la utilidad neta entre las ventas. Sin ventas se muestra un guion.
          Los cobros de clientes y los pagos a proveedores no cambian la utilidad.
        </p>
      </details>
    </template>
    <p v-else class="criterio">El desglose aparecerá cuando registres ventas con costo o gastos de los lotes.</p>
  </section>
</template>

<script>
import { calcularRentabilidadAllan } from '@/utils/rentabilidadAllan';
import { formatearMoneda, formatearNumeroMx } from '@/utils/formatters';

const formatoMes = new Intl.DateTimeFormat('es-MX', { month: 'long', year: 'numeric' });

export default {
  name: 'RentabilidadAllan',
  props: {
    lotes: { type: Array, required: true }
  },
  data() {
    return {
      agrupacion: 'cliente',
      grupos: { cliente: 'Cliente', producto: 'Producto', proveedor: 'Proveedor', mes: 'Mes' },
      columnas: [
        { campo: 'kilos', titulo: 'Kg vendidos', tipo: 'kilos' },
        { campo: 'kilosCrudo', titulo: 'Kg de crudo', tipo: 'kilos' },
        { campo: 'ventas', titulo: 'Ventas' },
        { campo: 'costo', titulo: 'Costo del crudo' },
        { campo: 'utilidadBruta', titulo: 'Utilidad bruta' },
        { campo: 'gastos', titulo: 'Gastos' },
        { campo: 'utilidadNeta', titulo: 'Utilidad neta' },
        { campo: 'margenNeto', titulo: 'Margen neto', tipo: 'porcentaje' }
      ]
    };
  },
  computed: {
    reporte() {
      return calcularRentabilidadAllan(this.lotes, this.agrupacion);
    },
    criterio() {
      if (this.agrupacion === 'cliente') {
        return 'Los gastos de cada lote se reparten según los kilos de crudo utilizados para cada cliente. El reparto se actualiza con cada venta. Los gastos de lotes sin ventas aparecen aparte.';
      }
      if (this.agrupacion === 'mes') {
        return 'Las ventas y su costo se cuentan en el mes de la venta. Cada gasto se descuenta en el mes en que se pagó.';
      }
      return `Cada lote aporta sus ventas, costo de crudo y gastos al ${this.agrupacion} de la compra.`;
    }
  },
  methods: {
    etiqueta(fila) {
      if (this.agrupacion !== 'mes' || !fila.clave || fila === this.reporte.totales) return fila.etiqueta;
      const [anio, mes] = fila.clave.split('-').map(Number);
      return formatoMes.format(new Date(anio, mes - 1, 1));
    },
    valor(cantidad, tipo) {
      if (tipo === 'kilos') return formatearNumeroMx(cantidad);
      if (tipo === 'porcentaje') return cantidad === null ? '—' : `${formatearNumeroMx(cantidad)} %`;
      return formatearMoneda(cantidad);
    }
  }
};
</script>

<style scoped>
.rentabilidad {
  min-width: 0;
  background: var(--rp-panel);
  color: var(--rp-texto);
  border: 1px solid var(--rp-linea);
  border-radius: 10px;
  font: 500 .94rem/1.45 var(--rp-fuente);
  font-variant-numeric: tabular-nums;
}
.cabecera-rentabilidad, label {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.cabecera-rentabilidad { justify-content: space-between; padding: 14px 16px 0; }
h2 {
  color: var(--rp-texto);
  font: italic 850 1.2rem/1.25 var(--rp-fuente);
  text-transform: uppercase;
  margin: 0;
}
label, .criterio, details { color: var(--rp-suave); margin: 0; }
select {
  background: var(--rp-control);
  color: var(--rp-texto);
  border: 1px solid var(--rp-linea);
  border-radius: 6px;
  font: 700 1rem var(--rp-fuente);
  min-height: 44px;
  padding: 6px 10px;
}
select:focus-visible, summary:focus-visible { outline: 2px solid var(--rp-oro); outline-offset: 2px; }
.criterio { padding: 10px 16px 14px; }
.desglose { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font: inherit; color: inherit; }
th, td {
  text-align: right;
  border-top: 1px solid var(--rp-linea);
  padding: 12px 10px;
  vertical-align: middle;
}
th:first-child { text-align: left; overflow-wrap: anywhere; min-width: 9rem; padding-left: 16px; }
thead th { font-size: .84rem; color: var(--rp-suave); }
td { white-space: nowrap; }
td span { display: none; }
.total { background: var(--rp-control); font-weight: 750; }
.total th { color: var(--rp-oro); }
.utilidadNeta, .margenNeto { color: var(--rp-menta); font-weight: 750; }
.perdida { color: var(--rp-rojo); }
details { border-top: 1px solid var(--rp-linea); padding: 0 16px; }
details p { margin: 0 0 12px; }
summary { cursor: pointer; color: var(--rp-lila); padding: 12px 0; font-weight: 700; }

@media (max-width: 1000px) {
  table, tbody { display: block; }
  thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  tbody tr {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    padding: 14px 16px;
    border-top: 1px solid var(--rp-linea);
  }
  tbody th:first-child { grid-column: 1 / -1; padding: 0; min-width: 0; font-size: 1.04rem; }
  tbody th, td { padding: 0; text-align: left; border: 0; white-space: normal; overflow-wrap: anywhere; }
  td span { display: block; font-size: .8rem; color: var(--rp-suave); font-weight: 500; }
}
@media (max-width: 650px) {
  tbody tr { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  label { width: 100%; justify-content: space-between; }
  select { flex: 1; min-width: 0; }
}
</style>
