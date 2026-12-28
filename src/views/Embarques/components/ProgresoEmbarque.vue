<template>
  <section
    class="progreso-embarque"
    :class="{ 'progreso-embarque--completo': completo, 'progreso-embarque--sin-pedido': !avance.total }"
    aria-labelledby="avance-embarque"
  >
    <div class="control-avance">
      <h2 class="progreso-embarque__nombre" id="avance-embarque">Avance del pedido</h2>
      <div class="modos" role="group" aria-label="Calcular avance por">
        <button type="button" :aria-pressed="porMedida ? 'true' : 'false'" @click="porMedida = true">Medidas</button>
        <button type="button" :aria-pressed="!porMedida ? 'true' : 'false'" @click="porMedida = false">Peso</button>
      </div>
    </div>
    <p class="progreso-embarque__detalle">
      <span class="progreso-embarque__limpio">
        Limpio {{ formatear(avance.limpio) }} / {{ formatear(avance.pedidoLimpio) }}{{ porMedida ? '' : ' kg' }}
      </span>
      <span class="progreso-embarque__crudo">
        Crudo {{ formatear(avance.crudo) }} / {{ formatear(avance.pedidoCrudo) }}{{ porMedida ? '' : ' kg' }}
      </span>
    </p>
    <div class="progreso-embarque__porcentaje" aria-hidden="true">
      {{ avance.porcentaje }}<span>%</span>
    </div>
    <div
      class="progreso-embarque__pista"
      role="progressbar"
      :aria-valuenow="avance.porcentaje"
      :aria-valuetext="avance.porcentaje + (porMedida ? ' % de las medidas' : ' % del peso total')"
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
      <template v-else-if="!confirmado">Pedido del día sin confirmar.</template>
      <template v-else-if="!avance.total">Sin cantidades pedidas para este día.</template>
      <template v-else-if="porMedida">
        {{ revision.cubiertas }} de {{ revision.pedidas }} {{ revision.pedidas === 1 ? 'medida cubierta' : 'medidas cubiertas' }}
      </template>
      <template v-else>
        Peso total {{ formatear(progreso.pesadoTotal) }} de {{ formatear(progreso.pedidoTotal) }} kg
        <template v-if="progreso.faltante"> · Faltan {{ formatear(progreso.faltante) }} kg de peso total</template>
      </template>
      <button v-if="!cargando && (revision.faltantes.length || revision.excedentes.length)" type="button" aria-haspopup="dialog"
          class="ver-faltantes" @click="$emit('revisar-pedido')">
        <template v-if="revision.faltantes.length">
          Ver {{ revision.faltantes.length }} {{ revision.faltantes.length === 1 ? 'medida pendiente' : 'medidas pendientes' }}
        </template>
        <template v-else>Ver {{ revision.excedentes.length }} {{ revision.excedentes.length === 1 ? 'excedente' : 'excedentes' }}</template>
      </button>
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
    pedidosSinCliente: { type: Array, default: () => [] },
    cargando: { type: Boolean, default: false },
    confirmado: Boolean,
    revision: { type: Object, required: true },
  },
  data() { return { porMedida: true }; },
  computed: {
    completo() {
      return this.confirmado && !this.cargando && this.avance.total > 0 &&
        !this.revision.faltantes.length && (this.porMedida || this.progreso.completo);
    },
    avance() {
      if (this.cargando) return { limpio: 0, crudo: 0, pedidoLimpio: 0, pedidoCrudo: 0, total: 0, porcentaje: 0 };
      if (this.porMedida) return this.revision.avance;
      const { pesadoLimpio, pesadoCrudo, pedidoLimpio, pedidoCrudo, pedidoTotal, porcentaje } = this.progreso;
      return { limpio: pesadoLimpio, crudo: pesadoCrudo, pedidoLimpio, pedidoCrudo, total: pedidoTotal, porcentaje };
    },
    progreso() {
      // Incluir el mismo pedido del día en ambos modos, sin crear fichas en el editor.
      const limpio = { ...this.pedidoLimpio }, crudo = { ...this.pedidoCrudo };
      for (const pedido of this.pedidosSinCliente) {
        if (pedido.limpio) limpio[pedido.id] = pedido.limpio;
        if (pedido.crudo) crudo[pedido.id] = pedido.crudo;
      }
      return calcularProgresoEmbarque(this.pesado, limpio, crudo);
    },
    // Anchos del relleno de dos tonos, en % del pedido total. Si lo pesado
    // supera lo pedido, se reescala para que la barra nunca pase del 100 %.
    anchos() {
      const total = this.avance.total;
      if (!(total > 0)) return { limpio: 0, crudo: 0 };
      const limpio = (this.avance.limpio / total) * 100;
      const crudo = (this.avance.crudo / total) * 100;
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
.control-avance {
  grid-area: titulo;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 16px;
}
.modos { display: flex; gap: 3px; padding: 3px; background: var(--bg-profundo); border-radius: 7px; }
.modos button {
  padding: 6px 10px;
  font-size: .88rem;
  font-weight: bold;
  border: 0;
  border-radius: 5px;
  background: none;
  color: var(--texto-suave);
}
.modos [aria-pressed="true"] {
  background: var(--rp-principal, #71efda);
  color: var(--rp-sobre-principal, #0b1730);
}
.modos button:focus-visible { outline: 2px solid var(--texto); }
.progreso-embarque__nombre {
  margin: 0;
  font: italic 900 1rem/1.2 system-ui, sans-serif;
  text-transform: uppercase;
  letter-spacing: -.02em;
}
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
.ver-faltantes {
  border: none;
  padding: 4px 6px;
  color: var(--tara-parcial, var(--oro));
  background: none;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
}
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
  .modos button { min-height: 40px; }
  .progreso-embarque__porcentaje { font-size: 1.4rem; }
  .progreso-embarque__estado,
  .progreso-embarque__detalle { font-size: .83rem; }
}
@media (prefers-reduced-motion: reduce) {
  .progreso-embarque__relleno { transition: none; }
}
</style>
