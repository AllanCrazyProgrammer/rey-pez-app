<template>
  <main class="menu-rapido rp-pagina">
    <PortadaPuerto titulo="Menú rápido" :detalle="online ? 'En línea' : 'Sin conexión'" compacta />
    <h2 class="rp-titulo">{{ fechaHoy }}</h2>
    <nav class="menu-options" aria-label="Accesos rápidos">
          <!-- Pedidos -->
          <div class="menu-fila">
            <router-link to="/procesos/pedidos" class="rp-boton btn-action btn-c-verde">
              <span class="btn-text">Pedidos</span>
            </router-link>
            <button class="rp-boton btn-action btn-atajo" :disabled="pedidoLimpioHoyEstado === 'cargando'" @click="irPedidoLimpioHoy">
              <span class="btn-text">Limpio de hoy
                <small v-if="pedidoLimpioHoyEstado === 'existe'">Pedido registrado</small>
                <small v-else-if="pedidoLimpioHoyEstado === 'no-existe'">Sin pedido</small>
                <small v-else-if="pedidoLimpioHoyEstado === 'sin-conexion'">Sin conexión</small>
              </span>
            </button>
          </div>

          <!-- Embarques -->
          <div class="menu-fila">
            <router-link to="/embarques-menu" class="rp-boton btn-action btn-c-azul">
              <span class="btn-text">Embarques</span>
            </router-link>
            <button class="rp-boton btn-action btn-atajo" :disabled="embarqueHoyEstado === 'cargando'" @click="irEmbarqueHoy">
              <span class="btn-text">Embarque de hoy
                <small v-if="embarqueHoyEstado === 'existe'">Embarque registrado</small>
                <small v-else-if="embarqueHoyEstado === 'ultimo'">Último {{ fechaUltimoEmbarque }}</small>
                <small v-else-if="embarqueHoyEstado === 'no-existe'">Sin embarque</small>
                <small v-else-if="embarqueHoyEstado === 'sin-conexion'">Sin conexión</small>
              </span>
            </button>
          </div>

          <!-- Sacadas -->
          <div class="menu-fila">
            <router-link to="/sacadas" class="rp-boton btn-action btn-c-morado">
              <span class="btn-text">Sacadas</span>
            </router-link>
            <router-link to="/sacadas/new" class="rp-boton btn-action btn-atajo">
              <span class="btn-text">Sacadas de hoy</span>
            </router-link>
          </div>

          <!-- Cuentas -->
          <div class="menu-fila">
            <router-link to="/cuentas-mexico" class="rp-boton btn-action btn-c-ambar">
              <span class="btn-text">Cuentas</span>
            </router-link>
          </div>

          <!-- Precios (modal de Precios de Venta que vive en Cuentas) -->
          <div class="menu-fila">
            <router-link :to="{ path: '/cuentas-mexico', query: { precios: '1' } }" class="rp-boton btn-action btn-c-rosa">
              <span class="btn-text">Precios</span>
            </router-link>
          </div>

          <!-- Existencias -->
          <div class="menu-fila">
            <router-link to="/existencias" class="rp-boton btn-action btn-c-cian">
              <span class="btn-text">Limpios</span>
            </router-link>
          </div>

          <!-- Existencias crudos -->
          <div class="menu-fila">
            <router-link to="/existencias-crudos" class="rp-boton btn-action btn-c-naranja">
              <span class="btn-text">Crudos</span>
            </router-link>
          </div>

          <!-- Pesadas -->
          <div class="menu-fila">
            <router-link to="/pesadas" class="rp-boton btn-action btn-c-lima">
              <span class="btn-text">Pesadas</span>
            </router-link>
          </div>
    </nav>
  </main>
</template>

<script>
import PortadaPuerto from '@/components/layout/PortadaPuerto.vue';
import moment from 'moment';
import { getFirestore, collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { obtenerFechaActualISO } from '@/utils/dateUtils';

export default {
  components: { PortadaPuerto },
  name: 'MenuRapido',
  data() {
    return {
      embarqueHoyId: null,
      // cargando | existe | ultimo | no-existe | sin-conexion
      embarqueHoyEstado: 'cargando',
      fechaUltimoEmbarque: '',
      pedidoLimpioHoyId: null,
      // cargando | existe | no-existe | sin-conexion
      pedidoLimpioHoyEstado: 'cargando',
      online: typeof navigator !== 'undefined' ? navigator.onLine : true
    };
  },
  computed: {
    fechaHoy() {
      return moment().format('dddd, D [de] MMMM [de] YYYY');
    }
  },
  created() {
    // Este menú es solo para la APK de Android: en web/escritorio se vuelve al inicio.
    if (process.env.VUE_APP_TARGET !== 'android') {
      this.$router.replace('/');
      return;
    }
    this.buscarEmbarqueHoy();
    this.buscarPedidoLimpioHoy();
  },
  mounted() {
    window.addEventListener('online', this.actualizarConexion);
    window.addEventListener('offline', this.actualizarConexion);
  },
  beforeDestroy() {
    window.removeEventListener('online', this.actualizarConexion);
    window.removeEventListener('offline', this.actualizarConexion);
  },
  methods: {
    actualizarConexion() {
      this.online = navigator.onLine;
    },
    // Misma convención de fechas que usa la app (ListaEmbarques):
    // texto 'YYYY-MM-DD' tal cual; Timestamp/Date en fecha LOCAL del teléfono,
    // no UTC (un embarque de ayer a las 8 pm es de ayer, no de hoy).
    fechaLocalISO(fecha) {
      if (!fecha) return null;
      if (typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        return fecha;
      }
      try {
        const dateObj = fecha instanceof Date
          ? fecha
          : (typeof fecha.toDate === 'function' ? fecha.toDate() : new Date(fecha));
        if (Number.isNaN(dateObj.getTime())) return null;
        const year = dateObj.getFullYear();
        const month = String(dateObj.getMonth() + 1).padStart(2, '0');
        const day = String(dateObj.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      } catch (error) {
        console.warn('[MenuRapido] Fecha inválida:', fecha, error);
        return null;
      }
    },
    async buscarEmbarqueHoy() {
      try {
        const hoyISO = obtenerFechaActualISO();
        const db = getFirestore();
        const embarquesRef = collection(db, 'embarques');
        const q = query(embarquesRef, orderBy('fecha', 'desc'), limit(100));
        const snapshot = await getDocs(q);
        const embarqueHoy = snapshot.docs.find((docSnap) => this.fechaLocalISO(docSnap.data().fecha) === hoyISO);
        if (embarqueHoy) {
          this.embarqueHoyId = embarqueHoy.id;
          this.embarqueHoyEstado = 'existe';
          return;
        }
        // No hay embarque con fecha de hoy: abrir el más reciente, que es el
        // que se está trabajando (los embarques se crean un día y se embarcan al siguiente).
        const ultimo = snapshot.docs[0];
        if (ultimo) {
          this.embarqueHoyId = ultimo.id;
          this.fechaUltimoEmbarque = this.fechaLocalISO(ultimo.data().fecha) || '';
          this.embarqueHoyEstado = 'ultimo';
        } else {
          this.embarqueHoyEstado = 'no-existe';
        }
      } catch (error) {
        // Sin internet (o error de lectura): el botón lleva a la lista, que sí trabaja offline.
        console.warn('[MenuRapido] No se pudo buscar el embarque de hoy:', error);
        this.embarqueHoyEstado = 'sin-conexion';
      }
    },
    async buscarPedidoLimpioHoy() {
      try {
        const hoyISO = obtenerFechaActualISO();
        const db = getFirestore();
        const pedidosRef = collection(db, 'pedidos');
        const q = query(pedidosRef, orderBy('createdAt', 'desc'), limit(50));
        const snapshot = await getDocs(q);
        const pedidoHoy = snapshot.docs.find((docSnap) => {
          const data = docSnap.data();
          return data.tipo === 'limpio' && this.fechaLocalISO(data.fecha) === hoyISO;
        });
        if (pedidoHoy) {
          this.pedidoLimpioHoyId = pedidoHoy.id;
          this.pedidoLimpioHoyEstado = 'existe';
        } else {
          this.pedidoLimpioHoyEstado = 'no-existe';
        }
      } catch (error) {
        // Sin internet: el botón abre el formulario en blanco para hoy.
        console.warn('[MenuRapido] No se pudo buscar el pedido limpio de hoy:', error);
        this.pedidoLimpioHoyEstado = 'sin-conexion';
      }
    },
    irPedidoLimpioHoy() {
      const hoyISO = obtenerFechaActualISO();
      if (this.pedidoLimpioHoyId) {
        // Abrir el pedido ya creado, en modo edición (como lo abre PedidosMenu).
        this.$router.push({
          path: '/procesos/pedidos/limpio',
          query: { edit: 'true', id: this.pedidoLimpioHoyId, fecha: hoyISO }
        });
      } else {
        this.$router.push('/procesos/pedidos/limpio');
      }
    },
    irEmbarqueHoy() {
      if (this.embarqueHoyId) {
        this.$router.push(`/embarques/${this.embarqueHoyId}`);
      } else {
        this.$router.push('/embarques');
      }
    }
  }
};
</script>

<style scoped>
.menu-options { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
.menu-fila { display: flex; gap: 10px; min-width: 0; }
.menu-fila:nth-child(-n+3) { grid-column: 1/-1; }
.btn-action { flex: 1; min-width: 0; min-height: 62px; padding-inline: 8px; }
.btn-atajo { color: var(--rp-menta); background: #10343f; border-color: #367b80; }
.btn-atajo small { display: block; font-size: .81rem; color: var(--rp-suave); font-weight: 500; margin-top: 4px; }
</style>
