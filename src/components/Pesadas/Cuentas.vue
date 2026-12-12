<template>
  <div class="cuentas-container">
    <div class="terminal-header">
      <span class="header-text">Desglose de efectivo</span>
    </div>
    
    <b-row>
      <b-col cols="12" md="6" class="mb-3">
        <Calcular cantidad="$2" :datos="datos" @dataArray="procesarDatos" />
      </b-col>
      <b-col cols="12" md="6" class="mb-3">
        <Calcular cantidad="$1" :datos="datos" @dataArray="procesarDatos" />
      </b-col>
      <b-col cols="12" class="mb-3">
        <button @click="imprimirCuentas" class="btn-imprimir" :disabled="!tieneDatos || imprimiendo">
          <i class="fas fa-print" aria-hidden="true"></i> <span class="btn-text">Imprimir reporte</span>
        </button>
        <p v-if="errorImpresion" role="alert">{{ errorImpresion }}</p>
      </b-col>
      <b-col cols="12" class="mb-3">
        <div ref="seccionImpresion" class="seccion-impresion">
          <div class="seccion-title">
            <span class="title-text">Cuentas</span>
          </div>
          <p class="fecha-impresion">
            <span class="fecha-label">Fecha</span> {{ fechaFormateada }}
          </p>
          <p v-if="pagoBanos > 0" class="fecha-impresion">Incluye pago de baños: ${{ pagoBanos.toLocaleString() }}</p>
          <div class="lista-cuentas">
            <div v-for="(cantidad, denominacion) in billetes" :key="denominacion" class="cuenta-item"
              v-show="cantidad > 0">
              <span class="denominacion">${{ denominacion }}</span>
              <span class="separador">────</span>
              <span class="cantidad">{{ cantidad }}</span>
            </div>
          </div>
          <div class="total-general">
            <span class="total-label">Total</span>
            <span class="total-value">${{ totalGeneral.toLocaleString() }}</span>
          </div>
          <div v-if="totalGeneral > 0" class="promedio-general">
            <span class="promedio-label">Promedio</span>
            <span class="promedio-value">${{ (admitirDecimales ? Math.round(promedioPorLinea * 10) / 10 : Math.round(promedioPorLinea)).toLocaleString() }}</span>
          </div>
        </div>
      </b-col>
    </b-row>
  </div>
</template>

<script>
import Calcular from "./Calcular";
import { BRow, BCol } from "bootstrap-vue";

export default {
  name: "Cuentas",
  components: {
    Calcular, BRow, BCol,
  },
  props: {
    fecha: { type: String, default: "" },
    admitirDecimales: { type: Boolean, default: false },
    pagoBanos: { type: Number, default: 0 },
    datos: {
      type: String,
      default: "",
    },
  },
  data() {
    return {
      imprimiendo: false,
      errorImpresion: '',
      billetes: {
        ...(this.admitirDecimales ? { 0.5: 0, 0.2: 0, 0.1: 0 } : {}),
        500: 0,
        200: 0,
        100: 0,
        50: 0,
        20: 0,
        10: 0,
        5: 0,
        2: 0,
        1: 0,
      },
    };
  },
  computed: {
    fechaFormateada() {
      const opciones = { year: 'numeric', month: 'long', day: 'numeric' };
      return (this.fecha ? new Date(this.fecha + 'T12:00:00') : new Date()).toLocaleDateString('es-ES', opciones);
    },
    tieneDatos() {
      return Object.values(this.billetes).some(cantidad => cantidad > 0);
    },
    totalGeneral() {
      return Object.entries(this.billetes)
        .reduce((total, [denominacion, cantidad]) => total + (Math.round(Number(denominacion) * 100) * cantidad), 0) / 100;
    },
    promedioPorLinea() {
      // Calcular el promedio basado en los datos procesados
      if (!this.datos || this.datos.trim().length === 0) return 0;

      const lineasValidas = this.datos.split('\n')
        .map(linea => linea.trim())
        .filter(linea => linea.length > 0 && !isNaN(parseFloat(linea.replace(/[$,\s]/g, ''))))
        .map(linea => parseFloat(linea.replace(/[$,\s]/g, '')));

      if (lineasValidas.length === 0) return 0;

      const total = lineasValidas.reduce((suma, valor) => suma + valor, 0);
      return total / lineasValidas.length;
    }
  },
  methods: {
    async imprimirCuentas() {
      if (this.imprimiendo) return;
      const seccionImpresion = this.$refs.seccionImpresion;
      if (!seccionImpresion) {
        console.error('Sección de impresión no encontrada');
        return;
      }

      const contenidoImpresion = seccionImpresion.innerHTML;
      const estilosImpresion = `
        <style>
          @media print {
            * {
              -webkit-print-color-adjust: exact !important;
              color-adjust: exact !important;
            }
          }
          body {
            font-family: 'Arial', sans-serif;
            margin: 0;
            padding: 20px;
            background-color: white;
            color: #000;
            display: flex;
            justify-content: center;
          }
          .contenedor-impresion {
            max-width: 400px;
            width: 100%;
            margin: 0 auto;
            padding: 30px;
            background-color: white;
            border: 1px solid #ddd;
          }
                     h1 {
             color: #000;
             text-align: center;
             margin-bottom: 15px;
             font-size: 28px;
             font-weight: bold;
           }
           .fecha-impresion {
             text-align: center;
             color: #666;
             font-size: 16px;
             margin-bottom: 25px;
           }
           .lista-cuentas {
             border-collapse: collapse;
             width: 100%;
             margin-bottom: 25px;
           }
                     .cuenta-item {
             display: flex;
             justify-content: space-between;
             align-items: center;
             padding: 8px 0;
             border-bottom: 1px solid #eee;
           }
           .denominacion {
             font-weight: bold;
             color: #000;
             font-size: 24px;
             flex: 1;
           }
           .cantidad {
             color: #333;
             font-size: 24px;
             font-weight: bold;
             text-align: right;
             flex: 1;
           }
                     .total-general {
             text-align: center;
             padding: 20px;
             border: 2px solid #000;
             background-color: white;
             font-size: 22px;
             font-weight: bold;
             margin-top: 15px;
           }
           .promedio-general {
             text-align: center;
             padding: 10px;
             color: #666;
             font-size: 16px;
             margin-top: 10px;
           }
        </style>
      `;

      const html = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>Cuentas - ${this.fechaFormateada}</title>
            <meta charset="UTF-8">
            ${estilosImpresion}
          </head>
          <body>
            <div class="contenedor-impresion">
              ${contenidoImpresion}
            </div>
          </body>
        </html>
      `;

      this.errorImpresion = '';
      if (window.desktop) {
        this.imprimiendo = true;
        try {
          if (!window.desktop.printHtml) throw new Error('Actualiza la app local para imprimir las cuentas.');
          await window.desktop.printHtml(html, `cuentas-${this.fecha || new Date().toLocaleDateString('en-CA')}.pdf`);
        } catch (error) {
          this.errorImpresion = `No se pudo preparar la impresión: ${error.message}`;
        } finally { this.imprimiendo = false; }
        return;
      }
      const ventanaImpresion = window.open('', '_blank');
      if (!ventanaImpresion) {
        this.errorImpresion = 'Permite las ventanas emergentes para imprimir las cuentas.';
        return;
      }
      ventanaImpresion.document.write(html);

      ventanaImpresion.document.close();
      ventanaImpresion.focus();

      // Esperar a que se cargue antes de imprimir
      setTimeout(() => {
        ventanaImpresion.print();
        ventanaImpresion.onafterprint = () => {
          ventanaImpresion.close();
        };
      }, 250);
    },
    procesarDatos({ data, isTwo }) {
      // Resetear contadores
      this.reiniciarBilletes();

      if (!data || !Array.isArray(data)) {
        return;
      }

      const denominaciones = isTwo
        ? [500, 200, 100, 50, 20, 10, 5, 2, 1]
        : [500, 200, 100, 50, 20, 10, 5, 1, 2];

      if (this.admitirDecimales) denominaciones.push(0.5, 0.2, 0.1);

      const pagos = this.pagoBanos > 0 ? [...data, this.pagoBanos] : data;
      pagos.forEach(cantidad => {
        const montoRestante = this.calcularBilletes(cantidad, denominaciones);
        if (montoRestante > 0) {
          console.warn(`No se pudo calcular completamente la cantidad: ${cantidad}, restante: ${montoRestante}`);
        }
      });
    },
    calcularBilletes(cantidad, denominaciones) {
      let montoRestante = this.admitirDecimales ? Math.round(Number(cantidad) * 100) : (parseInt(cantidad) || 0) * 100;
      if (montoRestante <= 0) return 0;

      denominaciones.forEach(denominacion => {
        const cantidadBilletes = Math.floor(montoRestante / Math.round(denominacion * 100));
        if (cantidadBilletes > 0) {
          this.billetes[denominacion] += cantidadBilletes;
          montoRestante -= cantidadBilletes * Math.round(denominacion * 100);
        }
      });

      return montoRestante / 100;
    },
    reiniciarBilletes() {
      Object.keys(this.billetes).forEach(denominacion => {
        this.billetes[denominacion] = 0;
      });
    },
  },
};
</script>

<style scoped>


.cuentas-container {
  padding: clamp(14px, 2vw, 24px); background: #171f3c; color: #f5f7ff;
  border: 1px solid #3b4b76; border-radius: 10px; box-shadow: inset 0 1px #ffffff18,0 3px #050819;
}
.terminal-header { font-size: 1.15rem; font-weight: 800; margin-bottom: 16px; }
.btn-imprimir { width: 100%; min-height: 44px; border-radius: 6px; border: 1px solid #8c742c; color: #101632; background: #ffcf49; font-weight: 800; }
.btn-imprimir:disabled { opacity: .65; }
.seccion-impresion { padding: 14px; border: 1px solid #40527e; border-radius: 7px; background: #101830; }
.seccion-title { font-size: 1.1rem; font-weight: 750; }
.fecha-impresion { color: #c1cce6; font-size: .91rem; margin: 4px 0; }
.cuenta-item, .total-general, .promedio-general { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px; padding: 7px 0; border-top: 1px solid #40527e; }
.total-general { color: #5bf0ce; font-weight: 800; font-size: 1.25rem; margin-top: 12px; padding-top: 14px; overflow-wrap: anywhere; }
.separador { color: #899dc9; }
/* Print styles */
@media print {
  .cuentas-container {
    background: white;
    border: 1px solid #000;
    box-shadow: none;
  }

  .seccion-impresion {
    background: white;
    border: 1px solid #000;
  }

  .title-text,
  .denominacion,
  .cantidad,
  .total-value {
    color: #000 !important;
    text-shadow: none !important;
  }

  .btn-imprimir {
    display: none;
  }
}
</style>
