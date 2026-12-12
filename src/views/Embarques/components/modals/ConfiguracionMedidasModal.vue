<template>
  <BaseModal
    :mostrar="mostrar"
    titulo="Configuración de medidas"
    texto-boton-confirmar="Guardar configuración"
    conservar-al-pulsar-fondo
    @cerrar="cerrar"
    @confirmar="guardar"
  >
    <div class="modal-configuracion-medidas">
      <label for="nueva-medida">Agregar medida</label>
      <div class="agregar-medida">
        <input
          id="nueva-medida"
          v-model="nuevaMedida"
          type="text"
          placeholder="Por ejemplo, 16/20"
          @keydown.enter.prevent="agregarMedida"
          class="form-control input-nueva-medida"
        >
        <button type="button" @click="agregarMedida" class="btn-agregar" :disabled="!nuevaMedida.trim()">
          Agregar
        </button>
      </div>

      <h3>Orden de las medidas</h3>
      <p class="descripcion">
        Arrastra cada medida o usa las flechas para ordenarla en el selector.
        Podrás escribir otras medidas a mano y seguirás viendo recomendaciones.
      </p>

      <div v-if="medidasSeleccionadas.length === 0" class="medidas-vacias">
        No hay medidas configuradas. Agrega la primera medida arriba.
      </div>

      <div v-else class="medidas-ordenadas">
        <div
          v-for="(medida, index) in medidasSeleccionadas"
          :key="medida"
          class="medida-orden-item"
          :class="{ 'arrastrando': indiceArrastrado === index }"
          draggable="true"
          @dragstart="iniciarArrastre(index, $event)"
          @dragover.prevent
          @drop="soltarMedida(index)"
          @dragend="finalizarArrastre"
        >
          <span class="asa-arrastre" title="Arrastrar para ordenar">
            <i class="fas fa-grip-vertical"></i>
          </span>
          <span class="numero-orden">{{ index + 1 }}</span>
          <span class="medida-texto">{{ medida }}</span>
          <div class="controles-orden">
            <button
              type="button"
              class="btn-orden"
              :disabled="index === 0"
              :aria-label="`Subir ${medida}`"
              @click="moverMedida(index, -1)"
            >
              <i class="fas fa-arrow-up"></i>
            </button>
            <button
              type="button"
              class="btn-orden"
              :disabled="index === medidasSeleccionadas.length - 1"
              :aria-label="`Bajar ${medida}`"
              @click="moverMedida(index, 1)"
            >
              <i class="fas fa-arrow-down"></i>
            </button>
            <button
              type="button"
              class="btn-eliminar-medida"
              :aria-label="`Eliminar ${medida}`"
              @click="eliminarMedida(index)"
            >
              <i class="fas fa-trash-alt"></i>
            </button>
          </div>
        </div>
      </div>
    </div>
  </BaseModal>
</template>

<script>
import BaseModal from '../BaseModal.vue';

export default {
  components: { BaseModal },
  name: 'ConfiguracionMedidasModal',

  props: {
    mostrar: {
      type: Boolean,
      default: false
    },
    medidasConfiguracion: {
      type: Array,
      default: () => []
    },
    medidasUsadas: {
      type: Array,
      default: () => []
    }
  },

  emits: ['cerrar', 'guardar'],

  data() {
    return {
      nuevaMedida: '',
      medidasSeleccionadas: [...this.medidasConfiguracion],
      indiceArrastrado: null
    };
  },

  watch: {
    medidasConfiguracion: {
      handler(nuevas) {
        this.medidasSeleccionadas = [...nuevas];
      },
      immediate: true
    },
    mostrar(visible) {
      if (visible) {
        this.medidasSeleccionadas = [...this.medidasConfiguracion];
        this.nuevaMedida = '';
        this.indiceArrastrado = null;
      }
    }
  },

  methods: {
    agregarMedida() {
      const medida = this.nuevaMedida.trim();
      const yaExiste = this.medidasSeleccionadas.some(
        existente => existente.toLocaleLowerCase() === medida.toLocaleLowerCase()
      );

      if (medida && !yaExiste) {
        this.medidasSeleccionadas.push(medida);
      }
      this.nuevaMedida = '';
    },

    moverMedida(index, desplazamiento) {
      const destino = index + desplazamiento;
      if (destino < 0 || destino >= this.medidasSeleccionadas.length) return;

      const [medida] = this.medidasSeleccionadas.splice(index, 1);
      this.medidasSeleccionadas.splice(destino, 0, medida);
    },

    eliminarMedida(index) {
      this.medidasSeleccionadas.splice(index, 1);
    },

    iniciarArrastre(index, event) {
      this.indiceArrastrado = index;
      if (event?.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(index));
      }
    },

    soltarMedida(indexDestino) {
      if (this.indiceArrastrado === null || this.indiceArrastrado === indexDestino) {
        this.indiceArrastrado = null;
        return;
      }

      const [medida] = this.medidasSeleccionadas.splice(this.indiceArrastrado, 1);
      this.medidasSeleccionadas.splice(indexDestino, 0, medida);
      this.indiceArrastrado = null;
    },

    finalizarArrastre() {
      this.indiceArrastrado = null;
    },

    cerrar() {
      this.$emit('cerrar');
    },

    guardar() {
      this.$emit('guardar', this.medidasSeleccionadas);
      this.cerrar();
    }
  }
};
</script>

<style scoped>
label, h3 { font-size: 1rem; font-weight: 740; margin: 0 0 8px; }
.agregar-medida { display: flex; align-items: center; gap: 10px; margin-bottom: 20px; }
button {
  min-width: 44px;
  min-height: 44px;
  padding: 6px;
  background: #26355c;
  color: #f4f8ff;
  border: 1px solid #60719b;
  border-radius: 6px;
  font-weight: 700;
}
button:disabled { opacity: .55; cursor: not-allowed; }
button:hover:enabled { border-color: #fff; }
button:focus-visible { outline: 3px solid #ffcf49; outline-offset: 2px; }
.btn-agregar { flex: none; background: #43edce; color: #111830; padding-inline: 12px; }
.btn-eliminar-medida { color: #ff8d9b; }
.descripcion, .medidas-vacias { color: #bdc9e5; font-size: .93rem; }
.medidas-vacias { border: 1px dashed #566a9d; padding: 16px; text-align: center; }
.medidas-ordenadas { display: grid; gap: 8px; }
.medida-orden-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px;
  border: 1px solid #3b4971;
  border-radius: 8px;
  background: #0c142f;
}
.medida-orden-item.arrastrando { opacity: .6; }
.asa-arrastre { cursor: grab; color: #bdc9e5; }
.numero-orden { color: #43edce; font: 1.1rem 'Share Tech Mono', monospace; }
.medida-texto { flex: 1; min-width: 0; font-weight: 660; }
.controles-orden { display: flex; gap: 5px; }
@media (max-width: 480px) {
  .medida-orden-item { gap: 6px; }
  .asa-arrastre { display: none; }
}
</style>
