const { pedidoLimpioNuevoAsistente } = require('./pedidoLimpioDia');

// Mantener esta normalización en sincronía con src/utils/kilosRefrigerados.js.
const normalizarClaveMedida = (valor) => (valor || '')
  .toString()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[()]/g, ' ')
  .trim()
  .toLowerCase()
  .replace(/\s+/g, ' ');

function medidasDelPedido(data) {
  const medidas = new Map();
  const procesar = (items, ozuna = false) => {
    if (!Array.isArray(items)) return;
    items.forEach(item => {
      if (!item?.medida) return;
      const etiqueta = item.etiqueta || (item.esSelecta ? 'Selecta' : (item.esHonduras ? 'Honduras' : ''));
      const medida = item.medida + (ozuna && item.esMaquila ? ' Maq' : '') + (etiqueta ? ' ' + etiqueta : '');
      const clave = normalizarClaveMedida(medida);
      if (!medidas.has(clave)) medidas.set(clave, medida);
    });
  };
  ['otilio', 'catarro', 'joselito', 'lorena', 'ozuna'].forEach(cliente => procesar(data[cliente], cliente === 'ozuna'));
  Object.values(data.clientesTemporales || {}).forEach(cliente => procesar(cliente?.pedidos));
  return [...medidas.values()];
}

const MAX_CONCEPTO_DESGLOSE = 160;

const esMapa = (valor) => Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor);

// Desglose del POST: { medida: [{ concepto, kilos }] }. Los kilos pueden ser negativos (descuentos).
function desgloseValido(desglose) {
  return esMapa(desglose) && Object.entries(desglose).every(([medida, lineas]) => normalizarClaveMedida(medida)
    && Array.isArray(lineas)
    && lineas.every(linea => esMapa(linea)
      && typeof linea.concepto === 'string' && linea.concepto.trim() && linea.concepto.trim().length <= MAX_CONCEPTO_DESGLOSE
      && typeof linea.kilos === 'number' && Number.isFinite(linea.kilos)));
}

// Quita el desglose de una medida aunque su clave esté escrita distinto.
function quitarDesglose(desglose, medida) {
  const normalizada = normalizarClaveMedida(medida);
  return Object.fromEntries(Object.entries(desglose).filter(([k]) => normalizarClaveMedida(k) !== normalizada));
}

function crearHandlersRefrigerados({ db, errorResponse, FieldValue, generarAsistenteId }) {
  const OPERACION = 'pedidos_limpio_refrigerados';
  const fallo = (status, code, message) => { throw { status, code, message }; };
  function selector(datos) {
    const pedidoId = typeof datos.pedidoId === 'string' ? datos.pedidoId.trim() : '';
    const fecha = typeof datos.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(datos.fecha) ? datos.fecha : '';
    if (pedidoId && !pedidoId.includes('/')) return { pedidoId };
    if (fecha) return { fecha };
    fallo(400, 'PEDIDO_O_FECHA_REQUERIDO', 'Debe proporcionar pedidoId válido o fecha en formato YYYY-MM-DD');
  }
  // Con { crearSiFalta: true } y selección por fecha, si el día no tiene pedido limpio
  // devuelve { nuevo: true, data } con el documento vacío que crea la app (sin escribirlo).
  async function buscar(datos, transaction, { crearSiFalta = false } = {}) {
    const seleccion = selector(datos);
    const consulta = seleccion.pedidoId
      ? db.collection('pedidos').doc(seleccion.pedidoId)
      : db.collection('pedidos').where('fecha', '==', seleccion.fecha).where('tipo', '==', 'limpio');
    const resultado = await (transaction ? transaction.get(consulta) : consulta.get());
    const snap = seleccion.pedidoId ? resultado : resultado.docs[0];
    if (!snap?.exists && crearSiFalta && seleccion.fecha && !seleccion.pedidoId) {
      const ref = db.collection('pedidos').doc();
      return { id: ref.id, ref, nuevo: true, data: pedidoLimpioNuevoAsistente(seleccion.fecha, { FieldValue, generarAsistenteId }) };
    }
    if (!snap?.exists || snap.data().tipo !== 'limpio') {
      fallo(404, 'PEDIDO_NO_ENCONTRADO', 'No se encontró el pedido limpio');
    }
    return { id: snap.id, ref: snap.ref, nuevo: false, data: snap.data() };
  }
  function respuesta(pedido, mapa, desglose) {
    return {
      success: true,
      pedidoId: pedido.id,
      fecha: pedido.data.fecha,
      kilosRefrigerados: mapa,
      kilosRefrigeradosDesglose: desglose,
      totalKilos: Object.values(mapa).reduce((total, kilos) => total + (Number(kilos) || 0), 0),
      medidasPedido: medidasDelPedido(pedido.data)
    };
  }
  function error(res, err, metodo) {
    if (err.code && err.status) return errorResponse(res, err.status, err.code, err.message);
    console.error(`Error en ${metodo} /pedidos/limpio/refrigerados:`, err);
    return errorResponse(res, 500, 'ERROR_INTERNO', 'Error inesperado al procesar refrigerados: ' + err.message);
  }
  async function handleGetPedidosLimpioRefrigerados(req, res) {
    try {
      const pedido = await buscar(req.query || {});
      return res.json(respuesta(pedido, pedido.data.kilosRefrigerados || {}, pedido.data.kilosRefrigeradosDesglose || {}));
    } catch (err) {
      // Sin pedido limpio ese día: devolver mapa vacío (éxito) en vez de 404,
      // para que se pueda poner refrigerado sin pedido y el POST cree el día vacío.
      if (err && err.code === 'PEDIDO_NO_ENCONTRADO') {
        const fecha = typeof req.query?.fecha === 'string' ? req.query.fecha : '';
        return res.json({
          success: true,
          pedidoId: null,
          fecha,
          kilosRefrigerados: {},
          kilosRefrigeradosDesglose: {},
          totalKilos: 0,
          medidasPedido: [],
          pedidoExiste: false
        });
      }
      return error(res, err, 'GET');
    }
  }
  async function handlePostPedidosLimpioRefrigerados(req, res) {
    try {
      const body = req.body || {};
      selector(body);
      const { medidas, desglose, dryRun = false, idempotencyKey } = body;
      if (typeof dryRun !== 'boolean') fallo(400, 'VALIDACION_ERROR', 'dryRun debe ser boolean');
      if (idempotencyKey !== undefined && idempotencyKey !== null
        && (typeof idempotencyKey !== 'string' || !idempotencyKey.trim() || idempotencyKey.includes('/'))) {
        fallo(400, 'IDEMPOTENCY_KEY_INVALIDA', 'idempotencyKey debe ser un texto no vacío y sin "/"');
      }
      if (!medidas || typeof medidas !== 'object') fallo(400, 'VALIDACION_ERROR', 'medidas debe ser un mapa o arreglo no vacío');
      const entradas = Array.isArray(medidas) ? medidas : Object.entries(medidas).map(([medida, kilos]) => ({ medida, kilos }));
      if (!entradas.length || entradas.some(item => !item || typeof item.medida !== 'string' || !normalizarClaveMedida(item.medida)
        || !(item.kilos === null || (typeof item.kilos === 'number' && Number.isFinite(item.kilos) && item.kilos >= 0)))) {
        fallo(400, 'VALIDACION_ERROR', 'Cada medida debe tener una etiqueta y kilos numéricos finitos >= 0 o null');
      }
      if (desglose !== undefined && !desgloseValido(desglose)) {
        fallo(400, 'VALIDACION_ERROR', `desglose debe ser un mapa {medida: [{concepto, kilos}]} con concepto no vacío (máximo ${MAX_CONCEPTO_DESGLOSE} caracteres) y kilos numéricos finitos`);
      }
      const idemRef = idempotencyKey && !dryRun ? db.collection('asistenteIdem').doc(idempotencyKey) : null;
      const response = await db.runTransaction(async transaction => {
        if (idemRef) {
          const idemSnap = await transaction.get(idemRef);
          if (idemSnap.exists) {
            if (idemSnap.data().operation === OPERACION) return idemSnap.data().response;
            fallo(409, 'IDEMPOTENCY_KEY_EN_USO', 'Ese idempotencyKey ya se usó en otra operación');
          }
        }
        const pedido = await buscar(body, transaction, { crearSiFalta: true });
        const antes = pedido.data.kilosRefrigerados || {};
        let despues = { ...antes };
        const etiquetas = medidasDelPedido(pedido.data);
        const cambios = entradas.map(({ medida, kilos }) => {
          medida = medida.trim();
          const normalizada = normalizarClaveMedida(medida);
          const clave = Object.keys(despues).find(k => normalizarClaveMedida(k) === normalizada)
            || etiquetas.find(k => normalizarClaveMedida(k) === normalizada) || medida;
          const anterior = Object.hasOwn(despues, clave) ? despues[clave] : null;
          const borrar = kilos === null || kilos === 0;
          if (borrar) delete despues[clave];
          else despues = { ...despues, [clave]: kilos };
          return { medida, clave, anterior, nuevo: borrar ? null : kilos, accion: borrar ? 'delete' : 'set' };
        });
        // Al borrar una medida se borra su desglose; las demás conservan el suyo salvo que el POST traiga otro.
        let desgloseDespues = { ...(pedido.data.kilosRefrigeradosDesglose || {}) };
        cambios.filter(c => c.accion === 'delete').forEach(c => { desgloseDespues = quitarDesglose(desgloseDespues, c.clave); });
        Object.entries(desglose || {}).forEach(([medida, lineas]) => {
          const normalizada = normalizarClaveMedida(medida);
          // Los kilos ya se aplicaron: el mapa resultante tiene la clave que resolvió `medidas`.
          const clave = Object.keys(despues).find(k => normalizarClaveMedida(k) === normalizada);
          if (!clave) {
            if (cambios.some(c => normalizarClaveMedida(c.clave) === normalizada)) return; // Se borró en este mismo POST.
            fallo(400, 'VALIDACION_ERROR', `El desglose de "${medida.trim()}" no corresponde a ninguna medida con kilos refrigerados`);
          }
          desgloseDespues = quitarDesglose(desgloseDespues, clave);
          if (lineas.length) {
            desgloseDespues = { ...desgloseDespues, [clave]: lineas.map(({ concepto, kilos }) => ({ concepto: concepto.trim(), kilos })) };
          }
        });
        const campos = { kilosRefrigerados: despues };
        // Sin desglose previo ni nuevo no se agrega el campo al documento.
        if (pedido.data.kilosRefrigeradosDesglose || Object.keys(desgloseDespues).length) {
          campos.kilosRefrigeradosDesglose = desgloseDespues;
        }
        const resp = { ...respuesta(pedido, despues, desgloseDespues), pedidoCreado: pedido.nuevo, dryRun, antes, despues, cambios };
        if (dryRun) return resp;
        if (pedido.nuevo) transaction.set(pedido.ref, { ...pedido.data, ...campos });
        else transaction.update(pedido.ref, campos);
        transaction.set(db.collection('asistenteLog').doc(), {
          operation: OPERACION,
          timestamp: FieldValue.serverTimestamp(),
          idempotencyKey: idempotencyKey || null,
          pedidoId: pedido.id,
          fecha: pedido.data.fecha,
          pedidoCreado: pedido.nuevo,
          _asistenteId: pedido.nuevo ? pedido.data._asistenteId : null,
          before: antes,
          after: despues,
          kilosRefrigeradosDesglose: desgloseDespues,
          cambios
        });
        if (idemRef) {
          transaction.set(idemRef, { operation: OPERACION, timestamp: FieldValue.serverTimestamp(), response: resp });
        }
        return resp;
      });
      return res.json(response);
    } catch (err) { return error(res, err, 'POST'); }
  }
  return { handleGetPedidosLimpioRefrigerados, handlePostPedidosLimpioRefrigerados };
}

module.exports = { normalizarClaveMedida, crearHandlersRefrigerados };
