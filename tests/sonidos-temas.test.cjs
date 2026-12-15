const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { loadSource } = require('../scripts/helpers/embarques-source.cjs');
const { crearSonidosTerminal } = loadSource('src/utils/sonidosTerminal.js');
const { sintetizarTema } = loadSource('src/utils/sonidosTemas.js');
const { TEMAS } = loadSource('src/stores/tema.js');

// El reloj y el altavoz se simulan. Los datos PCM salen del sintetizador real.
class AudioPrueba {
  currentTime = 0;
  sampleRate = 48000;
  state = 'running';
  fuentes = [];
  gain = { value: 1 };
  createGain() { return { gain: this.gain, connect() {} }; }
  createBuffer(canales, longitud, frecuencia) {
    assert.equal(canales, 1);
    const canal = new Float32Array(longitud);
    return { duration: longitud / frecuencia, getChannelData: () => canal };
  }
  createBufferSource() {
    const fuente = {
      connect() {},
      start(t) { this.inicio = t; },
      stop() { this.cancelada = true; },
      disconnect() { this.desconectada = true; }
    };
    this.fuentes.push(fuente);
    return fuente;
  }
  async close() { this.state = 'closed'; }
}

function configurar(t, AudioContext = AudioPrueba) {
  global.window = { AudioContext };
  const motor = crearSonidosTerminal(sintetizarTema);
  t.after(() => { motor.cerrar(); delete global.window; });
  return motor;
}

test('cada acción y cada tema producen una señal distinta, acotada y sin clics en los extremos', t => {
  const acciones = ['apertura', 'tecla:1', 'tecla:2', 'borrar', 'navegacion', 'boton', 'explosion', 'mision-cumplida'];
  for (const frecuencia of [44100, 48000, 96000]) {
    const motor = configurar(t);
    const ctx = motor.preparar();
    const firmas = new Set();
    ctx.sampleRate = frecuencia;
    for (const { id } of TEMAS) {
      for (const accion of acciones) {
        const nombre = [frecuencia, id, accion].join(' ');
        ctx.currentTime += 2;
        assert.ok(motor.reproducir(accion, id));
        const fuente = ctx.fuentes.at(-1);
        const audio = fuente.buffer;
        assert.ok(audio.duration > 0 && audio.duration < 1.5, nombre);
        const datos = audio.getChannelData(0);
        let pico = 0;
        let energia = 0;
        for (const v of datos) {
          pico = Math.max(pico, Math.abs(v));
          energia += v * v;
        }
        assert.ok(pico < 1 && Math.sqrt(energia / datos.length) > 0.04, nombre);
        assert.ok(Math.abs(datos[0]) < 0.001 && Math.abs(datos.at(-1)) < 0.005, nombre);
        const firma = createHash('sha256').update(datos).digest('hex');
        assert.ok(!firmas.has(firma), nombre);
        firmas.add(firma);
        fuente.onended();
      }
    }
  }
});

test('las muestras reutilizan los sonidos del editor y se cancelan incluso las notas pendientes', t => {
  const motor = configurar(t);
  const ctx = motor.preparar();
  let finales = 0;
  for (const { id } of TEMAS) {
    assert.ok(motor.reproducir('apertura', id));
    const apertura = ctx.fuentes.at(-1);
    const inicio = ctx.fuentes.length;
    assert.ok(motor.reproducir('muestra', id, () => finales++));
    const prueba = ctx.fuentes.slice(inicio);
    assert.equal(apertura.cancelada, true);
    assert.equal(prueba.length, 8);
    assert.equal(prueba[0].buffer, apertura.buffer);
    assert.ok(prueba.every((f, i) => i === 0 || f.inicio > prueba[i - 1].inicio));
    prueba[0].onended();
    assert.ok(prueba[0].desconectada);
    motor.detener();
    assert.ok(prueba.slice(1).every(f => f.cancelada && f.desconectada));
    motor.detener();
  }
  assert.equal(finales, TEMAS.length);
});

test('la captura rápida evita duplicados y limita las voces y la memoria por símbolos', t => {
  const motor = configurar(t);
  const ctx = motor.preparar();
  assert.ok(motor.reproducir('tecla:7', 'manga'));
  const primera = ctx.fuentes[0].buffer;
  assert.equal(motor.reproducir('tecla:7', 'manga'), false);
  for (let i = 1; i <= 8; i++) {
    ctx.currentTime += 0.04;
    assert.equal(motor.reproducir('tecla:7', 'manga'), i < 8);
  }
  assert.ok(ctx.fuentes.every(f => f.buffer === primera));
  motor.detener();
  for (let i = 0; i < 100; i++) {
    ctx.currentTime += 0.04;
    assert.ok(motor.reproducir('tecla:' + String.fromCodePoint(300 + i), 'manga'));
    ctx.fuentes.at(-1).onended();
  }
  ctx.currentTime += 0.04;
  assert.ok(motor.reproducir('tecla:7', 'manga'));
  assert.notEqual(ctx.fuentes.at(-1).buffer, primera);
  assert.deepEqual(ctx.fuentes.at(-1).buffer.getChannelData(0), primera.getChannelData(0));
});

test('el motor respeta volumen, silencio y cierre sin necesitar soporte de audio', t => {
  const motor = configurar(t, null);
  assert.equal(motor.reproducir('muestra'), false);
  window.AudioContext = class extends AudioPrueba { createGain() { throw Error('No hay salida'); } };
  assert.equal(motor.reproducir('boton'), false);
  window.AudioContext = AudioPrueba;
  const ctx = motor.preparar();
  assert.equal(ctx.gain.value, 0.22);
  motor.volumen(35);
  assert.equal(ctx.gain.value, 0.11);
  assert.ok(motor.reproducir('muestra', 'vaporwave'));
  motor.habilitar(false);
  assert.ok(ctx.fuentes.every(f => f.cancelada));
  assert.equal(motor.reproducir('boton'), false);
  assert.equal(ctx.gain.value, 0);
  motor.habilitar(true);
  assert.equal(ctx.gain.value, 0.11);
  motor.cerrar();
  assert.equal(ctx.state, 'closed');
  assert.equal(motor.reproducir('boton'), false);
});
