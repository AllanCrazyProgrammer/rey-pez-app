<template>
  <div v-if="mostrar" class="modal-overlay" @click="cerrarModal">
    <div class="modal-content" role="dialog" aria-modal="true" aria-labelledby="titulo-refri" @click.stop @keydown.esc="cerrarModal">
      <div class="modal-header">
        <h3 id="titulo-refri">Kilos refrigerados · {{ medida }}</h3>
        <button @click="cerrarModal" aria-label="Cerrar" class="btn-cerrar">×</button>
      </div>
      
      <div class="modal-body">
        <section v-if="kilosRefrigeradosIniciales" class="desglose" aria-live="polite">
          <h4>Origen de los refrigerados</h4>
          <p v-if="cargando" role="status">Consultando el desglose…</p>
          <template v-else>
            <div v-for="(linea, i) in lineasDesglose" :key="'concepto-' + i" class="linea fuente">
              <span>{{ linea.concepto }}</span>
              <strong>{{ kg(linea.kilos) }}</strong>
            </div>
            <div v-for="(captura, i) in partes(fuentes.asistente)" :key="'captura-' + i" class="fuente">
              <div class="linea">
                <strong>Captura del asistente</strong>
                <strong>{{ kg(captura.kilos) }}</strong>
              </div>
              <small>{{ fechaHora(captura.fecha) }}</small>
            </div>
            <div v-for="(resumen, i) in partes(fuentes.resumen)" :key="'resumen-' + i" class="fuente">
              <div class="linea">
                <strong>Resumen del Día</strong>
                <strong>{{ kg(resumen.kilos) }}</strong>
              </div>
              <small>{{ fechaCorta(resumen.fecha) }} · Salida ÷ rendimiento</small>
              <div v-for="(fila, j) in resumen.filas" :key="j" class="linea detalle">
                <span>{{ fila.medida }} · {{ fila.maquila ? 'Maquila ' : '' }}{{ fila.proveedor }}</span>
                <span>{{ kg(fila.total) }} ÷ {{ fila.rendimiento }} ≈ {{ kg(fila.total / fila.rendimiento, 2) }}</span>
              </div>
            </div>
            <div v-for="(refri, i) in partes(fuentes.refri)" :key="'refri-' + i" class="fuente">
              <div class="linea">
                <strong>Refri del embarque anterior</strong>
                <strong>{{ kg(refri.kilos) }}</strong>
              </div>
              <small>{{ fechaCorta(refri.fecha) }}</small>
              <div v-for="(fila, j) in refri.filas" :key="j" class="linea detalle">
                <span>{{ [fila.medida, fila.etiqueta, fila.proveedor, fila.tipo].filter(Boolean).join(' · ') }}<template v-if="fila.agua"> · Neto {{ fila.agua }}</template></span>
                <span v-if="refri.filas.length > 1">{{ kg(fila.kilos) }}</span>
              </div>
            </div>
            <div v-if="fuentes.sinDetalle" class="linea fuente">
              <span>{{ fuentes.sinDetalle < 0 ? 'Ajuste sin identificar' : 'Saldo sin desglose' }}</span>
              <strong>{{ kg(fuentes.sinDetalle) }}</strong>
            </div>
            <div v-if="fuentes.redondeo" class="linea fuente">
              <span>Redondeo</span>
              <strong>{{ conSigno(fuentes.redondeo) }}</strong>
            </div>
            <div v-if="fuentes.manual" class="linea fuente">
              <span>{{ fuentes.manual === fuentes.total ? 'Captura manual' : 'Ajuste manual' }}</span>
              <strong>{{ conSigno(fuentes.manual) }}</strong>
            </div>
            <p v-if="errorOrigen" role="status">{{ errorOrigen }}</p>
            <div class="linea total-origen">
              <strong>Total guardado</strong>
              <strong>{{ kg(kilosRefrigeradosIniciales) }}</strong>
            </div>
            <div v-if="ajustePendiente" class="linea">
              <span>Ajuste sin guardar</span>
              <strong>{{ conSigno(ajustePendiente) }}</strong>
            </div>
          </template>
        </section>
        <div v-else class="info-section">
          <p class="info-text">
            <span class="icon-info">ℹ️</span>
            Los kilos refrigerados son los que ya tienes disponibles en inventario. 
            Se restarán del total necesario para este pedido.
          </p>
        </div>
        
        <div class="input-section">
          <div class="total-info">
            <div class="total-item">
              <span class="label">Total necesario</span>
              <span class="value total-necesario">{{ kg(totalKilos) }}</span>
            </div>
            <div class="total-item">
              <span class="label">{{ ajustePendiente ? 'Nuevo total refrigerado' : 'Ya refrigerados' }}</span>
              <span class="value refrigerados">{{ kg(kilosRefrigerados) }}</span>
            </div>
            <div class="total-item resultado">
              <span class="label">
                <template v-if="kilosFaltantes > 0">Faltan por conseguir</template>
                <template v-else-if="kilosFaltantes < 0">Sobra disponible</template>
                <template v-else>Cantidad exacta</template>
              </span>
              <span class="value faltantes" :class="{ 'negativo': kilosFaltantes < 0, 'sobra': kilosFaltantes < 0 }">
                {{ kg(Math.abs(kilosFaltantes)) }}
              </span>
            </div>
          </div>
          
          <div class="input-group">
            <label for="kilosInput">Kilos refrigerados disponibles</label>
            <div class="input-container">
              <input 
                id="kilosInput"
                type="number" 
                v-model.number="kilosRefrigerados"
                @input="validarInput"
                step="0.1"
                min="0"
                :max="totalKilos * 1.5"
                placeholder="0.0"
                class="kilos-input"
                ref="inputKilos"
              >
              <span class="input-unit">kg</span>
            </div>
          </div>
          
          <div v-if="kilosFaltantes < 0" class="warning-message">
            <span class="icon-warning">⚠️</span>
            Tienes más kilos refrigerados que los necesarios para este pedido
          </div>
        </div>
      </div>
      
      <div class="modal-footer">
        <button @click="limpiarKilos" class="btn-limpiar">
          <span class="icon">🗑️</span> Limpiar
        </button>
        <button @click="cerrarModal" class="btn-cancelar">
          Cancelar
        </button>
        <button @click="guardarKilos" class="btn-guardar">
          <span class="icon">💾</span> Guardar
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { formatearFechaCorta } from '@/utils/formatters'

export default {
  name: 'KilosRefrigeradosModal',
  props: {
    origen: { type: Object, default: () => ({}) },
    cargando: { type: Boolean, default: false },
    errorOrigen: { type: String, default: '' },
    mostrar: {
      type: Boolean,
      default: false
    },
    medida: {
      type: String,
      required: true
    },
    totalKilos: {
      type: Number,
      required: true
    },
    kilosRefrigeradosIniciales: {
      type: Number,
      default: 0
    },
    // Componentes del cálculo: [{ concepto, kilos }]
    desglose: {
      type: Array,
      default: () => []
    }
  },
  data() {
    return {
      kilosRefrigerados: this.kilosRefrigeradosIniciales || 0
    }
  },
  computed: {
    ajustePendiente() {
      return Number((this.kilosRefrigerados - this.kilosRefrigeradosIniciales).toFixed(6))
    },
    kilosFaltantes() {
      return Math.round((this.totalKilos - this.kilosRefrigerados) * 10) / 10;
    },
    fuentesAdicionales() {
      // Al juntar medidas, los conceptos del asistente pueden cubrir solo
      // una de ellas. Mostrar también los demás orígenes si cuadran con el total.
      if (!this.desglose.length || this.origen.total !== this.kilosRefrigeradosIniciales) return null
      const { asistente, sinDetalle = 0, ...otras } = this.origen
      const suma = this.desglose.reduce((total, linea) => total + (Number(linea.kilos) || 0), 0)
      const coincide = kilos => Number((suma - kilos).toFixed(6)) === 0
      if (!suma || coincide(this.kilosRefrigeradosIniciales)) return null
      if (coincide((asistente?.kilos || 0) + sinDetalle)) return otras
      if (asistente && coincide(asistente.kilos)) return { ...otras, sinDetalle }
      if (coincide(sinDetalle)) return { ...otras, asistente }
      return null
    },
    lineasDesglose() {
      const lineas = this.desglose.map(({ concepto, kilos }) => ({ concepto, kilos: Number(kilos) || 0 }));
      if (!lineas.length || this.fuentesAdicionales) return lineas;
      // Cuadrar con el total guardado; se redondea para ignorar el ruido de punto flotante
      const suma = lineas.reduce((total, linea) => total + linea.kilos, 0);
      const diferencia = Math.round((this.kilosRefrigeradosIniciales - suma) * 1e6) / 1e6;
      // Algunos pedidos ya incluían el refri en los conceptos del asistente.
      // Si falta exactamente ese importe, se muestra con la fecha del embarque.
      const refri = this.origen?.refri
      if (refri && Math.round((suma + refri.kilos) * 10) / 10 === this.kilosRefrigeradosIniciales) {
        lineas.push({ concepto: 'Refri del embarque del ' + this.fechaCorta(refri.fecha), kilos: refri.kilos })
      } else if (Math.abs(diferencia) > 0.05) lineas.push({ concepto: 'Diferencia', kilos: diferencia });
      return lineas;
    },
    fuentes() {
      if (this.fuentesAdicionales) return this.fuentesAdicionales
      if (!this.lineasDesglose.length) return this.origen
      // La API detalla el mismo total que el historial y el marcador.
      const suma = this.lineasDesglose.reduce((total, linea) => total + linea.kilos, 0)
      return { redondeo: Number((this.kilosRefrigeradosIniciales - suma).toFixed(6)) }
    }
  },
  watch: {
    mostrar(nuevoValor) {
      if (nuevoValor) {
        this.kilosRefrigerados = this.kilosRefrigeradosIniciales || 0;
        this.$nextTick(() => {
          if (this.$refs.inputKilos) {
            this.$refs.inputKilos.focus({ preventScroll: true });
            this.$refs.inputKilos.select();
          }
        });
      }
    },
    kilosRefrigeradosIniciales(nuevoValor) {
      this.kilosRefrigerados = nuevoValor || 0;
    }
  },
  methods: {
    partes(fuente) {
      return fuente?.partes || (fuente ? [fuente] : [])
    },
    fechaCorta: formatearFechaCorta,
    fechaHora(fecha) {
      return new Date(fecha).toLocaleString('es-MX', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false
      })
    },
    kg(numero, decimales = 6) {
      return Number(numero || 0).toLocaleString('es-MX', { maximumFractionDigits: decimales }) + ' kg'
    },
    conSigno(numero) {
      return (numero > 0 ? '+' : '') + this.kg(numero)
    },
    cerrarModal() {
      this.$emit('cerrar');
    },
    guardarKilos() {
      const kilos = Math.max(0, this.kilosRefrigerados || 0);
      this.$emit('guardar', {
        medida: this.medida,
        kilosRefrigerados: kilos,
        kilosFaltantes: this.totalKilos - kilos
      });
      this.cerrarModal();
    },
    limpiarKilos() {
      this.kilosRefrigerados = 0;
    },
    validarInput() {
      // Asegurar que no sea negativo
      if (this.kilosRefrigerados < 0) {
        this.kilosRefrigerados = 0;
      }
      
      // Redondear a 1 decimal
      if (this.kilosRefrigerados) {
        this.kilosRefrigerados = Math.round(this.kilosRefrigerados * 10) / 10;
      }
    }
  }
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.6);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  backdrop-filter: blur(2px);
}

.modal-content {
  display: flex;
  flex-direction: column;
  background: white;
  border-radius: 12px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
  width: 90%;
  max-width: 540px;
  max-height: 94vh;
  max-height: 94dvh;
  overflow: hidden;
  animation: modalSlideIn 0.3s ease-out;
}

@keyframes modalSlideIn {
  from {
    opacity: 0;
    transform: translateY(-20px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.modal-header {
  flex-shrink: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 24px 16px;
  border-bottom: 2px solid #e0e0e0;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 12px 12px 0 0;
}

.modal-header h3 {
  margin: 0;
  font-size: 1.3em;
  font-weight: 600;
}

.btn-cerrar {
  background: transparent;
  border: none;
  color: white;
  font-size: 24px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 50%;
  transition: background-color 0.2s ease;
  line-height: 1;
}

.btn-cerrar:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.modal-body {
  padding: 16px 22px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.desglose {
  color: var(--rp-texto, #172b47);
  font-variant-numeric: tabular-nums;
  text-align: left;
  margin-bottom: 16px;
}

.desglose h4 {
  font-size: 1rem;
  font-weight: 700;
  margin: 0 0 6px;
}

.fuente {
  padding: 8px 0;
  border-bottom: 1px solid var(--rp-borde, #dee2e6);
}

.linea {
  display: flex;
  justify-content: space-between;
  gap: 4px 12px;
  overflow-wrap: anywhere;
}

.linea strong:last-child, .total-item .value {
  white-space: nowrap;
}

.desglose small, .detalle, .desglose p {
  display: block;
  font-size: .86rem;
  color: var(--rp-suave, #4a5566);
  margin: 2px 0 0;
}

.linea.detalle {
  display: flex;
  flex-wrap: wrap;
}

.total-origen {
  padding-top: 10px;
  color: var(--rp-menta, #12624c);
}

.info-section {
  margin-bottom: 24px;
}

.info-text {
  background-color: #e3f2fd;
  border: 1px solid #2196f3;
  border-radius: 8px;
  padding: 12px;
  margin: 0;
  font-size: 0.9em;
  color: #1565c0;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  line-height: 1.4;
}

.icon-info {
  font-size: 1.1em;
  flex-shrink: 0;
  margin-top: 1px;
}

.input-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.total-info {
  background-color: #f8f9fa;
  border-radius: 8px;
  padding: 12px 16px;
  border: 1px solid #dee2e6;
}

.total-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
  gap: 8px;
}

.total-item:last-child {
  margin-bottom: 0;
}

.total-item.resultado {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 2px solid #dee2e6;
  font-weight: 600;
}

.label {
  font-weight: 500;
  color: #495057;
}

.value {
  font-weight: 600;
  font-size: 1.1em;
}

.total-necesario {
  color: #6c757d;
}

.refrigerados {
  color: #137338;
}

.faltantes {
  color: #007bff;
}

.faltantes.negativo,
.faltantes.sobra {
  color: #137338;
}

.input-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.input-group label {
  font-weight: 600;
  color: #495057;
  font-size: 0.95em;
}

.input-container {
  position: relative;
  display: flex;
  align-items: center;
}

.kilos-input {
  width: 100%;
  padding: 12px 40px 12px 16px;
  border: 2px solid #ced4da;
  border-radius: 8px;
  font-size: 1.1em;
  font-weight: 600;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
  background-color: white;
}

.kilos-input:focus {
  outline: none;
  border-color: #667eea;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
}

.input-unit {
  position: absolute;
  right: 16px;
  color: #6c757d;
  font-weight: 500;
  pointer-events: none;
}

.warning-message {
  background-color: #fff3cd;
  border: 1px solid #ffeaa7;
  border-radius: 6px;
  padding: 10px;
  color: #856404;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9em;
}

.icon-warning {
  font-size: 1.1em;
  flex-shrink: 0;
}

.modal-footer {
  flex-shrink: 0;
  padding: 16px 24px;
  border-top: 1px solid #e0e0e0;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  background-color: #f8f9fa;
  border-radius: 0 0 12px 12px;
}

.btn-limpiar,
.btn-cancelar,
.btn-guardar {
  padding: 10px 16px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.9em;
  font-weight: 500;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 6px;
}

.btn-limpiar {
  background-color: #6c757d;
  color: white;
}

.btn-limpiar:hover {
  background-color: #5a6268;
  transform: translateY(-1px);
}

.btn-cancelar {
  background-color: #e9ecef;
  color: #495057;
  border: 1px solid #ced4da;
}

.btn-cancelar:hover {
  background-color: #dee2e6;
  transform: translateY(-1px);
}

.btn-guardar {
  background: linear-gradient(135deg, #28a745 0%, #20c997 100%);
  color: white;
}

.btn-guardar:hover {
  background: linear-gradient(135deg, #218838 0%, #1aa179 100%);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(40, 167, 69, 0.3);
}

.icon {
  font-size: 1em;
}

/* Responsive */
@media (max-width: 480px) {
  .modal-content {
    width: 95%;
    margin: 10px;
  }
  
  .modal-header {
    padding: 16px 20px 12px;
  }
  
  .modal-header h3 {
    font-size: 1.1em;
  }
  
  .modal-body {
    padding: 14px;
  }
  
  .modal-footer {
    padding: 10px;
    flex-wrap: wrap;
    gap: 6px;
  }
  
  .btn-limpiar,
  .btn-cancelar,
  .btn-guardar {
    padding: 8px;
    flex: 1;
    justify-content: center;
    margin: 0;
  }

  .modal-footer .icon {
    display: none;
  }

  .total-info, .linea {
    font-size: .9rem;
  }
  
  .info-text {
    flex-direction: column;
    text-align: center;
  }
}

@media print {
  .modal-overlay {
    display: none !important;
  }
}
</style>
