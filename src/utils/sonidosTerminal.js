// Terminal retro electrónica: bips cortos al escribir y dos notas ascendentes
// para confirmar botones y Enter. No requiere archivos ni red.
export function crearSonidosTerminal(sintetizar = null) {
  let contexto = null;
  let salida = null;
  let cerrado = false;
  let habilitado = true;
  let ultimoSonido = -Infinity;
  let ganancia = 0.22;
  const muestras = new Map();
  const activas = new Set();

  function liberarContexto() {
    detener();
    muestras.clear();
    const anterior = contexto;
    contexto = null;
    salida = null;
    if (anterior && anterior.state !== 'closed') {
      try { anterior.close()?.catch(() => {}); } catch { /* Audio no disponible. */ }
    }
  }

  function preparar() {
    if (cerrado || !habilitado) return null;
    try {
      if (contexto?.state === 'closed') liberarContexto();
      if (!contexto) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return null;
        contexto = new AudioContext();
        salida = contexto.createGain();
        salida.gain.value = ganancia;
        salida.connect(contexto.destination);
      }
      if (contexto.state === 'suspended' || contexto.state === 'interrupted') {
        const anterior = contexto;
        contexto.resume()?.catch(() => {
          if (contexto === anterior && contexto.state !== 'running') liberarContexto();
        });
      }
      return contexto;
    } catch (error) {
      // El audio es opcional: nunca debe interrumpir la edición del embarque.
      liberarContexto();
      return null;
    }
  }

  function crearMuestra(tipo) {
    const esApertura = tipo === 'apertura';
    const esBoton = tipo === 'boton';
    const esBorrado = tipo === 'borrar';
    const esExplosion = tipo === 'explosion';
    const esMisionCumplida = tipo === 'mision-cumplida';
    const esNavegacion = tipo === 'navegacion';
    const esTecla = tipo === 'tecla' || tipo.startsWith('tecla:');
    const identidadTecla = esTecla ? (tipo.split(':').slice(1).join(':') || 'entrada') : '';
    const codigoTecla = identidadTecla.codePointAt(0) || 0;
    // Las teclas ASCII ocupan posiciones únicas dentro del mismo registro.
    const frecuenciaTecla = 640 + ((codigoTecla * 17) % 113) * 6.1;
    const duracion = esApertura ? 0.85 : (esMisionCumplida ? 1.25 : (esExplosion ? 0.62 : (esNavegacion ? 0.07 : (esBoton ? 0.13 : (esBorrado ? 0.075 : 0.038)))));
    const buffer = contexto.createBuffer(1, Math.ceil(contexto.sampleRate * duracion), contexto.sampleRate);
    const datos = buffer.getChannelData(0);
    const iniciosPing = [0.02, 0.155, 0.29, 0.425, 0.56];
    const frecuenciasPing = [523.25, 659.25, 783.99, 880, 1046.5];
    let ruidoExplosionSuave = 0;
    for (let i = 0; i < datos.length; i++) {
      const t = i / contexto.sampleRate;

      if (esApertura) {
        // Firma de apertura: pulso grave de sonar, barrido acuático y cinco
        // confirmaciones ascendentes. Todo se sintetiza localmente.
        const entrada = Math.min(1, t / 0.045);
        const salidaLenta = Math.max(0, Math.min(1, (duracion - t) / 0.16));
        const frecuenciaBase = 72 + (t / duracion) * 34;
        const pulsoProfundo = Math.sin(2 * Math.PI * frecuenciaBase * t) * 0.09;
        const corriente = Math.sin(2 * Math.PI * (138 + Math.sin(t * 2.4) * 12) * t) * 0.025;
        const barrido = Math.sin(2 * Math.PI * (245 + t * 185) * t) * 0.028;

        let pings = 0;
        for (let indice = 0; indice < iniciosPing.length; indice++) {
          const tiempoPing = t - iniciosPing[indice];
          if (tiempoPing >= 0 && tiempoPing < 0.3) {
            const envolvente = Math.exp(-tiempoPing * 14) * Math.min(1, tiempoPing / 0.006);
            const frecuencia = frecuenciasPing[indice];
            pings += Math.sin(2 * Math.PI * frecuencia * tiempoPing) * envolvente * 0.19;
            pings += Math.sin(2 * Math.PI * frecuencia * 2.01 * tiempoPing) * envolvente * 0.035;
          }
        }

        datos[i] = (pulsoProfundo + corriente + barrido + pings) * entrada * salidaLenta;
        continue;
      }

      if (esExplosion) {
        // Explosión electrónica controlada: destello digital, impacto grave y
        // una cola de ruido filtrado para conservar el carácter de terminal.
        const ruido = Math.random() * 2 - 1;
        ruidoExplosionSuave += 0.13 * (ruido - ruidoExplosionSuave);
        const ataque = Math.min(1, t / 0.002);
        const cola = Math.exp(-t * 7.2);
        const faseGrave = 2 * Math.PI * (116 * t - 58 * t * t);
        const impacto = Math.sin(faseGrave) * Math.exp(-t * 10) * 0.36;
        const estruendo = ruidoExplosionSuave * cola * 0.42;
        const destello = t < 0.07
          ? Math.sin(2 * Math.PI * (1380 * t - 5200 * t * t)) * Math.exp(-t * 48) * 0.2
          : 0;
        const pulsoFinal = t > 0.17
          ? Math.sin(2 * Math.PI * 196 * (t - 0.17)) * Math.exp(-(t - 0.17) * 12) * 0.1
          : 0;
        const cierre = Math.min(1, (duracion - t) / 0.055);
        datos[i] = (impacto + estruendo + destello + pulsoFinal) * ataque * cierre;
        continue;
      }

      if (esMisionCumplida) {
        // Arpegio mayor ascendente y acorde final: una confirmación musical
        // breve que comunica logro sin necesidad de una voz grabada.
        const inicios = [0, 0.15, 0.3, 0.45];
        const frecuencias = [523.25, 659.25, 783.99, 1046.5];
        let fanfarria = 0;
        for (let indice = 0; indice < inicios.length; indice++) {
          const tiempoNota = t - inicios[indice];
          if (tiempoNota >= 0 && tiempoNota < 0.19) {
            const envolvente = Math.min(1, tiempoNota / 0.006) *
              Math.min(1, (0.19 - tiempoNota) / 0.045);
            const fase = 2 * Math.PI * frecuencias[indice] * tiempoNota;
            fanfarria += (Math.sin(fase) * 0.19 + Math.sin(fase * 2) * 0.035) * envolvente;
          }
        }

        const tiempoAcorde = t - 0.64;
        if (tiempoAcorde >= 0 && tiempoAcorde < 0.61) {
          const entrada = Math.min(1, tiempoAcorde / 0.012);
          const salida = Math.min(1, (0.61 - tiempoAcorde) / 0.13);
          const brillo = Math.exp(-tiempoAcorde * 1.4);
          const acorde = [523.25, 659.25, 783.99, 1046.5].reduce((suma, frecuencia, indice) => {
            const fase = 2 * Math.PI * frecuencia * tiempoAcorde;
            return suma + Math.sin(fase) * (indice === 3 ? 0.1 : 0.075);
          }, 0);
          fanfarria += acorde * entrada * salida * brillo;
        }
        datos[i] = fanfarria;
        continue;
      }

      if (esNavegacion) {
        // Dos pulsos cortos ascienden al pasar al siguiente campo.
        const segundaNota = t >= 0.032;
        const tiempoNota = segundaNota ? t - 0.032 : t;
        if (tiempoNota >= 0.03) continue;
        const frecuencia = segundaNota ? 880 : 659.25;
        const fase = 2 * Math.PI * frecuencia * tiempoNota;
        const envolvente = Math.min(1, tiempoNota / 0.002) * Math.min(1, (0.03 - tiempoNota) / 0.008);
        datos[i] = (Math.sin(fase) * 0.22 + Math.sin(fase * 2) * 0.025) * envolvente;
        continue;
      }

      // Los botones ascienden, borrar desciende y cada tecla conserva su propia nota.
      const segundaNota = (esBoton && t >= 0.065) || (esBorrado && t >= 0.036);
      const tiempoNota = segundaNota ? t - (esBoton ? 0.065 : 0.036) : t;
      const duracionNota = esBoton ? 0.055 : (esBorrado ? 0.032 : duracion);
      if (tiempoNota >= duracionNota) continue;
      const frecuencia = esBoton
        ? (segundaNota ? 1046.5 : 784)
        : (esBorrado ? (segundaNota ? 659.25 : 987.77) : frecuenciaTecla);
      const fase = 2 * Math.PI * frecuencia * tiempoNota;
      // Armónicos limitados dan un timbre digital sin un agudo estridente.
      const onda = Math.sin(fase) * 0.34 +
        Math.sin(fase * 3) * (0.052 + (codigoTecla % 5) * 0.004) +
        Math.sin(fase * 5) * 0.025;
      const ataque = Math.min(1, tiempoNota / 0.003);
      const cierre = Math.min(1, (duracionNota - tiempoNota) / 0.012);
      datos[i] = onda * ataque * cierre;
    }
    return buffer;
  }

  function muestra(tipo, tema) {
    const clave = tema + '/' + tipo;
    if (!muestras.has(clave)) {
      const buffer = sintetizar?.(contexto, tipo, tema) || crearMuestra(tipo);
      // La captura admite texto libre, incluso teclados con cientos de símbolos.
      if (muestras.size >= 96) muestras.delete(muestras.keys().next().value);
      muestras.set(clave, buffer);
    }
    return muestras.get(clave);
  }

  function detener() {
    for (const fuente of activas) {
      // También finaliza una muestra si el dispositivo deniega reanudar el audio.
      const finalizar = fuente.onended;
      fuente.onended = null;
      try { fuente.stop(); } catch { /* Contexto interrumpido por el dispositivo. */ }
      finalizar();
    }
    ultimoSonido = -Infinity;
  }

  function emitir(buffer, inicio, alTerminar) {
    const fuente = contexto.createBufferSource();
    fuente.buffer = buffer;
    fuente.connect(salida);
    fuente.onended = () => {
      if (!activas.delete(fuente)) return;
      fuente.disconnect?.();
      alTerminar?.();
    };
    fuente.start(inicio);
    activas.add(fuente);
  }

  function reproducir(tipo = 'tecla', tema = 'default', alTerminar) {
    const audio = preparar();
    if (!audio) return false;
    try {
      if (tipo === 'muestra') {
        // La prueba usa exactamente los mismos sonidos y posiciones del reloj
        // de audio. Al silenciar o cerrar se cancelan también las notas futuras.
        detener();
        const secuencia = [
          [0, 'apertura'], [1.04, 'tecla:1'], [1.16, 'tecla:2'], [1.3, 'borrar'],
          [1.5, 'navegacion'], [1.73, 'boton'], [2.1, 'explosion'], [2.86, 'mision-cumplida']
        ];
        const buffers = secuencia.map(([t, nombre]) => [t, muestra(nombre, tema)]);
        const inicio = audio.currentTime;
        buffers.forEach(([t, buffer], i) => emitir(buffer, inicio + t, i === buffers.length - 1 ? alTerminar : null));
      } else {
        if (audio.currentTime - ultimoSonido < 0.025 || activas.size >= 8) return false;
        const buffer = muestra(tipo, tema);
        ultimoSonido = audio.currentTime;
        emitir(buffer, ultimoSonido, alTerminar);
      }
      return true;
    } catch {
      // El audio es opcional y nunca debe impedir la edición del embarque.
      detener();
      return false;
    }
  }

  return {
    preparar,
    reproducir,
    detener,
    volumen(porcentaje) {
      if (!Number.isFinite(porcentaje)) return;
      ganancia = 0.22 * Math.max(0, Math.min(100, porcentaje)) / 70;
      if (salida && habilitado) salida.gain.value = ganancia;
    },
    habilitar(valor) {
      habilitado = valor;
      if (!valor) detener();
      if (salida) salida.gain.value = valor ? ganancia : 0;
    },
    cerrar() {
      cerrado = true;
      liberarContexto();
    }
  };
}
