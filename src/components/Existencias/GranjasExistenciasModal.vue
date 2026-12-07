<template>
  <dialog
    ref="overlay"
    class="granja-overlay"
    aria-labelledby="granja-titulo"
    @cancel.prevent="cerrar"
    @click.self="cerrar"
  >
    <section class="granja-dialogo">
      <header>
        <h2 id="granja-titulo">🌱 Marcar granjas</h2>
        <button type="button" class="granja-cerrar" :disabled="guardando" aria-label="Cerrar" @click="cerrar">×</button>
      </header>

      <div class="granja-body">
        <p class="granja-ayuda">
          Marca cuáles de tus existencias son de granja. Se guarda por proveedor y medida:
          los lotes nuevos del mismo producto cuentan solos.
        </p>
        <input
          v-model="busqueda"
          type="search"
          class="granja-buscar"
          placeholder="Buscar medida o proveedor"
          aria-label="Buscar medida o proveedor"
        />
        <div class="granja-atajos">
          <button type="button" :disabled="!visibles.length" @click="marcarVisibles(true)">Marcar {{ busqueda ? 'filtradas' : 'todas' }}</button>
          <button type="button" :disabled="!visibles.length" @click="marcarVisibles(false)">Desmarcar {{ busqueda ? 'filtradas' : 'todas' }}</button>
        </div>

        <p v-if="!opciones.length" class="granja-vacio">No hay existencias para marcar.</p>
        <p v-else-if="!visibles.length" class="granja-vacio">Nada coincide con la búsqueda.</p>
        <ul v-else class="granja-lista">
          <li v-for="op in visibles" :key="op.clave">
            <label :class="{ marcada: !!borrador[op.clave] }">
              <input type="checkbox" :checked="!!borrador[op.clave]" @change="alternar(op, $event.target.checked)" />
              <span class="granja-medida">
                {{ op.medida }}
                <small>{{ op.proveedor }}<template v-if="op.esMaquila"> · maquila</template></small>
              </span>
              <span class="granja-kilos">
                {{ formatNumber(op.kilos) }} kg
                <small v-if="op.precioPromedio !== null">{{ formatearPrecio(op.precioPromedio) }}</small>
              </span>
            </label>
          </li>
        </ul>

        <div v-if="marcadasSinExistencia.length" class="granja-sin-existencia">
          <p>Marcadas sin existencia ahora (se conservan para cuando vuelvan a entrar):</p>
          <ul class="granja-lista">
            <li v-for="m in marcadasSinExistencia" :key="m.clave">
              <label class="marcada">
                <input type="checkbox" checked @change="alternar(m, $event.target.checked)" />
                <span class="granja-medida">{{ m.medida }} <small>{{ m.proveedor }}</small></span>
                <span class="granja-kilos">0 kg</span>
              </label>
            </li>
          </ul>
        </div>

        <p v-if="error" class="granja-error" role="alert">{{ error }}</p>
      </div>

      <footer>
        <span class="granja-total">
          Granja: <strong>{{ formatNumber(resumenBorrador.kilos) }} kg</strong>
          <span v-if="resumenBorrador.precioPromedio !== null" class="granja-promedio">
            Promedio: <strong>{{ formatearPrecio(resumenBorrador.precioPromedio) }}</strong>
          </span>
        </span>
        <button type="button" :disabled="guardando" @click="cerrar">Cancelar</button>
        <button type="button" class="granja-guardar" :disabled="guardando" @click="guardar">
          {{ guardando ? 'Guardando…' : 'Guardar' }}
        </button>
      </footer>
    </section>
  </dialog>
</template>

<script>
import { db } from '@/firebase';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { formatNumber } from '@/utils/formatters';
import { RUTA_DOC_GRANJA, opcionesGranja, resumenGranja } from '@/utils/existenciasGranja';

export default {
  name: 'GranjasExistenciasModal',
  props: {
    existencias: { type: Object, default: () => ({}) },
    marcadas: { type: Object, default: () => ({}) },
  },
  data() {
    return { borrador: {}, busqueda: '', guardando: false, error: '', overflowAnterior: '' };
  },
  computed: {
    opciones() {
      return opcionesGranja(this.existencias);
    },
    visibles() {
      const q = this.busqueda.trim().toLocaleLowerCase('es');
      if (!q) return this.opciones;
      return this.opciones.filter(
        (op) => op.medida.toLocaleLowerCase('es').includes(q) || op.proveedor.toLocaleLowerCase('es').includes(q)
      );
    },
    marcadasSinExistencia() {
      const conExistencia = new Set(this.opciones.map((op) => op.clave));
      return Object.entries(this.marcadas)
        .filter(([clave]) => !conExistencia.has(clave))
        .map(([clave, m]) => ({ clave, ...m }));
    },
    resumenBorrador() {
      return resumenGranja(this.existencias, this.borrador);
    },
  },
  mounted() {
    this.borrador = { ...this.marcadas };
    this.overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    this.$refs.overlay.showModal();
  },
  beforeDestroy() {
    document.body.style.overflow = this.overflowAnterior || '';
  },
  methods: {
    formatNumber,
    formatearPrecio(precio) {
      return `$${formatNumber(precio)}`;
    },
    alternar(op, marcada) {
      const borrador = { ...this.borrador };
      if (marcada) borrador[op.clave] = { proveedor: op.proveedor, medida: op.medida };
      else delete borrador[op.clave];
      this.borrador = borrador;
    },
    marcarVisibles(marcada) {
      this.visibles.forEach((op) => this.alternar(op, marcada));
    },
    cerrar() {
      if (this.guardando) return;
      this.$emit('cerrar');
    },
    async guardar() {
      this.guardando = true;
      this.error = '';
      try {
        // Se reescribe el mapa completo: así lo desmarcado desaparece.
        await setDoc(doc(db, ...RUTA_DOC_GRANJA), { marcadas: this.borrador, updatedAt: serverTimestamp() });
        this.$emit('guardado', { ...this.borrador });
        this.guardando = false;
        this.cerrar();
      } catch (e) {
        console.error('Error al guardar granjas:', e);
        this.error = 'No se pudo guardar. Revisa tu conexión y vuelve a intentarlo.';
      } finally {
        this.guardando = false;
      }
    },
  },
};
</script>

<style scoped>
.granja-overlay {
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  border: 0;
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: #000b;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  font-family: 'Cascadia Code', 'Fira Code', 'JetBrains Mono', 'SF Mono', Menlo, Consolas, 'Courier New', monospace;
  font-size: 14px;
}
.granja-overlay:not([open]) {
  display: none;
}
.granja-dialogo {
  width: 100%;
  max-width: 620px;
  max-height: calc(100dvh - 32px);
  display: flex;
  flex-direction: column;
  background: #081b11;
  color: #d7ffe9;
  border: 1px solid #488c60;
  border-radius: 14px;
  box-shadow: 0 20px 70px #0008;
  overflow: hidden;
}
.granja-dialogo header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-bottom: 1px solid #397b51;
}
.granja-dialogo h2 {
  color: #b9ff8a;
  margin: 0;
  font-size: 19px;
}
.granja-body {
  padding: 16px 18px;
  overflow-y: auto;
  flex: 1 1 auto;
}
.granja-ayuda {
  color: #aacbb6;
  margin: 0 0 12px;
  line-height: 1.5;
}
.granja-dialogo button {
  font: inherit;
  background: #112e1e;
  color: #d7ffe9;
  border: 1px solid #397b51;
  border-radius: 7px;
  padding: 8px 14px;
  min-height: 40px;
  cursor: pointer;
}
.granja-dialogo button:hover {
  background: #1b442d;
}
.granja-dialogo button:disabled {
  opacity: 0.5;
  cursor: default;
}
.granja-dialogo .granja-cerrar {
  font-size: 20px;
  line-height: 1;
  padding: 6px 12px;
}
.granja-buscar {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  background: #000a;
  color: #d7ffe9;
  font: inherit;
  border-radius: 7px;
  border: 1px solid #397b51;
}
.granja-atajos {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin: 10px 0 6px;
}
.granja-lista {
  list-style: none;
  padding: 0;
  margin: 8px 0 0;
}
.granja-lista label {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  margin-bottom: 6px;
  border: 1px solid #1f4a30;
  border-radius: 8px;
  cursor: pointer;
  background: #0b2416;
}
.granja-lista label.marcada {
  border-color: #8fd14f;
  background: #1a3a12;
}
.granja-lista input {
  width: 20px;
  height: 20px;
  accent-color: #8fd14f;
  flex: none;
}
.granja-medida {
  flex: 1;
  overflow-wrap: anywhere;
}
.granja-medida small {
  display: block;
  color: #8fb89c;
  font-size: 12px;
}
.granja-kilos {
  font-weight: 700;
  white-space: nowrap;
  text-align: right;
}
.granja-kilos small {
  display: block;
  font-weight: 400;
  font-size: 12px;
  color: #8fb89c;
}
.granja-promedio {
  display: block;
  margin-top: 2px;
  color: #d7ffe9;
}
.granja-sin-existencia {
  margin-top: 16px;
  color: #aacbb6;
}
.granja-vacio {
  color: #aacbb6;
}
.granja-error {
  color: #ffbdac;
}
.granja-dialogo footer {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 14px 18px;
  border-top: 1px solid #397b51;
}
.granja-total {
  margin-right: auto;
  color: #b9ff8a;
}
.granja-dialogo .granja-guardar {
  background: #b9ff8a;
  color: #0c3010;
  font-weight: 700;
}
@media (max-width: 480px) {
  .granja-total {
    flex-basis: 100%;
  }
  .granja-dialogo footer button {
    flex: 1;
  }
}
@media print {
  .granja-overlay {
    display: none;
  }
}
</style>
