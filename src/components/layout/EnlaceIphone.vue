<template>
  <div class="enlace">
    <button type="button" @click="compartir">
      <i class="fas" :class="usarCompartir ? 'fa-share-from-square' : 'fa-copy'" aria-hidden="true"></i>
      {{ usarCompartir ? 'Compartir app' : 'Copiar enlace' }}
    </button>
    <span role="status">{{ mensaje }}</span>
    <input v-if="manual" aria-label="Enlace de instalación" readonly :value="url" @focus="$event.target.select()">
  </div>
</template>

<script>
import { enlaceIphone } from '@/utils/appIphone';

export default {
  name: 'EnlaceIphone',
  props: { permitirCompartir: Boolean },
  data: () => ({ url: enlaceIphone, mensaje: '', manual: false }),
  computed: {
    usarCompartir() { return this.permitirCompartir && typeof navigator.share === 'function'; }
  },
  methods: {
    async compartir() {
      this.mensaje = '';
      this.manual = false;
      if (this.usarCompartir) {
        try {
          await navigator.share({ title: 'Rey Pez', text: 'Abre el enlace en Safari para instalar Rey Pez.', url: this.url });
          return;
        } catch (error) {
          if (error.name === 'AbortError') return;
        }
      }
      try {
        await navigator.clipboard.writeText(this.url);
        this.mensaje = 'Enlace copiado';
      } catch {
        this.manual = true;
        this.mensaje = 'Selecciona y copia el enlace';
      }
    }
  }
};
</script>

<style scoped>
.enlace { text-align: center; min-width: 0; }
button {
  min-height: 44px; display: inline-flex; align-items: center; justify-content: center;
  gap: 8px; color: #10162e; border: 0; border-radius: 11px; background: #ffcf49;
  padding: 8px 16px; font: 750 .92rem/1.25 system-ui, sans-serif;
}
button:hover { background: #ffdf83; }
span:not(:empty) { display: block; margin-top: 8px; font-size: .9rem; }
input { display: block; margin: 8px auto 0; width: 100%; padding: 8px; color: #10162e; background: white; border-radius: 8px; }
</style>
