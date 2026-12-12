<template>
  <div v-color-cliente="'veronica'" class="rp-cuenta ventas-ganancias-veronica">
    <div class="header">
      <button class="back-button" @click="volverAlMenu">Volver</button>
      <h2>Análisis de Ventas y Ganancias - Veronica</h2>
    </div>
    
    <div class="filtros">
      <label for="periodo-select">Seleccionar período:</label>
      <select id="periodo-select" v-model="periodoSeleccionado" @change="cargarDatos">
        <option value="semanal">Semanal</option>
        <option value="mensual">Mensual</option>
      </select>
    </div>
    
    <div class="graficas">
      <div class="grafica">
        <h3>Ventas {{ periodoSeleccionado === 'semanal' ? 'Semanales' : 'Mensuales' }}</h3>
        <canvas ref="ventasChart"></canvas>
      </div>
      <div class="grafica">
        <h3>Ganancias {{ periodoSeleccionado === 'semanal' ? 'Semanales' : 'Mensuales' }}</h3>
        <canvas ref="gananciasChart"></canvas>
      </div>
    </div>
    
    <div class="resumen">
      <h3>Resumen</h3>
      <p>Total de ventas: ${{ formatNumber(totalVentas) }}</p>
      <p>Total de ganancias: ${{ formatNumber(totalGanancias) }}</p>
      <p>Promedio de ventas por {{ periodoSeleccionado === 'semanal' ? 'semana' : 'mes' }}: ${{ formatNumber(promedioVentas) }}</p>
      <p>Promedio de ganancias por {{ periodoSeleccionado === 'semanal' ? 'semana' : 'mes' }}: ${{ formatNumber(promedioGanancias) }}</p>
    </div>
  </div>
</template>

<script>
import { db } from '@/firebase';
import { collection, query, orderBy, getDocs } from 'firebase/firestore';
import Chart from 'chart.js/auto';
import { formatNumber } from '@/utils/formatters';

export default {
  name: 'VentasYGananciasVeronica',
  data() {
    return {
      periodoSeleccionado: 'semanal',
      ventas: [],
      ganancias: [],
      totalVentas: 0,
      totalGanancias: 0,
      promedioVentas: 0,
      promedioGanancias: 0,
      ventasChart: null,
      gananciasChart: null,
      periodos: [],
    }
  },
  mounted() {
    this.cargarDatos();
  },
  methods: {
    formatNumber,
    async cargarDatos() {
      try {
        const cuentasRef = collection(db, 'cuentasVeronica');
        const q = query(cuentasRef, orderBy('fecha', 'desc'));
        const querySnapshot = await getDocs(q);
        
        const datos = querySnapshot.docs.map(doc => {
          const data = doc.data();
          return {
            fecha: new Date(data.fecha),
            ventas: data.totalGeneralVenta || 0,
            ganancias: this.calcularGanancias(data),
            estadoPagado: data.estadoPagado || false
          };
        });

        this.procesarDatos(datos);
        this.crearGraficas();
      } catch (error) {
        console.error("Error al cargar datos:", error);
      }
    },
    procesarDatos(datos) {
      const datosProcesados = this.periodoSeleccionado === 'semanal' 
        ? this.procesarDatosSemanal(datos)
        : this.procesarDatosMensual(datos);

      this.periodos = datosProcesados.map(d => d.periodo);
      this.ventas = datosProcesados.map(d => d.ventas);
      this.ganancias = datosProcesados.map(d => d.ganancias);
      this.totalVentas = this.ventas.reduce((sum, venta) => sum + venta, 0);
      this.totalGanancias = this.ganancias.reduce((sum, ganancia) => sum + ganancia, 0);
      this.promedioVentas = this.totalVentas / this.ventas.length;
      this.promedioGanancias = this.totalGanancias / this.ganancias.length;
    },
    procesarDatosSemanal(datos) {
      const datosPorSemana = datos.reduce((acc, dato) => {
        const semana = this.obtenerNumeroSemana(dato.fecha);
        if (!acc[semana]) {
          acc[semana] = { ventas: 0, ganancias: 0 };
        }
        acc[semana].ventas += dato.ventas;
        acc[semana].ganancias += dato.ganancias;
        return acc;
      }, {});

      return Object.entries(datosPorSemana).map(([semana, datos]) => ({
        periodo: `Semana ${semana}`,
        ...datos
      }));
    },
    procesarDatosMensual(datos) {
      const datosPorMes = datos.reduce((acc, dato) => {
        const mes = dato.fecha.toLocaleString('default', { month: 'long', year: 'numeric' });
        if (!acc[mes]) {
          acc[mes] = { ventas: 0, ganancias: 0 };
        }
        acc[mes].ventas += dato.ventas;
        acc[mes].ganancias += dato.ganancias;
        return acc;
      }, {});

      const fechas = datos.map(d => d.fecha);
      const fechaMinima = new Date(Math.min.apply(null, fechas));
      const fechaMaxima = new Date(Math.max.apply(null, fechas));
      const mesesCompletos = this.obtenerMesesEntreFechas(fechaMinima, fechaMaxima);

      return mesesCompletos
        .map(mes => ({
          periodo: mes,
          ventas: datosPorMes[mes] ? datosPorMes[mes].ventas : 0,
          ganancias: datosPorMes[mes] ? datosPorMes[mes].ganancias : 0
        }))
        .sort((a, b) => new Date(a.periodo) - new Date(b.periodo));
    },
    obtenerMesesEntreFechas(fechaInicio, fechaFin) {
      const meses = [];
      const fechaActual = new Date(fechaInicio.getFullYear(), fechaInicio.getMonth(), 1);
      while (fechaActual <= fechaFin) {
        meses.push(fechaActual.toLocaleString('default', { month: 'long', year: 'numeric' }));
        fechaActual.setMonth(fechaActual.getMonth() + 1);
      }
      return meses;
    },
    obtenerNumeroSemana(fecha) {
      const primerDia = new Date(fecha.getFullYear(), 0, 1);
      return Math.ceil((((fecha - primerDia) / 86400000) + primerDia.getDay() + 1) / 7);
    },
    crearGraficas() {
      this.crearGrafica('ventasChart', 'Ventas', this.ventas, '#ff8c00');
      this.crearGrafica('gananciasChart', 'Ganancias', this.ganancias, '#b29dff');
    },
    crearGrafica(refName, label, datos, color) {
      // Si se salió de la pantalla antes de que llegaran los datos, ya no hay canvas.
      const canvas = this.$refs[refName];
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      
      if (this[refName]) {
        this[refName].destroy();
      }

      this[refName] = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: this.periodos,
          datasets: [{
            label: label,
            data: datos,
            backgroundColor: color,
            borderColor: color,
            borderWidth: 1
          }]
        },
        options: {
          responsive: true,
          color: '#c1cce6',
          scales: {
            x: { ticks: { color: '#c1cce6' }, grid: { color: '#3b4b76' } },
            y: {
              grid: { color: '#3b4b76' },
              beginAtZero: true,
              ticks: {
                color: '#c1cce6',
                callback: function(value) {
                  return '$' + value.toLocaleString();
                }
              }
            }
          },
          plugins: {
            tooltip: {
              callbacks: {
                label: function(context) {
                  let label = context.dataset.label || '';
                  if (label) {
                    label += ': ';
                  }
                  if (context.parsed.y !== null) {
                    label += '$' + context.parsed.y.toLocaleString();
                  }
                  return label;
                }
              }
            }
          }
        }
      });
    },
    volverAlMenu() {
      this.$router.push('/cuentas-veronica');
    },
    calcularGanancias(data) {
      if (data.estadoPagado) {
        return data.gananciaDelDia || 0;
      } else {
        // Si no está pagado, la ganancia es 0
        return 0;
      }
    }
  }
}
</script>

<style scoped>
.ventas-ganancias-veronica {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  background-color: #fff8f0;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.header {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
}

.back-button {
  background-color: #ff8c00;
  color: white;
  border: none;
  padding: 10px 20px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 16px;
  margin-right: 20px;
  transition: background-color 0.3s ease;
}

.back-button:hover {
  background-color: #e07600;
}

h2 {
  color: #ff8c00;
  margin: 0;
  flex-grow: 1;
  text-align: center;
}

h3 {
  color: #ff8c00;
  margin-bottom: 15px;
}

.filtros {
  margin-bottom: 30px;
  text-align: center;
}

.filtros label {
  margin-right: 10px;
  font-weight: bold;
  color: #ff8c00;
}

.filtros select {
  padding: 8px 12px;
  border: 2px solid #ff8c00;
  border-radius: 4px;
  background-color: white;
  color: #ff8c00;
  font-size: 16px;
}

.filtros select:focus {
  outline: none;
  border-color: #e07600;
  box-shadow: 0 0 5px rgba(255, 140, 0, 0.3);
}

.graficas {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 30px;
  margin-bottom: 30px;
}

.grafica {
  background-color: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  border-left: 4px solid #ff8c00;
}

.grafica canvas {
  max-height: 400px;
}

.resumen {
  background-color: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  border-left: 4px solid #ff8c00;
}

.resumen h3 {
  margin-top: 0;
  margin-bottom: 20px;
}

.resumen p {
  margin: 10px 0;
  font-size: 16px;
  color: #333;
}

.resumen p:first-of-type,
.resumen p:nth-of-type(2) {
  font-weight: bold;
  font-size: 18px;
  color: #ff8c00;
}

@media (max-width: 768px) {
  .ventas-ganancias-veronica {
    padding: 15px;
  }

  .header {
    flex-direction: column;
    align-items: flex-start;
  }

  .back-button {
    margin-bottom: 10px;
    margin-right: 0;
  }

  h2 {
    font-size: 1.5em;
    text-align: left;
  }

  .graficas {
    grid-template-columns: 1fr;
    gap: 20px;
  }

  .grafica {
    padding: 15px;
  }

  .grafica canvas {
    max-height: 300px;
  }

  .resumen {
    padding: 15px;
  }

  .resumen p {
    font-size: 14px;
  }

  .resumen p:first-of-type,
  .resumen p:nth-of-type(2) {
    font-size: 16px;
  }
}

@media (max-width: 480px) {
  .ventas-ganancias-veronica {
    padding: 10px;
  }

  .back-button {
    width: 100%;
    text-align: center;
  }

  h2 {
    font-size: 1.3em;
    text-align: center;
  }

  .filtros {
    margin-bottom: 20px;
  }

  .filtros select {
    width: 100%;
    max-width: 200px;
  }

  .grafica {
    padding: 10px;
  }

  .grafica canvas {
    max-height: 250px;
  }

  .resumen {
    padding: 10px;
  }

  .resumen p {
    font-size: 13px;
  }

  .resumen p:first-of-type,
  .resumen p:nth-of-type(2) {
    font-size: 15px;
  }
}
</style>
