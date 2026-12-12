<template>
  <article class="embarque-card" :aria-labelledby="'fecha-' + embarque.id">
    <header class="datos">
      <h3 :id="'fecha-' + embarque.id">
        <time :datetime="embarque.fecha">{{ fecha }}</time>
      </h3>
      <span class="estado" :class="{ bloqueado: embarque.embarqueBloqueado }">
        <i class="fas" :class="embarque.embarqueBloqueado ? 'fa-lock' : 'fa-circle'" aria-hidden="true"></i>
        {{ embarque.embarqueBloqueado ? 'Protegido' : 'Activo' }}
      </span>
    </header>
    <div class="carga">
      <i class="fas fa-truck" aria-hidden="true"></i>
      Carga con {{ embarque.cargaCon || 'Sin asignar' }}
      <span v-if="embarque.camionNumero > 1"> · Camión {{ embarque.camionNumero }}</span>
    </div>

    <div class="peso">
      <strong><span class="visually-hidden">Total </span>{{ total }} <small>kg</small></strong>
      <span class="taras"><i class="fas fa-boxes-stacked" aria-hidden="true"></i>{{ taras }} taras</span>
    </div>
    <div class="distribucion" aria-hidden="true">
      <span class="limpios" :style="{ flexGrow: Math.max(0, limpios) }"></span>
      <span class="crudos" :style="{ flexGrow: Math.max(0, crudos) }"></span>
    </div>
    <div class="desglose">
      <span class="limpios">Limpios <b>{{ limpios }} kg</b></span>
      <span class="crudos">Crudos <b>{{ crudos }} kg</b></span>
    </div>

    <div v-if="ganancias !== null" class="ganancias">
      Ganancias
      <strong :class="{ perdida: embarque.totalGanancias < 0 }">${{ ganancias }}</strong>
    </div>

    <div class="acciones">
      <button
        type="button"
        class="btn-edit"
        :aria-label="'Editar embarque del ' + descripcion"
        @click="$emit('editar')"
      >
        <i class="fas fa-pen" aria-hidden="true"></i> Editar
      </button>
      <button
        type="button"
        class="btn-mexico"
        :class="{ excluido: embarque.noEnviadoMexico }"
        :aria-pressed="embarque.noEnviadoMexico ? 'false' : 'true'"
        :aria-label="(embarque.noEnviadoMexico ? 'Sin envío a MX' : 'Enviado a MX') + ', embarque del ' + descripcion"
        :title="embarque.noEnviadoMexico ? 'Marcar como enviado a México' : 'Marcar como no enviado a México'"
        @click="$emit('cambiar-envio')"
      >
        <i class="fas" :class="embarque.noEnviadoMexico ? 'fa-square-xmark' : 'fa-square-check'" aria-hidden="true"></i>
        {{ embarque.noEnviadoMexico ? 'Sin envío a MX' : 'Enviado a MX' }}
      </button>
      <button
        type="button"
        class="btn-delete"
        :disabled="embarque.embarqueBloqueado"
        :aria-label="'Eliminar embarque del ' + descripcion"
        :title="embarque.embarqueBloqueado ? 'Este embarque está protegido' : 'Eliminar embarque'"
        @click="$emit('eliminar')"
      >
        <i class="far fa-trash-can" aria-hidden="true"></i>
      </button>
    </div>
  </article>
</template>

<script>
import { formatearFecha } from '@/utils/formatters';

export default {
  name: 'TarjetaEmbarque',
  props: {
    embarque: { type: Object, required: true },
    limpios: { type: String, required: true },
    crudos: { type: String, required: true },
    taras: { type: Number, required: true },
    ganancias: { type: String, default: null }
  },
  computed: {
    fecha() { return formatearFecha(this.embarque.fecha); },
    descripcion() { return this.fecha + ', camión ' + (this.embarque.camionNumero || 1); },
    total() { return (Number(this.limpios) + Number(this.crudos)).toFixed(1); }
  }
}
</script>

<style scoped>
.embarque-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 18px;
  background: var(--panel);
  border: 1px solid var(--borde);
  border-radius: 10px;
  box-shadow: inset 0 2px #a0baff12, 0 4px #060919;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.embarque-card:is(:hover, :focus-within) { border-color: #6a81b4; }
.datos, .peso, .desglose, .ganancias {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
}
.datos { align-items: flex-start; }
h3 {
  flex: 1 1 168px;
  color: #f6f8ff;
  font-size: 1.12rem;
  font-weight: 750;
  line-height: 1.35;
  letter-spacing: -.025em;
  margin: 0;
}
.estado {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  line-height: 1.2;
  color: #69f5d8;
  background: #113a40;
  border: 1px solid #245c62;
  font-size: .77rem;
  font-weight: 700;
  border-radius: 5px;
}
.estado i { font-size: .58em; }
.bloqueado { color: #ffdb86; background: #392f2a; border-color: #695435; }
.bloqueado i { font-size: .88em; }
.carga { color: var(--suave); margin-top: 5px; font-size: .91rem; }
.carga i, .taras i { margin-right: 5px; font-size: .9em; }
.peso { margin: 15px 0 9px; align-items: baseline; }
.peso strong { font-size: 1.95rem; font-weight: 800; letter-spacing: -.025em; line-height: 1; }
.peso small { font-weight: 650; color: var(--suave); font-size: 1.08rem; }
.taras { font-weight: 620; font-size: .96rem; }
.taras i { color: #adbde7; margin-right: 7px; }
.distribucion {
  height: 9px;
  display: flex;
  position: relative;
  background: #080f25;
  border-radius: 2px;
  overflow: hidden;
}
.distribucion span { box-shadow: inset 0 2px #ffffff46, inset 0 -2px #080d3036; background: currentColor; }
.distribucion::after {
  content: '';
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(90deg, transparent 0 13px, #111831 13px 15px);
}
.limpios { color: var(--menta); }
.crudos { color: #b199ff; }
.desglose { margin-top: 8px; font-size: .875rem; }
.desglose span { color: var(--suave); }
.desglose b { color: #f0f3ff; font-weight: 650; }
.desglose span::before {
  content: '';
  display: inline-block;
  width: 8px;
  height: 8px;
  margin: 0 6px 1px 0;
  background: var(--menta);
}
.desglose .crudos::before { background: #b199ff; }
.ganancias { margin-top: 11px; font-size: .92rem; color: var(--suave); }
.ganancias strong { color: #7af8d3; font-size: 1rem; }
.ganancias .perdida { color: var(--coral); }
.acciones {
  display: grid;
  grid-template-columns: 1fr 1.4fr 44px;
  gap: 8px;
  padding-top: 14px;
  margin-top: auto;
}
.acciones button {
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 6px;
  color: #e1e8ff;
  font-size: .9rem;
  font-weight: 660;
  line-height: 1.2;
  border-radius: 6px;
  background: #1b2546;
  border: 1px solid #485986;
  box-shadow: inset 0 1px #e4ecff13, 0 2px #0a112a;
}
.acciones .btn-edit { background: #2a3a64; color: #f7f9ff; }
.btn-edit i, .btn-mexico i { color: var(--menta); }
.btn-mexico i { font-size: 1.08rem; }
.btn-mexico.excluido, .excluido i { color: #ffcb82; }
.acciones .btn-delete { font-size: 1rem; color: var(--coral); }
.acciones button:enabled:hover { background: #384e7b; border-color: #8a9ed5; }
.acciones .btn-delete:enabled:hover { background: #59273f; border-color: var(--coral); }
.acciones button:enabled:active { transform: translateY(2px); box-shadow: none; }
.acciones button:disabled { color: #8c9abe; opacity: .65; cursor: not-allowed; }
@media (max-width: 400px) {
  .embarque-card { padding: 13px; }
  .acciones { gap: 6px; }
  .acciones button { gap: 6px; }
  .datos h3 { font-size: 1.05rem; }
}
</style>
