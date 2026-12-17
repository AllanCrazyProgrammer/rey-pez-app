<template>
  <section class="deuda-papa">
    <header>
      <h2>Deuda con mi papá</h2>
    </header>
    <p>Libro aparte: estos abonos no se mezclan con la caja ni con los proveedores.</p>
    <dl>
      <div><dt>Saldo por pagar</dt><dd :class="{ negativo: deuda.saldo < 0 }">{{ dinero(deuda.saldo) }}</dd></div>
      <div><dt>Total abonado</dt><dd>{{ dinero(deuda.abonado) }}</dd></div>
    </dl>

    <form @submit.prevent="abonar">
      <h3>Registrar abono</h3>
      <div class="form-grid">
        <label class="field">
          <span>Fecha <b>*</b></span>
          <input v-model="form.fecha" type="date" :max="hoy" required />
        </label>
        <label class="field">
          <span>Monto <b>*</b></span>
          <div class="input-prefix"><span>$</span>
            <input v-model="form.monto" type="number" min="0.01" :max="deuda.saldo > 0 ? deuda.saldo : null"
              step="0.01" required placeholder="0.00" />
          </div>
          <button v-if="deuda.saldo > 0" type="button" class="liquidar"
            @click="form.monto = deuda.saldo">Usar todo el saldo</button>
        </label>
        <label class="field">
          <span>Forma de pago</span>
          <select v-model="form.metodo">
            <option v-for="m in metodos" :key="m">{{ m }}</option>
          </select>
        </label>
        <label class="field">
          <span>Notas</span>
          <input v-model.trim="form.notas" type="text" placeholder="Referencia o detalle" />
        </label>
      </div>
      <p v-if="montoValido" class="saldo-previo">
        Quedará por pagar <strong>{{ dinero(deuda.saldo - monto) }}</strong>
      </p>
      <button class="abonar" type="submit" :disabled="guardando || !montoValido">
        {{ guardando ? 'Guardando…' : 'Registrar abono' }}
      </button>
    </form>

    <h3>Historial</h3>
    <p v-if="!deuda.movimientos.length">Sin movimientos todavía.</p>
    <ul v-else>
      <li v-for="m in deuda.movimientos" :key="m.id">
        <time>{{ fecha(m.fecha) }}</time>
        <div>{{ m.tipo === 'cargo' ? 'Cargo' : 'Abono' }}
          <small v-if="m.metodo || m.notas">{{ [m.metodo, m.notas].filter(Boolean).join(' · ') }}</small>
        </div>
        <strong v-if="m.tipo === 'cargo'" class="negativo">+{{ dinero(m.monto) }}</strong>
        <strong v-else>−{{ dinero(m.monto) }}</strong>
        <button v-if="m.tipo === 'abono'" type="button" :disabled="guardando"
          @click="$emit('quitar', m)">Quitar</button>
      </li>
    </ul>
  </section>
</template>

<script>
import { formatearFechaCorta, formatearMoneda } from '@/utils/formatters';
import { pesos } from '@/utils/cuentasAllan';

export default {
  name: 'DeudaPapaAllan',
  props: {
    deuda: { type: Object, required: true },
    hoy: { type: String, required: true },
    guardando: Boolean
  },
  data() {
    return {
      metodos: ['Efectivo', 'Transferencia', 'Depósito', 'Otro', 'Sin especificar'],
      form: { fecha: this.hoy, monto: '', metodo: 'Efectivo', notas: '' }
    };
  },
  computed: {
    monto() { return pesos(this.form.monto); },
    montoValido() { return this.monto > 0 && this.monto <= this.deuda.saldo; }
  },
  methods: {
    dinero: formatearMoneda,
    fecha: formatearFechaCorta,
    abonar() {
      if (!this.montoValido) return;
      this.$emit('abonar', {
        tipo: 'abono', fecha: this.form.fecha, monto: this.monto,
        metodo: this.form.metodo, notas: this.form.notas
      });
      this.form = { fecha: this.hoy, monto: '', metodo: 'Efectivo', notas: '' };
    }
  }
};
</script>

<style scoped>
header, dl div, li { display: flex; gap: 10px; align-items: center; }
header { flex-wrap: wrap; margin: 10px 0; }
h2, h3 { font-size: 1.25rem; margin: 0 auto 0 0; }
h3 { margin: 18px 0 10px; }
select, button, input { border: 1px solid var(--rp-linea); background: var(--rp-control); color: var(--rp-texto);
  padding: 8px 12px; min-height: 40px; border-radius: 6px; font-weight: 650; }
button:disabled { cursor: not-allowed; opacity: .65; }
p, small, time { color: var(--rp-suave); font-size: .9rem; }
dl, ul, form { margin: 0 0 14px; background: var(--rp-panel); border: 1px solid var(--rp-borde);
  border-radius: 9px; padding: 12px 18px; }
dl div { justify-content: space-between; padding: 6px 0; }
dt { font-weight: 500; }
dd { font-weight: 750; margin: 0; text-align: right; }
dl div:first-of-type { color: var(--rp-oro); }
ul { padding-block: 0; list-style: none; }
li { padding-block: 12px; }
li + li { border-top: 1px solid var(--rp-borde); }
li div { flex: 1; overflow-wrap: anywhere; }
li strong { color: var(--rp-menta); }
.negativo { color: var(--rp-rojo); }
small { display: block; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.field { display: grid; gap: 5px; align-content: start; margin: 0; color: var(--rp-suave); font-size: .91rem; min-width: 0; }
.field b { color: var(--rp-rojo); }
.field input, .field select { width: 100%; font-size: 1rem; }
.input-prefix { display: flex; align-items: center; border: 1px solid var(--rp-linea);
  background: var(--rp-tinta); border-radius: 6px; }
.input-prefix span { padding-inline: 10px; color: var(--rp-lila); font-weight: 750; }
.input-prefix input { border: 0; padding-left: 0; }
.liquidar { padding: 4px; min-height: 32px; font-size: .83rem; justify-self: start; }
.saldo-previo strong { color: var(--rp-oro); }
.abonar { margin-top: 12px; color: var(--rp-tinta); background: var(--rp-menta); }
@media (max-width: 680px) {
  .form-grid { grid-template-columns: minmax(0, 1fr); }
  dl, ul, form { padding-inline: 12px; font-size: .9rem; }
  li { flex-wrap: wrap; gap: 5px; }
  time { width: 100%; }
}
</style>
