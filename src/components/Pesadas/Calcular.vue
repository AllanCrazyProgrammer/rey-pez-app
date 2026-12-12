<template>
  <div class="calcular-container">
    <button 
      @click="procesarArreglo" 
      :disabled="!tieneDatos || estaProcesando"
      class="boton-calcular"
      :class="{ 'is-two': esDenominacionDos }"
    >
      <div class="contenido-boton">
        <div class="icono-wrapper">
          <span v-if="!estaProcesando" class="icono">$</span>
          <div v-else class="spinner"></div>
        </div>
        <div class="texto-boton">
          <div class="titulo-boton">
            <span class="bracket">[</span>
            {{ tituloBoton }}
            <span class="bracket">]</span>
          </div>
          <div class="descripcion-boton">{{ descripcionBoton }}</div>
        </div>
        <div class="indicator">
          <span class="indicator-dot"></span>
        </div>
      </div>
    </button>
    
    <!-- Feedback de estado -->
    <div v-if="mensajeEstado" class="mensaje-estado" :class="tipoMensaje">
      <span class="estado-icon">▸</span>
      {{ mensajeEstado }}
    </div>
  </div>
</template>

<script>
export default {
  name: "Calcular",
  props: {
    datos: {
      type: String,
      required: true,
      validator(valor) {
        return typeof valor === 'string';
      }
    },
    cantidad: {
      type: String,
      required: true,
      validator(valor) {
        return ['$1', '$2'].includes(valor);
      }
    }
  },
  data() {
    return {
      estaProcesando: false,
      mensajeEstado: '',
      tipoMensaje: 'info'
    };
  },
  computed: {
    tieneDatos() {
      return this.datos && this.datos.trim().length > 0;
    },
    esDenominacionDos() {
      return this.cantidad === "$2";
    },
    iconoBoton() {
      return this.esDenominacionDos ? '💵' : '💵';
    },
    tituloBoton() {
      return `Calcular con ${this.cantidad}`;
    },
    descripcionBoton() {
      if (!this.tieneDatos) {
        return 'Ingrese datos primero';
      }
      return this.esDenominacionDos 
        ? 'Monedas de $2 y $1' 
        : 'Monedas de $1';
    },
    datosLimpiados() {
      if (!this.tieneDatos) return [];
      
      return this.datos.split('\n')
        .map(linea => linea.trim())
        .filter(linea => linea.length > 0)
        .filter(linea => !isNaN(parseFloat(linea.replace(/[$,\s]/g, ''))))
        .map(linea => parseFloat(linea.replace(/[$,\s]/g, '')));
    },
    cantidadLineas() {
      return this.datosLimpiados.length;
    }
  },
  methods: {
    async procesarArreglo() {
      if (!this.validarDatos()) {
        return;
      }

      this.estaProcesando = true;
      this.mensajeEstado = `Procesando ${this.cantidadLineas} líneas...`;
      this.tipoMensaje = 'info';

      try {
        // Simular procesamiento asíncrono para UX
        await this.esperar(300);
        
        const datosParaEmitir = this.datosLimpiados.map(numero => numero.toString());
        
        this.$emit("dataArray", { 
          data: datosParaEmitir, 
          isTwo: this.esDenominacionDos,
          metadata: {
            totalLineas: this.cantidadLineas,
            tipoCalculo: this.cantidad,
            timestamp: new Date().toISOString()
          }
        });

        this.mensajeEstado = `✅ Procesadas ${this.cantidadLineas} líneas correctamente`;
        this.tipoMensaje = 'success';
        
        // Limpiar mensaje después de 3 segundos
        setTimeout(() => {
          this.mensajeEstado = '';
        }, 3000);

      } catch (error) {
        console.error('Error al procesar datos:', error);
        this.mensajeEstado = '❌ Error al procesar los datos';
        this.tipoMensaje = 'error';
        
        setTimeout(() => {
          this.mensajeEstado = '';
        }, 5000);
      } finally {
        this.estaProcesando = false;
      }
    },
    validarDatos() {
      if (!this.tieneDatos) {
        this.mensajeEstado = '⚠️ No hay datos para procesar';
        this.tipoMensaje = 'warning';
        setTimeout(() => {
          this.mensajeEstado = '';
        }, 3000);
        return false;
      }

      if (this.cantidadLineas === 0) {
        this.mensajeEstado = '⚠️ No se encontraron números válidos';
        this.tipoMensaje = 'warning';
        setTimeout(() => {
          this.mensajeEstado = '';
        }, 3000);
        return false;
      }

      return true;
    },
    esperar(ms) {
      return new Promise(resolve => setTimeout(resolve, ms));
    }
  },
  watch: {
    datos: {
      handler() {
        // Limpiar mensajes cuando cambien los datos
        if (this.mensajeEstado && this.tipoMensaje !== 'info') {
          this.mensajeEstado = '';
        }
      }
    }
  }
};
</script>

<style scoped>


.boton-calcular {
  width: 100%; min-height: 84px; padding: 12px; border: 1px solid #756ba8; border-radius: 7px;
  color: #f5f7ff; background: #302c56; box-shadow: inset 0 1px #ffffff24,0 3px #080e23;
}
.boton-calcular.is-two { background: #113d46; border-color: #3c8e90; }
.boton-calcular:not(:disabled):hover { border-color: #ffcf49; }
.boton-calcular:disabled { opacity: .78; }
.contenido-boton { display: flex; gap: 11px; align-items: center; text-align: left; }
.icono-wrapper { background: #ffcf49; color: #523202; box-shadow: 0 3px #bf6424; width: 30px; height: 30px; flex: none; border-radius: 50%; text-align: center; font-weight: 900; line-height: 30px; }
.bracket, .indicator { display: none; }
.titulo-boton { font-weight: 800; }
.descripcion-boton { font-size: .86rem; color: #d4defa; }
.mensaje-estado { color: #5bf0ce; margin-top: 9px; }
.mensaje-estado.error { color: #ff9cae; }
.spinner { border: 3px solid #805217; border-top-color: transparent; border-radius: 50%; width: 25px; height: 25px; animation: giro .75s linear infinite; }
@keyframes giro { to { transform: rotate(360deg); } }
/* Print */
@media print {
  .calcular-container {
    display: none;
  }
}

/* Accesibilidad */
.boton-calcular:focus {
  outline: 2px solid var(--matrix-green);
  outline-offset: 2px;
}

@media (prefers-reduced-motion: reduce) {
  .boton-calcular,
  .boton-calcular::before,
  .spinner,
  .mensaje-estado,
  .indicator-dot {
    animation: none;
    transition: none;
  }
}
</style>
