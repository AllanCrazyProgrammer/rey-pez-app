<template>
  <div class="page-container rp-pagina">
    <div class="content-wrap">
      <div class="cuentas-mexico-container">
        <PortadaPuerto titulo="Cuentas" detalle="México" compacta />
        <div class="layout-principal">
          <div class="columna-saldos">
            <div class="pestanas-saldos" role="tablist" aria-label="Saldos y créditos"
              @keydown.left.prevent="alternarPestana" @keydown.right.prevent="alternarPestana">
              <button
                id="pestana-saldos"
                ref="saldos"
                :tabindex="pestanaSaldos === 'saldos' ? 0 : -1"
                aria-controls="panel-cuentas"
                type="button"
                role="tab"
                class="pestana-saldos"
                :class="{ activa: pestanaSaldos === 'saldos' }"
                :aria-selected="pestanaSaldos === 'saldos' ? 'true' : 'false'"
                @click="pestanaSaldos = 'saldos'"
              >Saldos</button>
              <button
                id="pestana-capital"
                ref="capital"
                :tabindex="pestanaSaldos === 'capital' ? 0 : -1"
                aria-controls="panel-cuentas"
                type="button"
                role="tab"
                class="pestana-saldos"
                :class="{ activa: pestanaSaldos === 'capital' }"
                :aria-selected="pestanaSaldos === 'capital' ? 'true' : 'false'"
                @click="pestanaSaldos = 'capital'"
              >Créditos</button>
            </div>
            <SaldosCuentas
              v-if="pestanaSaldos === 'saldos'"
              key="saldos"
              id="panel-cuentas"
              role="tabpanel"
              aria-labelledby="pestana-saldos"
              :centavos="true"
              :total-redondeado="true"
            />
            <SaldosCuentas
              v-else
              key="capital"
              id="panel-cuentas"
              role="tabpanel"
              aria-labelledby="pestana-capital"
              :documento="documentoCapital"
              titulo="Créditos"
              columna="Créditos"
              titulo-whatsapp="CRÉDITOS"
              :centavos="true"
              :semilla="capitalInicial"
              :legado="null"
            />
          </div>
          <div class="columna-menu">
            <div class="agenda-container">
              <button type="button" class="card agenda" @click="abrirAgenda()">
                <div class="card-content">
                  <i class="fas fa-calendar-alt"></i>
                  <span>Agenda de transacciones</span>
                </div>
              </button>
            </div>

            <div class="precios-container">
              <AccesoPreciosVenta />
            </div>

            <div class="botones-container">
              <router-link
                v-for="cuenta in $options.cuentas"
                :key="cuenta.id"
                :to="'/cuentas-' + cuenta.id"
                class="boton-cuenta"
                :class="{ 'boton-cuenta-especial': cuenta.id === 'allan' }"
              >
                <div v-color-cliente="cuenta.id" class="card rp-cliente" :class="cuenta.id">
                  <div class="card-content">
                    <i v-if="cuenta.id === 'allan'" class="fas fa-fish" aria-hidden="true"></i>
                    <h2>{{ cuenta.nombre }}</h2>
                    <p v-if="cuenta.id === 'allan'">Entradas, ventas y ganancias</p>
                  </div>
                  <i class="fas fa-angle-right" aria-hidden="true"></i>
                </div>
              </router-link>
            </div>
          </div>
        </div>
      </div>
    </div>
    
    <!-- Modal de agenda de transacciones -->
    <!-- La agenda arrastra jsPDF. Solo se pide el chunk al abrirla. -->
    <TransaccionesAgendaModal
      v-if="agendaMontada"
      :mostrar="mostrarModalAgenda"
      :cliente="clienteSeleccionado"
      @hook:mounted="mostrarModalAgenda = true"
      @cerrar="cerrarModalAgenda"
    />
  </div>
</template>

<script>
import PortadaPuerto from '@/components/layout/PortadaPuerto.vue';
import AccesoPreciosVenta from '@/components/Cuentas/AccesoPreciosVenta.vue';
import SaldosCuentas from '@/components/Cuentas/SaldosCuentas.vue';
import { DOCUMENTO_CAPITAL_CUENTAS, capitalInicial } from '@/utils/saldosCuentas';

export default {
  name: 'CuentasMexico',
  cuentas: [
    { id: 'allan', nombre: 'Allan' },
    { id: 'ozuna', nombre: 'Ozuna' },
    { id: 'catarro', nombre: 'Catarro' },
    { id: 'joselito', nombre: 'Joselito' },
    { id: 'otilio', nombre: 'Otilio' },
    { id: 'veronica', nombre: 'Verónica' }
  ],
  components: {
    PortadaPuerto,
    TransaccionesAgendaModal: () => import('@/components/Pedidos/TransaccionesAgendaModal.vue'),
    AccesoPreciosVenta,
    SaldosCuentas
  },
  data() {
    return {
      pestanaSaldos: 'saldos',
      documentoCapital: DOCUMENTO_CAPITAL_CUENTAS,
      capitalInicial: capitalInicial(),
      mostrarModalAgenda: false,
      agendaMontada: false,
      clienteSeleccionado: 'mexico'
    };
  },
  methods: {
    alternarPestana() {
      this.pestanaSaldos = this.pestanaSaldos === 'saldos' ? 'capital' : 'saldos';
      this.$refs[this.pestanaSaldos].focus();
    },
    abrirAgenda() {
      if (this.agendaMontada) {
        this.mostrarModalAgenda = true;
        return;
      }
      this.agendaMontada = true;
    },
    cerrarModalAgenda() {
      this.mostrarModalAgenda = false;
    }
  }
}
</script>

<style scoped>
.layout-principal { display: grid; grid-template-columns: minmax(320px, .88fr) minmax(0,1.12fr); gap: 22px; margin-top: 22px; align-items: start; }
.columna-saldos, .columna-menu { min-width: 0; }
.pestanas-saldos, .botones-container { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 10px; }
.botones-container { grid-column: 1 / -1; grid-template-columns: repeat(6, minmax(0,1fr)); }
.boton-cuenta { grid-column: span 2; min-width: 0; text-decoration: none; border-radius: 8px; }
.boton-cuenta:nth-child(2), .boton-cuenta:nth-child(3) { grid-column: span 3; }
.boton-cuenta-especial { grid-column: 1 / -1; }
.pestana-saldos, .card {
  min-height: 46px; padding: 12px; color: var(--rp-texto); font-weight: 750;
  border: 1px solid var(--rp-borde); border-radius: 8px;
  background: var(--rp-alto); box-shadow: var(--rp-sombra);
}
.pestana-saldos.activa { background: #173c44; border-color: #409b98; color: var(--rp-menta); }
.columna-menu { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
.card { display: flex; justify-content: center; align-items: start; min-height: 84px; padding-inline: 18px; }
.card h2 { font-size: 1.15rem; font-weight: 800; margin: 0; }
.card p { margin: 4px 0 0; font-size: .88rem; color: inherit; }
.card.agenda { width: 100%; border-left-width: 1px; min-height: 64px; height: 100%; }
.card.agenda .card-content { display: flex; align-items: center; gap: 10px; text-align: left; }
.card i { color: var(--rp-oro); font-size: 1.3rem; }
.allan .card-content { display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 16px; }
.allan i { grid-row: span 2; }
.pestanas-saldos { margin-bottom: 12px; }
.precios-container .acceso-precios { height: 100%; }
.boton-cuenta .card {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  height: 100%;
  gap: 8px;
  border: 1px solid #ffffff55;
  box-shadow: inset 0 3px #ffffff45, inset 0 -4px #080e232b, var(--rp-sombra);
}
.boton-cuenta .card i { color: inherit; }
.boton-cuenta .card h2 { overflow-wrap: anywhere; }
.boton-cuenta:hover .card, .boton-cuenta:focus-visible .card {
  border-color: white;
  box-shadow: inset 0 -4px #080e233d, 0 0 0 2px white, var(--rp-sombra);
}
.agenda:hover, .pestana-saldos:hover { background: #2c3c6b; border-color: var(--rp-oro); }
@media (max-width: 920px) {
  .layout-principal { grid-template-columns: minmax(0, 1fr); }
  .card { padding: 12px; min-height: 65px; }
}
@media (max-width: 540px), (min-width: 921px) and (max-width: 1100px) {
  .boton-cuenta:not(.boton-cuenta-especial) { grid-column: span 3; }
  .boton-cuenta:last-child { grid-column: 1 / -1; }
  .boton-cuenta .card h2 { font-size: 1rem; }
}
@media (max-width: 425px) {
  .columna-menu { grid-template-columns: 1fr; }
}
</style>
