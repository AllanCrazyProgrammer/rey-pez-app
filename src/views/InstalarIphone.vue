<template>
  <main class="instalacion" :class="{ telefono: esIphone }">
    <div class="guia">
      <div class="paisaje">
        <img src="/apple-touch-icon.png" width="68" height="68" alt="">
        <strong>Rey <b>Pez</b></strong>
      </div>
      <div class="pasos">
        <h1>Instalar en iPhone</h1>
        <ol>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 15V2M8 6l4-4 4 4M8 9H5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1h-3"/>
            </svg>
            <span>Abre esta página en <b>Safari</b> y toca <b>Compartir</b> en la barra o en el menú <b>•••</b>.</span>
          </li>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 12h9M12 7.5v9"/>
            </svg>
            <span>Elige <b>Agregar a Inicio</b> y activa <b>Abrir como app web</b> si aparece.</span>
          </li>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9.5"/><path d="m7.5 12 3 3.2 6.2-6.6"/>
            </svg>
            <span>Toca <b>Agregar</b>. Abre <b>Rey Pez</b> desde Inicio y entra con tu cuenta.</span>
          </li>
        </ol>
        <p class="nota-ble">Este acceso instala la versión web. Para conectar la báscula por Bluetooth necesitas la app de iOS instalada con Xcode.</p>
        <details>
          <summary>¿No ves “Agregar a Inicio”?</summary>
          <p>En el menú Compartir, baja hasta <b>Editar acciones</b> y añade <b>Agregar a Inicio</b>.
            Si abriste el enlace en otra app, cópialo y pégalo en Safari.</p>
        </details>
      </div>
      <aside class="codigo">
        <img src="/iphone-qr.png" width="205" height="205" alt="Código QR de instalación de Rey Pez">
        <p>Escanea con la cámara del iPhone para abrir esta guía.</p>
      </aside>
      <div class="pie">
        <p><i class="fas fa-lock" aria-hidden="true"></i> Solo cuentas autorizadas</p>
        <div class="acciones">
          <EnlaceIphone />
          <router-link to="/login">Entrar en la web <i class="fas fa-arrow-right" aria-hidden="true"></i></router-link>
        </div>
      </div>
    </div>
  </main>
</template>

<script>
import { esIphone } from '@/utils/appIphone';
import EnlaceIphone from '@/components/layout/EnlaceIphone.vue';

export default {
  name: 'InstalarIphone',
  components: { EnlaceIphone },
  data: () => ({ esIphone })
};
</script>

<style scoped>
.nota-ble { font-size: .92rem; line-height: 1.4; margin: 0 0 12px; }
.instalacion {
  display: grid;
  flex: 1;
  align-items: center;
  justify-items: center;
  grid-template-columns: minmax(0, 1fr);
  padding: max(18px, env(safe-area-inset-top)) 16px max(18px, env(safe-area-inset-bottom));
  color: #f6f9ff;
  background: radial-gradient(ellipse at 50% 5%, #203965, transparent 68%), #0b1024;
  font: 1rem/1.44 system-ui, sans-serif;
}
.guia {
  width: min(100%, 430px);
  background: #131d38;
  border: 1px solid #415580;
  border-radius: 22px;
  box-shadow: 0 16px 54px #03061966;
  overflow: hidden;
}
.paisaje {
  min-height: 154px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  padding: 22px;
  gap: 10px;
  background: linear-gradient(90deg, #091332eb, #09133294 31%, transparent 65%),
    url('~@/assets/embarques/puerto.webp') 80% 50% / cover;
  border-bottom: 1px solid #415580;
}
.paisaje img { border-radius: 23%; box-shadow: 0 0 0 1px #97b0e877, 0 5px 15px #08122b99; }
.paisaje strong { font: italic 900 1.34rem/1.3 Orbitron, sans-serif; text-transform: uppercase; text-shadow: 0 2px 4px #091332; }
.paisaje b { font-weight: inherit; color: #ffcf49; }
.pasos { padding: 20px 22px 0; }
h1 { font: 800 1.55rem/1.2 system-ui, sans-serif; letter-spacing: -.03em; margin: 0; }
ol { list-style: none; padding: 0; margin: 8px 0 0; }
li { display: flex; align-items: flex-start; gap: 14px; padding: 14px 0; color: #d5def2; }
li + li { border-top: 1px solid #324368; }
li b, details b { color: #fff; }
svg { flex: none; width: 26px; height: 26px; fill: none; stroke: #64f3d3; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
details { font-size: .92rem; color: #d5def2; }
summary { padding: 12px 0; min-height: 44px; color: #80f3dc; font-weight: 650; cursor: pointer; }
.pie { border-top: 1px solid #324368; padding: 15px 20px 12px; background: #0f1830; text-align: center; }
.pie p { color: #c1cfe8; margin: 0 0 8px; font-size: .9rem; }
.pie p i { color: #ffcf49; margin-right: 4px; }
.acciones, .acciones a { display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap; }
.acciones a { font-size: .9rem; font-weight: 650; min-height: 44px; color: #f4f7ff; text-decoration: none; padding: 6px; }
.acciones a i { font-size: .78rem; color: #ffcf49; }
.codigo { display: none; }
@media (min-width: 760px) {
  .instalacion:not(.telefono) .guia { display: grid; grid-template-columns: minmax(0, 1fr) 286px; width: min(100%, 840px); }
  .paisaje, .pie { grid-column: 1/-1; }
  .paisaje { min-height: 185px; padding-left: 34px; background-position: center, 82% 49%; }
  .pasos { padding: 28px 32px 18px; }
  .instalacion:not(.telefono) .codigo { display: grid; place-content: center; justify-items: center; gap: 14px; border-left: 1px solid #324368; padding: 22px; }
  .codigo img { border-radius: 14px; }
  .codigo p { margin: 0; color: #cfdbf5; text-align: center; font-size: .94rem; }
}
@media (max-width: 460px) {
  .instalacion { padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom); background: #0f1830; }
  .guia { border: 0; border-radius: 0; display: flex; flex-direction: column; min-height: 100%; width: 100%; }
  .paisaje { flex: 1; min-height: 136px; max-height: 32dvh; padding-block: 14px; }
  .pasos { flex: 0 0 auto; padding: 18px 5.5% 6px; }
  .pie { margin-top: auto; padding-inline: 12px; }
}
@media (max-height: 700px) {
  li { padding-block: 10px; }
  .paisaje { min-height: 122px; gap: 6px; }
  .paisaje img { width: 56px; height: 56px; }
}
@media (orientation: landscape) and (min-width: 620px) and (max-height: 500px) {
  .instalacion.telefono { padding: 0; }
  .telefono .guia {
    display: grid;
    width: 100%;
    min-height: 100%;
    grid-template-columns: 34% 1fr;
    grid-template-rows: 1fr auto;
    border: 0;
    border-radius: 0;
  }
  .telefono .paisaje { grid-column: 1; padding: 16px; }
  .telefono .pasos { grid-column: 2; grid-row: 1 / 3; padding: 16px 20px max(10px, env(safe-area-inset-bottom)); align-self: center; }
  .telefono .pie { grid-column: 1; padding: 10px 8px max(10px, env(safe-area-inset-bottom)); }
  .telefono .acciones { gap: 2px; }
  .telefono li { padding: 9px 0; gap: 10px; }
}
</style>
