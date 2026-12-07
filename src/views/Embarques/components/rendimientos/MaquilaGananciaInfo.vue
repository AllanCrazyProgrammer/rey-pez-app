<template>
<div class="maquila-ganancia-info">
  <div class="maquila-ganancia-header">
    <h4>🏭 Maquila Ganancia</h4>
  </div>
  <div class="maquila-ganancia-detalles">
    <div class="ganancia-item">
      <span class="label">Kilos Embarcados:</span>
      <span class="valor">{{ formatearNumero(kilos) }} kg</span>
    </div>
    <div class="ganancia-item">
      <span class="label">Precio Maquila:</span>
      <span class="valor precio-maquila">${{ formatearPrecioConDecimales(precio) }}</span>
    </div>
    <div class="ganancia-item ganancia-total-item">
      <span class="label">Ganancia Total Maquila:</span>
      <span class="valor ganancia-total ganancia-positiva">
        ${{ formatearPrecio(ganancia) }}
      </span>
    </div>
  </div>
</div>
</template>

<script>
import { formatearNumero, formatearPrecio, formatearPrecioConDecimales } from '@/utils/rendimientosCalculos';

// Ganancia de maquila de una medida (kilos embarcados x precio de maquila).
export default {
  name: 'MaquilaGananciaInfo',
  props: {
    kilos: { type: Number, default: 0 },
    precio: { type: Number, default: 0 },
    ganancia: { type: Number, default: 0 }
  },
  methods: { formatearNumero, formatearPrecio, formatearPrecioConDecimales }
};
</script>

<style scoped>
.rendimiento span {
  font-size: 1.2em;
  font-weight: bold;
}
.ganancia-header h4 {
  margin-top: 0;
  margin-bottom: 8px;
  color: #34495e;
  font-size: 1em;
}
.ganancia-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  padding: 6px 9px;
  background: #fff;
  border: 1px solid #edf1f5;
  border-radius: 8px;
}
.ganancia-item .label {
  font-weight: bold;
  color: #607080;
  font-size: 0.86em;
}
.ganancia-item .valor {
  font-weight: bold;
  font-size: 1em;
  color: #2c3e50;
  text-align: right;
}
.ganancia-positiva {
  color: #27ae60;
}
.ganancia-total-item {
  margin-top: 4px;
  border-color: #d8efe1;
  background: #f3fbf6;
}
.crudo-ganancia-header h4 {
  margin: 0;
  color: #2c3e50;
  font-size: 1.2em;
  font-weight: bold;
}
.maquila-ganancia-info {
  margin-top: 15px;
  padding: 15px;
  background-color: #f4f8ff;
  border: 1px solid #b3d9ff;
  border-radius: 5px;
}
.maquila-ganancia-header h4 {
  margin-top: 0;
  margin-bottom: 10px;
  color: #2c5282;
  font-size: 1.1em;
}
.maquila-ganancia-detalles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.precio-maquila {
  color: #2c5282;
  font-weight: bold;
}
@media (max-width: 768px) {
  .maquila-ganancia-detalles {
    grid-template-columns: 1fr;
    gap: 8px;
  }
}
.resultados .rendimiento.rendimiento-cero-alerta span {
  color: #fff;
  text-shadow: 0 0 16px rgba(255, 228, 230, .65);
}
.rendimiento span {
  color: #fff;
  font-size: 1.45rem;
  font-weight: 950;
  letter-spacing: -.035em;
  text-shadow: 0 0 17px rgba(56, 217, 255, .55);
}
.ganancia-info,
.maquila-ganancia-info {
  margin-top: 9px;
  padding: 9px;
  border: 1px solid #dbe5ef;
  border-radius: 12px;
  background: rgba(247, 250, 252, .9);
}
.ganancia-header h4,
.maquila-ganancia-header h4 {
  margin: 0 0 7px;
  color: #26364b;
  font-size: .82rem;
  font-weight: 850;
}
.ganancia-detalles,
.maquila-ganancia-detalles {
  gap: 5px;
}
.ganancia-item {
  min-height: 34px;
  padding: 6px 8px;
  border-color: #e4ebf2;
  border-radius: 8px;
  background: #fff;
}
.ganancia-item .label {
  color: #6b7b90; font-size: .7rem;
}
.ganancia-item .valor {
  color: #243247; font-size: .82rem;
}
.ganancia-total-item {
  border-color: rgba(16, 185, 129, .28);
  background: linear-gradient(90deg, rgba(16, 185, 129, .08), rgba(255, 255, 255, .94));
}
.ganancia-total-item .ganancia-total {
  font-size: 1.08rem;
  font-weight: 950;
}
.ganancia-positiva {
  color: #059669 !important;
}
.crudo-ganancia-header h4 {
  padding: 6px 9px;
  color: #eafaff;
  border-radius: 9px;
  background: linear-gradient(135deg, #0b5f78, #07364d);
  font-size: .95rem;
}
.modal-editar-precio .editar-precio-opcion span,
.modal-editar-precio .inventario-crudo-barcos,
.modal-editar-precio .inventario-crudo-motivo,
.modal-editar-precio .editar-precio-nota {
  overflow-wrap: anywhere;
}
.modal-editar-precio .editar-precio-opcion span {
  display: flex; flex-direction: column; gap: 3px; min-width: 0;
}
.recordar-costo span {
  display: flex; flex-direction: column; gap: 3px;
}
.crudo-ganancia-total span {
  color: #4a5a6a; font-weight: 700;
}
.resumen-dia-panel h4 {
  color: #c8d8eb;
}
@media (prefers-reduced-motion: reduce) {
  .rendimientos-container,
  .rendimientos-container * {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}
</style>
