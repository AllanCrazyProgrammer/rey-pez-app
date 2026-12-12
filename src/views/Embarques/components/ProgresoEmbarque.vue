<template>
  <section
    class="progreso-embarque"
    :class="{ 'progreso-embarque--completo': progreso.completo, 'progreso-embarque--sin-pedido': !progreso.tienePedido }"
    aria-labelledby="avance-embarque"
  >
    <h2 class="progreso-embarque__nombre" id="avance-embarque">
      <i class="fas" :class="progreso.completo ? 'fa-check-circle' : 'fa-balance-scale'" aria-hidden="true"></i>
      Avance del pedido
    </h2>
    <p class="progreso-embarque__detalle">
      <span class="progreso-embarque__limpio">
        Limpio {{ formatear(progreso.pesadoLimpio) }} / {{ formatear(progreso.pedidoLimpio) }} kg
      </span>
      <span class="progreso-embarque__crudo">
        Crudo {{ formatear(progreso.pesadoCrudo) }} / {{ formatear(progreso.pedidoCrudo) }} kg
      </span>
    </p>
    <div class="progreso-embarque__porcentaje" aria-hidden="true">
      {{ progreso.porcentaje }}<span>%</span>
    </div>
    <div
      class="progreso-embarque__pista"
      role="progressbar"
      :aria-valuenow="progreso.porcentaje"
      aria-valuemin="0"
      aria-valuemax="100"
      aria-labelledby="avance-embarque"
      aria-describedby="estado-embarque"
    >
      <div class="progreso-embarque__relleno progreso-embarque__relleno--limpio" :style="{ width: anchoLimpio + '%' }"></div>
      <div class="progreso-embarque__relleno progreso-embarque__relleno--crudo" :style="{ width: anchoCrudo + '%' }"></div>
    </div>
    <p class="progreso-embarque__estado" id="estado-embarque" role="status">
      <template v-if="cargando">Cargando el pedido del día…</template>
      <template v-else-if="!progreso.tienePedido">El avance se activará cuando haya un pedido del día.</template>
      <template v-else-if="progreso.completo">¡Embarque completo! Todo lo pedido ya está pesado.</template>
      <template v-else>
        Pesado {{ formatear(progreso.pesadoTotal) }} de {{ formatear(progreso.pedidoTotal) }} kg
        · <strong>Faltan {{ formatear(progreso.faltante) }} kg</strong>
      </template>
    </p>
  </section>
</template>

<script>
import { calcularProgresoEmbarque } from '@/utils/progresoEmbarque';
import { formatearKilos } from '@/utils/embarqueTotales';

export default {
  name: 'ProgresoEmbarque',
  props: {
    // Totales ya pesados en el embarque, con la forma de resumenEmbarque:
    // { limpio: { taras, kilos }, crudo: { taras, kilos } }.
    pesado: { type: Object, default: () => ({ limpio: { taras: 0, kilos: 0 }, crudo: { taras: 0, kilos: 0 } }) },
    // Índice de pedidos limpios del día (pedidoReferenciaPorCliente).
    pedidoLimpio: { type: Object, default: () => ({}) },
    // Índice de pedidos crudos del día (pedidoReferenciaCrudosPorCliente).
    pedidoCrudo: { type: Object, default: () => ({}) },
    cargando: { type: Boolean, default: false },
  },
  computed: {
    progreso() {
      return calcularProgresoEmbarque(this.pesado, this.pedidoLimpio, this.pedidoCrudo);
    },
    // Anchos del relleno de dos tonos, en % del pedido total. Si lo pesado
    // supera lo pedido, se reescala para que la barra nunca pase del 100 %.
    anchos() {
      const total = this.progreso.pedidoTotal;
      if (!(total > 0)) return { limpio: 0, crudo: 0 };
      const limpio = (this.progreso.pesadoLimpio / total) * 100;
      const crudo = (this.progreso.pesadoCrudo / total) * 100;
      const suma = limpio + crudo;
      if (suma <= 100) return { limpio, crudo };
      const factor = 100 / suma;
      return { limpio: limpio * factor, crudo: crudo * factor };
    },
    anchoLimpio() { return this.anchos.limpio; },
    anchoCrudo() { return this.anchos.crudo; },
  },
  methods: {
    formatear(kilos) { return formatearKilos(kilos); },
  },
};
</script>

<style scoped>
.progreso-embarque {
  display: grid;
  grid-template-columns: auto 1fr auto;
  grid-template-areas:
    "titulo detalle porcentaje"
    "barra barra porcentaje"
    "estado estado porcentaje";
  align-items: center;
  gap: 7px 16px;
  padding: 12px 16px;
  border: 1px solid var(--borde);
  border-radius: 8px;
  background: var(--panel);
  box-shadow: inset 0 1px #ffffff12, 0 3px #050819;
  color: var(--texto);
  font-variant-numeric: tabular-nums;
}
.progreso-embarque__nombre {
  grid-area: titulo;
  margin: 0;
  font: italic 900 1rem/1.2 system-ui, sans-serif;
  text-transform: uppercase;
  letter-spacing: -.02em;
}
.progreso-embarque__nombre i { margin-right: 4px; color: var(--oro); }
.progreso-embarque__detalle,
.progreso-embarque__estado {
  margin: 0;
  font-size: .87rem;
  line-height: 1.35;
}
.progreso-embarque__detalle {
  grid-area: detalle;
  display: flex;
  flex-wrap: wrap;
  gap: 3px 16px;
  justify-content: flex-end;
}
.progreso-embarque__detalle span {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.progreso-embarque__detalle span::before {
  content: '';
  width: 9px;
  height: 9px;
  flex-shrink: 0;
  background: currentColor;
}
.progreso-embarque__limpio { color: #69efd8; }
.progreso-embarque__crudo { color: #c4adff; }
.progreso-embarque__porcentaje {
  grid-area: porcentaje;
  color: var(--oro);
  font: 900 italic 2rem/1.1 'Orbitron', system-ui, sans-serif;
  text-shadow: 1px 3px #070b1d;
  letter-spacing: -.04em;
}
.progreso-embarque__porcentaje span { font-size: .64em; }
.progreso-embarque__pista {
  grid-area: barra;
  display: flex;
  position: relative;
  height: 16px;
  border: 2px solid #090d20;
  outline: 1px solid #465682;
  background: #2b385d;
  border-radius: 2px;
}
.progreso-embarque__pista::after {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(to left, transparent 0 calc(2.5% - 2px), #090d20 calc(2.5% - 2px) 2.5%);
}
.progreso-embarque__relleno {
  box-shadow: inset 0 3px #ffffff40, inset 0 -2px #08132942;
  transition: width .3s ease;
}
.progreso-embarque__relleno--limpio { background: #43edce; }
.progreso-embarque__relleno--crudo { background: var(--violeta); }
.progreso-embarque__estado { grid-area: estado; color: var(--texto-suave); }
.progreso-embarque__estado strong { color: var(--texto); }
.progreso-embarque--completo { border-color: #43edce; }
.progreso-embarque--completo .progreso-embarque__estado { color: #69efd8; }
.progreso-embarque--sin-pedido .progreso-embarque__porcentaje { color: var(--texto-suave); }

@media (max-width: 960px) {
  .progreso-embarque {
    padding: 10px;
    grid-template-columns: 1fr auto;
    grid-template-areas:
      "titulo porcentaje"
      "barra barra"
      "detalle detalle"
      "estado estado";
    gap: 6px;
  }
  .progreso-embarque__detalle { justify-content: space-between; }
  .progreso-embarque__porcentaje { font-size: 1.4rem; }
  .progreso-embarque__estado,
  .progreso-embarque__detalle { font-size: .83rem; }
}
@media (prefers-reduced-motion: reduce) {
  .progreso-embarque__relleno { transition: none; }
}
</style>
