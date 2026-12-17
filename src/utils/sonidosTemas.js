// Instrumentos originales para el embarque. Renderizar una vez por señal evita
// crear osciladores o temporizadores por cada letra durante una captura rápida.
const VUELTA = Math.PI * 2;
const notasTinta = [293.66, 349.23, 392, 440, 523.25, 587.33];
const notasNeon = [329.63, 392, 493.88, 587.33, 659.25, 783.99, 987.77];

function instrumento(contexto, duracion, nivel) {
  const hz = contexto.sampleRate;
  const audio = contexto.createBuffer(1, Math.ceil(hz * duracion), hz);
  const canal = audio.getChannelData(0);

  // Ataque y liberación sin saltos, incluso cuando una nota llega hasta el
  // final de la muestra. Los tiempos de la partitura se expresan en segundos.
  function tocar(inicio, largo, ataque, volumen, onda) {
    const desde = Math.round(inicio * hz);
    const n = Math.min(canal.length - desde, Math.round(largo * hz));
    for (let i = 0; i < n; i++) {
      const t = i / hz;
      const borde = Math.min(1, t / ataque, (n - 1 - i) / (hz * Math.min(0.022, largo / 4)));
      canal[desde + i] += nivel * volumen * borde * onda(t, t / largo);
    }
  }
  return { audio, tocar };
}

function tinta(contexto, accion, tecla) {
  const duraciones = {
    tecla: 0.055, borrar: 0.1, navegacion: 0.115, boton: 0.18,
    apertura: 0.86, explosion: 0.58, 'mision-cumplida': 1.28
  };
  // Los ataques secos tienen menos energía que los acordes sostenidos.
  const nivel = { tecla: 1.85, borrar: 1.9, navegacion: 1.7, boton: 1.4 };
  const { audio, tocar } = instrumento(contexto, duraciones[accion], nivel[accion] || 1);
  // Dos filtros separan el roce del pincel del ruido grave y del siseo agudo.
  // La semilla estable hace que cada tecla conserve su textura.
  function pincel(inicio, largo, volumen) {
    let semilla = 9721 + tecla;
    let bajo = 0;
    let alto = 0;
    const rapido = 1 - Math.exp(-VUELTA * 3900 / contexto.sampleRate);
    const lento = 1 - Math.exp(-VUELTA * 720 / contexto.sampleRate);
    tocar(inicio, largo, 0.003, volumen, (t, x) => {
      semilla = Math.imul(semilla, 1664525) + 1013904223 | 0;
      const ruido = semilla / 2147483648;
      alto += (ruido - alto) * rapido;
      bajo += (ruido - bajo) * lento;
      return (alto - bajo) * Math.sin(Math.PI * x) * (0.85 + 0.15 * Math.sin(310 * t));
    });
  }

  function golpe(inicio, frecuencia, largo, volumen) {
    tocar(inicio, largo, 0.0015, volumen, (t, x) => {
      const fase = VUELTA * frecuencia * t * (1 + 0.18 * Math.exp(-45 * t));
      return (Math.sin(fase) + 0.44 * Math.sin(1.62 * fase) + 0.18 * Math.sin(3.8 * fase)) * Math.exp(-5 * x);
    });
  }

  function cuerda(inicio, frecuencia, largo) {
    tocar(inicio, largo, 0.003, 0.225, (t, x) => {
      const fase = VUELTA * frecuencia * t;
      return (Math.sin(fase) + (0.48 * Math.sin(2.012 * fase) + 0.23 * Math.sin(3.02 * fase)) *
        Math.exp(-13 * t)) * Math.exp(-3.6 * x);
    });
  }

  switch (accion) {
    case 'tecla':
      golpe(0, notasTinta[tecla % notasTinta.length] * (1.4 + tecla % 7 / 50), 0.054, 0.25);
      pincel(0, 0.034, 0.27);
      break;
    case 'borrar':
      pincel(0, 0.086, 0.38);
      golpe(0.036, 283, 0.064, 0.16);
      break;
    case 'navegacion':
      golpe(0, 530, 0.054, 0.23);
      golpe(0.046, 770, 0.069, 0.25);
      break;
    case 'boton':
      pincel(0, 0.117, 0.25);
      golpe(0.018, 190, 0.162, 0.32);
      cuerda(0.032, 587.33, 0.145);
      break;
    case 'apertura':
      golpe(0, 104, 0.55, 0.33);
      pincel(0, 0.24, 0.25);
      cuerda(0.105, 293.66, 0.47);
      cuerda(0.23, 440, 0.43);
      cuerda(0.365, 587.33, 0.495);
      break;
    case 'explosion':
      pincel(0, 0.215, 0.38);
      golpe(0.052, 98, 0.525, 0.37);
      golpe(0.143, 165, 0.335, 0.23);
      cuerda(0.07, 1174.66, 0.41);
      break;
    case 'mision-cumplida':
      golpe(0, 123, 0.45, 0.29);
      [293.66, 349.23, 440, 587.33, 880].forEach((nota, i) => cuerda(i * 0.106, nota, 0.48));
      golpe(0.57, 98, 0.63, 0.26);
      cuerda(0.58, 587.33, 0.7);
      cuerda(0.598, 440, 0.65);
      break;
  }
  return audio;
}

function neon(contexto, accion, tecla) {
  const duraciones = {
    tecla: 0.094, borrar: 0.132, navegacion: 0.152, boton: 0.274,
    apertura: 1.02, explosion: 0.665, 'mision-cumplida': 1.43
  };
  const nivel = { tecla: 2.1, borrar: 1.7, navegacion: 1.5, boton: 1.55 };
  const { audio, tocar } = instrumento(contexto, duraciones[accion], nivel[accion] || 1.3);
  // Piano eléctrico con modulación de frecuencia, dos voces levemente
  // desafinadas y una caída de brillo más rápida que la nota fundamental.
  function teclaFM(inicio, nota, largo, volumen, desliz = 0) {
    tocar(inicio, largo, 0.004, volumen, (t, x) => {
      const fase = VUELTA * t * (nota + desliz * x / 2);
      const campana = Math.sin(fase + 0.82 * Math.exp(-8 * x) * Math.sin(2 * fase));
      return (0.72 * campana + 0.28 * Math.sin(fase * 1.008)) * Math.exp(-3.1 * x);
    });
  }

  switch (accion) {
    case 'tecla':
      teclaFM(0, notasNeon[tecla % notasNeon.length] * (1 + (tecla % 5) * 0.007), 0.079, 0.21, 32);
      break;
    case 'borrar':
      teclaFM(0, 587, 0.115, 0.24, -385);
      break;
    case 'navegacion':
      teclaFM(0, 493.88, 0.102, 0.2);
      teclaFM(0.042, 739.99, 0.1, 0.22);
      break;
    case 'boton':
      teclaFM(0, 392, 0.184, 0.24);
      teclaFM(0.041, 587.33, 0.193, 0.2);
      teclaFM(0.079, 739.99, 0.18, 0.16);
      break;
    case 'apertura':
      [164.81, 246.94, 392, 493.88].forEach(nota => teclaFM(0, nota, 0.8, 0.09));
      [587.33, 659.25, 987.77].forEach((nota, i) => teclaFM(0.115 + i * 0.13, nota, 0.46, 0.18));
      break;
    case 'explosion':
      teclaFM(0, 235, 0.48, 0.28, -172);
      teclaFM(0, 1174.66, 0.31, 0.15, -865);
      teclaFM(0.071, 659.25, 0.37, 0.18, 603);
      break;
    case 'mision-cumplida':
      [329.63, 493.88, 587.33, 739.99, 987.77].forEach((nota, i) => teclaFM(i * 0.095, nota, 0.4, 0.216));
      [196, 293.66, 369.99, 493.88, 587.33].forEach(nota => teclaFM(0.515, nota, 0.77, 0.092));
      break;
  }
  // Eco corto con realimentación. El tecleo queda seco para las capturas rápidas.
  if (accion !== 'tecla') {
    const canal = audio.getChannelData(0);
    const retardo = Math.round(contexto.sampleRate * Math.min(audio.duration / 3, 0.123));
    const cola = Math.round(contexto.sampleRate * 0.035);
    for (let i = retardo; i < canal.length; i++) {
      canal[i] = (canal[i] + 0.265 * canal[i - retardo]) * Math.min(1, (canal.length - 1 - i) / cola);
    }
  }
  return audio;
}

// Pulsos breves sin eco para que no se superpongan durante la captura.
function minimalista(contexto, accion, tecla) {
  const [duracion, primera, segunda] = {
    tecla: [0.046, 415 + (tecla * 17 % 59) * 5],
    borrar: [0.061, 330],
    navegacion: [0.098, 523.25, 659.25],
    boton: [0.09, 587.33],
    apertura: [0.32, 392, 587.33],
    explosion: [0.21, 659.25, 523.25],
    'mision-cumplida': [0.42, 523.25, 783.99]
  }[accion];
  const { audio, tocar } = instrumento(contexto, duracion, 1);
  function pulso(nota, inicio, largo) {
    tocar(inicio, largo, 0.003, 0.32, (t, x) => {
      const fase = VUELTA * nota * t;
      return (Math.sin(fase) + 0.14 * Math.sin(2 * fase)) * Math.exp(-3.5 * x);
    });
  }
  pulso(primera, 0, segunda ? duracion * 0.5 : duracion);
  if (segunda) pulso(segunda, duracion * 0.4, duracion * 0.6);
  return audio;
}

const instrumentos = { manga: tinta, vaporwave: neon, minimalista };

export function sintetizarTema(contexto, tipo, tema) {
  if (!Object.prototype.hasOwnProperty.call(instrumentos, tema)) return null;
  const accion = tipo.startsWith('tecla:') ? 'tecla' : tipo;
  if (!['tecla', 'borrar', 'navegacion', 'boton', 'apertura', 'explosion', 'mision-cumplida'].includes(accion)) return null;
  const tecla = tipo.codePointAt(6) || 0;
  return instrumentos[tema](contexto, accion, tecla);
}
