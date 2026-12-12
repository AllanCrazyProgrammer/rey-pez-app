<template>
  <div class="datos-container">
    <div class="encabezado">
      <h2 class="rp-titulo">Calculadora de pagos</h2>
      <span>{{ fechaActual }}</span>
    </div>
    <div class="hud-frame">
      <b-row>
        <b-col cols="12" md="5" class="mb-3">
          <div class="controles-section">
            <div class="section-header">
              <label for="textarea-dinero">Cantidades</label>
              <b-button @click="limpiarDatos" class="btn-limpiar" :disabled="!tieneDatos">
                <i class="fas fa-eraser" aria-hidden="true"></i> Limpiar
              </b-button>
            </div>
            <div class="textarea-wrapper">
              <div class="textarea-header" id="ayuda-dinero">
                <span>Una cantidad por línea</span>
                <span v-if="lineasProcesadas.length">{{ lineasProcesadas.length }} {{ lineasProcesadas.length === 1 ? 'línea' : 'líneas' }}</span>
              </div>
              <b-form-textarea
                class="text-center input-dinero"
                name="dinero"
                id="textarea-dinero"
                placeholder="Ingresa cantidades"
                aria-describedby="ayuda-dinero"
                rows="4"
                max-rows="12"
                v-model="datosLocales"
                @input="validarEntrada"
                :state="estadoValidacion"
              ></b-form-textarea>
            </div>
            
            <!-- Mensajes de validación -->
            <div v-if="erroresValidacion.length > 0" class="alertas-validacion mt-2">
              <div 
                v-for="(error, index) in erroresValidacion" 
                :key="index"
                class="alerta-item"
              >
                <span class="alerta-icon">⚠</span>
                {{ error }}
              </div>
            </div>
            
            <div class="mt-3 suma-total">
              <div class="total-container">
                <span class="etiqueta-total">Total</span>
                <span class="valor-total">${{ formatearNumero(sumaTotal) }}</span>
              </div>
              <div v-if="sumaTotal > 0" class="promedio-info">
                <span class="promedio-label">Promedio</span>
                <span class="promedio-value">${{ formatearNumero(promedioPorLinea) }}</span>
              </div>
            </div>
          </div>
        </b-col>

        <b-col cols="12" md="7">
          <Cuentas :datos="datosLocales" />
        </b-col>
      </b-row>
    </div>
  </div>
</template>

<script>
import Cuentas from "../Pesadas/Cuentas.vue";

export default {
  name: "Datos",
  components: {
    Cuentas,
  },
  props: {
    datosIniciales: {
      type: String,
      default: "",
    },
  },
  data() {
    return {
      datosLocales: this.datosIniciales,
      erroresValidacion: [],
      lineasValidadas: {
        validas: []
      }
    };
  },
  computed: {
    fechaActual() {
      const hoy = new Date();
      const opciones = { 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric',
        weekday: 'long'
      };
      return hoy.toLocaleDateString('es-ES', opciones);
    },
    tieneDatos() {
      return this.datosLocales.trim().length > 0;
    },
    lineasProcesadas() {
      return this.datosLocales.split('\n')
        .map(linea => linea.trim())
        .filter(linea => linea.length > 0);
    },

    sumaTotal() {
      return this.lineasValidadas.validas
        .reduce((suma, valor) => suma + valor, 0);
    },
    promedioPorLinea() {
      const lineasValidas = this.lineasValidadas.validas.length;
      return lineasValidas > 0 ? this.sumaTotal / lineasValidas : 0;
    },
    estadoValidacion() {
      if (!this.tieneDatos) return null;
      return this.erroresValidacion.length === 0 ? true : false;
    }
  },
  methods: {
    limpiarDatos() {
      this.datosLocales = '';
      this.erroresValidacion = [];
      this.lineasValidadas = { validas: [] };
    },
    validarEntrada() {
      this.erroresValidacion = [];
      this.lineasValidadas = { validas: [] };
      
      if (!this.tieneDatos) {
        return;
      }
      
      const lineas = this.lineasProcesadas;
      
      lineas.forEach((linea, indice) => {
        const numeroLinea = indice + 1;
        const valorNumerico = this.validarLinea(linea, numeroLinea);
        
        if (valorNumerico !== null) {
          this.lineasValidadas.validas.push(valorNumerico);
        }
      });
      
      // Limitar errores mostrados para no saturar la UI
      if (this.erroresValidacion.length > 5) {
        const erroresAdicionales = this.erroresValidacion.length - 5;
        this.erroresValidacion = this.erroresValidacion.slice(0, 5);
        this.erroresValidacion.push(`... y ${erroresAdicionales} errores más`);
      }
    },
    validarLinea(linea, numeroLinea) {
      // Limpiar la línea de caracteres especiales comunes pero preservar puntos decimales
      const lineaLimpia = linea.replace(/[$,\s]/g, '');
      
      // Verificar si está vacía después de limpiar
      if (!lineaLimpia) {
        return null;
      }
      
      // Verificar si es un número válido
      const numero = parseFloat(lineaLimpia);
      
      if (isNaN(numero)) {
        this.erroresValidacion.push(`Línea ${numeroLinea}: "${linea}" no es un número válido`);
        return null;
      }
      
      if (numero < 0) {
        this.erroresValidacion.push(`Línea ${numeroLinea}: Los valores negativos no son válidos`);
        return null;
      }
      
      if (numero > 1000000) {
        this.erroresValidacion.push(`Línea ${numeroLinea}: El valor ${numero} parece demasiado grande`);
        return null;
      }
      
      // Redondear a 2 decimales para evitar problemas de precisión
      return Math.round(numero * 100) / 100;
    },
    formatearNumero(valor) {
      if (typeof valor !== 'number' || isNaN(valor)) {
        return '0.00';
      }
      return valor.toLocaleString('es-MX', { 
        minimumFractionDigits: 2, 
        maximumFractionDigits: 2 
      });
    }
  },
  watch: {
    datosLocales: {
      handler: 'validarEntrada',
      immediate: true
    }
  }
};
</script>

<style scoped>
.hud-frame > .row { margin-inline: 0; }
.hud-frame > .row > :first-child { padding-left: 0; }
.hud-frame > .row > :last-child { padding-right: 0; }
@media (max-width: 767px) {
  .hud-frame > .row > * { padding-inline: 0; }
}


.encabezado, .section-header, .textarea-header, .total-container, .promedio-info {
  display: flex; justify-content: space-between; gap: 10px; align-items: center; flex-wrap: wrap;
}
.encabezado { margin: 28px 0 14px; }
.encabezado span { font: 1rem var(--rp-mono); color: var(--rp-suave); }
.rp-titulo { margin: 0; }
.controles-section { padding: clamp(14px, 2vw, 24px); background: var(--rp-panel); border: 1px solid var(--rp-borde); border-radius: 10px; box-shadow: var(--rp-sombra); }
.section-header { font-size: 1.18rem; font-weight: 800; }
.btn-limpiar { min-height: 40px; color: var(--rp-rojo); border: 1px solid #965674; background: #381f36; font-size: .9rem; font-weight: 700; }
.textarea-header { margin: 15px 0 8px; color: var(--rp-suave); font-size: .92rem; }
.input-dinero { background: var(--rp-tinta); color: white; border: 1px solid var(--rp-linea); font-size: 1.2rem; padding: 14px; font-variant-numeric: tabular-nums; }
.input-dinero::placeholder { color: #a5b4d2; }
.suma-total { background: #10353d; border: 1px solid #36737b; border-radius: 7px; padding: 13px 16px; }
.total-container { color: var(--rp-menta); font-weight: 800; font-size: 1.12rem; }
.valor-total { font-size: 1.6rem; overflow-wrap: anywhere; }
.promedio-info { color: var(--rp-suave); }
.alerta-item { color: var(--rp-rojo); }
/* Print */
@media print {
  .datos-container {
    background: white;
  }
  
  .hud-frame {
    border: 1px solid #000;
    box-shadow: none;
    background: white;
  }
  
  .btn-limpiar,
  .alertas-validacion {
    display: none;
  }
  
  .valor-total,
  .fecha-value,
  .header-text {
    color: #000 !important;
    text-shadow: none !important;
  }
}
</style>
