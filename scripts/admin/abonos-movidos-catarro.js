// Solo lectura: muestra qué abonos de Catarro se movieron de nota al eliminar
// un abono (o con "Reacomodar abonos posteriores") y cómo regresarlos.
//
// Antes, eliminar un abono en una nota de Catarro sacaba los abonos posteriores
// (de esa nota y de las siguientes) y los repartía otra vez desde esa nota,
// llenando primero las más viejas. Cada vez dejó un registro en
// historial_aplicaciones_catarro con lo que movió; este script lo lee, lo
// compara con cómo están hoy las notas (cuentasCatarro) y el stash
// (stash_catarro), y propone a qué nota regresa cada abono.
//
//   node scripts/admin/abonos-movidos-catarro.js              # últimos 14 días
//   node scripts/admin/abonos-movidos-catarro.js 2026-12-04   # desde esa fecha
//   node scripts/admin/abonos-movidos-catarro.js 2026-12-04 --json > plan.json
//
// Requiere admin-key.json en la raíz y firebase-admin (ver README.md).
// No escribe nada en la base.

const COLECCION_CUENTAS = 'cuentasCatarro';
const COLECCION_HISTORIAL = 'historial_aplicaciones_catarro';
const COLECCION_STASH = 'stash_catarro';
const MODOS = {
  eliminacion_abono_nota_redistribucion: 'Eliminación de abono',
  reacomodo_abonos_nota: 'Reacomodo de abonos posteriores',
};
// México no tiene horario de verano desde 2022: UTC-6 todo el año.
const DESFASE_MEXICO_MS = 6 * 60 * 60 * 1000;

const centavos = monto => Math.round((Number(monto) || 0) * 100);
const pesos = c => c / 100;
const formatoPesos = monto => `$${Number(monto || 0).toLocaleString('es-MX', {
  minimumFractionDigits: 2, maximumFractionDigits: 2,
})}`;

function fechaHoraMexico(iso) {
  const fecha = new Date(new Date(iso).getTime() - DESFASE_MEXICO_MS);
  if (Number.isNaN(fecha.getTime())) return String(iso || 'sin fecha');
  return `${fecha.toISOString().slice(0, 10)} ${fecha.toISOString().slice(11, 16)}`;
}

// Inicio del día (hora de México) en ISO UTC, para comparar con fechaAplicacion.
function inicioDiaMexicoISO(fechaISO) {
  return new Date(new Date(`${fechaISO}T00:00:00Z`).getTime() + DESFASE_MEXICO_MS).toISOString();
}

function idOriginal(id) {
  return id ? String(id).replace(/_redistribuido_\d+$/, '') : null;
}

function eventosRedistribucion(historial, desdeISO) {
  return historial
    .filter(evento => MODOS[evento.modo] && String(evento.fechaAplicacion || '') >= desdeISO)
    .sort((a, b) => String(a.fechaAplicacion).localeCompare(String(b.fechaAplicacion)));
}

// Piezas que ese evento dejó en las notas y que siguen ahí hoy.
function piezasActuales(evento, cuentas) {
  const piezas = [];
  for (const cuenta of cuentas) {
    (cuenta.abonos || []).forEach((abono, indice) => {
      if (!abono || !abono.redistribuidoAutomaticamente) return;
      if (abono.redistribuidoEn !== evento.fechaAplicacion) return;
      piezas.push({
        cuentaActualId: cuenta.id,
        fechaCuentaActual: cuenta.fecha || cuenta.id,
        indice,
        cuentaOrigenId: abono.redistribuidoDesdeCuentaId || null,
        descripcion: abono.descripcion || 'Sin descripción',
        monto: Number(abono.monto) || 0,
        idOriginal: idOriginal(abono.id),
        fechaAbono: abono.fecha || abono.fechaOriginalStash || null,
      });
    });
  }
  return piezas;
}

function stashDelEvento(evento, stash) {
  return stash.filter(item => item.creadoPorRedistribucion && item.fechaCreacion === evento.fechaAplicacion);
}

// Agrupa las piezas por el abono del que salieron (misma nota de origen y mismo
// id original, o misma descripción y fecha si el abono no tenía id).
function agruparPorAbonoOriginal(piezas) {
  const grupos = new Map();
  for (const pieza of piezas) {
    const clave = [pieza.cuentaOrigenId, pieza.idOriginal || `${pieza.descripcion}|${pieza.fechaAbono || ''}`].join('::');
    if (!grupos.has(clave)) {
      grupos.set(clave, {
        cuentaOrigenId: pieza.cuentaOrigenId,
        descripcion: pieza.descripcion,
        idOriginal: pieza.idOriginal,
        fechaAbono: pieza.fechaAbono,
        centavos: 0,
        piezas: [],
      });
    }
    const grupo = grupos.get(clave);
    grupo.centavos += centavos(pieza.monto);
    grupo.piezas.push(pieza);
  }
  return [...grupos.values()];
}

function analizarEvento(evento, cuentas, stash) {
  const fechaPorId = new Map(cuentas.map(cuenta => [cuenta.id, cuenta.fecha || cuenta.id]));
  const fechaDe = id => fechaPorId.get(id) || id || '¿?';
  const redistribucion = evento.redistribucionAutomatica || {};
  const movidosHistorial = (redistribucion.abonosRedistribuidos || []).map(item => ({
    descripcion: item.descripcion || 'Sin descripción',
    monto: Number(item.monto) || 0,
    origen: item.fechaCuentaOrigen || fechaDe(item.cuentaOrigenId),
    destino: item.fechaCuentaDestino || fechaDe(item.cuentaDestinoId),
    cuentaOrigenId: item.cuentaOrigenId,
    cuentaDestinoId: item.cuentaDestinoId,
  }));
  const alStashHistorial = (redistribucion.abonosDevueltosAlStash || []).map(item => ({
    descripcion: item.descripcion || 'Sin descripción',
    monto: Number(item.monto) || 0,
    cuentaOrigenId: item.redistribuidoDesdeCuentaId || null,
    origen: fechaDe(item.redistribuidoDesdeCuentaId),
  }));

  const piezas = piezasActuales(evento, cuentas);
  const stashHoy = stashDelEvento(evento, stash);
  const centavosHistorial = movidosHistorial.reduce((s, m) => s + centavos(m.monto), 0);
  const centavosHoy = piezas.reduce((s, p) => s + centavos(p.monto), 0);

  // Solo hay que regresar lo que quedó en otra nota distinta a la suya.
  const stashSinGrupo = new Set(stashHoy);
  const gruposPiezas = agruparPorAbonoOriginal(piezas);
  const tomarStash = grupo => stashHoy.filter(item => stashSinGrupo.has(item)
    && item.redistribuidoDesdeCuentaId === grupo.cuentaOrigenId
    && (item.descripcion || '').startsWith(`${grupo.descripcion} (sobrante`)
    && stashSinGrupo.delete(item));
  const stashPorGrupo = new Map(gruposPiezas.map(grupo => [grupo, tomarStash(grupo)]));
  // Abonos que se fueron completos al stash (sin ningún pedazo en las notas).
  for (const item of [...stashSinGrupo]) {
    const grupo = {
      cuentaOrigenId: item.redistribuidoDesdeCuentaId || null,
      descripcion: String(item.descripcion || 'Sin descripción').replace(/ \(sobrante redistribución\)$/, ''),
      fechaAbono: item.fecha || null,
      centavos: 0,
      piezas: [],
    };
    gruposPiezas.push(grupo);
    stashPorGrupo.set(grupo, [item]);
    stashSinGrupo.delete(item);
  }

  const grupos = gruposPiezas.map(grupo => {
    const enOtraNota = grupo.piezas.filter(p => p.cuentaActualId !== grupo.cuentaOrigenId);
    const stashGrupo = stashPorGrupo.get(grupo);
    return {
      notaOrigen: fechaDe(grupo.cuentaOrigenId),
      cuentaOrigenId: grupo.cuentaOrigenId,
      descripcion: grupo.descripcion,
      fechaAbono: grupo.fechaAbono,
      montoTotal: pesos(grupo.centavos + stashGrupo.reduce((s, i) => s + centavos(i.monto), 0)),
      montoHoyEnSuNota: pesos(grupo.piezas.filter(p => p.cuentaActualId === grupo.cuentaOrigenId)
        .reduce((s, p) => s + centavos(p.monto), 0)),
      seMovio: enOtraNota.length > 0 || stashGrupo.length > 0,
      quitarDe: enOtraNota.map(p => ({ nota: p.fechaCuentaActual, cuentaId: p.cuentaActualId, monto: p.monto })),
      quitarDelStash: stashGrupo.map(i => ({ id: i.id, monto: Number(i.monto) || 0 })),
    };
  });

  return {
    fechaAplicacion: evento.fechaAplicacion,
    cuando: fechaHoraMexico(evento.fechaAplicacion),
    tipo: MODOS[evento.modo],
    abonoEliminado: evento.abonoEliminado || null,
    notaAfectada: fechaDe(evento.cuentaAfectada),
    movidosHistorial,
    alStashHistorial,
    sigueIgual: centavosHoy === centavosHistorial && stashHoy.length === alStashHistorial.length,
    montoMovidoHistorial: pesos(centavosHistorial),
    montoQueSigueHoy: pesos(centavosHoy),
    stashSigueHoy: stashHoy.map(i => ({ id: i.id, descripcion: i.descripcion, monto: Number(i.monto) || 0 })),
    regresar: grupos.filter(grupo => grupo.seMovio),
  };
}

function textoReporte(analisis, desde) {
  const lineas = [];
  if (!analisis.length) {
    lineas.push(`No hay eliminaciones ni reacomodos de abonos de Catarro desde el ${desde}.`);
    return lineas.join('\n');
  }
  lineas.push(`Abonos de Catarro movidos desde el ${desde} (${analisis.length} evento(s)). Solo lectura: no se cambió nada.`);
  for (const ev of analisis) {
    lineas.push('', '═'.repeat(72), `${ev.tipo} — ${ev.cuando} (hora de México)`);
    if (ev.abonoEliminado) {
      lineas.push(`  Abono eliminado: "${ev.abonoEliminado.descripcion}" ${formatoPesos(ev.abonoEliminado.monto)} en la nota del ${ev.abonoEliminado.fechaCuenta || ev.notaAfectada}`);
    } else {
      lineas.push(`  Desde la nota del ${ev.notaAfectada}`);
    }

    const movidos = ev.movidosHistorial.filter(m => m.cuentaOrigenId !== m.cuentaDestinoId);
    const quietos = ev.movidosHistorial.length - movidos.length;
    lineas.push(`  Se cambiaron de nota (${movidos.length}):`);
    if (!movidos.length) lineas.push('    (ninguno)');
    for (const m of movidos) {
      lineas.push(`    "${m.descripcion}" ${formatoPesos(m.monto)}   nota ${m.origen} → nota ${m.destino}`);
    }
    if (quietos) lineas.push(`  ${quietos} pieza(s) se quedaron en su misma nota (solo cambiaron de orden).`);
    for (const s of ev.alStashHistorial) {
      lineas.push(`  Al stash: "${s.descripcion}" ${formatoPesos(s.monto)} (salió de la nota ${s.origen})`);
    }

    lineas.push(ev.sigueIgual
      ? '  Estado hoy: ✓ las notas siguen como las dejó ese movimiento.'
      : `  Estado hoy: ⚠ ya no coincide (movido ${formatoPesos(ev.montoMovidoHistorial)}, hoy se encuentran ${formatoPesos(ev.montoQueSigueHoy)}). Alguien editó esas notas después; revisar a mano.`);

    if (!ev.regresar.length) {
      lineas.push('  Para regresarlos: nada pendiente en las notas.');
      continue;
    }
    lineas.push('  Para regresarlos a su nota:');
    for (const g of ev.regresar) {
      const hoy = g.montoHoyEnSuNota ? ` (hoy tiene ${formatoPesos(g.montoHoyEnSuNota)} ahí)` : '';
      lineas.push(`    Nota ${g.notaOrigen}: "${g.descripcion}" debe quedar en ${formatoPesos(g.montoTotal)}${hoy}${g.fechaAbono ? `, abono del ${g.fechaAbono}` : ''}`);
      for (const q of g.quitarDe) lineas.push(`      quitar ${formatoPesos(q.monto)} de la nota ${q.nota}`);
      for (const q of g.quitarDelStash) lineas.push(`      quitar ${formatoPesos(q.monto)} del stash (${q.id})`);
    }
  }
  lineas.push('', 'Después de regresar los abonos hay que recalcular los saldos (abrir y guardar la nota más vieja afectada).');
  return lineas.join('\n');
}

function leerArgumentos(argv, hoy = new Date()) {
  const json = argv.includes('--json');
  const fecha = argv.find(arg => /^\d{4}-\d{2}-\d{2}$/.test(arg));
  if (fecha) return { desde: fecha, json };
  const hace14 = new Date(hoy.getTime() - DESFASE_MEXICO_MS - 14 * 24 * 60 * 60 * 1000);
  return { desde: hace14.toISOString().slice(0, 10), json };
}

async function main() {
  const { desde, json } = leerArgumentos(process.argv.slice(2));
  const admin = require('firebase-admin');
  const serviceAccount = require('../../admin-key.json');
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  const db = admin.firestore();

  const leer = async consulta => (await consulta.get()).docs.map(d => ({ id: d.id, ...d.data() }));
  const [historial, cuentas, stash] = await Promise.all([
    leer(db.collection(COLECCION_HISTORIAL).where('fechaAplicacion', '>=', inicioDiaMexicoISO(desde))),
    leer(db.collection(COLECCION_CUENTAS)),
    leer(db.collection(COLECCION_STASH)),
  ]);
  cuentas.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));

  const analisis = eventosRedistribucion(historial, inicioDiaMexicoISO(desde))
    .map(evento => analizarEvento(evento, cuentas, stash));
  console.log(json ? JSON.stringify(analisis, null, 2) : textoReporte(analisis, desde));
}

if (require.main === module) {
  main().then(() => process.exit(0)).catch(error => {
    console.error('Error al leer Firestore:', error);
    process.exit(1);
  });
}

module.exports = {
  analizarEvento,
  eventosRedistribucion,
  fechaHoraMexico,
  idOriginal,
  inicioDiaMexicoISO,
  leerArgumentos,
  textoReporte,
};
