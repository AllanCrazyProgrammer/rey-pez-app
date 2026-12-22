import { useUIStore } from '@/stores/ui';
import EmbarqueCuentasService from '@/services/EmbarqueCuentasService';
import { catarrosCuentas, ozunaCuentas, veronicaCuentas } from '@/services/cuentas.service';
import { normalizarFechaISO } from '@/utils/dateUtils';
import {
  CUENTAS_AUTOMATICAS_RESUMEN,
  faltaEmbarqueEnCuenta,
} from '@/utils/cuentasResumenEmbarque';
import { esClienteCatarro as clienteEsCatarro } from '@/constants/clientesConfig';

const SERVICIOS_CUENTA_RESUMEN = {
  ozuna: ozunaCuentas,
  veronica: veronicaCuentas,
  catarro: catarrosCuentas,
};

const CREADORES_CUENTA_RESUMEN = {
  ozuna: (datos) => EmbarqueCuentasService.crearCuentaOzuna(datos, null),
  veronica: (datos) => EmbarqueCuentasService.crearCuentaVeronica(datos, null),
  catarro: (datos) => EmbarqueCuentasService.crearCuentaCatarro(datos, null),
};

export const embarqueCuentasMixin = {
  data() {
    return {
      isCreatingAccount: false,
      verificandoCuentasResumen: false,
      mostrarModalCuentasResumen: false,
      cuentasFaltantesResumen: [],
      creandoCuentasResumen: false,
      errorCuentasResumen: '',
      escalaResumenPendiente: 100,
    };
  },

  methods: {
    esClienteJoselito(clienteId) {
      const clienteInfo = this.clientesDisponibles.find(c => c.id.toString() === clienteId.toString());
      return clienteInfo && clienteInfo.nombre.toLowerCase().includes('joselito');
    },

    esClienteCatarro(clienteId) {
      return clienteEsCatarro(clienteId);
    },

    esClienteVeronica(clienteId) {
      const clienteInfo = this.clientesDisponibles.find(c => c.id.toString() === clienteId.toString());
      return (
        clienteInfo &&
        (clienteInfo.nombre.toLowerCase().includes('veronica') ||
          clienteInfo.nombre.toLowerCase().includes('lorena'))
      );
    },

    obtenerEmbarqueCliente(clienteId) {
      const clienteProductos = this.productosPorCliente[clienteId];
      const clienteCrudos = this.clienteCrudos[clienteId];
      return {
        fecha: this.embarque.fecha,
        cargaCon: this.embarque.cargaCon,
        productos: clienteProductos,
        clienteCrudos: { [clienteId]: clienteCrudos },
        kilosCrudos: this.embarque.kilosCrudos || {},
        clientesSumarKgCatarro: { ...this.clientesSumarKgCatarro },
      };
    },

    async cuentaPendienteResumen(cuenta, fecha) {
      const datos = this.construirDatosCuentaResumen(cuenta.clienteId);
      if (datos.embarqueId && !faltaEmbarqueEnCuenta({}, datos)) return null;
      const servicio = SERVICIOS_CUENTA_RESUMEN[cuenta.id];
      const existente = await servicio.getById(fecha) || (await servicio.getByFecha(fecha))[0];
      if (!existente) return cuenta;
      if (faltaEmbarqueEnCuenta(existente, datos)) return { ...cuenta, agregar: true };
      return null;
    },

    async verificarCuentasResumenAntesDeGenerar(escala) {
      this.verificandoCuentasResumen = true;
      this.errorCuentasResumen = '';
      this.cuentasFaltantesResumen = [];
      this.mostrarModalCuentasResumen = false;
      let timeout;

      try {
        if (!this.embarque?.fecha) {
          useUIStore().showPdfAlert('Selecciona la fecha del embarque antes de generar el resumen.');
          return false;
        }

        // El resumen usa la captura local; revisar cuentas es opcional y nunca
        // debe impedir imprimir cuando la nube no responde.
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;

        const fecha = normalizarFechaISO(this.embarque?.fecha);
        const pendientes = await Promise.race([
          Promise.all(CUENTAS_AUTOMATICAS_RESUMEN.map(cuenta => this.cuentaPendienteResumen(cuenta, fecha))),
          new Promise((_, reject) => {
            timeout = setTimeout(() => reject(new Error('La consulta de cuentas no respondió.')), 5000);
          }),
        ]);
        const faltantes = pendientes.filter(Boolean);

        if (faltantes.length === 0) return true;

        this.cuentasFaltantesResumen = faltantes;
        this.escalaResumenPendiente = escala;
        this.mostrarModalCuentasResumen = true;
        return false;
      } catch (error) {
        console.warn('[Resumen Embarque] Se generará solo el PDF; no se verificaron ni crearon cuentas:', error);
        return true;
      } finally {
        clearTimeout(timeout);
        this.verificandoCuentasResumen = false;
      }
    },

    construirDatosCuentaResumen(clienteId, productos, crudos) {
      return {
        ...this.embarque,
        embarqueId: this.embarqueId || this.embarque.id || this.$route?.params?.id,
        productos: productos || this.productosPorCliente[clienteId] || [],
        clienteCrudos: { [clienteId]: crudos || this.clienteCrudos[clienteId] || [] },
        clientesSumarKgCatarro: { ...this.clientesSumarKgCatarro },
        productosTotales: this.embarque.productos,
        clienteCrudosTotales: this.clienteCrudos,
        costosPorMedida: { ...this.costosPorMedida },
        aplicarCostoExtra: { ...this.aplicarCostoExtra },
        costoExtra: this.costoExtra,
      };
    },

    async crearCuentasFaltantesYGenerarResumen() {
      if (this.creandoCuentasResumen) return;

      this.creandoCuentasResumen = true;
      this.errorCuentasResumen = '';

      try {
        while (this.cuentasFaltantesResumen.length > 0) {
          const cuenta = this.cuentasFaltantesResumen[0];
          const datosCuenta = this.construirDatosCuentaResumen(cuenta.clienteId);

          await CREADORES_CUENTA_RESUMEN[cuenta.id](datosCuenta);
          this.cuentasFaltantesResumen = this.cuentasFaltantesResumen.slice(1);
        }

        await this.generarResumenPendiente();
      } catch (error) {
        console.error('[Resumen Embarque] Error al crear cuentas faltantes:', error);
        this.errorCuentasResumen =
          error?.message || 'No se pudieron crear las cuentas. Puedes intentar nuevamente o generar solo el resumen.';
      } finally {
        this.creandoCuentasResumen = false;
      }
    },

    async generarResumenPendiente() {
      const escala = Number(this.escalaResumenPendiente) || 100;
      this.mostrarModalCuentasResumen = false;
      this.mostrarEscalaResumen = false;
      this.errorCuentasResumen = '';
      await this.generarPDF('resumen', null, { escala });
    },

    async omitirCuentasResumenYGenerar() {
      if (this.creandoCuentasResumen) return;
      await this.generarResumenPendiente();
    },

    cerrarModalCuentasResumen() {
      if (this.creandoCuentasResumen) return;
      this.mostrarModalCuentasResumen = false;
      this.cuentasFaltantesResumen = [];
      this.errorCuentasResumen = '';
    },

    async guardarCuentaCliente(nombre, clienteId, productos, crudos) {
      if (this.isCreatingAccount) return;
      this.isCreatingAccount = true;
      try {
        const datos = this.construirDatosCuentaResumen(clienteId, productos, crudos);
        const crear = EmbarqueCuentasService['crearCuenta' + nombre];
        try {
          await crear(datos, this.$router);
        } catch (error) {
          if (error.code !== 'cuenta-sin-origen') throw error;
          if (!window.confirm(error.message + '\n\n¿Agregar este embarque a la cuenta del día?')) return;
          await crear(datos, this.$router, error.cuentaId);
        }
        alert(`La cuenta de ${nombre === 'Veronica' ? 'Lorena / Verónica' : nombre} ya incluye este embarque.`);
      } catch (error) {
        alert(`No se pudo guardar la cuenta de ${nombre}. ${error.message}`);
      } finally {
        this.isCreatingAccount = false;
      }
    },

    crearCuentaJoselito(clienteId, productos, crudos) {
      return this.guardarCuentaCliente('Joselito', '1', productos, crudos);
    },
    crearCuentaCatarro(clienteId, productos, crudos) {
      return this.guardarCuentaCliente('Catarro', '2', productos, crudos);
    },
    crearCuentaOtilio(clienteId, productos, crudos) {
      return this.guardarCuentaCliente('Otilio', '3', productos, crudos);
    },
    crearCuentaOzuna(clienteId, productos, crudos) {
      return this.guardarCuentaCliente('Ozuna', '4', productos, crudos);
    },
    crearCuentaVeronica(clienteId, productos, crudos) {
      return this.guardarCuentaCliente('Veronica', '5', productos, crudos);
    },
  },
};
