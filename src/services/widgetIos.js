// Widget "Pedido de crudos" del iPhone (ios/App/Widget). El widget corre fuera de la app y consulta
// Firestore por su cuenta, así que necesita la sesión de Firebase. Solo se importa en el build de iOS.
import { registerPlugin } from '@capacitor/core';
import { App as NativeApp } from '@capacitor/app';
import { auth } from '@/firebase';

const WidgetReyPez = registerPlugin('WidgetReyPez');

// La sesión local ('user') manda: al cerrar sesión con cambios sin subir, la de Firebase se
// conserva (src/firebaseAuth.js), pero el widget ya no debe mostrar datos.
export async function sincronizarWidget() {
  await auth.authStateReady();
  const usuario = auth.currentUser;
  if (!usuario || !localStorage.getItem('user')) return WidgetReyPez.borrarSesion();
  const { apiKey, projectId } = auth.app.options;
  return WidgetReyPez.guardarSesion({ apiKey, proyecto: projectId, refreshToken: usuario.refreshToken });
}

export function rutaDesdeWidget(url) {
  const partes = /^reypez:\/\/pedido-crudos(?:\?id=([\w-]+))?$/.exec(url || '');
  if (!partes) return null;
  return partes[1]
    ? { path: '/procesos/pedidos/crudo', query: { edit: 'true', id: partes[1] } }
    : { path: '/procesos/pedidos' };
}

export function escucharWidget(router) {
  const abrir = evento => {
    const ruta = rutaDesdeWidget(evento?.url);
    if (!ruta) return;
    router.onReady(() => {
      // No sacar al usuario de un pedido abierto: perdería lo que no ha guardado.
      if (router.currentRoute.path.startsWith('/procesos/pedidos/')) return;
      router.push(ruta).catch(() => {});
    });
  };
  NativeApp.addListener('appUrlOpen', abrir);
  // Con la app cerrada, la dirección llega antes de que exista quien la escuche.
  return NativeApp.getLaunchUrl().then(abrir);
}
