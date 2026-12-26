// Safari expone standalone en iOS. El modo de pantalla cubre también otros
// navegadores al abrir el ícono guardado en Inicio.
const web = !['android', 'electron'].includes(process.env.VUE_APP_TARGET);
export const esIphone = web && /iPhone|iPod/i.test(navigator.userAgent);
export const appIphone = web && (navigator.standalone === true ||
  (esIphone && window.matchMedia?.('(display-mode: standalone)').matches));
export const menuRapido = process.env.VUE_APP_TARGET === 'android' || appIphone;

// El QR y el enlace siempre abren la guía pública, sin la ruta, parámetros
// ni credenciales de la sesión desde la que se comparte.
export const enlaceIphone = 'https://reypezapp-1ced2.web.app/iphone';
