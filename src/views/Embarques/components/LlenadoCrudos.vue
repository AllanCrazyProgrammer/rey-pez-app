<template>
  <dialog ref="dialogo" class="llenado-crudos" aria-labelledby="titulo-crudos" @cancel.prevent="cerrar">
    <header v-if="abierto" class="cabecera">
      <button type="button" class="volver" @click="cerrar">
        <i class="fas fa-arrow-left" aria-hidden="true"></i> Medidas
      </button>
      <h2 id="titulo-crudos">Pedido de crudos <time :datetime="fechaEmbarque">{{ fechaEmbarque }}</time></h2>
      <span v-if="embarqueBloqueado" class="protegido"><i class="fas fa-lock" aria-hidden="true"></i> Protegido</span>
      <span v-else class="estado" role="status">{{ estadoGuardado }}</span>
    </header>

    <section v-if="abierto" class="hoja" aria-label="Pedido de crudos por cliente y talla">
      <div class="resumen">
        <strong v-if="tabla.total.pedido">Taras cargadas / pedidas <b>{{ tabla.total.taras }} / {{ tabla.total.pedido }}</b></strong>
        <strong v-else>Taras cargadas <b>{{ tabla.total.taras }}</b></strong>
        <span v-if="cargando" role="status">Consultando pedido…</span>
        <label v-if="hayClientesSinDatos">
          <input type="checkbox" v-model="verTodos"> Todos los clientes
        </label>
      </div>
      <div ref="tablaScroll" class="tabla-scroll" tabindex="0" role="region" aria-label="Tabla de crudos">
        <table aria-label="Taras cargadas y pedidas por talla">
          <thead>
            <tr>
              <th scope="col">Cliente</th>
              <th v-for="columna in tabla.columnas" :key="columna.clave" scope="col">{{ columna.talla || 'Sin talla' }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="fila in filasVisibles" :key="fila.id" v-color-cliente="fila">
              <th class="rp-cliente" scope="row">
                <button type="button" class="nombre" :aria-pressed="fila.id === clienteId ? 'true' : 'false'"
                    @click="seleccionar(fila.id)">
                  {{ fila.id === '1' && fila.nombre === 'Joselito' ? '8a' : fila.nombre }}
                </button>
              </th>
              <td v-for="celda in fila.celdas" :key="celda.clave"
                  :class="{
                    pendiente: celda.pedido && !celda.taras,
                    parcial: celda.pedido && celda.taras && !celda.cubierto,
                    completa: celda.cubierto
                  }">
                <div class="celda" @contextmenu="abrirBarco($event, fila, celda)" :class="{
                    seleccionada: fila.id === clienteId && celda.items.some(item => item.id === itemId),
                    multiple: !embarqueBloqueado && celda.items.length > 1
                  }">
                  <span v-if="celda.pedido || celda.items.length" class="avance">
                    {{ celda.taras }}<span v-if="celda.pedido" class="pedido"> / {{ celda.pedido }}</span>
                    <i v-if="celda.cubierto" class="fas fa-check" aria-hidden="true"></i>
                  </span>
                  <span v-else-if="!embarqueBloqueado && celda.talla" class="mas" aria-hidden="true">+</span>
                  <small v-if="embarqueBloqueado && celda.barcos" :title="celda.barcos">{{ celda.barcos }}</small>
                  <button v-if="embarqueBloqueado" type="button" class="ver-celda" :disabled="!celda.items.length"
                      :aria-label="etiquetaCelda(fila, celda)" @click="seleccionarCelda(fila, celda.items[0])"></button>
                  <template v-else-if="celda.talla || celda.items.length">
                    <!-- Conservar el mismo campo y el foco al crear la primera partida. -->
                    <div v-for="(item, index) in (celda.items.length ? celda.items : [null])"
                        :key="celda.items.length > 1 ? item.id : 'unico'" class="campo-taras"
                        @mousedown.right.prevent @contextmenu.stop="abrirBarco($event, fila, celda, item)">
                      <input type="text" class="taras-celda" placeholder="Ej. 5-19"
                        :id="item && 'taras-celda-' + item.id"
                        autocomplete="off" spellcheck="false" enterkeyhint="done"
                        :title="(item && item.barco ? item.barco + ' · ' : '') + 'Clic derecho para editar el barco'"
                        aria-keyshortcuts="Shift+F10"
                        :value="item && item.taras" :aria-label="etiquetaCelda(fila, celda, item, index)"
                        v-campo-colaborativo="presenciaCampo(fila, item, 'taras')"
                        @focus="seleccionarCelda(fila, item); $event.target.select()"
                        @input="escribirCampo(fila, celda, item, 'taras', $event.target.value)"
                        @keydown.shift.f10.prevent="abrirBarco($event, fila, celda, item)"
                        @touchstart.passive="inicioPulsacion = $event.touches.length === 1 ? $event.timeStamp : null"
                        @touchmove.passive="inicioPulsacion = null" @touchcancel="inicioPulsacion = null"
                        @touchend="terminarPulsacion($event, fila, celda, item)"
                        @keydown.enter.prevent="$event.target.blur()"
                        @keydown.esc.stop.prevent="$event.target.blur()">
                      <input v-if="editandoBarco(fila, celda, item)" type="text" class="barco-celda"
                        placeholder="Barco" autocomplete="off" spellcheck="false" enterkeyhint="done"
                        :aria-label="'Barco de ' + fila.nombre + ', ' + (celda.talla || 'sin talla') + (celda.items.length > 1 ? ', fila ' + (index + 1) : '')"
                        :value="item && item.barco" v-campo-colaborativo="presenciaCampo(fila, item, 'barco')"
                        @focus="seleccionarCelda(fila, item); $event.target.select()"
                        @input="escribirCampo(fila, celda, item, 'barco', $event.target.value)"
                        @mousedown.right.stop @contextmenu.stop @blur="edicionBarco = null"
                        @keydown.enter.prevent="$event.target.blur()"
                        @keydown.esc.stop.prevent="$event.target.blur()">
                      <label v-else-if="item && (item.barco || celda.items.length > 1)"
                          :for="'taras-celda-' + item.id" :title="item.barco">
                        <small>{{ item.barco || 'Barco ' + (index + 1) }}</small>
                      </label>
                    </div>
                  </template>
                </div>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="total">
              <th scope="row">Taras</th>
              <td v-for="c in tabla.columnas" :key="c.clave">{{ c.taras }}<span v-if="c.pedido"> / {{ c.pedido }}</span></td>
            </tr>
            <tr v-if="tabla.total.pedido" class="kilos-pedido">
              <th scope="row">Kg pedido</th>
              <td v-for="c in tabla.columnas" :key="c.clave">{{ kilosPedido(c.pedido) }}</td>
            </tr>
            <tr class="kilos">
              <th scope="row">Kg embarque</th>
              <td v-for="c in tabla.columnas" :key="c.clave">{{ formatearKilos(c.kilos) }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>

    <section class="captura" aria-label="Captura por cliente">
      <div v-if="abierto && cliente" class="captura-cabecera" v-color-cliente="cliente">
        <h3 class="rp-cliente rp-etiqueta">{{ cliente.nombre }}</h3>
        <strong>{{ totalesCliente.taras }} T · {{ formatearKilos(totalesCliente.kilos) }} kg</strong>
        <span v-if="cliente.id === '4'">Venta</span>
        <button v-if="!embarqueBloqueado" type="button" @click="agregar(cliente, cliente.grupos.length)">
          {{ cliente.grupos.length ? '+ Agregar crudo' : '+ Agregar talla' }}
        </button>
      </div>
      <div ref="renglones" class="renglones">
        <p v-if="abierto && cliente && !cliente.grupos.length" class="vacio">
          {{ embarqueBloqueado ? 'Sin crudos registrados.' : 'Selecciona una celda de la tabla para capturar las taras de esa talla.' }}
        </p>
        <!-- Mantener cada bloque montado para asignar precios al generar el
             esqueleto o recibir el catálogo, incluso con el diálogo cerrado. -->
        <template v-for="fila in clientes">
          <CrudoItem v-for="(crudo, index) in fila.grupos" :key="crudo.id"
            :visible="abierto && clienteId === fila.id" :varios-grupos="fila.grupos.length > 1"
            :crudo="crudo" :crudo-index="index" :cliente-id="fila.id" :nombre-cliente="fila.nombre"
            :resumen="fila.resumen" :embarque-bloqueado="embarqueBloqueado"
            :precios-actuales="preciosActuales" :fecha-embarque="fechaEmbarque"
            :editores-colaboracion="editoresColaboracion"
            @enfocar="itemId = $event"
            @update:crudo="$emit('update:crudos', fila.id, fila.grupos)"
            @agregar-crudo-item="agregar(fila, index)"
            @eliminar-crudo="$emit('eliminar-crudo', index, fila.id)"
            @mostrar-modal-precio="$emit('mostrar-modal-precio', $event)" />
        </template>
      </div>
    </section>
  </dialog>
</template>

<script>
import CrudoItem from './CrudoItem.vue';
import campoColaborativo from '@/directives/campoColaborativo';
import { tablaCrudos } from '@/utils/embarqueCrudos';
import { formatearKilos, totalesCrudo } from '@/utils/embarqueTotales';
import { KILOS_POR_TARA_CRUDO } from '@/utils/progresoEmbarque';

export default {
  name: 'LlenadoCrudos',
  components: { CrudoItem },
  directives: { campoColaborativo },
  props: {
    clientes: { type: Object, required: true },
    fechaEmbarque: String,
    embarqueBloqueado: Boolean,
    cargando: Boolean,
    estadoGuardado: String,
    preciosActuales: Array,
    editoresColaboracion: Array
  },
  data() {
    return { abierto: false, clienteId: null, itemId: null, verTodos: false, edicionBarco: null, inicioPulsacion: null };
  },
  computed: {
    tabla() { return tablaCrudos(Object.values(this.clientes)); },
    cliente() { return this.clientes[this.clienteId]; },
    totalesCliente() { return totalesCrudo(this.cliente?.grupos); },
    hayClientesSinDatos() {
      return this.tabla.filas.some(f => f.resumen.size) && this.tabla.filas.some(f => !f.resumen.size);
    },
    filasVisibles() {
      if (this.verTodos || !this.hayClientesSinDatos) return this.tabla.filas;
      return this.tabla.filas.filter(f => f.resumen.size || f.id === this.clienteId);
    }
  },
  methods: {
    formatearKilos,
    kilosPedido(taras) { return formatearKilos(taras * KILOS_POR_TARA_CRUDO); },
    etiquetaCelda(fila, celda, item, index) {
      const accion = this.embarqueBloqueado ? 'Ver' : 'Taras de';
      const barco = item?.barco || (item && celda.items.length > 1 ? 'Barco ' + (index + 1) : '');
      return `${accion} ${celda.talla || 'sin talla'} de ${fila.nombre}${barco ? ', ' + barco : ''}, ${celda.taras} taras cargadas, ${celda.pedido} pedidas`;
    },
    presenciaCampo(fila, item, campo) {
      if (!item) return null;
      const grupo = fila.grupos.find(g => g.items?.includes(item));
      return {
        campo: { tipo: 'crudo', crudoId: grupo.id, itemId: item.id, campo },
        editores: this.editoresColaboracion
      };
    },
    abrir(id) {
      const filas = this.tabla.filas;
      const inicial = this.clientes[id] || filas.find(f => f.resumen.size) || filas[0];
      this.verTodos = !filas.some(f => f.resumen.size);
      this.abierto = true;
      this.seleccionar(inicial?.id);
      this.$nextTick(() => this.$refs.dialogo.showModal());
    },
    cerrar() {
      this.$refs.dialogo.close();
      this.edicionBarco = null;
      this.abierto = false;
    },
    seleccionar(id) {
      this.clienteId = id;
      this.itemId = null;
      this.$refs.renglones.scrollTop = 0;
    },
    seleccionarCelda(fila, item) {
      this.seleccionar(fila.id);
      if (item) this.itemId = item.id;
      this.$nextTick(() => {
        // Reservar el espacio de los encabezados fijos al navegar con Tab o tocar el borde.
        const tabla = this.$refs.tablaScroll;
        const campo = tabla?.querySelector('.campo-taras input:focus');
        if (campo) {
          const esquina = tabla.querySelector('thead th');
          tabla.style.scrollPadding = `${esquina.offsetHeight}px 0 0 ${esquina.offsetWidth}px`;
          campo.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        if (!item) return;
        // Desplazar sólo el detalle, sin quitar el foco ni mover la tabla.
        const detalle = this.renglon(item);
        const panel = this.$refs.renglones;
        if (detalle) panel.scrollTop += detalle.getBoundingClientRect().top - panel.getBoundingClientRect().top;
      });
    },
    terminarPulsacion(evento, fila, celda, item) {
      const inicio = this.inicioPulsacion;
      this.inicioPulsacion = null;
      if (inicio !== null && evento.timeStamp - inicio >= 500) this.abrirBarco(evento, fila, celda, item);
    },
    abrirBarco(evento, fila, celda, item = celda.items[0]) {
      if (this.embarqueBloqueado || (!item && !celda.talla)) return;
      // Chrome también dispara contextmenu al seleccionar las taras con un toque corto.
      if (evento.pointerType === 'touch') {
        if (this.inicioPulsacion !== null) evento.preventDefault();
        return;
      }
      evento.preventDefault();
      this.$refs.tablaScroll.querySelector('.barco-celda:focus')?.blur();
      this.edicionBarco = { clienteId: fila.id, clave: celda.clave, itemId: item?.id };
      this.$nextTick(() => {
        this.$refs.tablaScroll?.querySelector('.barco-celda')?.focus({ preventScroll: true });
      });
    },
    editandoBarco(fila, celda, item) {
      const edicion = this.edicionBarco;
      if (!edicion || edicion.clienteId !== fila.id || edicion.clave !== celda.clave) return false;
      // Una celda vacía adquiere su ID al escribir el primer carácter.
      return edicion.itemId ? edicion.itemId === item?.id : celda.items.length <= 1;
    },
    escribirCampo(fila, celda, item, campo, valor) {
      if (this.embarqueBloqueado) return;
      if (item) {
        this.$set(item, campo, valor);
        this.$emit('update:crudos', fila.id, fila.grupos);
      } else if (celda.talla && valor.trim()) {
        this.$emit('agregar-crudo-item', fila.id, 0, celda.talla, celda.pedido, { [campo]: valor });
        this.$nextTick(() => {
          const nuevo = this.clientes[fila.id]?.resumen.get(celda.clave)?.items[0];
          if (nuevo && this.clienteId === fila.id) this.seleccionarCelda(fila, nuevo);
        });
      }
    },
    agregar(fila, index) {
      if (this.embarqueBloqueado) return;
      this.$emit('agregar-crudo-item', fila.id, index);
      this.$nextTick(() => {
        const items = this.clientes[fila.id]?.grupos[index]?.items;
        if (items?.length) this.enfocar(items[items.length - 1]);
      });
    },
    renglon(item) {
      const filas = this.$refs.renglones.querySelectorAll('[data-item-id]');
      return [...filas].find(el => el.dataset.itemId === String(item.id));
    },
    enfocar(item) {
      this.itemId = item.id;
      this.$nextTick(() => {
        const fila = this.renglon(item);
        if (!fila) return;
        fila.scrollIntoView({ block: 'nearest' });
        const campo = fila.querySelector(item.talla || item.medida ? '.taras-input' : '.talla-select');
        campo?.scrollIntoView({ block: 'nearest' });
        campo?.focus({ preventScroll: true });
        campo?.select?.();
      });
    }
  }
};
</script>

<style scoped>
.llenado-crudos {
  --listo: #6ceda7;
  --campo: #0a1229;
  --margen: clamp(10px, 2vw, 32px);
  position: fixed;
  inset: 0;
  margin: 0;
  padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  border: 0;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  background: var(--panel);
  color: var(--texto);
  font: 16px/1.25 system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  overscroll-behavior: contain;
  overflow: hidden;
}
.llenado-crudos[open] { display: flex; flex-direction: column; }
.llenado-crudos:not([open]) { display: none; }
.llenado-crudos::backdrop { background: var(--bg-profundo); }
.llenado-crudos ::v-deep button { margin: 0; cursor: pointer; }
.llenado-crudos ::v-deep :disabled { cursor: not-allowed; opacity: .7; }
.llenado-crudos ::v-deep :focus-visible { outline: 3px solid var(--oro); outline-offset: 1px; }
.cabecera, .captura-cabecera, .resumen {
  display: flex;
  align-items: center;
  flex: none;
  gap: 10px 18px;
  padding: 10px var(--margen);
}
.cabecera { background: var(--bg-profundo); }
.cabecera h2 { margin: 0; font-size: clamp(20px, 2vw, 29px); font-weight: 800; }
.cabecera time { color: var(--texto-suave); font-size: .8em; font-weight: 550; margin-left: .4em; }
.cabecera span { margin-left: auto; font-size: 14px; font-weight: 650; color: var(--cian); }
.cabecera .protegido { color: var(--oro); }
.cabecera button, .captura-cabecera button {
  min-height: 44px;
  border-radius: 6px;
  padding: 6px 12px;
  background: #27365f;
  border: 1px solid #7185b2;
  color: var(--texto);
  font-size: 15px;
  font-weight: 700;
}
.cabecera button i { margin-right: 5px; }
.cabecera button:hover, .captura ::v-deep button:enabled:hover { filter: brightness(1.2); }
.hoja {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  padding: 0 var(--margen) 14px;
  background: var(--bg-profundo);
  color: var(--texto);
  color-scheme: dark;
}
.resumen { padding-inline: 0; flex-wrap: wrap; font-size: clamp(15px, 1.4vw, 20px); color: var(--texto-suave); }
.resumen b { font-size: 1.2em; margin-left: 3px; color: var(--cian); }
.resumen label { display: inline-flex; align-items: center; gap: 7px; margin: 0 0 0 auto; font-size: 14px; cursor: pointer; }
.resumen input { height: 18px; width: 18px; accent-color: var(--cian); }
.tabla-scroll { min-height: 0; overflow: auto; overscroll-behavior: contain; }
@media (min-height: 760px) {
  .tabla-scroll { flex: 1; }
  table { height: 100%; }
  thead, tfoot { height: 1px; }
}
table {
  width: 100%;
  color: var(--texto);
  background: var(--panel);
  border-collapse: separate;
  border-spacing: 0;
  font-size: clamp(16px, 1.45vw, 23px);
  line-height: 1.15;
  text-align: center;
}
th, td { padding: 0; border-right: 1px solid var(--borde); border-bottom: 1px solid var(--borde); vertical-align: middle; }
th { font-weight: 800; }
tr > :first-child { position: sticky; left: 0; z-index: 1; border-left: 1px solid var(--borde); min-width: 106px; }
thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  padding: 12px 6px;
  border-top: 1px solid var(--borde);
  background: var(--panel-claro);
  box-shadow: inset 0 2px #ffffff12;
}
thead th:first-child { z-index: 3; }
thead th:not(:first-child) { min-width: 108px; max-width: 240px; overflow-wrap: anywhere; }
tbody th, tbody td { height: 1px; }
tbody .nombre, .celda {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-height: clamp(44px, 6vh, 86px);
  padding: 4px 6px;
  margin: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 750;
}
.nombre { min-width: 105px; max-width: 190px; overflow-wrap: anywhere; }
.nombre[aria-pressed="true"] { box-shadow: inset 0 0 0 3px var(--cliente-tinta); }
.celda { position: relative; isolation: isolate; display: flex; flex-direction: column; justify-content: center; }
.celda small {
  display: block;
  max-width: clamp(104px, 11vw, 230px);
  margin: 3px auto 0;
  font-size: .68em;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.celda .pedido { font-weight: 550; }
.celda .mas { color: #91a4cc; font-size: 19px; font-weight: 450; }
.campo-taras, .campo-taras label { display: block; margin: 0; }
.campo-taras label { cursor: text; }
.taras-celda, .barco-celda {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  padding: 3px;
  border: 1px solid var(--borde);
  border-radius: 5px;
  background: var(--campo);
  color: var(--texto);
  caret-color: var(--cian);
  font: inherit;
  text-align: center;
}
.campo-taras input::placeholder { color: var(--texto-suave); font-weight: 500; font-size: 16px; }
.barco-celda {
  position: relative;
  display: block;
  width: 0;
  min-width: 100%;
  height: 29px;
  margin-top: 3px;
  font-size: 15px;
  font-weight: 550;
}
.multiple .taras-celda { width: 0; min-width: 100%; height: 40px; margin-top: 3px; }
.multiple .campo-taras + .campo-taras { margin-top: 5px; border-top: 1px solid var(--borde); }
.multiple small { color: var(--texto-suave); font-size: max(12px, .68em); }
.ver-celda, .celda:not(.multiple) .taras-celda {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: 0;
}
.ver-celda, .celda:not(.multiple) .taras-celda:not(:focus) {
  background: transparent;
  color: transparent;
}
.celda:not(.multiple) .taras-celda:not(:focus)::placeholder { color: transparent; }
.celda:not(.multiple) .avance ~ .campo-taras .taras-celda:focus { padding-bottom: 17px; }
.celda:not(.multiple):has(.taras-celda:focus) .avance {
  position: absolute;
  inset: auto 0 4px;
  z-index: 1;
  pointer-events: none;
  font-size: 12px;
}
.llenado-crudos .campo-taras input:focus { outline: 2px solid var(--cian); outline-offset: -2px; }
.pendiente { color: #ffadba; background: #352039; }
.parcial { color: #ffbc82; background: #402d25; }
.completa { color: var(--listo); background: #123d37; }
.celda i { font-size: .8em; margin-left: 5px; }
@media (hover: hover) {
  .celda:hover { background: #ffffff0d; box-shadow: inset 0 0 0 2px var(--texto-suave); }
  .celda:hover .mas { color: var(--cian); }
}
.celda.seleccionada { box-shadow: inset 0 0 0 3px var(--violeta); }
.llenado-crudos tbody button:focus-visible { outline-offset: -3px; }
tfoot th, tfoot td { padding: 6px; font-size: .92em; font-weight: 750; }
tfoot th { font-size: .82em; }
.total > * { background: #27365f; color: var(--texto); box-shadow: inset 0 2px #526796; }
.kilos-pedido > * { color: #dfd2ff; background: #2b2348; }
.kilos > * { color: #91ffd8; background: #123943; }
.captura { display: flex; flex-direction: column; max-height: 37%; padding-bottom: 6px; }
.captura-cabecera { padding-block: 7px; border-bottom: 1px solid var(--borde); }
.captura-cabecera h3 { margin: 0; font-size: 19px; }
.captura-cabecera strong { color: var(--cian); }
.captura-cabecera button { margin-left: auto; }
.renglones { padding: 0 var(--margen); overflow: auto; overscroll-behavior: contain; }
.vacio { margin: 15px 0; color: var(--texto-suave); }
@media (max-width: 760px) {
  .cabecera, .captura-cabecera, .resumen { gap: 6px 10px; padding-block: 6px; }
  .cabecera h2 { font-size: 17px; }
  .cabecera time { display: block; margin-left: 0; font-size: 14px; }
  .cabecera span { font-size: 12px; text-align: right; flex: 0 0 6.5em; }
  .cabecera button, .captura-cabecera button { padding-inline: 7px; font-size: 14px; white-space: nowrap; }
  .resumen label { min-height: 30px; }
  .captura { max-height: 42%; }
  .celda small { font-size: 12px; }
  .barco-celda { height: 34px; font-size: 16px; }
  .hoja { padding-bottom: 8px; }
  .captura-cabecera { font-size: 14px; flex-wrap: wrap; }
  .captura-cabecera h3 { font-size: 16px; }
  .captura-cabecera button { min-height: 40px; }
  tr > :first-child, .nombre { min-width: 94px; max-width: 104px; }
  thead th { padding-block: 8px; }
  thead th:not(:first-child) { min-width: 93px; }
  tfoot th, tfoot td { padding: 5px 2px; }
}
@media (max-height: 530px) {
  .llenado-crudos[open] { overflow-y: auto; }
  .cabecera { position: sticky; top: 0; z-index: 4; padding-block: 4px; }
  .hoja { flex: none; max-height: 72vh; }
  .tabla-scroll { overscroll-behavior: auto; }
  .captura { max-height: none; }
  .renglones ::v-deep .crudo-item, .renglones ::v-deep .form-control { scroll-margin-top: 60px; }
}
</style>
