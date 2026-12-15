import { watch } from 'vue'
import { useTemaStore } from '@/stores/tema'

// Coordenadas de la ilustración puerto.webp. El navegador recorta la escena
// completa con el mismo object-fit que la portada estática.
const ANCHO = 2172
const ALTO = 724
const HORIZONTE = 448

// Prepara una sola vez los recortes. La sombra difuminada de la silueta
// sirve de máscara para fundir los bordes con el cielo y el agua.
function recorte(imagen, [x, y, ancho, alto], silueta, borde, [dx, dy] = [0, 0]) {
  const capa = document.createElement('canvas')
  capa.width = ancho
  capa.height = alto
  const ctx = capa.getContext('2d')
  ctx.save()
  ctx.shadowBlur = borde
  ctx.shadowColor = 'black'
  ctx.shadowOffsetX = -ancho
  ctx.translate(ancho - x, -y)
  ctx.fill(new Path2D(silueta))
  ctx.restore()
  ctx.globalCompositeOperation = 'source-in'
  ctx.drawImage(imagen, -x - dx, -y - dy)
  return destino => destino.drawImage(capa, x, y)
}

function prepararEscena(imagen) {
  const barco = recorte(imagen, [1220, 0, 876, 650],
    'M1255 508 L1300 395 L1395 270 L1402 174 L1645 171 L1685 39 L1910 40 L1907 148 L1840 179 L1950 304 L2030 349 L2030 436 L1996 471 L2056 555 L2042 599 L1640 619 L1350 603 L1255 573 Z', 20)

  // Rellena las posiciones originales de las aves con zonas del mismo cielo.
  // El último par indica el desplazamiento hasta la nube de color más cercano.
  const cielo = [
    recorte(imagen, [708, 145, 166, 90],
      'M726 165 L850 160 L850 190 L828 195 L818 216 H758 L755 197 L730 190 Z', 10, [-362, 62]),
    recorte(imagen, [839, 194, 128, 78],
      'M850 210 H952 L948 236 L926 244 L925 258 H874 L879 245 L856 235 Z', 9, [188, -62]),
    recorte(imagen, [1890, 138, 193, 108],
      'M1909 170 L1980 173 L2014 162 L2066 151 L2058 186 L2034 195 L2034 231 H1953 L1945 209 L1915 204 Z', 11, [-983, -35])
  ]
  const alas = [
    new Path2D('M67 37 L50 22 L41 19 H5 L12 24 L42 29 L61 40 Z'),
    new Path2D('M69 37 L90 13 L129 3 L128 7 L99 23 L80 43 Z')
  ]
  const cuerpo = new Path2D('M43 51 V45 L54 37 L70 35 L88 42 L101 47 V51 L86 49 L77 53 L57 49 L54 45 Z')

  function gaviota(ctx, x, y, escala, fase) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(escala, escala)
    ctx.translate(-68, -40)
    // Alterna el aleteo con tramos de planeo.
    const aleteo = Math.max(0, Math.sin(fase)) * (0.3 + 0.55 * Math.sin(fase * 9))
    alas.forEach((ala, i) => {
      ctx.save()
      ctx.translate(68, 40)
      ctx.rotate(i ? aleteo : -aleteo)
      ctx.translate(-68, -40)
      ctx.clip(ala)
      ctx.drawImage(imagen, 1920, 165, 134, 56, 0, 0, 134, 56)
      ctx.restore()
    })
    ctx.clip(cuerpo)
    ctx.drawImage(imagen, 1920, 165, 134, 56, 0, 0, 134, 56)
    ctx.restore()
  }

  return (ctx, t) => {
    ctx.drawImage(imagen, 0, 0)
    cielo.forEach(pintar => pintar(ctx))
    dibujarMar(ctx, imagen, t)
    luz(ctx, 2119, 294, 49, Math.pow(Math.max(0, Math.sin(1.6 * t)), 4))

    ctx.save()
    const oleaje = 1.9 * t
    ctx.translate(1670 + 6 * Math.sin(t), 538 + 8 * Math.sin(oleaje))
    ctx.rotate(0.019 * Math.cos(oleaje) + 0.005 * Math.sin(t * 3.2))
    ctx.translate(-1670, -538)
    barco(ctx)
    luz(ctx, 1755, 82, 55, 0.5 + 0.5 * Math.sin(3.3 * t))
    // El extremo libre de la bandera sigue la ráfaga desde el mástil.
    for (let x = 0; x < 112; x += 4) {
      const dy = Math.round(7 * x / 112 * Math.sin(x / 13 - t * 6))
      ctx.drawImage(imagen, 1779 + x, 77, 4, 54, 1779 + x, 77 + dy, 4, 54)
    }
    espuma(ctx, t, 1936, 565, 1)
    espuma(ctx, t, 1338, 551, -1)
    ctx.restore()

    const vuelo = (x, velocidad) => 2250 - (2250 - x + t * velocidad) % 2340
    gaviota(ctx, vuelo(790, 44), 193 + 16 * Math.sin(t), 0.74, t * 1.3)
    gaviota(ctx, vuelo(902, 44), 239 + 12 * Math.sin(t + 1), 0.55, t * 1.2 + 3)
    gaviota(ctx, vuelo(1988, 55), 170 + 35 * Math.cos(t * 0.72), 1, t * 1.5 + 1)
  }
}

function dibujarMar(ctx, imagen, t) {
  // Las olas cercanas recorren más distancia que las del horizonte.
  for (let y = HORIZONTE; y < ALTO; y += 6) {
    const profundidad = (y - HORIZONTE) / (ALTO - HORIZONTE)
    const amplitud = 2 + 10 * profundidad
    const ola = Math.sin(y / 13 - t * 2.4) + 0.45 * Math.sin(y / 5 + t * 3)
    const dx = Math.round(amplitud * ola)
    ctx.drawImage(imagen, 0, y, ANCHO, 6, dx, y, ANCHO, 6)
  }
  ctx.save()
  ctx.fillStyle = '#fffbc4'
  for (let i = 0; i < 42; i++) {
    const y = (i * 47) % 232
    const brillo = Math.sin(t * 3.5 + i * 5)
    const x = 1150 + (49 + y * 0.66) * Math.sin(i * 7) + 13 * brillo
    ctx.globalAlpha = 0.8 * Math.max(0, brillo)
    ctx.fillRect(Math.round(x), HORIZONTE + y, 9 + (i % 6) * 4, 3)
  }
  ctx.restore()
}

function luz(ctx, x, y, radio, intensidad) {
  const halo = ctx.createRadialGradient(x, y, 2, x, y, radio)
  halo.addColorStop(0, '#ffffd2')
  halo.addColorStop(0.28, '#ffb42eaa')
  halo.addColorStop(1, '#ff620000')
  ctx.save()
  ctx.globalAlpha = intensidad
  ctx.fillStyle = halo
  ctx.fillRect(x - radio, y - radio, radio * 2, radio * 2)
  ctx.restore()
}

function espuma(ctx, t, x, y, lado) {
  ctx.save()
  for (let i = 0; i < 32; i++) {
    const avance = (t * (1.1 + (i % 5) * 0.13) + i * 0.618) % 1
    const altura = (25 + i * 41 % 72) * (lado > 0 ? 1 : 0.56)
    const dx = lado * avance * (50 + i * 23 % 126)
    const dy = -4 * altura * avance * (1 - avance)
    ctx.globalAlpha = Math.min(1, 4 * (1 - avance))
    ctx.fillStyle = i % 3 ? '#fff' : '#72eeff'
    ctx.fillRect(Math.round(x + dx), Math.round(y + dy), 3 + i % 5, 4 + i % 4)
  }
  ctx.restore()
}

export function animarPuerto(canvas, imagen) {
  if (!window.IntersectionObserver || imagen.naturalWidth !== ANCHO || imagen.naturalHeight !== ALTO) return
  const tema = useTemaStore()
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  let pintar, cuadro
  let segundos = 0
  let anterior = 0
  let visible = false
  const animar = tiempo => {
    // Limita el trabajo a 30 fps y evita saltos al volver a la pestaña.
    const intervalo = tiempo - anterior
    if (intervalo >= 1000 / 30 - 1) {
      segundos += Math.min(intervalo, 100) / 1000
      anterior = tiempo
      pintar(ctx, segundos)
    }
    cuadro = requestAnimationFrame(animar)
  }
  const actualizar = () => {
    cancelAnimationFrame(cuadro)
    canvas.hidden = !tema.efectosActivos || !tema.esPredeterminado
    if (!visible || canvas.hidden) return
    if (!pintar) {
      canvas.width = ANCHO
      canvas.height = ALTO
      pintar = prepararEscena(imagen)
    }
    cuadro = requestAnimationFrame(animar)
  }
  const observador = new IntersectionObserver(([entrada]) => {
    visible = entrada.isIntersecting
    actualizar()
  })
  observador.observe(imagen)
  const dejarTema = watch(() => tema.efectosActivos && tema.esPredeterminado, actualizar)
  return () => {
    cancelAnimationFrame(cuadro)
    observador.disconnect()
    dejarTema()
  }
}
