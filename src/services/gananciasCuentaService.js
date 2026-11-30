// Ganancias del día de Lorena a partir del análisis de ganancias que
// Rendimientos guarda en cada embarque (`resumenGanancias`).
import { db } from '@/firebase';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { esClienteLorena, gananciasDelCliente } from '@/utils/resumenGanancias';

const esLorenaEnEmbarque = (cliente) => {
  const id = String(cliente?.id ?? cliente?.clienteId ?? '');
  return id === '5' || esClienteLorena(cliente?.nombre) || esClienteLorena(cliente?.nombreNotas);
};

export async function cargarGananciasLorenaDelDia(fecha) {
  if (!fecha) return { embarques: [], ...gananciasDelCliente([]) };
  const snap = await getDocs(query(collection(db, 'embarques'), where('fecha', '==', fecha)));
  const embarques = [];
  const resumenes = [];
  const medidas = [];
  snap.docs.forEach(docSnap => {
    const data = docSnap.data() || {};
    if (data.eliminado) return;
    let tieneLorena = false;
    (data.clientes || []).filter(esLorenaEnEmbarque).forEach(cliente => {
      (cliente.productos || []).forEach(p => {
        if (p && p.medida && !p.refrigerar) { medidas.push(p.medida); tieneLorena = true; }
      });
      (cliente.crudos || []).forEach(crudo => (crudo?.items || []).forEach(item => {
        if (item && item.talla) { medidas.push(item.talla); tieneLorena = true; }
      }));
    });
    if (!tieneLorena) return;
    embarques.push({
      id: docSnap.id,
      conResumen: Boolean(data.resumenGanancias && Array.isArray(data.resumenGanancias.lineas)),
      actualizado: data.resumenGanancias?.actualizado || ''
    });
    resumenes.push(data.resumenGanancias || null);
  });
  return { embarques, ...gananciasDelCliente(resumenes, esClienteLorena, medidas) };
}
