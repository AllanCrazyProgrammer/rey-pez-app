<template>
<div class="crudo-ganancia-info crudo-analisis" :class="{ 'gcd-ancho': ancho }">
  <!-- Venta: lo que pagan los clientes -->
  <div class="crudo-bloque crudo-bloque-venta">
    <div class="crudo-bloque-titulo">Venta</div>
    <div v-for="fila in filas" :key="fila.clave" class="crudo-fila">
      <span v-color-cliente="fila.cliente" class="crudo-fila-cliente rp-cliente rp-etiqueta">{{ fila.cliente }}</span>
      <span class="crudo-fila-cuenta">
        <template v-if="!fila.precio"><span class="crudo-sin-precio">⚠️ sin precio</span></template>
        <template v-else-if="fila.kilos > 0">{{ formatearNumero(fila.kilos) }} kg × ${{ formatearPrecioVenta(fila.precio) }}</template>
        <template v-else>${{ formatearPrecioVenta(fila.precio) }} /kg</template>
        <span v-if="fila.individual" class="crudo-fuente" title="Precio escrito en el renglón del crudo">📝</span>
      </span>
      <span class="crudo-fila-monto">{{ fila.kilos > 0 && fila.precio ? dineroConSigno(fila.subtotal) : '—' }}</span>
    </div>
    <div v-if="!ganancia.sinKilos" class="crudo-fila crudo-fila-total">
      <span class="crudo-fila-cliente">Total</span>
      <span class="crudo-fila-cuenta">{{ formatearNumero(ganancia.totalKilos) }} kg</span>
      <span class="crudo-fila-monto">{{ dineroConSigno(ganancia.ventaTotal) }}</span>
    </div>
    <p v-if="ganancia.kilosSinPrecio > 0" class="aviso-sin-precio aviso-kilos-sin-precio">
      ⚠️ {{ formatearNumero(ganancia.kilosSinPrecio) }} kg sin precio no entran en la ganancia
      (<span v-for="cliente in ganancia.clientesSinPrecio" :key="cliente" v-color-cliente="cliente" class="rp-cliente rp-etiqueta">{{ cliente }}</span>): ni en la venta ni en el costo.
    </p>
  </div>

  <!-- Costo: kilos de costo × costo por kilo -->
  <div class="crudo-bloque crudo-bloque-costo">
    <div class="crudo-bloque-titulo">Costo</div>
    <template v-if="ganancia.sinKilos">
      <div class="crudo-fila">
        <span class="crudo-fila-cuenta">Costo por kilo</span>
        <span class="crudo-fila-monto">${{ formatearPrecioVenta(ganancia.costoSinSobrecosto) }}</span>
      </div>
      <div class="crudo-fila crudo-fila-cargo" :class="{ 'crudo-fila-apilada': ganancia.cargoCrudo && ganancia.cargoCrudo.modo === 'fletes' }">
        <span class="crudo-fila-cuenta">+ cargo de crudo</span>
        <span class="crudo-fila-monto">{{ textoCargoUnitario(ganancia.cargoCrudo) }}</span>
      </div>
    </template>
    <template v-else>
    <div class="crudo-fila">
      <span class="crudo-fila-cuenta">
        {{ formatearNumero(ganancia.totalKilosCosto) }} kg × ${{ formatearPrecioVenta(ganancia.costoSinSobrecosto) }}
      </span>
      <span class="crudo-fila-monto">{{ dineroConSigno(ganancia.costoProducto) }}</span>
    </div>
    <div class="crudo-fila crudo-fila-cargo">
      <span class="crudo-fila-cuenta">
        + {{ textoCargoCrudo(ganancia.cargoCrudo) }}
      </span>
      <span class="crudo-fila-monto">{{ dineroConSigno(ganancia.cargoCrudo.total) }}</span>
    </div>
    <div class="crudo-fila crudo-fila-total">
      <span class="crudo-fila-cuenta">Costo total</span>
      <span class="crudo-fila-monto">{{ dineroConSigno(ganancia.costoTotal) }}</span>
    </div>
    <div v-if="ganancia.totalKilos > 0" class="crudo-fila crudo-fila-costo-kg">
      <span class="crudo-fila-cuenta">÷ {{ formatearNumero(ganancia.totalKilos) }} kg vendidos = costo por kg</span>
      <span class="crudo-fila-monto">${{ formatearPrecioConDecimales(Math.round((ganancia.costoTotal / ganancia.totalKilos) * 100) / 100) }}</span>
    </div>
    </template>
    <button
      type="button"
      class="costo-fuente-badge costo-fuente-btn"
      :class="'costo-fuente-' + (ganancia.costoFuente || 'ninguno')"
      :title="`${ganancia.costoFuenteTexto} · tocar para cambiar el costo`"
      @click="$emit('editar-costo')"
    >{{ ganancia.costoFuente
      ? `${ganancia.costoFuenteTexto} $${formatearPrecioVenta(ganancia.costoSinSobrecosto)}`
      : 'Sin costo · agregar' }} ✏️</button>
    <button
      type="button"
      class="btn-barco-costo"
      :class="{ elegido: ganancia.barcoCosto, 'sin-ligar': !ganancia.barcoCosto }"
      title="Elegir el barco del inventario de crudos y su costo"
      @click="$emit('editar-costo')"
    >🚢 {{ ganancia.barcoCosto ? `Barco: ${ganancia.barcoCosto.barco}` : 'Sin ligar a tu inventario · ligar barco y costo' }}</button>
    <p
      v-if="ganancia.pesoTaraVenta !== ganancia.pesoTaraCosto"
      class="crudo-nota"
    >
      Las taras de 19 cuentan {{ ganancia.pesoTaraVenta }} kg para la venta y
      {{ ganancia.pesoTaraCosto }} kg para el costo (botón "Pesos").
    </p>
  </div>

  <!-- Sin kilos todavía: estimado por tara -->
  <div
    v-if="ganancia.sinKilos"
    class="crudo-bloque crudo-bloque-ganancia crudo-estimado"
    :class="claseEstimadoCrudo(ganancia.estimado)"
  >
    <div class="crudo-estimado-titulo">{{ ganancia.kilosSinPrecio > 0 ? `Hay ${formatearNumero(ganancia.kilosSinPrecio)} kg pero falta el precio de venta` : 'Sin kilos pesados todavía' }}</div>
    <template v-if="ganancia.estimado">
      <div class="crudo-ganancia-cuenta">
        Una tara de 19: {{ ganancia.pesoTaraCosto }} kg × ${{ formatearPrecioVenta(ganancia.costoSinSobrecosto) }}
        {{ textoCargoEnTara(ganancia.cargoCrudo) }} = {{ dineroConSigno(ganancia.estimado.costoTara) }}
        ÷ {{ ganancia.pesoTaraVenta }} kg vendidos
        = <strong>{{ dineroDecimalesConSigno(ganancia.estimado.costoPorKgVendido) }}/kg</strong>
        <template v-if="ganancia.cargoCrudo.modo === 'fletes'">, más el flete por tara de cada cliente</template>
      </div>
      <div
        v-for="e in ganancia.estimado.porPrecio"
        :key="e.precio + '_' + e.cargoTara"
        class="crudo-estimado-fila"
        :class="e.porKg < 0 ? 'negativo' : 'positivo'"
      >
        <span>
          A ${{ formatearPrecioVenta(e.precio) }}
          <small v-if="e.cargoTara !== null && e.cargoTara !== undefined" class="crudo-estimado-flete">
            <span v-for="cliente in e.clientes" :key="cliente" v-color-cliente="cliente" class="rp-cliente rp-etiqueta">{{ cliente }}</span> · flete {{ dineroDecimalesConSigno(e.cargoTara) }}
          </small>
        </span>
        <strong>{{ dineroDecimalesConSigno(e.porKg) }}/kg</strong>
        <span>{{ dineroConSigno(e.porTara) }} por tara</span>
      </div>
      <p v-if="!ganancia.estimado.porPrecio.length" class="crudo-nota">Ponle precio para ver la ganancia estimada.</p>
    </template>
    <p v-else class="crudo-nota">Agrega el costo (✏️) para estimar la ganancia.</p>
  </div>

  <!-- Resultado: venta - costo -->
  <div
    v-else
    class="crudo-bloque crudo-bloque-ganancia"
    :class="{
      'crudo-ganancia-positiva': ganancia.gananciaTotal > 0,
      'crudo-ganancia-negativa': ganancia.gananciaTotal < 0
    }"
  >
    <div class="crudo-ganancia-cuenta">
      {{ dineroConSigno(ganancia.ventaTotal) }} − {{ dineroConSigno(ganancia.costoTotal) }}
    </div>
    <div class="crudo-ganancia-total">
      <span>Ganancia</span>
      <strong>{{ dineroConSigno(ganancia.gananciaTotal) }}</strong>
    </div>
    <div class="crudo-ganancia-kg">
      {{ dineroConSigno(ganancia.gananciaUnitaria) }} por kg vendido
    </div>
    <p v-if="ganancia.gananciaTotal < 0" class="crudo-nota crudo-nota-perdida">
      El costo por kilo (${{ formatearPrecioConDecimales(ganancia.costoBase) }}) es mayor que el precio
      (${{ formatearPrecioVenta(ganancia.precioVenta) }}). Revisa el costo o el precio.
    </p>
  </div>
</div>
</template>

<script>
import { formatearNumero, formatearPrecioConDecimales } from '@/utils/rendimientosCalculos';
import {
  formatearPrecioVenta, dineroConSigno, dineroDecimalesConSigno, claseEstimadoCrudo
} from './formatoRendimientos';

// Detalle de ganancia de una talla de crudo (venta, costo y resultado). Solo
// presenta: el padre calcula `ganancia`, arma `filas` y abre el editor de costo.
export default {
  name: 'GananciaCrudoDetalle',
  props: {
    ganancia: { type: Object, required: true },
    // Vista nueva: bloques en columnas y letra grande
    ancho: { type: Boolean, default: false },
    // Renglones de venta [{ clave, cliente, precio, kilos, individual, subtotal }]
    filas: { type: Array, default: () => [] },
    // Textos del cargo de crudo (dependen de los pesos configurados en el padre)
    textoCargoCrudo: { type: Function, required: true },
    textoCargoUnitario: { type: Function, required: true },
    textoCargoEnTara: { type: Function, required: true }
  },
  methods: {
    formatearNumero,
    formatearPrecioConDecimales,
    formatearPrecioVenta,
    dineroConSigno,
    dineroDecimalesConSigno,
    claseEstimadoCrudo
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
.aviso-sin-precio {
  margin: 0;
  padding: 0;
}
.crudo-ganancia-info {
  margin-top: 15px;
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
.costo-fuente-badge {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: .72rem;
  font-weight: 600;
  line-height: 1.5;
  white-space: nowrap;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  vertical-align: middle;
  color: #36506b;
  background: #e6edf5;
}
.costo-fuente-manual {
  color: #7a4b00; background: #fff1d6;
}
.costo-fuente-catalogo {
  color: #1d5c3a; background: #e1f4e8;
}
.costo-fuente-embarque {
  color: #36506b; background: #e6edf5;
}
.costo-fuente-ninguno {
  color: #9b1c1c; background: #fde2e2;
}
.modal-editar-precio .editar-precio-opcion span,
.modal-editar-precio .inventario-crudo-barcos,
.modal-editar-precio .inventario-crudo-motivo,
.modal-editar-precio .editar-precio-nota {
  overflow-wrap: anywhere;
}
.modal-editar-precio .editar-precio-medida-pdf strong {
  display: inline-block;
  padding: 1px 9px;
  border-radius: 999px;
  background: rgba(56, 189, 248, .16);
  color: #7dd3fc;
}
.modal-editar-precio .editar-precio-actual strong {
  color: #fff;
}
.modal-editar-precio .editar-precio-opcion span {
  display: flex; flex-direction: column; gap: 3px; min-width: 0;
}
.modal-editar-precio .editar-precio-opcion strong {
  color: #f3f8ff;
}
.modal-editar-precio .editar-precio-opcion small {
  color: #9fb3cc; line-height: 1.35;
}
.btn-barco-costo {
  display: block; width: 100%; margin-top: 6px; padding: 6px 10px; border: 1px dashed #5b8db8; border-radius: 8px; background: #f3f8fd; color: #1f4e79; font-size: .82rem; font-weight: 700; text-align: left; cursor: pointer;
}
.btn-barco-costo:hover {
  background: #e3effa;
}
.btn-barco-costo.elegido {
  border-style: solid; border-color: #2e7d32; background: #edf7ee; color: #1b5e20;
}
.btn-barco-costo.sin-ligar {
  border-color: #d97706; background: #fff7e6; color: #92400e;
}
.btn-barco-costo.sin-ligar:hover {
  background: #ffedcc;
}
button.costo-fuente-btn {
  border: 1px solid transparent;
  cursor: pointer;
  font-family: inherit;
}
button.costo-fuente-btn:hover,
button.costo-fuente-btn:focus-visible {
  border-color: currentColor; outline: none;
}
.recordar-costo span {
  display: flex; flex-direction: column; gap: 3px;
}
.recordar-costo strong {
  color: #f3f8ff;
}
.recordar-costo small {
  color: #9fb3cc; line-height: 1.35;
}
.rendimiento-ganancia-ref strong {
  font-size: 1.05rem;
}
.rendimiento-ganancia-ref small {
  display: block; color: #5b7088;
}
.crudo-analisis {
  display: flex; flex-direction: column; gap: 10px; margin-top: 12px;
}
.crudo-bloque {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid #dde5ee;
  border-radius: 12px;
  background: #fff;
}
.crudo-bloque-titulo {
  margin-bottom: 6px; font-size: .78rem; font-weight: 800; letter-spacing: .04em; text-transform: uppercase;
}
.crudo-bloque-venta .crudo-bloque-titulo {
  color: #1b7f3b;
}
.crudo-bloque-costo .crudo-bloque-titulo {
  color: #b7860b;
}
.crudo-fila {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  gap: 8px;
  align-items: baseline;
  padding: 3px 0;
  font-size: .9rem;
}
.crudo-bloque-costo .crudo-fila {
  grid-template-columns: minmax(0, 1fr) auto;
}
.crudo-fila-cliente {
  overflow: hidden; color: #4a5a6a; text-overflow: ellipsis; white-space: nowrap;
}
.crudo-fila-cuenta {
  color: #2c3e50; white-space: nowrap;
}
.crudo-fila-monto {
  min-width: 72px; color: #1f2a44; font-weight: 700; text-align: right; white-space: nowrap;
}
.crudo-fila-total {
  margin-top: 4px; padding-top: 6px; border-top: 2px solid #1f2a44; font-weight: 800;
}
.crudo-fila-total .crudo-fila-cliente {
  color: #1f2a44;
}
.crudo-fila-cargo .crudo-fila-cuenta {
  min-width: 0; color: #b45309; white-space: normal; overflow-wrap: anywhere; line-height: 1.3;
}
.crudo-fila-apilada {
  grid-template-columns: minmax(0, 1fr) !important; gap: 2px;
}
.crudo-fila-apilada .crudo-fila-monto {
  min-width: 0; text-align: left; white-space: normal; overflow-wrap: anywhere; line-height: 1.35;
}
.crudo-sin-precio {
  color: #b45309; font-weight: 700;
}
.crudo-estimado-titulo {
  margin-bottom: 4px; color: #4a5a6a; font-size: .8rem; font-weight: 800; letter-spacing: .04em; text-transform: uppercase;
}
.crudo-estimado .crudo-ganancia-cuenta {
  line-height: 1.45;
}
.crudo-estimado-fila {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: baseline;
  gap: 4px 12px;
  margin-top: 6px;
  color: #4a5a6a;
  font-size: .85rem;
}
.crudo-estimado-fila strong {
  font-size: 1.25rem;
}
.crudo-estimado-flete {
  display: block; color: #6b7a89; font-size: .72rem;
}
.crudo-estimado-fila.positivo strong {
  color: #1b7f3b;
}
.crudo-estimado-fila.negativo strong {
  color: #c0392b;
}
.crudo-bloque-costo .crudo-fila-total {
  margin-bottom: 6px;
}
.crudo-fuente {
  font-size: .8rem; cursor: help;
}
.crudo-nota {
  margin: 6px 0 0; color: #6c7a89; font-size: .75rem; line-height: 1.35;
}
.crudo-nota-perdida {
  color: #b91c1c; font-weight: 600;
}
.crudo-bloque-ganancia {
  text-align: center; background: #f4f7fb;
}
.crudo-ganancia-cuenta {
  color: #4a5a6a; font-size: .9rem;
}
.crudo-ganancia-total {
  display: flex; justify-content: center; align-items: baseline; gap: 10px; margin-top: 2px;
}
.crudo-ganancia-total span {
  color: #4a5a6a; font-weight: 700;
}
.crudo-ganancia-total strong {
  font-size: 1.6rem;
}
.crudo-ganancia-kg {
  color: #6c7a89; font-size: .8rem;
}
.crudo-ganancia-positiva {
  border-color: #a7dcb9; background: #eefaf2;
}
.crudo-ganancia-positiva .crudo-ganancia-total strong {
  color: #1b7f3b;
}
.crudo-ganancia-negativa {
  border-color: #f3b3b3; background: #fff1f1;
}
.crudo-ganancia-negativa .crudo-ganancia-total strong {
  color: #c0392b;
}
.aviso-kilos-sin-precio {
  margin: 8px 0 0;
  font-size: .82rem;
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

/* Vista nueva (prop "ancho"): bloques en columnas y letra grande */
.crudo-ganancia-info.crudo-analisis.gcd-ancho { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 12px; align-items: start; margin-top: 6px; }
.gcd-ancho .crudo-bloque { margin: 0; }
.gcd-ancho .crudo-bloque-titulo { font-size: 1.05rem; }
.gcd-ancho .crudo-fila, .gcd-ancho .crudo-fila-cuenta, .gcd-ancho .crudo-fila-monto, .gcd-ancho .crudo-fila-cliente { font-size: 1.1rem; }
.gcd-ancho .crudo-ganancia-cuenta { font-size: 1.2rem; }
.gcd-ancho .crudo-ganancia-total { font-size: 1.3rem; }
.gcd-ancho .crudo-ganancia-total strong { font-size: 1.9rem; }
.gcd-ancho .crudo-ganancia-kg, .gcd-ancho .crudo-nota { font-size: 1.05rem; }
.gcd-ancho .costo-fuente-badge, .gcd-ancho .btn-barco-costo { font-size: 1rem; }
</style>
