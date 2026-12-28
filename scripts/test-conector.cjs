// Conector de Claude de punta a punta: la función real en los emuladores de Firebase y el cliente
// oficial de MCP. No toca la base real. Requiere `npm ci` en functions/ y Java 21.
//
//   node scripts/test-conector.cjs
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

const raiz = path.resolve(__dirname, '..');
const proyecto = 'demo-reypez';
const puertos = { functions: 5011, firestore: 8386, hub: 4411, logging: 4511 };

if (!process.env.CONECTOR_PRUEBA_CLAVE) {
  // Los emuladores leen el secreto de este archivo (ignorado por git). No pisar uno existente.
  const secreto = path.join(raiz, 'functions/.secret.local');
  if (fs.existsSync(secreto)) throw new Error('Ya existe functions/.secret.local; muévelo antes de probar.');
  const config = path.join(raiz, '.firebase-conector-prueba.json');
  const clave = crypto.randomBytes(32).toString('hex');
  try {
    // Con salto de línea al final, como queda si se guarda con una tubería.
    fs.writeFileSync(secreto, `CONECTOR_CLAVE="${clave}\\n"\n`, { mode: 0o600 });
    fs.writeFileSync(config, JSON.stringify({
      functions: { source: 'functions', runtime: 'nodejs22' },
      firestore: { rules: 'seguridad/propuesta/firestore.rules' },
      emulators: Object.assign(Object.fromEntries(Object.entries(puertos).map(([k, port]) => [k, { host: '127.0.0.1', port }])),
        { ui: { enabled: false }, singleProjectMode: true })
    }));
    const r = spawnSync('npx', ['firebase', 'emulators:exec', '--project', proyecto, '--config', config,
      '--only', 'functions:conector,firestore', `node ${JSON.stringify(__filename)}`], {
      cwd: raiz, stdio: 'inherit', env: { ...process.env, CONECTOR_PRUEBA_CLAVE: clave }
    });
    process.exitCode = r.status ?? 1;
  } finally {
    fs.rmSync(secreto, { force: true });
    fs.rmSync(config, { force: true });
  }
} else {
  probar(process.env.CONECTOR_PRUEBA_CLAVE).catch(error => { console.error(error); process.exit(1); });
}

async function probar(clave) {
  const requerir = createRequire(path.join(raiz, 'functions/index.js'));
  const { Client } = requerir('@modelcontextprotocol/sdk/client/index.js');
  const { StreamableHTTPClientTransport } = requerir('@modelcontextprotocol/sdk/client/streamableHttp.js');
  const { fechaMexico } = require('../functions/lib/resumenCrudos');
  const admin = requerir('firebase-admin');
  admin.initializeApp({ projectId: proyecto });
  const pedidos = admin.firestore().collection('pedidos');
  const url = new URL(`http://127.0.0.1:${puertos.functions}/${proyecto}/us-central1/conector`);

  const llamar = (autorizacion, method = 'POST') => fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(autorizacion && { Authorization: autorizacion }) },
    ...(method === 'POST' && { body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'pedido_crudos_hoy', arguments: {} } }) })
  });
  for (const mala of [undefined, 'Bearer ', 'Bearer x', `Basic ${clave}`, `Bearer ${clave}0`]) {
    const r = await llamar(mala);
    assert.equal(r.status, 401, String(mala && mala.length));
    assert.deepEqual(await r.json(), { error: 'Clave inválida' });
  }
  assert.equal((await llamar(`Bearer ${clave}`, 'GET')).status, 405);
  console.log('✓ Sin la clave no responde');

  const cliente = new Client({ name: 'prueba', version: '1' });
  await cliente.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers: { Authorization: `Bearer ${clave}` } } }));
  const { tools } = await cliente.listTools();
  assert.deepEqual(tools.map(t => [t.name, t.annotations.readOnlyHint]), [['pedido_crudos_hoy', true]]);
  console.log('✓ Una sola herramienta, marcada de solo lectura');

  // callTool valida la respuesta contra outputSchema.
  const leer = async () => {
    const r = await cliente.callTool({ name: 'pedido_crudos_hoy', arguments: {} });
    assert.ok(!r.isError, JSON.stringify(r));
    assert.deepEqual(JSON.parse(r.content[0].text), r.structuredContent);
    return r.structuredContent;
  };
  const vacio = await leer();
  assert.equal(vacio.pedidos, 0);
  assert.deepEqual(vacio.clientes, []);

  const hoy = fechaMexico(new Date());
  const ayer = fechaMexico(new Date(Date.now() - 864e5));
  const columnas = ['Med', 'Gde'];
  const ref = await pedidos.add({ fecha: hoy, tipo: 'crudo', columnas, pedidos: { Ozuna: { med: 5, gde: 2 }, Otilio: { gde: 1 } } });
  await pedidos.add({ fecha: ayer, tipo: 'crudo', columnas, pedidos: { Ozuna: { med: 50 } } });
  await pedidos.add({ fecha: hoy, tipo: 'limpio', ozuna: [] });
  const antes = JSON.stringify((await pedidos.get()).docs.map(d => [d.id, d.data()]));
  const pedido = await leer();
  assert.equal(pedido.fecha, hoy);
  assert.equal(pedido.taras, 8);
  assert.equal(pedido.kilos, 152);
  assert.deepEqual(pedido.clientes.map(c => [c.cliente, c.taras]), [['Ozuna', 7], ['Otilio', 1]]);
  assert.equal(JSON.stringify((await pedidos.get()).docs.map(d => [d.id, d.data()])), antes);
  console.log('✓ Entrega solo el pedido de crudos de hoy y no cambia la base');

  await ref.update({ 'pedidos.Ozuna.med': 6 });
  assert.equal((await leer()).taras, 9);
  console.log('✓ Un cambio en el pedido se ve en la siguiente consulta');
  await assert.rejects(cliente.callTool({ name: 'borrar', arguments: {} }));
  await cliente.close();
  process.exit(0);
}
