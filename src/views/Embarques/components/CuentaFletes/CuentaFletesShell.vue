<template>
  <main class="cuenta-fletes-shell">
    <div class="fletes-interior">
      <header class="fletes-panel fletes-cabecera">
        <div class="fletes-portada">
          <div class="fletes-titulo">
            <img src="@/assets/embarques/fletes.svg" alt="" width="70" height="70">
            <h1>Cuenta de <span>fletes</span></h1>
          </div>
          <slot name="toolbar"></slot>
        </div>
        <div v-if="mostrarChoferes" class="fletes-controles">
          <div class="chofer-selector-local" role="group" aria-label="Seleccionar chofer">
            <button
              v-for="nombre in choferes"
              :key="nombre"
              type="button"
              class="fletes-btn chofer-btn"
              :aria-pressed="chofer === nombre ? 'true' : 'false'"
              @click="$emit('seleccionar-chofer', nombre)"
            >
              <i class="fas fa-fw" :class="chofer === nombre ? 'fa-check' : 'fa-user'" aria-hidden="true"></i>
              {{ nombre }}
            </button>
          </div>
          <slot name="status"></slot>
        </div>
      </header>
      <slot></slot>
    </div>
  </main>
</template>

<script>
export default {
  name: 'CuentaFletesShell',
  props: {
    chofer: { type: String, required: true },
    choferes: { type: Array, required: true },
    mostrarChoferes: { type: Boolean, default: true }
  }
}
</script>

<style>
/* Solo para esta cuenta y sus paneles. */
.cuenta-fletes-shell {
  --oro: #ffcf49;
  --menta: #43edce;
  --coral: #ff8d9b;
  --suave: #bdc9e5;
  --panel: #171f3c;
  --borde: #3b4971;
  --marino: #0b1024;
  --margen: clamp(14px, 2vw, 24px);
  flex: 1;
  min-width: 0;
  background-color: var(--marino);
  background-image: radial-gradient(#829dfa12 1px, transparent 1px);
  background-size: 16px 16px;
  color: #f5f7ff;
  font: 1rem/1.45 system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  padding: clamp(14px, 2vw, 26px) clamp(12px, 3.5vw, 58px) 40px;
  text-align: left;
  overflow-wrap: anywhere;
  color-scheme: dark;
}

.cuenta-fletes-shell .fletes-panel {
  padding: var(--margen);
  background: var(--panel);
  border: 1px solid var(--borde);
  border-radius: 10px;
  box-shadow: inset 0 2px #c9dcff12, 0 4px #060918;
}

.cuenta-fletes-shell h2 {
  margin: 0;
  font-size: clamp(1.125rem, 1.8vw, 1.35rem);
  font-weight: 900;
  font-style: italic;
  letter-spacing: -.025em;
  text-transform: uppercase;
  color: #f8f9ff;
}

.cuenta-fletes-shell h2::before {
  content: '';
  display: inline-block;
  vertical-align: -.02em;
  width: .72em;
  height: .8em;
  margin-right: .42em;
  transform: skew(-16deg);
  background: linear-gradient(90deg, var(--oro) 35%, transparent 35% 60%, var(--oro) 60%);
}

.cuenta-fletes-shell .fletes-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 14px;
  border: 1px solid #6d80b0;
  border-radius: 7px;
  background: linear-gradient(#27365e, #1a2445);
  color: #f6f8ff;
  font: 700 .95rem/1.25 system-ui, sans-serif;
  box-shadow: inset 0 2px #c9dcff1f, 0 3px #060918;
  cursor: pointer;
}

.cuenta-fletes-shell .fletes-btn:hover:enabled { background: #304472; border-color: #9aafe1; }
.cuenta-fletes-shell .fletes-btn.principal {
  color: #151732;
  background: var(--oro);
  border-color: #080e2b;
  box-shadow: inset 0 3px #fff292, 0 2px #cf681b, 0 4px #070d24;
}
.cuenta-fletes-shell .fletes-btn.principal:hover:enabled { background: #ffe382; }
.cuenta-fletes-shell .fletes-btn:active:enabled { transform: translateY(2px); box-shadow: 0 1px #060918; }
.cuenta-fletes-shell .fletes-btn:disabled {
  background: #222d50;
  color: #b4bfda;
  border-color: #495981;
  box-shadow: none;
  cursor: not-allowed;
}
.cuenta-fletes-shell :focus-visible { outline: 3px solid #fff4a9; outline-offset: 3px; }
</style>

<style scoped>
.fletes-interior {
  max-width: 1280px;
  margin-inline: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
}
.fletes-panel.fletes-cabecera { padding: 0; }
.fletes-portada, .fletes-controles, .fletes-titulo, .chofer-selector-local {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}
.fletes-portada, .fletes-controles {
  justify-content: space-between;
  padding: 16px var(--margen);
}
.fletes-portada {
  background: linear-gradient(100deg, #1b305f, #243361 48%, #222d50);
  border-radius: 10px 10px 0 0;
  box-shadow: inset 0 2px #c9dcff22;
  border-bottom: 1px solid #455686;
}
.fletes-titulo { flex-wrap: nowrap; }
.fletes-titulo img {
  width: clamp(50px, 6.5vw, 78px);
  height: auto;
  image-rendering: pixelated;
}
.fletes-titulo h1 {
  font: italic 900 clamp(1.45rem, 3.15vw, 2.55rem)/1 system-ui, sans-serif;
  letter-spacing: -.035em;
  text-transform: uppercase;
  margin: 0;
  color: #fff9ea;
  text-shadow: 0 3px #070d24;
}
.fletes-titulo span { color: var(--oro); }
.chofer-selector-local { gap: 8px; }
.chofer-selector-local .chofer-btn[aria-pressed="true"] {
  background: var(--menta);
  border-color: #06122c;
  color: var(--marino);
  box-shadow: inset 0 2px #baffeb, 0 2px #149a8e, 0 4px #05091b;
}
@media (max-width: 960px) {
  .fletes-portada { display: grid; grid-template-columns: minmax(0, 1fr); }
  .fletes-titulo { gap: 10px; }
}
@media (max-width: 640px) {
  .chofer-selector-local { width: 100%; }
  .chofer-selector-local .chofer-btn { flex: 1; padding-inline: 6px; gap: 4px; }
  .fletes-controles { gap: 14px; }
  .fletes-interior { gap: 16px; }
}
</style>
