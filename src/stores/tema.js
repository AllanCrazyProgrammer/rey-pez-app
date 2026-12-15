import { defineStore } from 'pinia';

export const CLAVE_TEMA = 'reypez:tema';
export const TEMAS = Object.freeze([
  { id: 'default', nombre: 'Predeterminado' },
  { id: 'manga', nombre: 'Manga' },
  { id: 'vaporwave', nombre: 'Vaporwave' }
]);

const predeterminado = TEMAS[0].id;

// Es una preferencia de pantalla del dispositivo, independiente del color de
// los clientes y de los ajustes particulares del editor de embarques.
export const useTemaStore = defineStore('tema', {
  state: () => ({ actual: predeterminado, soloSesion: false }),
  getters: {
    esPredeterminado: state => state.actual === predeterminado
  },
  actions: {
    aplicar(id) {
      this.actual = TEMAS.some(tema => tema.id === id) ? id : predeterminado;
      // Incluye también las ventanas que Bootstrap y los portales montan en body.
      const raiz = document.documentElement;
      if (this.esPredeterminado) raiz.removeAttribute('data-tema');
      else raiz.setAttribute('data-tema', this.actual);
    },
    cargar() {
      let id;
      try {
        id = localStorage.getItem(CLAVE_TEMA);
      } catch {
        this.soloSesion = true;
        return;
      }
      this.soloSesion = false;
      this.aplicar(id);
    },
    elegir(id) {
      this.aplicar(id);
      try {
        if (this.esPredeterminado) localStorage.removeItem(CLAVE_TEMA);
        else localStorage.setItem(CLAVE_TEMA, this.actual);
        this.soloSesion = false;
      } catch {
        this.soloSesion = true;
      }
    }
  }
});
