<template>
  <main class="procesos-menu rp-pagina">
    <PortadaPuerto titulo="Procesos" detalle="Operación y administración" fondo="sacadas" compacta />
    <section v-for="grupo in grupos" :key="grupo.titulo">
      <h2 class="rp-titulo">{{ grupo.titulo }}</h2>
      <div class="rp-opciones">
        <router-link v-for="item in grupo.items" :key="item.ruta" :to="item.ruta" :class="['rp-opcion', 'btn-' + item.clave]">
          <img v-if="item.imagen" :src="item.imagen" alt="">
          <i v-else :class="['fas', 'fa-' + item.icono]" aria-hidden="true"></i>
          <span>{{ item.nombre }}<small>{{ item.detalle }}</small></span>
        </router-link>
      </div>
    </section>
  </main>
</template>

<script>
import PortadaPuerto from '@/components/layout/PortadaPuerto.vue';
import pedidos from '@/assets/puerto/pedidos.svg';
import barco from '@/assets/embarques/barco.svg';
import cajas from '@/assets/puerto/cajas.svg';
import reloj from '@/assets/puerto/reloj.svg';
import notas from '@/assets/embarques/recuperar.svg';
import pez from '@/assets/embarques/rey-pez.svg';

export default {
  name: 'ProcesosMenu',
  components: { PortadaPuerto },
  data: () => ({
    grupos: [
      { titulo: 'Operación diaria', items: [
        { nombre: 'Pedidos', detalle: 'Crudos y limpios', ruta: '/procesos/pedidos', clave: 'pedidos', imagen: pedidos },
        { nombre: 'Preparación', detalle: 'Productos por día', ruta: '/procesos/preparacion', clave: 'preparacion', icono: 'utensils' },
        { nombre: 'Taras', detalle: 'Registro por proveedor', ruta: '/procesos/taras', clave: 'taras', icono: 'boxes-stacked' },
        { nombre: 'Descargas', detalle: 'Conteo de cajas', ruta: '/procesos/descargas', clave: 'descargas', imagen: cajas },
        { nombre: 'Barcos', detalle: 'Tripulación y gastos', ruta: '/barcos', clave: 'barcos', imagen: barco }
      ] },
      { titulo: 'Administración', items: [
        { nombre: 'Deudas', detalle: 'Compras y proveedores', ruta: '/procesos/deudas', clave: 'deudas', icono: 'receipt' },
        { nombre: 'Préstamos', detalle: 'Cuentas y abonos', ruta: '/procesos/prestamos', clave: 'prestamos', icono: 'hand-holding-dollar' },
        { nombre: 'Notas', detalle: 'Ventas por cliente', ruta: '/noteMenu', clave: 'notas', imagen: notas },
        { nombre: 'María', detalle: 'Control de horarios', ruta: '/procesos/maria', clave: 'maria', imagen: reloj }
      ] },
      { titulo: 'Más herramientas', items: [
        { nombre: 'Bitácoras', detalle: 'Cuartos fríos', ruta: '/procesos/bitacoras', clave: 'bitacoras', icono: 'snowflake' },
        { nombre: 'Journal', detalle: 'Notas y conocimiento', ruta: '/procesos/journal', clave: 'journal', icono: 'book-open' },
        { nombre: 'Alan', detalle: 'Área personal', ruta: '/procesos/alan', clave: 'alan', icono: 'lock' },
        { nombre: 'Marea Arcade', detalle: 'Camarones y despicadoras', ruta: '/procesos/arcade', clave: 'juegos', imagen: pez }
      ] }
    ]
  })
};
</script>

<style scoped>
.rp-opcion i { font-size: 1.55rem; width: 37px; text-align: center; color: var(--rp-oro); }
.rp-opcion:nth-child(even) i { color: var(--rp-menta); }
@media (min-width: 761px) and (max-width: 1240px) {
  .rp-opciones { grid-template-columns: repeat(3, minmax(0,1fr)); }
}
@media (max-width: 650px) {
  .rp-opcion { flex-direction: column; justify-content: flex-start; align-items: start; padding: 13px; }
  .rp-opcion i { width: auto; font-size: 1.28rem; line-height: 29px; }
}
</style>
