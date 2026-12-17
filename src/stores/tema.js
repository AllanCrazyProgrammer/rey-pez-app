import { defineStore } from 'pinia';
import { crearSonidosTerminal } from '@/utils/sonidosTerminal';
import { sintetizarTema } from '@/utils/sonidosTemas';

export const CLAVE_TEMA = 'reypez:tema';
export const MODO_MINIMALISTA = 'reypez:modo-minimalista';
const EFECTOS = 'reypez:efectos';
const SONIDOS = 'embarque:sonidos-terminal';
const VOLUMEN = 'embarque:volumen';
export const CLAVES_TEMA = [CLAVE_TEMA, MODO_MINIMALISTA, EFECTOS, SONIDOS, VOLUMEN];
export const TEMAS = Object.freeze([
  { id: 'default', nombre: 'Predeterminado', sonido: 'Terminal y sonar', efecto: 'Radar y ondas de agua' },
  { id: 'manga', nombre: 'Manga', sonido: 'Pincel, cuerdas y taiko', efecto: 'Tinta y líneas de velocidad' },
  { id: 'vaporwave', nombre: 'Vaporwave', sonido: 'Sintetizador con eco', efecto: 'Destellos y retícula de neón' },
  { id: 'minimalista', nombre: 'Minimalista', sonido: 'Pulsos suaves', efecto: 'Subrayado y pulsación breve' }
]);

function volumenSeguro(valor) {
  const n = Number(valor);
  return Number.isFinite(n) && n >= 5 && n <= 100 ? Math.round(n / 5) * 5 : 70;
}

// Un solo motor para la muestra, la lista y el editor. El AudioContext se
// crea con el primer gesto del usuario y queda fuera del estado reactivo.
let reproductor;
function audio() {
  if (!reproductor) reproductor = crearSonidosTerminal(sintetizarTema);
  return reproductor;
}

export const useTemaStore = defineStore('tema', {
  state: () => ({
    actual: TEMAS[0].id, modoMinimalista: 'claro', soloSesion: false, efectos: true, movimientoReducido: false,
    sonidos: true, volumen: 70, probando: false
  }),
  getters: {
    tema: state => TEMAS.find(t => t.id === state.actual) || TEMAS[0],
    esPredeterminado: state => state.actual === TEMAS[0].id,
    efectosActivos: state => state.efectos && !state.movimientoReducido
  },
  actions: {
    aplicar(id, modo = this.modoMinimalista) {
      const siguiente = TEMAS.find(t => t.id === id) || TEMAS[0];
      if (siguiente.id !== this.actual) this.detenerSonidos();
      this.actual = siguiente.id;
      this.modoMinimalista = modo === 'oscuro' ? 'oscuro' : 'claro';
      // Incluye también las ventanas que Bootstrap y los portales montan en body.
      const raiz = document.documentElement;
      if (this.esPredeterminado) raiz.removeAttribute('data-tema');
      else raiz.setAttribute('data-tema', this.actual);
      if (this.actual === 'minimalista') raiz.setAttribute('data-modo', this.modoMinimalista);
      else raiz.removeAttribute('data-modo');
    },
    cargar() {
      try {
        this.aplicar(localStorage.getItem(CLAVE_TEMA), localStorage.getItem(MODO_MINIMALISTA));
        this.efectos = localStorage.getItem(EFECTOS) !== 'false';
        this.sonidos = localStorage.getItem(SONIDOS) !== 'false';
        this.volumen = volumenSeguro(localStorage.getItem(VOLUMEN));
        if (!this.sonidos) this.detenerSonidos();
        reproductor?.volumen(this.volumen);
        this.soloSesion = false;
      } catch {
        this.soloSesion = true;
      }
    },
    guardar(clave, valor) {
      try {
        if (valor === null) localStorage.removeItem(clave);
        else localStorage.setItem(clave, String(valor));
      } catch {
        this.soloSesion = true;
      }
    },
    elegir(id) {
      this.aplicar(id);
      this.guardar(CLAVE_TEMA, this.esPredeterminado ? null : this.actual);
    },
    elegirModoMinimalista(modo) {
      this.aplicar(this.actual, modo);
      this.guardar(MODO_MINIMALISTA, this.modoMinimalista);
    },
    alternarEfectos() {
      this.efectos = !this.efectos;
      this.guardar(EFECTOS, this.efectos);
    },
    alternarSonidos() {
      this.sonidos = !this.sonidos;
      this.guardar(SONIDOS, this.sonidos);
      if (this.sonidos) this.sonar('boton');
      else this.detenerSonidos();
    },
    ajustarVolumen(valor) {
      this.volumen = volumenSeguro(valor);
      reproductor?.volumen(this.volumen);
      this.guardar(VOLUMEN, this.volumen);
    },
    prepararAudio() {
      if (this.sonidos) audio().preparar();
    },
    sonar(tipo) {
      if (!this.sonidos || document.hidden) return false;
      const motor = audio();
      motor.volumen(this.volumen);
      if (tipo === 'muestra') {
        this.probando = motor.reproducir(tipo, this.actual, () => { this.probando = false; });
        return this.probando;
      }
      return motor.reproducir(tipo, this.actual);
    },
    detenerSonidos() {
      this.probando = false;
      reproductor?.detener();
    },
    cerrarAudio() {
      this.probando = false;
      reproductor?.cerrar();
      reproductor = null;
    }
  }
});
