import { db } from '@/firebase';
import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  runTransaction,
  deleteDoc,
  query,
  orderBy,
  where,
  limit,
  onSnapshot,
  writeBatch,
  startAfter,
} from 'firebase/firestore';
import { idsDeCuenta } from '../utils/cuentasPorEmbarque';
import { juntarPaginas } from '../utils/paginas';
import { saldoAnteriorCatarro } from '../utils/saldosCatarro';
import { leerCuentasCatarro } from './movimientosCatarro';

const createCuentasService = (coleccion) => ({
  coleccion,

  _ref() {
    return collection(db, coleccion);
  },
  _docRef(id) {
    return doc(db, coleccion, id);
  },

  async getAll(opts = {}) {
    const constraints = [];
    if (opts.orderBy) constraints.push(orderBy(opts.orderBy, opts.direction || 'asc'));
    if (opts.limit) constraints.push(limit(opts.limit));
    if (opts.where) constraints.push(where(opts.where[0], opts.where[1], opts.where[2]));
    const snap = await getDocs(query(this._ref(), ...constraints));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async listarDesdeFecha(fecha, pageSize = 100) {
    return juntarPaginas(async (cursor) => {
      const constraints = [
        where('fecha', '>=', fecha),
        orderBy('fecha', 'asc'),
      ];
      if (cursor) constraints.push(startAfter(cursor));
      constraints.push(limit(pageSize));
      const snap = await getDocs(query(this._ref(), ...constraints));
      return {
        docs: snap.docs.map(d => ({ id: d.id, ...d.data() })),
        next: snap.docs.length < pageSize ? null : snap.docs[snap.docs.length - 1],
      };
    });
  },

  async getByFecha(fecha) {
    const q = query(this._ref(), where('fecha', '==', fecha));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },

  async getById(id) {
    const snap = await getDoc(this._docRef(id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },

  async getDocRef(id) {
    return this._docRef(id);
  },

  async getSaldoAnterior(fecha) {
    if (coleccion === 'cuentasCatarro') return saldoAnteriorCatarro(await leerCuentasCatarro(db), fecha);
    const q = query(
      this._ref(),
      where('fecha', '<', fecha),
      orderBy('fecha', 'desc'),
      limit(1)
    );
    const snap = await getDocs(q);
    if (snap.empty) return 0;
    const ultima = snap.docs[0].data();
    const totalCobros = (ultima.cobros || []).reduce((sum, c) => sum + (parseFloat(c.monto) || 0), 0);
    const totalAbonos = (ultima.abonos || []).reduce((sum, a) => sum + (parseFloat(a.monto) || 0), 0);
    const saldoDia = (ultima.totalGeneralVenta || 0) - totalCobros - totalAbonos;
    if (saldoDia <= 0) return 0;
    return (ultima.saldoAcumuladoAnterior || 0) + saldoDia;
  },

  subscribe(opts, callback, alError) {
    const constraints = [];
    if (opts.orderBy) constraints.push(orderBy(opts.orderBy, opts.direction || 'asc'));
    if (opts.where) constraints.push(where(opts.where[0], opts.where[1], opts.where[2]));
    const consulta = query(this._ref(), ...constraints);
    if (opts.includeMetadataChanges) return onSnapshot(consulta, { includeMetadataChanges: true }, callback, alError);
    return onSnapshot(consulta, callback, alError);
  },

  async create(data) {
    return await addDoc(this._ref(), data);
  },

  async update(id, data, embarquesAlAbrir) {
    const ref = this._docRef(id);
    if (!embarquesAlAbrir) return updateDoc(ref, data);
    // Otra pestaña puede haber sumado un embarque mientras el editor estaba
    // abierto. No dejar que el autoguardado reponga el arreglo anterior.
    await runTransaction(db, async tx => {
      const actual = await tx.get(ref);
      const ids = idsDeCuenta(actual.data());
      if (ids.length !== embarquesAlAbrir.length || ids.some(id => !embarquesAlAbrir.includes(id))) {
        throw Object.assign(new Error('La cuenta ya incluye otros embarques. Vuelve a abrirla antes de guardar.'),
          { code: 'embarques-modificados' });
      }
      tx.update(ref, data);
    });
  },

  async delete(id) {
    await deleteDoc(this._docRef(id));
  },

  newBatch() {
    return writeBatch(db);
  },
});

export const joselitoCuentas = createCuentasService('cuentasJoselito');
export const otilioCuentas = createCuentasService('cuentasOtilio');
export const veronicaCuentas = createCuentasService('cuentasVeronica');
export const catarrosCuentas = createCuentasService('cuentasCatarro');
export const ozunaCuentas = createCuentasService('cuentasOzuna');
export const otilioIndependienteCuentas = createCuentasService('cuentasOtilioIndependiente');

export { createCuentasService };
