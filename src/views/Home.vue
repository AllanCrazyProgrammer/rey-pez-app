<template>
  <main id="home" class="home-container rp-pagina">
    <PortadaPuerto titulo="Rey Pez" detalle="Inicio" />
    <nav class="rp-acciones" aria-label="Accesos rápidos">
      <router-link to="/procesos/pedidos"><img src="@/assets/puerto/pedidos.svg" alt="">Pedidos</router-link>
      <router-link to="/existencias"><img src="@/assets/puerto/cajas.svg" alt="">Existencias</router-link>
      <router-link to="/sacadas"><img src="@/assets/embarques/fletes.svg" alt="">Sacadas</router-link>
      <router-link to="/embarques-menu"><img src="@/assets/embarques/barco.svg" alt="">Embarques</router-link>
    </nav>
    <Datos />
  </main>
</template>

<script>
import PortadaPuerto from '@/components/layout/PortadaPuerto.vue';
import Datos from "../components/Home/Datos.vue";

export default {
  name: "home",
  components: {
    PortadaPuerto,
    Datos,
  },
};
</script>
