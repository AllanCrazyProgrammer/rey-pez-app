import { collection, doc, getDocs, runTransaction } from 'firebase/firestore';
import { db } from '@/firebase';

const colecciones = {
  entradas: 'cuentasAllanCamaronEntradas',
  ventas: 'cuentasAllanCamaronVentas',
  abonos: 'cuentasAllanCamaronAbonos',
  caja: 'cuentasAllanCamaronCaja',
  deudaPapa: 'cuentasAllanDeudaPapa'
};

const referencia = (tipo, registro) => registro
  ? doc(db, colecciones[tipo], registro.id)
  : doc(collection(db, colecciones[tipo]));

export async function leerCuentasAllan() {
  const resultado = { local: false };
  async function leer(tipo) {
    const snap = await getDocs(collection(db, colecciones[tipo]));
    if (snap.metadata.fromCache) resultado.local = true;
    resultado[tipo] = snap.docs.map(d => ({ ...d.data(), id: d.id }));
  }
  // Tomar la revisión del lote antes de consultar los movimientos que protege.
  await leer('entradas');
  await Promise.all(['ventas', 'abonos', 'caja', 'deudaPapa'].map(leer));
  return resultado;
}

// Los cobros viven en la venta y los gastos en la compra. Cada alta, edición
// o baja de una venta/abono también cambia la revisión de su lote. Así dos
// dispositivos no pueden gastar los mismos kilos ni abonar el mismo saldo.
export async function escribirAllan({ tipo, registro, datos, lote, ligados = [] }) {
  const ref = referencia(tipo, registro);
  const padre = lote && referencia('entradas', lote);
  const ahora = new Date().toISOString();
  await runTransaction(db, async tx => {
    async function comprobar(referencia, previo) {
      const actual = await tx.get(referencia);
      const guardado = actual.data();
      const fecha = guardado?.actualizadoEn;
      const mismaFecha = fecha === previo.actualizadoEn || fecha?.isEqual?.(previo.actualizadoEn);
      if (!actual.exists() || (guardado.revisionAllan || 0) !== (previo.revisionAllan || 0) || !mismaFecha) {
        const error = new Error('La cuenta cambió en otro dispositivo. Revisa los datos actualizados y vuelve a intentarlo.');
        error.codigo = 'conflicto';
        throw error;
      }
    }
    if (registro) await comprobar(ref, registro);
    if (padre) await comprobar(padre, lote);
    if (datos) {
      if (registro) tx.update(ref, { ...datos, actualizadoEn: ahora, revisionAllan: (registro.revisionAllan || 0) + 1 });
      else tx.set(ref, { ...datos, creadoEn: ahora, revisionAllan: 1 });
    } else {
      for (const hijo of ligados) tx.delete(referencia(hijo.tipo, hijo.registro));
      tx.delete(ref);
    }
    if (padre) tx.update(padre, { revisionAllan: (lote.revisionAllan || 0) + 1 });
  });
}
