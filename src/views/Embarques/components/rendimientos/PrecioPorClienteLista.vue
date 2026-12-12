<template>
<div class="detalles-clientes detalles-clientes-limpio" :class="{ 'ppc-grande': grande }">
  <h5>Precio por cliente<span v-if="editable" class="ayuda-editar-precio"> · toca para editar</span>:</h5>
  <div
    v-for="detalle in detalles"
    :key="detalle.cliente + '-' + detalle.precioVenta + '-' + detalle.origen"
    class="detalle-cliente"
    :class="{ 'detalle-cliente-editable': editable, 'detalle-cliente-refri': detalle.noCuenta, 'detalle-cliente-excluido': detalle.excluido, 'detalle-cliente-con-boton': puedeExcluirVenta(detalle) }"
    :role="editable ? 'button' : null"
    :tabindex="editable ? 0 : null"
    :aria-label="editable ? `Editar precio de ${detalle.cliente}` : null"
    @click="$emit('editar-precio', detalle)"
    @keydown.enter.prevent="$emit('editar-precio', detalle)"
  >
    <span v-color-cliente="detalle.cliente" class="cliente-nombre rp-cliente rp-etiqueta">{{ detalle.cliente }}:</span>
    <span class="cliente-kilos">
      {{ formatearNumero(detalle.totalEmbarcado) }}kg
      <small v-if="detalle.nombrePdf" class="cliente-medida-pdf" title="Nombre de la medida en la nota de cliente (PDF)">{{ detalle.nombrePdf }}</small>
    </span>
    <span class="cliente-precio">{{ detalle.precioVenta ? '$' + formatearPrecioVenta(detalle.precioVenta) : '—' }}</span>
    <span v-if="detalle.excluido" class="cliente-ganancia cliente-no-cuenta" title="Marcado para no tomarlo en cuenta en la ganancia del día">excluido</span>
    <span v-else-if="detalle.noCuenta" class="cliente-ganancia cliente-no-cuenta" title="Se refrigeró, no se vendió: no cuenta en la ganancia del día">no cuenta</span>
    <span v-else class="cliente-ganancia" :class="{
      'ganancia-positiva': detalle.gananciaTotal > 0,
      'ganancia-negativa': detalle.gananciaTotal < 0
    }">
      ${{ formatearPrecio(detalle.gananciaTotal) }}
    </span>
    <span v-if="detalle.excluido" class="fuente-precio" title="Excluido a mano de la ganancia">🚫</span>
    <span v-else-if="detalle.noCuenta" class="fuente-precio" title="Refri: se refrigeró, no se vendió">🧊</span>
    <span v-else class="fuente-precio" :title="describirOrigenPrecio(detalle)">
      {{ iconoOrigenPrecio(detalle.origen) }}
    </span>
    <button
      v-if="puedeExcluirVenta(detalle)"
      type="button"
      class="btn-excluir-venta"
      :class="{ 'btn-excluir-venta-activo': detalle.excluido }"
      :title="detalle.excluido ? 'Volver a tomarlo en cuenta' : 'No tomarlo en cuenta en la ganancia'"
      :aria-label="(detalle.excluido ? 'Volver a tomar en cuenta a ' : 'No tomar en cuenta a ') + detalle.cliente"
      :aria-pressed="detalle.excluido ? 'true' : 'false'"
      @click.stop="$emit('alternar-exclusion', detalle)"
      @keydown.enter.stop
    >{{ detalle.excluido ? '↩' : '🚫' }}</button>
  </div>
  <div
    v-if="detalles.length > 1"
    class="detalle-cliente detalle-cliente-total"
  >
    <span class="cliente-nombre">Total:</span>
    <span class="cliente-kilos">{{ formatearNumero(sumarKilosDetalle(detalles)) }}kg</span>
    <span class="cliente-precio" title="Precio promedio ponderado por kilos">${{ formatearPrecioVenta(precioPromedio) }}</span>
    <span class="cliente-ganancia" :class="{
      'ganancia-positiva': gananciaTotal > 0,
      'ganancia-negativa': gananciaTotal < 0
    }">
      ${{ formatearPrecio(gananciaTotal) }}
    </span>
    <span class="fuente-precio" aria-hidden="true">Σ</span>
  </div>
  <p class="leyenda-origen-precio">✋ manual · 📌 del cliente · 🌐 general<template v-if="kilosRefri"> · 🧊 refri: no se vendió, no cuenta en la ganancia ni en el total</template></p>
</div>
</template>

<script>
import { formatearNumero, formatearPrecio } from '@/utils/rendimientosCalculos';
import {
  formatearPrecioVenta, iconoOrigenPrecio, describirOrigenPrecio, sumarKilosDetalle, puedeExcluirVenta
} from './formatoRendimientos';

// Desglose "Precio por cliente" de una medida limpia. Solo presenta: el padre
// (Rendimientos.vue) calcula todo y guarda los cambios.
export default {
  name: 'PrecioPorClienteLista',
  props: {
    detalles: { type: Array, required: true },
    editable: { type: Boolean, default: false },
    // Vista nueva: letra grande
    grande: { type: Boolean, default: false },
    precioPromedio: { type: Number, default: 0 },
    gananciaTotal: { type: Number, default: 0 },
    kilosRefri: { type: Number, default: 0 }
  },
  methods: {
    formatearNumero,
    formatearPrecio,
    formatearPrecioVenta,
    iconoOrigenPrecio,
    describirOrigenPrecio,
    sumarKilosDetalle,
    puedeExcluirVenta
  }
};
</script>

<style scoped>
.aviso-conflicto p {
  margin: 0;
  flex: 1 1 220px;
  line-height: 1.35;
}
.aviso-conflicto button {
  border: 1px solid #c4923a;
  background: #fff;
  color: #6a4b12;
  border-radius: 6px;
  padding: 8px 12px;
  cursor: pointer;
}
@media (max-width: 640px) {
  .aviso-conflicto button {
    flex: 1 1 calc(50% - 8px);
  }
}
.resultados p {
  margin: 8px 0;
  font-size: 1.1em;
}
.rendimiento span {
  font-size: 1.2em;
  font-weight: bold;
}
.ganancia-positiva {
  color: #27ae60;
}
.ganancia-negativa {
  color: #e74c3c;
}
.detalles-clientes {
  margin-top: 15px;
  padding: 15px;
  background-color: #f8f9fa;
  border: 1px solid #e9ecef;
  border-radius: 5px;
}
.detalles-clientes h5 {
  margin-top: 0;
  margin-bottom: 10px;
  color: #495057;
  font-size: 1em;
}
.detalle-cliente {
  display: grid;
  grid-template-columns: 1fr auto auto auto auto;
  gap: 10px;
  align-items: center;
  padding: 8px;
  background-color: #ffffff;
  border: 1px solid #dee2e6;
  border-radius: 4px;
  margin-bottom: 8px;
}
.cliente-nombre {
  font-weight: bold;
  color: #2c3e50;
}
.cliente-kilos {
  font-size: 0.9em;
  color: #6c757d;
}
.cliente-precio {
  font-weight: bold;
  color: #007bff;
}
.cliente-ganancia {
  font-weight: bold;
  font-size: 1.1em;
}
.fuente-precio {
  font-size: 1.2em;
  cursor: help;
}
@media (max-width: 768px) {
  .detalle-cliente {
    grid-template-columns: 1fr;
    gap: 5px;
    text-align: left;
  }
  .cliente-nombre {
    font-size: 1.1em;
  }
}
.resultados > p {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  margin: 0 0 7px;
  padding: 8px 10px;
  color: #53647b;
  border: 1px solid #dce4ef;
  border-radius: 10px;
  background: rgba(241, 245, 249, .86);
  font-size: .76rem;
  font-weight: 750;
}
.resultados .rendimiento.rendimiento-cero-alerta span {
  color: #fff;
  text-shadow: 0 0 16px rgba(255, 228, 230, .65);
}
.rendimiento span {
  color: #fff;
  font-size: 1.45rem;
  font-weight: 950;
  letter-spacing: -.035em;
  text-shadow: 0 0 17px rgba(56, 217, 255, .55);
}
.ganancia-positiva {
  color: #059669 !important;
}
.ganancia-negativa {
  color: #e11d48 !important;
}
.detalles-clientes {
  padding: 10px;
  border-color: #dce4ef;
  border-radius: 10px;
  background: #eef3f8;
}
.detalle-cliente {
  border-color: #e1e8f0;
  border-radius: 8px;
}
.detalles-clientes-limpio {
  margin-top: 8px;
}
.detalles-clientes-limpio .detalle-cliente {
  grid-template-columns: minmax(0, 1fr) auto auto auto auto;
  padding: 5px 8px;
  margin-bottom: 5px;
  font-size: .85rem;
}
.ganancia-info .detalles-clientes-limpio h5 {
  font-size: .85rem; margin-bottom: 6px;
}
.detalles-clientes-limpio .detalle-cliente-total {
  margin-top: 2px;
  border-color: #b8c6d6;
  border-top-width: 2px;
  background: #eef3f8;
  font-weight: 700;
}
.detalles-clientes-limpio .detalle-cliente.detalle-cliente-con-boton {
  grid-template-columns: minmax(0, 1fr) auto auto auto auto auto;
}
.detalles-clientes-limpio .cliente-kilos {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  line-height: 1.2;
}
.cliente-medida-pdf {
  max-width: 110px;
  font-size: .68rem;
  font-weight: 600;
  color: #8a94a3;
  text-align: right;
  overflow-wrap: anywhere;
}
.btn-excluir-venta {
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid #dee2e6;
  border-radius: 6px;
  background: #fff;
  font-size: .85rem;
  line-height: 1;
  cursor: pointer;
}
.btn-excluir-venta:hover,
.btn-excluir-venta:focus-visible {
  border-color: #e53e3e; background: #fff5f5; outline: none;
}
.btn-excluir-venta-activo {
  border-color: #38a169; color: #2f855a; font-weight: 700;
}
.btn-excluir-venta-activo:hover,
.btn-excluir-venta-activo:focus-visible {
  border-color: #38a169; background: #f0fff4;
}
.detalles-clientes-limpio .detalle-cliente-excluido {
  border-style: dashed;
}
.detalles-clientes-limpio .detalle-cliente-refri {
  background: #f3f5f8; color: #7b8794;
}
.detalles-clientes-limpio .detalle-cliente-refri .cliente-nombre,
.detalles-clientes-limpio .detalle-cliente-refri .cliente-precio {
  color: #7b8794;
}
.detalles-clientes-limpio .cliente-no-cuenta {
  color: #7b8794; font-size: .8rem; font-weight: 600; font-style: italic;
}
.detalles-clientes-limpio .detalle-cliente-total .cliente-kilos {
  color: #2c3e50; font-weight: 700;
}
.detalles-clientes-limpio .detalle-cliente-total .fuente-precio {
  cursor: default; color: #6c7a89; font-weight: 700;
}
.ganancia-info .detalles-clientes-limpio .leyenda-origen-precio {
  margin: 4px 0 0;
  font-size: .7rem;
  line-height: 1.4;
  color: #6c7a89;
}
.ayuda-editar-precio {
  font-weight: 400; color: #6c7a89; font-size: .75rem;
}
.detalle-cliente-editable {
  cursor: pointer; transition: border-color .15s, box-shadow .15s;
}
.detalle-cliente-editable:hover,
.detalle-cliente-editable:focus-visible {
  border-color: #3b82f6;
  box-shadow: 0 0 0 2px rgba(59, 130, 246, .18);
  outline: none;
}
.modal-editar-precio .editar-precio-opcion span,
.modal-editar-precio .inventario-crudo-barcos,
.modal-editar-precio .inventario-crudo-motivo,
.modal-editar-precio .editar-precio-nota {
  overflow-wrap: anywhere;
}
.modal-editar-precio .editar-precio-opcion span {
  display: flex; flex-direction: column; gap: 3px; min-width: 0;
}
.modal-editar-precio .editar-precio-opcion small {
  color: #9fb3cc; line-height: 1.35;
}
.recordar-costo span {
  display: flex; flex-direction: column; gap: 3px;
}
.recordar-costo small {
  color: #9fb3cc; line-height: 1.35;
}
.rendimiento-ganancia-ref small {
  display: block; color: #5b7088;
}
.crudo-ganancia-total span {
  color: #4a5a6a; font-weight: 700;
}
@media (max-width: 900px) {
  .header-actions button {
    flex: 1 1 105px; justify-content: center;
  }
}
@media (max-width: 768px) {
  .modal-editar-precio .modal-buttons button {
    flex: 1 1 0; min-height: 44px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .rendimientos-container,
  .rendimientos-container * {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}

/* Vista nueva (prop "grande"): letra grande */
/* Renglones en varias columnas para no estirarlos a todo el ancho */
.detalles-clientes-limpio.ppc-grande { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 430px), 1fr)); gap: 0 12px; align-items: start; }
.detalles-clientes-limpio.ppc-grande h5,
.detalles-clientes-limpio.ppc-grande .leyenda-origen-precio { grid-column: 1 / -1; }
.detalles-clientes-limpio.ppc-grande h5 { font-size: 1.15rem; margin-bottom: 8px; }
.detalles-clientes-limpio.ppc-grande .ayuda-editar-precio { font-size: .9rem; }
.detalles-clientes-limpio.ppc-grande .detalle-cliente { padding: 8px 12px; margin-bottom: 8px; font-size: 1.1rem; }
.detalles-clientes-limpio.ppc-grande .cliente-nombre { font-size: 1.25rem; }
.detalles-clientes-limpio.ppc-grande .cliente-kilos { font-size: 1.1rem; color: #475569; }
.detalles-clientes-limpio.ppc-grande .cliente-medida-pdf { max-width: 180px; font-size: .85rem; }
.detalles-clientes-limpio.ppc-grande .cliente-precio { font-size: 1.3rem; }
.detalles-clientes-limpio.ppc-grande .cliente-ganancia { font-size: 1.35rem; }
.detalles-clientes-limpio.ppc-grande .cliente-no-cuenta { font-size: 1rem; }
.detalles-clientes-limpio.ppc-grande .fuente-precio { font-size: 1.5rem; }
.detalles-clientes-limpio.ppc-grande .btn-excluir-venta { width: 38px; height: 38px; font-size: 1.1rem; }
.detalles-clientes-limpio.ppc-grande .leyenda-origen-precio { font-size: .9rem; }
/* Celular: dos renglones por cliente (nombre + kilos/medida arriba; precio, ganancia e iconos abajo)
   para que los textos no se encimen. */
@media (max-width: 640px) {
  .detalles-clientes-limpio.ppc-grande .detalle-cliente,
  .detalles-clientes-limpio.ppc-grande .detalle-cliente.detalle-cliente-con-boton {
    grid-template-columns: minmax(0, 1fr) auto auto auto;
    gap: 4px 12px;
    padding: 8px 10px;
  }
  .detalles-clientes-limpio.ppc-grande .cliente-nombre {
    grid-column: 1 / 3;
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 1.15rem;
  }
  .detalles-clientes-limpio.ppc-grande .cliente-kilos {
    grid-column: 3 / 5;
    flex-direction: row;
    align-items: baseline;
    justify-content: flex-end;
    gap: 6px;
    white-space: nowrap;
  }
  .detalles-clientes-limpio.ppc-grande .cliente-medida-pdf {
    max-width: 120px;
    text-align: right;
  }
  .detalles-clientes-limpio.ppc-grande .cliente-precio { font-size: 1.2rem; }
  .detalles-clientes-limpio.ppc-grande .cliente-ganancia { font-size: 1.2rem; }
  .detalles-clientes-limpio.ppc-grande .btn-excluir-venta { justify-self: end; }
}
</style>
