import { useTemaStore } from '@/stores/tema';

const CONFIGURACION = '#configuracion-tema, [data-toggle-sonidos]';
const BOTONES = 'button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]';

function esCampoEditable(elemento) {
  if (!elemento?.matches || elemento.closest(CONFIGURACION) || elemento.disabled || elemento.readOnly || elemento.matches(':disabled')) return false;
  return elemento.isContentEditable || elemento.matches(
    'textarea, input:not([type]), input[type="text"], input[type="number"], input[type="search"], input[type="tel"], input[type="email"], input[type="url"]'
  );
}

function esAvanceConCalculadora(evento) {
  if (evento.ctrlKey || evento.metaKey || evento.altKey || evento.repeat) return false;
  const campo = evento.target;
  if (!campo.matches('.camaron-neto-input, .tara-input, .kilo-input, .reporte-input')) return false;

  const tecla = String(evento.key || '').toLowerCase();
  const codigo = String(evento.code || '').toLowerCase();
  const codigoLegado = Number(evento.keyCode || evento.which || 0);
  const esNumpad = evento.location === 3 || codigo.startsWith('numpad');

  return tecla === 'escape' || tecla === 'clear' || tecla === 'numlock' ||
    codigo === 'escape' || codigo === 'numpadclear' || codigo === 'numlock' ||
    codigoLegado === 12 || codigoLegado === 27 || codigoLegado === 144 ||
    (esNumpad && (tecla === 'backspace' || tecla === 'delete' ||
      codigo === 'backspace' || codigo === 'delete' || codigoLegado === 8 || codigoLegado === 46));
}

export const embarqueSonidosMixin = {
  computed: {
    sonidosActivados() { return useTemaStore().sonidos; },
    nombreSonidosEmbarque() { return useTemaStore().tema.sonido; }
  },
  mounted() {
    // Captura también botones con .stop y modales que se trasladan al body.
    document.addEventListener('click', this.sonarBotonEmbarque, true);
    document.addEventListener('input', this.sonarEscrituraEmbarque, true);
    document.addEventListener('keydown', this.prepararTecladoEmbarque, true);
    document.addEventListener('pointerdown', this.prepararAudioEmbarque, true);
  },
  beforeDestroy() {
    document.removeEventListener('click', this.sonarBotonEmbarque, true);
    document.removeEventListener('input', this.sonarEscrituraEmbarque, true);
    document.removeEventListener('keydown', this.prepararTecladoEmbarque, true);
    document.removeEventListener('pointerdown', this.prepararAudioEmbarque, true);
  },
  methods: {
    alternarSonidosEmbarque() {
      useTemaStore().alternarSonidos();
    },
    prepararAudioEmbarque(evento) {
      if (evento.isTrusted && this.sonidosActivados && !evento.target.closest(CONFIGURACION)) {
        useTemaStore().prepararAudio();
      }
    },
    sonarBotonEmbarque(evento) {
      if (!evento.isTrusted || !this.sonidosActivados || evento.target.closest(CONFIGURACION)) return;
      const boton = evento.target.closest(BOTONES);
      if (!boton || boton.matches(':disabled, [aria-disabled="true"]')) return;
      const sonidosEspeciales = ['explosion', 'mision-cumplida'];
      const sonido = sonidosEspeciales.includes(boton.dataset.sonido) ? boton.dataset.sonido : 'boton';
      useTemaStore().sonar(sonido);
    },
    sonarEscrituraEmbarque(evento) {
      // input cubre escritura, borrado y teclados de teléfonos sin duplicar keydown.
      if (!evento.isTrusted || !this.sonidosActivados || !esCampoEditable(evento.target)) return;
      if (evento.inputType === 'insertLineBreak' || evento.inputType === 'insertParagraph') return;
      const esBorrado = evento.inputType && evento.inputType.startsWith('delete');
      const caracteres = evento.data ? Array.from(evento.data) : [];
      const identidadTecla = caracteres.length === 1
        ? caracteres[0].toLocaleLowerCase()
        : (evento.inputType || 'entrada');
      useTemaStore().sonar(esBorrado ? 'borrar' : `tecla:${identidadTecla}`);
    },
    prepararTecladoEmbarque(evento) {
      if (!evento.isTrusted || !this.sonidosActivados || !esCampoEditable(evento.target)) return;
      useTemaStore().prepararAudio();
      if (evento.key === 'Tab' || esAvanceConCalculadora(evento)) {
        useTemaStore().sonar('navegacion');
        return;
      }
      // Enter tiene sonido incluso en los formularios que impiden el envío.
      if (evento.key === 'Enter' && !evento.isComposing && !evento.ctrlKey && !evento.metaKey && !evento.altKey) {
        useTemaStore().sonar('boton');
      }
    }
  }
};
