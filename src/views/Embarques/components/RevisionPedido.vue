<template>
  <dialog ref="dialogo" class="revision-pedido" aria-labelledby="titulo-revision"
      @cancel.prevent="cerrar" @click.self="cerrar" @keydown.stop>
    <div class="contenido-revision">
      <header>
        <div class="titulo">
          <div>
            <h2 id="titulo-revision">Revisar pedido</h2>
            <p>{{ fechaCorta }} · Solo camión {{ camion }}</p>
          </div>
          <button type="button" class="cerrar" aria-label="Cerrar revisión" @click="cerrar">
            <i class="fas fa-times" aria-hidden="true"></i>
          </button>
        </div>
        <div v-if="!cargando && (error || !confirmado)" role="status" class="aviso">
          <i class="fas fa-circle-info" aria-hidden="true"></i>
          <span>{{ error ? 'No se pudo actualizar el pedido.' : 'Datos locales.' }} La lista puede estar incompleta.</span>
          <button v-if="error" type="button" @click="$emit('reintentar')">Reintentar</button>
        </div>
        <template v-if="!cargando && filas.length">
          <div class="herramientas">
            <div v-if="resumen.pedidas" class="avance-medidas">
              <strong>{{ resumen.cubiertas }} de {{ resumen.pedidas }} {{ resumen.pedidas === 1 ? 'medida cubierta' : 'medidas cubiertas' }}</strong>
              <div class="pista" aria-hidden="true">
                <div :style="{ width: 100 * resumen.cubiertas / resumen.pedidas + '%' }"></div>
              </div>
            </div>
            <strong v-else>Sin medidas pedidas</strong>
            <select v-model="clienteId" aria-label="Filtrar por cliente">
              <option value="">Todos los clientes</option>
              <option v-if="clienteId && !seleccion.length" :value="clienteId" disabled>Cliente sin medidas</option>
              <option v-for="cliente in clientes" :key="cliente.id" :value="cliente.id">{{ cliente.nombre }}</option>
            </select>
          </div>
          <div role="group" aria-label="Estado de las medidas" class="filtros">
            <button v-for="opcion in opciones" :key="opcion.id" type="button"
                :aria-pressed="filtro === opcion.id ? 'true' : 'false'" @click="filtro = opcion.id">
              {{ opcion.nombre }} <span>{{ opcion.filas.length }}</span>
            </button>
          </div>
        </template>
      </header>

      <div ref="lista" class="lista">
        <p v-if="cargando" class="vacio" role="status">Cargando el pedido del día…</p>
        <div v-else-if="!filas.length" class="vacio" role="status">
          <i class="fas fa-clipboard-list" aria-hidden="true"></i>
          {{ confirmado ? 'No hay medidas para revisar en este embarque.' : 'No hay un pedido disponible en este equipo.' }}
        </div>
        <p v-else-if="!seleccion.length" class="vacio" role="status">Este cliente ya no tiene medidas para revisar.</p>
        <div v-else-if="!grupos.length" class="vacio" role="status">
          <i class="fas fa-check-circle" aria-hidden="true"></i>
          {{ filtro === 'falta' ? 'Sin faltantes en esta lista.' : 'Sin excedentes en esta lista.' }}
        </div>
        <p v-else-if="total" class="total" role="status">{{ total }}</p>
        <section v-for="grupo in grupos" :key="grupo.cliente.id" v-color-cliente="grupo.cliente">
          <h3>{{ grupo.cliente.nombre }}<small v-if="grupo.cliente.sinFicha">Sin ficha en el camión</small></h3>
          <button v-for="fila in grupo.filas" :key="fila.clase + ':' + fila.clave + ':' + fila.unidad" type="button"
              class="renglon" :class="fila.estado" :title="destino(fila)" @click="localizar(fila)">
            <span class="medida">
              <strong>{{ fila.medida }}</strong>
              <small>{{ fila.clase === 'crudo' ? 'Crudo' : 'Limpio' }}<template v-if="fila.tipo"> · {{ fila.tipo }}</template><template v-if="fila.clase === 'limpio' && !fila.productoId && !fila.cliente.sinFicha"> · Sin tarjeta</template></small>
            </span>
            <span class="cantidad">
              {{ avanceRevision(fila) }}
              <small v-if="fila.tarasReferencia">Referencia de {{ cantidadRevision(fila.tarasReferencia, 'taras') }}</small>
              <small v-if="fila.aviso" class="aviso-fila">{{ fila.aviso }}</small>
            </span>
            <strong class="diferencia">{{ diferenciaRevision(fila) }}</strong>
            <i class="fas fa-chevron-right" aria-hidden="true"></i>
            <span class="visually-hidden">{{ destino(fila) }}</span>
          </button>
        </section>
      </div>

      <footer v-if="!cargando">
        <label v-if="copiaManual" class="copia-manual">
          Selecciona y copia el texto
          <textarea ref="texto" :value="texto" rows="4" readonly @focus="$event.target.select()"></textarea>
        </label>
        <button type="button" class="ver-pedido" @click="verPedido">Ver pedido del día</button>
        <button v-if="grupos.length" type="button" class="copiar" @click="copiar">
          <i class="fas" :class="copiado ? 'fa-check' : 'fa-copy'" aria-hidden="true"></i>
          <span role="status">{{ copiado ? 'Lista copiada' : 'Copiar ' + actual.copiar }}</span>
        </button>
      </footer>
    </div>
  </dialog>
</template>

<script>
import { agruparPorCliente, avanceRevision, cantidadRevision, diferenciaRevision,
  resumenRevision, textoRevision, totalDiferencias } from '@/utils/revisionPedidoEmbarque';
import { formatearFechaCorta } from '@/utils/formatters';

export default {
  name: 'RevisionPedido',
  props: {
    filas: { type: Array, required: true },
    fecha: { type: String, required: true },
    camion: { type: [Number, String], default: 1 },
    confirmado: Boolean,
    cargando: Boolean,
    error: Boolean,
  },
  data() {
    return { filtro: 'falta', clienteId: '', copiado: false, copiaManual: false };
  },
  computed: {
    fechaCorta() { return formatearFechaCorta(this.fecha); },
    clientes() { return agruparPorCliente(this.filas).map(grupo => grupo.cliente); },
    seleccion() { return this.clienteId ? this.filas.filter(f => f.cliente.id === this.clienteId) : this.filas; },
    resumen() { return resumenRevision(this.seleccion); },
    opciones() {
      return [
        { id: 'falta', nombre: 'Faltantes', copiar: 'faltantes', filas: this.resumen.faltantes },
        { id: 'exceso', nombre: 'De más', copiar: 'excedentes', filas: this.resumen.excedentes },
        { id: 'todas', nombre: 'Todas', copiar: 'lista', filas: this.seleccion },
      ];
    },
    actual() { return this.opciones.find(opcion => opcion.id === this.filtro); },
    grupos() { return this.cargando ? [] : agruparPorCliente(this.actual.filas); },
    total() {
      if (this.filtro === 'todas' || this.actual.filas.length < 2) return '';
      return totalDiferencias(this.actual.filas);
    },
    texto() {
      const titulo = { falta: 'Faltantes', exceso: 'Excedentes', todas: 'Revisión del pedido' }[this.filtro];
      return textoRevision(this.grupos, titulo, this.fechaCorta, this.camion, !this.confirmado || this.error, this.total);
    }
  },
  watch: {
    // Si desaparece el cliente elegido, nunca ampliar la copia a otros clientes.
    clienteId() { this.inicioLista(); },
    cargando(valor) { if (!valor) this.elegirFiltro(); },
    filtro() { this.inicioLista(); },
    texto() { this.copiado = false; this.copiaManual = false; }
  },
  mounted() {
    this.elegirFiltro();
    this.$refs.dialogo.showModal();
  },
  beforeDestroy() { clearTimeout(this.temporizador); },
  methods: {
    avanceRevision,
    cantidadRevision,
    diferenciaRevision,
    elegirFiltro() {
      this.filtro = this.opciones.find(opcion => opcion.filas.length)?.id || 'falta';
    },
    inicioLista() { this.$refs.lista.scrollTop = 0; },
    cerrar() {
      this.$refs.dialogo.close();
      this.$emit('cerrar');
    },
    verPedido() {
      this.cerrar();
      this.$emit('ver-pedido');
    },
    destino(fila) {
      if (fila.cliente.sinFicha) return 'Ver en el pedido del día';
      if (fila.clase === 'crudo') return 'Ver en Llenar crudos';
      return fila.productoId ? 'Ver tarjeta de la medida' : 'Ir al cliente';
    },
    localizar(fila) {
      if (fila.cliente.sinFicha) return this.verPedido();
      this.cerrar();
      this.$emit('localizar', fila);
    },
    async copiar() {
      const texto = this.texto;
      try {
        await navigator.clipboard.writeText(texto);
        if (texto !== this.texto || this._isDestroyed) return;
        this.copiado = true;
        this.copiaManual = false;
        clearTimeout(this.temporizador);
        this.temporizador = setTimeout(() => { this.copiado = false; }, 2500);
      } catch {
        if (texto !== this.texto || this._isDestroyed) return;
        this.copiaManual = true;
        this.$nextTick(() => this.$refs.texto?.focus());
      }
    }
  }
};
</script>

<style scoped>
.revision-pedido {
  --acento: var(--rp-principal, #66eed5);
  --sobre-acento: var(--rp-sobre-principal, #0b1730);
  --separacion: clamp(14px, 3vw, 24px);
  width: min(720px, 96vw);
  max-width: none;
  max-height: 94vh;
  max-height: 94dvh;
  padding: 0;
  border: 1px solid var(--borde);
  border-radius: var(--rp-radio, 14px);
  color: var(--texto);
  background: var(--panel);
  box-shadow: 0 18px 70px #02061766;
  font-variant-numeric: tabular-nums;
  overscroll-behavior: contain;
}
.revision-pedido::backdrop { background: #03081dba; }
.contenido-revision {
  display: flex;
  flex-direction: column;
  max-height: min(840px, 93vh);
  max-height: min(840px, 93dvh);
}
header, footer { flex: none; padding: 18px var(--separacion); }
header { border-bottom: 1px solid var(--borde); padding-bottom: 0; }
.titulo, .herramientas, .aviso, footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}
.titulo { margin-bottom: 18px; }
h2, p, h3 { margin: 0; color: inherit; }
h2 { font-size: 1.45rem; font-weight: 800; letter-spacing: -.035em; }
.titulo p, .medida small, .cantidad small, .vacio { color: var(--texto-suave); }
.titulo p { margin-top: 3px; font-size: .92rem; }
button, select, textarea {
  font: inherit;
  color: inherit;
  background: var(--panel-claro);
  border: 1px solid var(--borde);
  border-radius: var(--rp-radio, 7px);
  padding: 8px 14px;
  min-height: 44px;
}
button { font-weight: 650; cursor: pointer; }
button:hover, select:hover { border-color: var(--acento); }
button:focus-visible, select:focus-visible, textarea:focus-visible {
  outline: 3px solid var(--acento);
  outline-offset: -3px;
}
.cerrar { width: 44px; font-size: 1.15rem; }
.aviso { margin-bottom: 14px; font-size: .91rem; justify-content: start; color: var(--tara-parcial, var(--oro)); }
.aviso button { margin-left: auto; }
.herramientas { gap: 28px; }
.avance-medidas { flex: 1; font-size: .94rem; }
.pista { margin-top: 7px; background: var(--borde); border-radius: 4px; overflow: hidden; }
.pista div { background: var(--acento); height: 7px; }
select { max-width: 45%; min-width: 200px; font-weight: 600; }
.filtros { display: flex; flex-wrap: wrap; gap: 4px 20px; margin-top: 12px; }
.filtros button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 7px;
  min-height: 49px;
  padding: 0 4px;
  font-size: .95rem;
  color: var(--texto-suave);
  background: none;
  border: 0;
  border-bottom: 3px solid transparent;
  border-radius: 0;
}
.filtros button:hover { color: var(--texto); }
.filtros button[aria-pressed="true"] { border-color: currentColor; color: var(--acento); }
.filtros span {
  padding: 2px 6px;
  min-width: 23px;
  border-radius: 6px;
  font-size: .83rem;
  background: var(--panel-claro);
}
.filtros [aria-pressed="true"] span, .copiar {
  background: var(--acento);
  color: var(--sobre-acento);
  border-color: var(--acento);
}
.lista {
  background: var(--bg-profundo);
  padding: 0 var(--separacion) 20px;
  overflow: auto;
  overscroll-behavior: contain;
}
.vacio { display: grid; place-items: center; text-align: center; gap: 12px; padding: 48px 0 28px; }
.vacio i { color: var(--acento); font-size: 1.8rem; }
.total {
  padding: 13px 0;
  border-bottom: 1px solid var(--borde);
  color: var(--texto-suave);
  font-size: .93rem;
  font-weight: 650;
}
section { margin-top: 18px; }
h3 {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1rem;
  font-weight: 750;
  overflow-wrap: anywhere;
  margin-bottom: 8px;
}
h3::before {
  content: '';
  width: 12px;
  height: 12px;
  flex: none;
  background: var(--cliente-color);
  border-radius: 3px;
  border: 1px solid #ffffff45;
}
.renglon {
  display: grid;
  width: 100%;
  grid-template-columns: minmax(0, 1fr) minmax(0, .9fr) minmax(0, .75fr) 14px;
  gap: 12px;
  align-items: center;
  text-align: left;
  border-radius: 0;
  padding: 12px 14px;
  background: var(--panel);
  line-height: 1.25;
  overflow-wrap: anywhere;
}
.renglon + .renglon { margin-top: -1px; }
.renglon:first-of-type { border-radius: 8px 8px 0 0; }
.renglon:last-of-type { border-bottom-left-radius: 8px; border-bottom-right-radius: 8px; }
.renglon:hover, .renglon:focus-visible { position: relative; z-index: 1; background: var(--panel-claro); }
.renglon i { justify-self: end; color: var(--texto-suave); font-size: .78rem; }
.medida strong { font-size: 1.05rem; }
.renglon small { display: block; font-size: .83rem; margin-top: 3px; font-weight: 500; }
.cantidad { font-size: .93rem; font-weight: 550; }
.diferencia { justify-self: end; font-size: .94rem; text-align: right; color: var(--tara-completa, #74efd3); }
.falta .diferencia { color: var(--tara-parcial, #ffce73); }
.extra .diferencia, .exceso .diferencia, .cantidad .aviso-fila { color: var(--tara-pendiente, #ffa3b1); }
footer { border-top: 1px solid var(--borde); padding-block: 14px; flex-wrap: wrap; }
.ver-pedido { background: none; font-size: .9rem; }
.copiar i { margin-right: 4px; }
.copiar:hover { filter: brightness(1.07); }
.copiar:focus-visible { outline-color: var(--sobre-acento); }
.copia-manual { flex-basis: 100%; font-size: .9rem; }
textarea { display: block; margin-top: 4px; width: 100%; font-size: 1rem; }
@media (max-width: 600px) {
  .revision-pedido { width: 100%; max-height: 100vh; max-height: 100dvh; border: 0; border-radius: 0; }
  .contenido-revision { height: 100vh; height: 100dvh; max-height: none; }
  header { padding-top: max(12px, env(safe-area-inset-top)); }
  .titulo { margin-bottom: 12px; }
  h2 { font-size: 1.3rem; }
  .herramientas { flex-direction: column; align-items: stretch; gap: 12px; }
  select { width: 100%; max-width: none; }
  .filtros { gap: 4px; justify-content: space-between; margin-top: 4px; }
  .filtros button { font-size: .88rem; padding: 0 2px; gap: 4px; }
  .lista { flex: 1; min-height: min(180px, 40vh); }
  .renglon { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 10px; gap: 4px 8px; padding: 11px; }
  .medida { grid-column: 1 / 3; }
  .medida small { display: inline; margin-left: 6px; }
  .renglon i { grid-column: 3; grid-row: 1 / 3; }
  .cantidad, .diferencia { font-size: .88rem; }
  footer { padding-block: 10px max(10px, env(safe-area-inset-bottom)); gap: 6px; }
  footer button { padding-inline: 8px; font-size: .9rem; }
}
@media (max-width: 359px) {
  .filtros button, footer button, .ver-pedido { font-size: .81rem; }
  .filtros button { flex-direction: column; gap: 2px; padding-block: 5px; }
  .copiar i { display: none; }
}
@media (max-height: 540px) {
  .contenido-revision { display: block; }
  .lista { overflow: visible; }
  header, footer { padding-top: 8px; }
  .titulo { margin-bottom: 6px; }
  .herramientas { flex-direction: row; align-items: center; }
  select { width: 45%; min-width: 0; }
  .filtros { margin-top: 0; }
}
</style>
