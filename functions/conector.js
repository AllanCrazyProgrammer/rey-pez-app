// Conector de Rey Pez para Claude (servidor MCP). Tiene una sola herramienta y es de SOLO LECTURA:
// el pedido de crudos de hoy. La usa el widget del iPhone hecho en Claude. Ver docs/CONECTOR_CLAUDE.md.
//
// Se protege con su propia clave, distinta a la de `asistente` (esa también permite escribir):
//   firebase functions:secrets:set CONECTOR_CLAVE
const crypto = require('crypto');
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { resumirCrudos, fechaMexico } = require('./lib/resumenCrudos');

const conectorClave = defineSecret('CONECTOR_CLAVE');
const LARGO_MINIMO_CLAVE = 32;

const filaMedida = {
  type: 'object',
  properties: { medida: { type: 'string' }, taras: { type: 'number' }, kilos: { type: 'number' } },
  required: ['medida', 'taras', 'kilos']
};
const HERRAMIENTA = {
  name: 'pedido_crudos_hoy',
  title: 'Pedido de crudos de hoy',
  description: 'Pedido de camarón crudo de hoy (hora de México) en Rey Pez: total de taras y kilos, por medida '
    + 'y por cliente. Solo lectura. Si no hay pedido, "pedidos" es 0 y las listas vienen vacías.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  outputSchema: {
    type: 'object',
    properties: {
      fecha: { type: 'string', description: 'AAAA-MM-DD' },
      consultado: { type: 'string', description: 'Momento de la consulta, ISO 8601' },
      pedidos: { type: 'number', description: 'Cuántos pedidos de crudos hay hoy (se suman)' },
      taras: { type: 'number' },
      kilos: { type: 'number' },
      medidas: { type: 'array', items: filaMedida },
      clientes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            cliente: { type: 'string' }, taras: { type: 'number' }, kilos: { type: 'number' },
            medidas: { type: 'array', items: filaMedida }
          },
          required: ['cliente', 'taras', 'kilos', 'medidas']
        }
      }
    },
    required: ['fecha', 'consultado', 'pedidos', 'taras', 'kilos', 'medidas', 'clientes']
  },
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
};

function claveCorrecta(encabezado, clave) {
  const esperada = String(clave || '').trim();
  // Sin una clave larga configurada no se atiende a nadie.
  if (esperada.length < LARGO_MINIMO_CLAVE) return false;
  const recibida = /^Bearer (.+)$/.exec(encabezado || '');
  if (!recibida) return false;
  const huella = texto => crypto.createHash('sha256').update(texto).digest();
  return crypto.timingSafeEqual(huella(recibida[1].trim()), huella(esperada));
}

async function consultarPedido(db, ahora) {
  const fecha = fechaMexico(ahora);
  const snap = await db.collection('pedidos').where('fecha', '==', fecha).select('tipo', 'pedidos', 'columnas').get();
  return { fecha, consultado: ahora.toISOString(), ...resumirCrudos(snap.docs.map(d => d.data())) };
}

function crearConector({ obtenerDb, obtenerClave, ahora = () => new Date() }) {
  return async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!claveCorrecta(req.get('authorization'), obtenerClave())) {
      return res.status(401).json({ error: 'Clave inválida' });
    }
    // Sin sesiones: cada POST se responde solo.
    if (req.method !== 'POST') return res.set('Allow', 'POST').status(405).json({ error: 'Usa POST' });

    // El SDK se carga aquí para no hacer más lento el arranque de las otras funciones.
    const { Server } = require('@modelcontextprotocol/sdk/server/index.js');
    const { StreamableHTTPServerTransport } = require('@modelcontextprotocol/sdk/server/streamableHttp.js');
    const { ListToolsRequestSchema, CallToolRequestSchema, McpError, ErrorCode } = require('@modelcontextprotocol/sdk/types.js');

    const servidor = new Server({ name: 'rey-pez', title: 'Rey Pez', version: '1.0.0' }, { capabilities: { tools: {} } });
    servidor.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: [HERRAMIENTA] }));
    servidor.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
      if (params.name !== HERRAMIENTA.name) throw new McpError(ErrorCode.InvalidParams, 'Herramienta desconocida');
      try {
        const pedido = await consultarPedido(obtenerDb(), ahora());
        return { content: [{ type: 'text', text: JSON.stringify(pedido) }], structuredContent: pedido };
      } catch (error) {
        // El detalle queda en el registro de Firebase, no se manda afuera.
        console.error('[conector] No se pudo leer el pedido de crudos:', error);
        return { isError: true, content: [{ type: 'text', text: 'No se pudo leer el pedido de crudos.' }] };
      }
    });
    const transporte = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => { transporte.close(); servidor.close(); });
    await servidor.connect(transporte);
    await transporte.handleRequest(req, res, req.body);
  };
}

function obtenerDb() {
  const admin = require('firebase-admin');
  if (!admin.apps.length) admin.initializeApp();
  return admin.firestore();
}

exports.crearConector = crearConector;
exports.conector = onRequest(
  // maxInstances limita el gasto si alguien insiste en llamar a la dirección.
  { secrets: [conectorClave], timeoutSeconds: 30, memory: '256MiB', region: 'us-central1', cors: false, maxInstances: 3 },
  crearConector({ obtenerDb, obtenerClave: () => conectorClave.value() })
);
