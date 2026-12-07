// Funciones puras (sin `this`) que comparten la pantalla de Rendimientos y sus
// componentes de presentación. Antes eran métodos de Rendimientos.vue.
import { formatearPrecio, formatearPrecioConDecimales } from '@/utils/rendimientosCalculos';

export function formatearPrecioVenta(precio) {
  const n = Number(precio) || 0;
  return Number.isInteger(n) ? formatearPrecio(n) : formatearPrecioConDecimales(n);
}

export function dineroConSigno(valor) {
  const n = Math.round(Number(valor) || 0);
  return `${n < 0 ? '-' : ''}$${formatearPrecio(Math.abs(n))}`;
}

export function iconoOrigenPrecio(origen) {
  return { manual: '✋', especifico: '📌', general: '🌐', 'sin-precio': '⚠️' }[origen] || '🌐';
}

export function textoOrigenCorto(origen) {
  return { manual: 'manual', especifico: 'del cliente', general: 'general', 'sin-precio': 'sin precio' }[origen] || 'general';
}

export function describirOrigenPrecio(detalle) {
  const textos = {
    manual: 'Precio capturado a mano en el embarque',
    especifico: 'Precio específico del cliente',
    general: 'Precio general',
    'sin-precio': 'Sin precio: toca para ponerle uno'
  };
  const base = textos[detalle.origen] || 'Precio general';
  const donde = detalle.desdeEmbarque ? ' (línea del embarque)' : ' (catálogo de precios)';
  const fecha = detalle.fechaPrecio ? `, del ${detalle.fechaPrecio}` : '';
  return base + donde + fecha;
}

export function sumarKilosDetalle(detalles) {
  return (detalles || []).reduce((total, d) => total + (d.noCuenta ? 0 : (Number(d.totalEmbarcado) || 0)), 0);
}

// El refri ya no cuenta solo; los renglones sin id de producto no se pueden marcar.
export function puedeExcluirVenta(detalle) {
  return Boolean(detalle && (detalle.excluido || !detalle.noCuenta) &&
    Array.isArray(detalle.productoIds) && detalle.productoIds.length);
}

export function dineroDecimalesConSigno(valor) {
  const n = Math.round((Number(valor) || 0) * 100) / 100;
  return `${n < 0 ? '-' : ''}$${formatearPrecioVenta(Math.abs(n))}`;
}

export function claseEstimadoCrudo(estimado) {
  const lista = (estimado && estimado.porPrecio) || [];
  if (!lista.length) return '';
  if (lista.every(e => e.porKg < 0)) return 'crudo-ganancia-negativa';
  if (lista.every(e => e.porKg > 0)) return 'crudo-ganancia-positiva';
  return '';
}
