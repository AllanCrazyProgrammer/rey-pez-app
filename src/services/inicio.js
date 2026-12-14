import { collection, doc, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db } from '@/firebase';
import { cuentaInicio, deudaProveedores, despiqueHoy, pedidosHoy } from '@/utils/inicio';

// Solo lectura. Las notas históricas pueden recibir un abono hoy. La misma
// consulta alimenta el saldo acumulado y los depósitos, sin leer el Stash.
export function observarInicio(hoy, publicar) {
  const suscripciones = [];
  const compras = {};
  const registros = snap => snap.docs.map(d => ({ ...d.data(), id: d.id }));
  function observar(clave, referencia, calcular, enviar = publicar) {
    const fallo = error => {
      console.error('[Inicio]', clave, error);
      enviar(clave, { error: true });
    };
    suscripciones.push(onSnapshot(referencia, { includeMetadataChanges: true }, snap => {
      try {
        const local = snap.metadata.fromCache || snap.metadata.hasPendingWrites;
        const vacioLocal = snap.metadata.fromCache && (snap.docs ? snap.empty : !snap.exists());
        enviar(clave, { local, valor: vacioLocal ? null : calcular(snap) });
      } catch (error) {
        fallo(error);
      }
    }, fallo));
  }

  observar('pedidos', query(collection(db, 'pedidos'), where('fecha', '==', hoy)),
    snap => pedidosHoy(registros(snap)));
  observar('despique', doc(db, 'pesadasDiarias', hoy), snap => despiqueHoy(snap.data()));
  observar('ozuna', query(collection(db, 'cuentasOzuna'), orderBy('fecha')),
    snap => cuentaInicio(registros(snap), 'Ozuna', hoy));
  observar('lorena', query(collection(db, 'cuentasVeronica'), orderBy('fecha')),
    snap => cuentaInicio(registros(snap), 'Lorena', hoy));
  function combinarCompras(clave, estado) {
    compras[clave] = estado;
    const { entradas, abonos } = compras;
    if (entradas?.error || abonos?.error) return publicar('proveedores', { error: true });
    if (!entradas || !abonos) return;
    publicar('proveedores', {
      local: entradas.local || abonos.local,
      valor: entradas.valor && abonos.valor ? deudaProveedores(entradas.valor, abonos.valor) : null
    });
  }
  for (const [clave, nombre] of [['entradas', 'cuentasAllanCamaronEntradas'], ['abonos', 'cuentasAllanCamaronAbonos']]) {
    observar(clave, collection(db, nombre), registros, combinarCompras);
  }
  return () => suscripciones.forEach(cancelar => cancelar());
}
