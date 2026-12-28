import { omitirCrudo, tallaDeEmbarque, claveCrudo as claveTalla } from '@/utils/embarqueCrudos';
import { nuevoIdEdicion } from '@/utils/embarqueColaboracion';
import { getFirestore, collection, onSnapshot, query, where, doc, runTransaction, FieldPath, deleteField } from 'firebase/firestore';
import { crearNuevoProducto } from '@/constants/embarque';
import { normalizarMedidaCrudoEmbarque } from '@/utils/medidasPedidoCrudo';
import { calcularKilosItemPedidoLimpio } from '@/utils/calculosPedidoLimpio';
import { KILOS_POR_TARA_LIMPIO } from '@/utils/progresoEmbarque';
import { idClientePedido, medidaSinAnotaciones, nombrePedidoOriginal } from '@/utils/embarquePedidoEstado';

const clientesLimpios = ['joselito', 'catarro', 'otilio', 'ozuna', 'lorena', 'veronica'];

// Las partidas repetidas de la misma variante se suman. Dos variantes
// distintas con el mismo alias requieren un nombre más preciso.
function registrarEquivalencia(indice, alias, clave) {
  if (indice[alias] === undefined) indice[alias] = clave;
  else if (indice[alias] !== clave) indice[alias] = null;
}

function* partidasDeLimpio(pedidos) {
  for (const pedido of pedidos) {
    if (String(pedido?.tipo || '').trim().toLowerCase() !== 'limpio') continue;
    const clientes = clientesLimpios.map(nombre => [nombre, pedido[nombre]]);
    for (const [id, cliente] of Object.entries(pedido.clientesTemporales || {})) {
      clientes.push([cliente?.nombre || id, Array.isArray(cliente) ? cliente : cliente?.pedidos]);
    }
    for (const [nombre, items] of clientes) {
      if (!Array.isArray(items)) continue;
      for (const item of items) {
        if (String(item?.medida || '').trim()) yield { nombre, item };
      }
    }
  }
}

// En pedidos mixtos antiguos una talla de crudo puede venir en la lista de limpios.
function esCrudoEnTaras(item) {
  return item.esTara && String(item.tipo || '').trim().toLowerCase() === 'crudo';
}

export const embarquePedidoMixin = {
  data() {
    return {
      pedidoReferenciaPorCliente: {},
      pedidoReferenciaCrudosPorCliente: {},
      pedidosCrudosDia: [],
      pedidosSinCliente: [],
      pedidosConHilos: null,
      pedidoReferenciaFecha: '',
      pedidoReferenciaCargando: false,
      pedidoReferenciaConfirmado: false,
      errorPedidoReferencia: false,
    };
  },

  watch: {
    clientesPersonalizados: {
      deep: true,
      handler() {
        // Al agregar una ficha, asociar al instante el pedido que ya se recibió.
        const pedidos = this._escuchaPedidos?.pedidos;
        if (pedidos) this.indexarPedidosDia(pedidos);
      }
    }
  },

  beforeDestroy() {
    this.detenerReferenciaDelDia();
  },

  computed: {
    // La tabla agrupa tallas y permite renombrarlas. Conservar las claves del
    // pedido original para escribir solo el color y no modificar las cantidades.
    origenesHilosCrudos() {
      const clientes = new Map();
      for (const pedido of this.pedidosCrudosDia) {
        for (const [nombre, medidas] of Object.entries(pedido.pedidos || {})) {
          const id = this.resolverClienteIdPedido(nombre);
          if (!id) continue;
          if (!clientes.has(id)) clientes.set(id, new Map());
          const porTalla = clientes.get(id);
          for (const [medida, cantidad] of Object.entries(medidas || {})) {
            const taras = this.normalizarCantidadPedido(cantidad);
            if (taras <= 0) continue;
            const clave = claveTalla(tallaDeEmbarque(medida, this.embarque.columnasCrudos));
            if (!clave) continue;
            if (!porTalla.has(clave)) porTalla.set(clave, []);
            const hilo = pedido.hilosPorPedido?.[nombre]?.[medida];
            porTalla.get(clave).push({
              pedidoId: pedido.id, nombre, medida, taras, hilo: typeof hilo === 'string' ? hilo.trim() : ''
            });
          }
        }
      }
      return clientes;
    }
  },

  methods: {
    async guardarHilosCrudos({ fecha, clienteId, medidas }) {
      const cambios = new Map();
      for (const { clave, origen, hilo } of medidas) {
        const color = hilo.trim();
        if (color === origen.hilo) continue;
        if (!cambios.has(origen.pedidoId)) cambios.set(origen.pedidoId, []);
        cambios.get(origen.pedidoId).push({ clave, origen, color });
      }
      if (!cambios.size) return;
      const db = getFirestore();
      await runTransaction(db, async transaccion => {
        // Leer todos los pedidos antes de escribir para no pisar una edición simultánea.
        const documentos = await Promise.all([...cambios.keys()].map(id =>
          transaccion.get(doc(db, 'pedidos', id))));
        for (const documento of documentos) {
          const pedido = documento.data();
          if (this.embarqueBloqueado || this.embarque.fecha !== fecha || pedido?.fecha !== fecha ||
              this.normalizarTexto(pedido.tipo) !== 'crudo') throw new Error('Pedido no disponible');
          const campos = [];
          for (const { clave, origen, color } of cambios.get(documento.id)) {
            const { nombre, medida, taras, hilo } = origen;
            const actual = pedido.hilosPorPedido?.[nombre]?.[medida] || '';
            if (this.resolverClienteIdPedido(nombre) !== clienteId ||
                claveTalla(tallaDeEmbarque(medida, this.embarque.columnasCrudos)) !== clave ||
                omitirCrudo(this.embarque.omisionesCrudos, clienteId, clave) ||
                this.normalizarCantidadPedido(pedido.pedidos?.[nombre]?.[medida]) !== taras ||
                actual.trim() !== hilo) throw new Error('El pedido cambió');
            // FieldPath conserva puntos, espacios y diagonales de las tallas personalizadas.
            campos.push(new FieldPath('hilosPorPedido', nombre, medida), color || deleteField());
          }
          transaccion.update(documento.ref, ...campos);
        }
      });
    },

    normalizarTexto(texto) {
      return (texto || '').toString().trim().toLowerCase();
    },

    normalizarCantidadPedido(valor) {
      if (valor === null || valor === undefined || valor === '') return 0;
      const limpio = typeof valor === 'string' ? valor.replace(',', '.') : valor;
      const numero = Number(limpio);
      return Number.isNaN(numero) ? 0 : numero;
    },

    normalizarTipoPedido(tipo) {
      const tipoTexto = (tipo || '').toString().trim();
      const valor = tipoTexto.toLowerCase();
      if (valor === 's/h20' || valor === 's/h2o') return { tipo: 's/h20', tipoPersonalizado: '' };
      if (valor === 'c/h20' || valor === 'c/h2o') return { tipo: 'c/h20', tipoPersonalizado: '' };
      if (!valor) return { tipo: '', tipoPersonalizado: '' };
      return { tipo: 'otro', tipoPersonalizado: tipoTexto };
    },

    resolverClienteIdPedido(nombreCliente) {
      return idClientePedido(nombreCliente, this.clientesPersonalizados || []);
    },

    indexarPedidosDia(pedidos) {
      // Un cliente temporal puede no tener todavía ficha en este camión.
      // Mostrarlo en la revisión sin crear clientes ni columnas en la captura.
      const sinCliente = new Map();
      const identificar = nombre => {
        const id = this.resolverClienteIdPedido(nombre);
        if (id || !this.normalizarTexto(nombre)) return id;
        const clave = 'sin-ficha:' + this.normalizarTexto(nombre);
        sinCliente.set(clave, String(nombre).trim());
        return clave;
      };
      const limpios = this.construirIndicePedidoReferencia(pedidos, identificar);
      const crudos = this.construirIndicePedidoReferenciaCrudos(pedidos, identificar);
      const pendientes = [];
      for (const [id, nombre] of sinCliente) {
        pendientes.push({ id, nombre, limpio: limpios[id], crudo: crudos[id] });
        delete limpios[id];
        delete crudos[id];
      }
      this.pedidosSinCliente = pendientes;
      this.pedidoReferenciaPorCliente = limpios;
      this.pedidoReferenciaCrudosPorCliente = crudos;
    },

    construirIndicePedidoReferencia(pedidos = [], identificar = nombre => this.resolverClienteIdPedido(nombre)) {
      const referencias = {};

      const asegurarCliente = (clienteId) => {
        if (!referencias[clienteId]) referencias[clienteId] = {
          porClave: {}, porMedida: {}, porClaveSinAnotaciones: {}, porTallaTipo: {}, detallePorClave: {}
        };
        return referencias[clienteId];
      };

      const agregarReferencia = (clienteId, item) => {
        const medidaBase = this.normalizarTexto(item?.medida);
        const cantidad = this.normalizarCantidadPedido(item?.kilos);
        if (!medidaBase || !clienteId || cantidad <= 0) return;
        const { medida, esTara, etiqueta, nota, proveedor } = item;
        const tipoData = this.normalizarTipoPedido(item.tipo);

        const etiquetaNormalizada = this.normalizarTexto(etiqueta);
        const proveedorNormalizado = this.normalizarTexto(proveedor);
        // Sellado/Kileado se reflejan en el nombre de la medida que genera el esqueleto
        // ("51/60 sellado", "51/60 kileado"), por lo que la referencia debe quedar
        // separada por variante para que cada tarjeta muestre sus propios kilos pedidos.
        const notaNormalizada = this.normalizarTexto(nota);
        const notaSufijo = (notaNormalizada === 'sellado' || notaNormalizada === 'kileado')
          ? notaNormalizada
          : '';

        // Cuando hay etiqueta, el esqueleto la añade al nombre de la medida ("51/60 selecta"),
        // por lo que la referencia debe indexarse por la misma medida combinada.
        let medidaNormalizada = medidaBase;
        if (etiquetaNormalizada) medidaNormalizada += ` ${etiquetaNormalizada}`;
        if (proveedorNormalizado) medidaNormalizada += ` ${proveedorNormalizado}`;
        if (notaSufijo) medidaNormalizada += ` ${notaSufijo}`;

        const tipoNormalizado = this.normalizarTexto(tipoData?.tipo);
        const tipoPersonalizado = this.normalizarTexto(tipoData?.tipoPersonalizado);
        const sufijoTipo = `__${tipoNormalizado}__${tipoPersonalizado}`;
        const clave = medidaNormalizada + sufijoTipo;

        const referenciaCliente = asegurarCliente(clienteId);
        // Conservar el texto del pedido para revisar incluso las medidas sin tarjeta.
        referenciaCliente.detallePorClave[clave] = {
          medida: [medida, etiqueta, proveedor, notaSufijo].map(v => String(v || '').trim()).filter(Boolean).join(' '),
          tipo: tipoData.tipoPersonalizado || tipoNormalizado.toUpperCase()
        };
        const sinNota = medidaSinAnotaciones(medidaNormalizada);
        registrarEquivalencia(referenciaCliente.porClaveSinAnotaciones, sinNota + sufijoTipo, clave);
        const talla = sinNota.match(/^\d+\/\d+(?=\s|$)/)?.[0];
        if (talla && tipoNormalizado) {
          registrarEquivalencia(referenciaCliente.porTallaTipo, talla + sufijoTipo, clave);
        }
        const referenciaClave = referenciaCliente.porClave[clave] || { kilos: 0, taras: 0 };
        const referenciaMedida = referenciaCliente.porMedida[medidaNormalizada] || { kilos: 0, taras: 0 };

        if (esTara) {
          referenciaClave.taras += cantidad;
          referenciaMedida.taras += cantidad;
          // La tarjeta sigue mostrando taras. Para el avance, sumar los kilos
          // de cada fila de Kileado antes de agrupar distintos tipos y netos.
          const kilosTaras = notaSufijo === 'kileado'
            ? calcularKilosItemPedidoLimpio({ ...item, kilos: cantidad })
            : cantidad * KILOS_POR_TARA_LIMPIO;
          referenciaMedida.kilosTaras = (referenciaMedida.kilosTaras || 0) + kilosTaras;
        } else {
          referenciaClave.kilos += cantidad;
          referenciaMedida.kilos += cantidad;
        }

        referenciaCliente.porClave[clave] = referenciaClave;
        referenciaCliente.porMedida[medidaNormalizada] = referenciaMedida;
      };

      for (const { nombre, item } of partidasDeLimpio(pedidos)) {
        if (!esCrudoEnTaras(item)) agregarReferencia(identificar(nombre), item);
      }

      return referencias;
    },

    construirIndicePedidoReferenciaCrudos(pedidos = [], identificar = nombre => this.resolverClienteIdPedido(nombre)) {
      // Conservar las claves de referencia históricas que no llevan c/c.
      const referenciasSinCabeza = {
        linea: 'Linea', acamaya: 'Acamaya', rechazo: 'Rechazo', 'cam s/c': 'Cam s/c'
      };

      const referencias = {};
      const referenciasAnteriores = {};

      const agregar = (nombre, medida, cantidad) => {
        const taras = this.normalizarCantidadPedido(cantidad);
        if (taras <= 0) return;
        const id = identificar(nombre);
        if (!id) return;
        if (!referencias[id]) referencias[id] = {};
        if (!referenciasAnteriores[id]) referenciasAnteriores[id] = {};
        const talla = referenciasSinCabeza[this.normalizarTexto(medida)] || normalizarMedidaCrudoEmbarque(medida);
        if (!referencias[id][medida]) referencias[id][medida] = { taras: 0 };
        referencias[id][medida].taras += taras;
        // Mantener las referencias de embarques generados con los nombres anteriores.
        if (!referenciasAnteriores[id][talla]) referenciasAnteriores[id][talla] = { taras: 0 };
        referenciasAnteriores[id][talla].taras += taras;
      };

      for (const pedido of pedidos) {
        if (this.normalizarTexto(pedido?.tipo) !== 'crudo') continue;
        for (const [nombre, medidas] of Object.entries(pedido.pedidos || {})) {
          if (!medidas || typeof medidas !== 'object') continue;
          for (const [medida, cantidad] of Object.entries(medidas)) agregar(nombre, medida, cantidad);
        }
      }
      for (const { nombre, item } of partidasDeLimpio(pedidos)) {
        if (esCrudoEnTaras(item)) agregar(nombre, item.medida, item.kilos);
      }

      Object.keys(referencias).forEach(clienteId => {
        referencias[clienteId] = { ...referencias[clienteId], ...referenciasAnteriores[clienteId] };
      });
      return referencias;
    },

    escucharPedidosFecha(fecha, recibir, fallo) {
      const consulta = query(collection(getFirestore(), 'pedidos'), where('fecha', '==', fecha));
      return onSnapshot(consulta, { includeMetadataChanges: true }, recibir, fallo);
    },

    detenerReferenciaDelDia() {
      const escucha = this._escuchaPedidos;
      this._escuchaPedidos = null;
      escucha?.cancelar?.();
    },

    cargarPedidoReferenciaDelDia(fecha = this.embarque.fecha) {
      const dia = String(fecha || '').trim();
      if (this._escuchaPedidos?.dia === dia || this._isDestroyed) return;
      this.detenerReferenciaDelDia();
      if (!dia || dia !== this.pedidoReferenciaFecha) {
        this.pedidoReferenciaPorCliente = {};
        this.pedidoReferenciaCrudosPorCliente = {};
        this.pedidosCrudosDia = [];
        this.pedidosSinCliente = [];
        this.pedidosConHilos = null;
        this.pedidoReferenciaConfirmado = false;
      }
      this.pedidoReferenciaFecha = dia;
      this.pedidoReferenciaCargando = Boolean(dia);
      this.errorPedidoReferencia = false;
      if (!dia) return;

      const escucha = { dia };
      this._escuchaPedidos = escucha;
      const fallo = error => {
        if (this._escuchaPedidos !== escucha) return;
        this.detenerReferenciaDelDia();
        this.pedidoReferenciaCargando = false;
        this.errorPedidoReferencia = true;
        console.error('[NuevoEmbarque] Error al escuchar pedidos del día:', error);
      };
      try {
        escucha.cancelar = this.escucharPedidosFecha(dia, snapshot => {
          if (this._escuchaPedidos !== escucha) return;
          this.pedidoReferenciaCargando = false;
          // Una consulta parcial de caché no debe borrar el último pedido confirmado.
          if (snapshot.metadata.fromCache && this.pedidoReferenciaConfirmado) return;
          const pedidos = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
          this.pedidosCrudosDia = pedidos.filter(pedido => pedido.fecha === dia && this.normalizarTexto(pedido.tipo) === 'crudo');
          // Una caché inicial vacía no confirma que la nota deba salir sin hilos.
          const conHilos = pedidos.filter(pedido => Object.keys(pedido.hilosPorPedido || {}).length);
          this.pedidosConHilos = snapshot.metadata.fromCache && !conHilos.length ? null : conHilos;
          escucha.pedidos = pedidos;
          this.indexarPedidosDia(pedidos);
          this.pedidoReferenciaConfirmado = !snapshot.metadata.fromCache;
        }, fallo);
      } catch (error) {
        fallo(error);
      }
    },

    productoTieneContenido(producto) {
      if (!producto) return false;
      const tieneMedida = producto.medida && producto.medida.toString().trim() !== '';
      const tieneKilos = Array.isArray(producto.kilos) && producto.kilos.some(k => Number(k) > 0);
      const tieneTaras = Array.isArray(producto.taras) && producto.taras.some(t => Number(t) > 0);
      const tieneTarasExtra = Array.isArray(producto.tarasExtra) && producto.tarasExtra.some(t => Number(t) > 0);
      const tieneReportes =
        (Array.isArray(producto.reporteTaras) && producto.reporteTaras.some(t => Number(t) > 0)) ||
        (Array.isArray(producto.reporteBolsas) && producto.reporteBolsas.some(b => Number(b) > 0));
      return tieneMedida || tieneKilos || tieneTaras || tieneTarasExtra || tieneReportes;
    },

    limpiarProductosSinMedida() {
      if (!Array.isArray(this.embarque.productos) || this.embarque.productos.length === 0) return;
      const removibles = this.embarque.productos.filter(producto => {
        const medida = (producto?.medida || '').toString().trim();
        return !medida && !this.productoTieneContenido(producto);
      });
      if (!removibles.length) return;
      if (!this.productosEliminadosLocalmente) this.productosEliminadosLocalmente = new Set();
      removibles.forEach(producto => {
        if (producto?.id !== undefined && producto?.id !== null) {
          this.productosEliminadosLocalmente.add(producto.id);
        }
      });
      this.embarque.productos = this.embarque.productos.filter(p => !removibles.includes(p));
    },

    aplicarEsqueletoDesdePedido(esqueletoPorCliente) {
      if (!esqueletoPorCliente || typeof esqueletoPorCliente !== 'object') {
        console.warn('[aplicarEsqueletoDesdePedido] Datos de esqueleto inválidos:', esqueletoPorCliente);
        return;
      }

      const clientesIds = Object.keys(esqueletoPorCliente).filter(
        clienteId => Array.isArray(esqueletoPorCliente[clienteId])
      );

      if (!clientesIds.length) {
        this.mostrarMensaje('No se encontraron medidas en los pedidos para generar el esqueleto.');
        return;
      }

      const clientesConDefiniciones = clientesIds.filter(
        clienteId => esqueletoPorCliente[clienteId].length > 0
      );

      if (!clientesConDefiniciones.length) {
        this.mostrarMensaje('Los pedidos no tienen medidas registradas para los clientes predeterminados.');
        return;
      }

      this.limpiarProductosSinMedida();
      if (!this.productosNuevosPendientes) this.productosNuevosPendientes = new Map();

      const nuevosProductos = [];
      const nuevosCrudosPorCliente = {};

      const construirClaveProducto = (entrada = {}) => {
        const medida = (entrada.medida || '').toString().trim().toLowerCase();
        const tipo = (entrada.tipo || '').toString().trim().toLowerCase();
        const tipoPersonalizado = (entrada.tipoPersonalizado || '').toString().trim().toLowerCase();
        const nota = (entrada.nota || '').toString().trim().toLowerCase();
        // Incluir nombreAlternativoPDF para que kileado/sellado no colisionen con la variante "plain"
        const nombreAlt = (nombrePedidoOriginal(entrada) || entrada.nombreAlternativoPDF || medida).toString().trim().toLowerCase();
        const esOzuna = (entrada.clienteId || '').toString() === '4';
        const ventaKey = esOzuna && typeof entrada.esVenta === 'boolean'
          ? (entrada.esVenta ? 'venta' : 'maquila') : '';
        if (!medida) return '';
        return `${medida}__${tipo}__${tipoPersonalizado}__${ventaKey}__${nota}__${nombreAlt}`;
      };

      const construirClaveCrudo = (entrada = {}) => {
        // Comparar también los nombres cortos históricos sin reescribirlos.
        return normalizarMedidaCrudoEmbarque(entrada.medida || entrada.talla).toLowerCase();
      };

      clientesConDefiniciones.forEach(clienteId => {
        const definiciones = esqueletoPorCliente[clienteId] || [];
        const nombreCliente = this.obtenerNombreCliente(clienteId);
        const clienteIdStr = clienteId.toString();

        const productosExistentes = (this.embarque.productos || []).filter(
          p => p.clienteId?.toString() === clienteIdStr
        );
        const clavesProductos = new Set(productosExistentes.map(construirClaveProducto).filter(Boolean));

        const crudosCliente = this.clienteCrudos[clienteIdStr] || [];
        const clavesCrudos = new Set(
          crudosCliente.flatMap(crudo => (crudo.items || []).map(construirClaveCrudo).filter(Boolean))
        );

        definiciones.forEach(definicion => {
          if (definicion.tipo === 'crudo') {
            const medida = tallaDeEmbarque(definicion.medida, this.embarque.columnasCrudos);
            if (!medida || omitirCrudo(this.embarque.omisionesCrudos, clienteIdStr, claveTalla(medida))) return;
            definicion = { ...definicion, medida };
            const claveCrudo = construirClaveCrudo(definicion);
            if (!claveCrudo || clavesCrudos.has(claveCrudo)) return;
            clavesCrudos.add(claveCrudo);
            if (!nuevosCrudosPorCliente[clienteIdStr]) nuevosCrudosPorCliente[clienteIdStr] = [];
            nuevosCrudosPorCliente[clienteIdStr].push({
              id: nuevoIdEdicion(),
              talla: definicion.medida || '',
              medida: definicion.medida || '',
              barco: '', taras: null, sobrante: null, mostrarSobrante: false,
              sobrante2: null, mostrarSobrante2: false, precio: null,
              pedidoReferencia: definicion.pedidoReferencia
                ? { taras: definicion.pedidoReferencia.taras || 0 } : null,
            });
          } else {
            const claveProducto = construirClaveProducto(definicion);
            if (!claveProducto || clavesProductos.has(claveProducto)) return;
            clavesProductos.add(claveProducto);

            const nuevoProducto = crearNuevoProducto(clienteIdStr);
            nuevoProducto.nombreCliente = nombreCliente;
            nuevoProducto.medida = (definicion.medida || '').toString().trim();

            if (definicion.pedidoReferencia) {
              nuevoProducto.pedidoReferencia = {
                kilos: definicion.pedidoReferencia.kilos || 0,
                taras: definicion.pedidoReferencia.taras || 0,
              };
            }
            if (definicion.tipo === 'c/h20' || definicion.tipo === 's/h20') {
              nuevoProducto.tipo = definicion.tipo;
            } else if (definicion.tipo === 'otro') {
              nuevoProducto.tipo = 'otro';
              nuevoProducto.tipoPersonalizado = (definicion.tipoPersonalizado || '').toString();
            } else if (definicion.tipo) {
              nuevoProducto.tipo = definicion.tipo;
            } else {
              this.setTipoDefaultParaCliente(nuevoProducto);
            }
            if (definicion.nota) nuevoProducto.nota = definicion.nota;
            if (definicion.noSumarKilos) nuevoProducto.noSumarKilos = true;
            if (definicion.nombreAlternativoPDF) nuevoProducto.nombreAlternativoPDF = definicion.nombreAlternativoPDF;
            if (definicion.tipo === 'c/h20' && definicion.camaronNeto) {
              nuevoProducto.camaronNeto = definicion.camaronNeto;
            }
            if (typeof definicion.esVenta === 'boolean') nuevoProducto.esVenta = definicion.esVenta;

            this.productosNuevosPendientes.set(nuevoProducto.id, { ...nuevoProducto });
            nuevosProductos.push(nuevoProducto);
          }
        });
      });

      const totalCrudosNuevos = Object.values(nuevosCrudosPorCliente).reduce(
        (sum, arr) => sum + arr.reduce((s, c) => s + (c ? 1 : 0), 0), 0
      );

      if (!nuevosProductos.length && !totalCrudosNuevos) {
        this.mostrarMensaje('No se agregaron medidas nuevas porque ya estaban registradas.');
        return;
      }

      if (nuevosProductos.length) this.embarque.productos.push(...nuevosProductos);

      Object.entries(nuevosCrudosPorCliente).forEach(([clienteId, crudos]) => {
        if (!this.clienteCrudos[clienteId]) this.$set(this.clienteCrudos, clienteId, []);
        if (!this.clienteCrudos[clienteId].length) this.clienteCrudos[clienteId].push({ id: nuevoIdEdicion(), items: [] });
        if (!Array.isArray(this.clienteCrudos[clienteId][0].items)) {
          this.$set(this.clienteCrudos[clienteId][0], 'items', []);
        }
        this.clienteCrudos[clienteId][0].items.push(...crudos);
        this.$set(this.clientesModificados, clienteId, true);
      });

      nuevosProductos.forEach(producto => {
        const clienteId = producto.clienteId?.toString();
        if (clienteId) this.$set(this.clientesModificados, clienteId, true);
      });

      if (!this.guardadoAutomaticoActivo && this.embarqueId) this.guardadoAutomaticoActivo = true;

      this.actualizarMedidasUsadas();
      this.$forceUpdate();
      if (this.embarqueId) this.guardarCambiosEnTiempoReal();

      const mensaje = [];
      if (nuevosProductos.length) mensaje.push(`${nuevosProductos.length} producto(s) limpio(s)`);
      if (totalCrudosNuevos) mensaje.push(`${totalCrudosNuevos} medida(s) de crudo(s)`);
      this.mostrarMensaje(`Esqueleto generado: ${mensaje.join(' y ')}.`);

      if (clientesConDefiniciones.length) this.clienteActivo = clientesConDefiniciones[0];
    },
  },
};
