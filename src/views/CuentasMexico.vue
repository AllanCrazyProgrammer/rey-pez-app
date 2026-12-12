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
              <router-link to="/cuentas-allan" class="boton-cuenta boton-cuenta-especial">
                <div class="card allan">
                  <div class="card-content">
                    <i class="fas fa-fish"></i>
                    <h2>Allan</h2>
                    <p>Entradas, ventas y ganancias</p>
                  </div>
                </div>
              </router-link>
              <router-link to="/cuentas-ozuna" class="boton-cuenta">
                <div class="card ozuna">
                  <h2>Ozuna</h2>
                </div>
              </router-link>
              <router-link to="/cuentas-catarro" class="boton-cuenta">
                <div class="card catarro">
                  <h2>Catarro</h2>
                </div>
              </router-link>
              <router-link to="/cuentas-joselito" class="boton-cuenta">
                <div class="card joselito">
                  <h2>Joselito</h2>
                </div>
              </router-link>
              <router-link to="/cuentas-otilio" class="boton-cuenta">
                <div class="card otilio">
                  <h2>Otilio</h2>
                </div>
              </router-link>
              <router-link to="/cuentas-veronica" class="boton-cuenta">
                <div class="card veronica">
                  <h2>Verónica</h2>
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
.pestana-saldos, .card {
  min-height: 46px; padding: 12px; color: var(--rp-texto); font-weight: 750;
  border: 1px solid var(--rp-borde); border-radius: 8px;
  background: var(--rp-alto); box-shadow: var(--rp-sombra);
}
.pestana-saldos.activa { background: #173c44; border-color: #409b98; color: var(--rp-menta); }
.columna-menu { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 12px; }
.botones-container, .boton-cuenta-especial { grid-column: 1/-1; }
.boton-cuenta { text-decoration: none; }
.card { display: flex; justify-content: center; align-items: start; min-height: 84px; border-left: 4px solid var(--cliente, var(--rp-oro)); padding-inline: 18px; }
.card h2 { font-size: 1.15rem; font-weight: 800; margin: 0; }
.card p { margin: 4px 0 0; font-size: .88rem; color: var(--rp-suave); }
.card.agenda { width: 100%; border-left-width: 1px; min-height: 64px; height: 100%; }
.card.agenda .card-content { display: flex; align-items: center; gap: 10px; text-align: left; }
.card i { color: var(--rp-oro); font-size: 1.3rem; }
.allan .card-content { display: grid; grid-template-columns: auto 1fr; align-items: center; column-gap: 16px; }
.allan i { grid-row: span 2; }
.pestanas-saldos { margin-bottom: 12px; }
.precios-container .acceso-precios { height: 100%; }
.ozuna { --cliente: #6ed9ff; }
.otilio { --cliente: #ffe18c; }
.joselito { --cliente: #65f0d8; }
.catarro { --cliente: #ff879b; }
.veronica { --cliente: #c7a8ff; }
.card:hover, .pestana-saldos:hover { background: #2c3c6b; border-color: var(--cliente,var(--rp-oro)); }
@media (max-width: 920px) {
  .layout-principal { grid-template-columns: minmax(0, 1fr); }
  .card { padding: 12px; min-height: 65px; }
}
@media (max-width: 425px) {
  .columna-menu { grid-template-columns: 1fr; }
}
</style>
