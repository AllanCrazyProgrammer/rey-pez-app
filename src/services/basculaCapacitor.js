// BLE nativo de iOS y Android. La NVK se interpreta con el mismo lector de
// tramas que en la web. Bluetooth clásico por puerto serie es otra conexión.
import { BleClient, dataViewToNumbers, numberToUUID } from '@capacitor-community/bluetooth-le';
import { Capacitor } from '@capacitor/core';
import { SERVICIOS_CONOCIDOS } from '@/services/bascula';
import { bytesAHex, bytesATexto } from '@/utils/bascula';

export function capacitorDisponible() {
  return typeof Capacitor !== 'undefined'
    && Capacitor.isNativePlatform()
    && ['ios', 'android'].includes(Capacitor.getPlatform());
}

// Los servicios que ya usa la vía web, en UUID de 128 bits, que es lo que
// pide BleClient.requestDevice. 'battery_service' = 0x180f,
// 'device_information' = 0x180a.
const SERVICIOS_NOMBRADOS = { battery_service: 0x180f, device_information: 0x180a };

export function serviciosCapacitor() {
  const uuids = [];
  SERVICIOS_CONOCIDOS.forEach(servicio => {
    let uuid = null;
    if (typeof servicio === 'number') uuid = numberToUUID(servicio);
    else if (typeof servicio === 'string' && servicio.includes('-')) uuid = servicio.toLowerCase();
    else if (typeof servicio === 'string' && SERVICIOS_NOMBRADOS[servicio]) {
      uuid = numberToUUID(SERVICIOS_NOMBRADOS[servicio]);
    }
    if (uuid && !uuids.includes(uuid)) uuids.push(uuid);
  });
  return uuids;
}

// DataView (lo que entrega BleClient) -> mismo formato que el transporte web.
export function datosDesdeDataView(value) {
  const bytes = new Uint8Array(dataViewToNumbers(value));
  return { bytes, hex: bytesAHex(bytes), texto: bytesATexto(bytes) };
}

// Servicios de BleClient.getServices -> mismo formato que descubrir() web:
// [{ uuid, caracteristicas: [{ uuid, props: ['notify', ...] }] }]
export function serviciosDesdeBle(servicios) {
  return (servicios || []).map(servicio => ({
    uuid: servicio.uuid,
    caracteristicas: (servicio.characteristics || []).map(c => ({
      uuid: c.uuid,
      props: Object.entries(c.properties || {})
        .filter(([, activo]) => activo)
        .map(([nombre]) => nombre),
    })),
  }));
}

function propsIncluyen(props, ...nombres) {
  return nombres.some(nombre => props.includes(nombre));
}

// Batería e información del dispositivo no son lecturas de kilos. Tampoco
// deben ocultar un servicio de peso propio del fabricante.
const SERVICIOS_SISTEMA = [0x1800, 0x1801, 0x180a, 0x180f].map(id => numberToUUID(id));

export function serviciosAEscuchar(servicios) {
  const conocidos = serviciosCapacitor();
  const candidatos = servicios.filter(s => !SERVICIOS_SISTEMA.includes(String(s.uuid).toLowerCase()));
  const deBascula = candidatos.filter(s => conocidos.includes(String(s.uuid).toLowerCase()));
  return deBascula.length ? deBascula : candidatos;
}

// UUID corto para mostrar: 0000ffe1-0000-1000-8000-00805f9b34fb -> ffe1.
export function uuidCorto(uuid) {
  const texto = String(uuid || '').toLowerCase();
  const base = texto.match(/^0000([0-9a-f]{4})-0000-1000-8000-00805f9b34fb$/);
  return base ? base[1] : texto.slice(0, 8);
}

// Resumen de lo que pasó al conectar, para verlo en la APK (no hay consola a la mano):
// servicios encontrados, características escuchadas, fallas y una lectura directa.
export function resumenDiagnostico({ servicios = [], escuchadas = [], fallas = [], lecturas = [] }) {
  const partes = [
    `servicios: ${servicios.map(s => uuidCorto(s.uuid)).join(', ') || 'ninguno'}`,
    `escucha: ${escuchadas.map(uuidCorto).join(', ') || 'nada'}`,
  ];
  if (fallas.length) partes.push(`fallas: ${fallas.map(f => `${uuidCorto(f.uuid)} (${f.error})`).join(', ')}`);
  if (lecturas.length) {
    partes.push(`lectura: ${lecturas.map(l => `${uuidCorto(l.uuid)}=${l.error ? `error ${l.error}` : `«${l.texto}» [${l.hex}]`}`).join(', ')}`);
  }
  return partes.join(' · ');
}

export async function abrirEnlaceCapacitor(deviceId, onDatos, onDesconectar, ble = BleClient) {
  let activo = true;
  const desconectar = async () => {
    activo = false;
    try { await ble.disconnect(deviceId); } catch (_ignorado) { /* ya estaba desconectada */ }
  };
  try {
    await ble.connect(deviceId, () => {
      if (!activo) return;
      activo = false;
      if (onDesconectar) onDesconectar(deviceId);
    });
    const servicios = serviciosDesdeBle(await ble.getServices(deviceId));
    const aEscuchar = serviciosAEscuchar(servicios);
    const escuchadas = [];
    const fallas = [];
    for (const servicio of aEscuchar) {
      for (const caracteristica of servicio.caracteristicas) {
        if (!propsIncluyen(caracteristica.props, 'notify', 'indicate')) continue;
        try {
          await ble.startNotifications(deviceId, servicio.uuid, caracteristica.uuid, value => {
            if (activo) onDatos({ uuid: caracteristica.uuid, ...datosDesdeDataView(value) });
          });
          escuchadas.push(caracteristica.uuid);
        } catch (e) {
          fallas.push({ uuid: caracteristica.uuid, error: (e && e.message) || String(e) });
          console.warn('No se pudo escuchar', caracteristica.uuid, e);
        }
      }
    }
    if (!escuchadas.length) throw new Error('la báscula no manda el peso por Bluetooth');
    // Una lectura directa de lo que se pueda leer: dice si el peso está ahí aunque no lleguen avisos.
    // En iOS CoreBluetooth entrega lecturas y notificaciones por el mismo
    // callback. Evitar que una consulta de diagnóstico se registre como peso.
    const lecturas = [];
    const aLeer = Capacitor.getPlatform() === 'ios' ? [] : aEscuchar;
    for (const servicio of aLeer) {
      for (const caracteristica of servicio.caracteristicas) {
        if (!propsIncluyen(caracteristica.props, 'read') || lecturas.length >= 4) continue;
        try {
          const value = await ble.read(deviceId, servicio.uuid, caracteristica.uuid, { timeout: 2000 });
          lecturas.push({ uuid: caracteristica.uuid, ...datosDesdeDataView(value) });
        } catch (e) {
          lecturas.push({ uuid: caracteristica.uuid, error: (e && e.message) || String(e) });
        }
      }
    }
    if (!activo) throw new Error('Se perdió la conexión con la báscula.');
    const resumen = resumenDiagnostico({ servicios, escuchadas, fallas, lecturas });
    console.info('[bascula] conectada:', resumen);
    return { servicios, suscritas: escuchadas.length, escuchadas, fallas, lecturas, resumen, desconectar };
  } catch (e) {
    await desconectar();
    throw e;
  }
}

// Solo se solicita permiso cuando el usuario toca Conectar báscula.
export async function conectarBasculaCapacitor(onDatos, onDesconectar, ble = BleClient) {
  if (!capacitorDisponible()) throw new Error('Abre la app de Rey Pez para iOS o Android.');
  const ios = Capacitor.getPlatform() === 'ios';
  try {
    if (ios) await ble.initialize();
    else await ble.initialize({ androidNeverForLocation: true });
  } catch (error) {
    if (ios && /permission denied|unauthorized/i.test(error.message)) {
      throw new Error('Permite el acceso de Rey Pez en Configuración → Privacidad y seguridad → Bluetooth.');
    }
    if (ios && /unsupported/i.test(error.message)) {
      throw new Error('Bluetooth LE no está disponible en este dispositivo. Usa un iPhone físico.');
    }
    throw error;
  }
  if (!(await ble.isEnabled())) {
    if (ios) throw new Error('Activa Bluetooth en Configuración y vuelve a tocar Conectar báscula.');
    await ble.requestEnable();
  }
  // En iOS un filtro por servicios oculta los indicadores que no anuncian
  // su UUID. Inspeccionamos los servicios al elegir el dispositivo.
  const device = await ble.requestDevice(ios ? {} : { services: serviciosCapacitor() });
  const enlace = await abrirEnlaceCapacitor(device.deviceId, onDatos, onDesconectar, ble);
  return { deviceId: device.deviceId, nombre: device.name || 'Báscula', ...enlace };
}
