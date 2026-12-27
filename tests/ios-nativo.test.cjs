// Prueba el flujo de Pinia con un periférico simulado, sin radio ni acceso a Firebase.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const babel = require('@babel/core');
const { createPinia, setActivePinia } = require('pinia');
const { numberToUUID, dataViewToNumbers, textToDataView } = require('@capacitor-community/bluetooth-le');

function cargar(ruta, modulos = {}, entorno = {}) {
  const filename = path.resolve(__dirname, '../src', ruta + '.js');
  const { code } = babel.transformFileSync(filename, {
    babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
  });
  const exports = {};
  vm.runInNewContext(code, {
    exports, console, Uint8Array, require: id => modulos[id] || require(id), ...entorno,
  }, { filename });
  return exports;
}

function preparar(plataforma = 'ios') {
  const id = 'D6821F67-645A-4AC4-A8D2-18DC03845A10';
  const alertas = [];
  const llamadas = [];
  const ble = {
    async initialize(opciones) { llamadas.push(['inicio', opciones]); },
    async isEnabled() { return true; },
    async requestDevice(opciones) {
      llamadas.push(['selector', opciones.services]);
      return { deviceId: id, name: 'NVK' };
    },
    async connect(deviceId, alPerder) {
      assert.equal(deviceId, id);
      llamadas.push(['conectar', deviceId]);
      this.perder = alPerder;
    },
    async getServices() {
      return [0x180f, 0x180a, 0xff90].map(uuid => ({
        uuid: numberToUUID(uuid),
        characteristics: [{ uuid: numberToUUID(uuid + 1), properties: { indicate: true, read: true } }],
      }));
    },
    async startNotifications(deviceId, servicio, caracteristica, callback) {
      llamadas.push(['escuchar', servicio]);
      this.emitir = callback;
      callback(textToDataView('=09.1000'));
    },
    async read() { llamadas.push(['leer']); return textToDataView('0'); },
    async disconnect(deviceId) { llamadas.push(['desconectar', deviceId]); this.perder(); },
  };
  const modulos = {
    '@capacitor/core': { Capacitor: {
      isNativePlatform: () => plataforma !== 'web', getPlatform: () => plataforma,
    } },
    '@capacitor-community/bluetooth-le': { BleClient: ble, numberToUUID, dataViewToNumbers },
    '@/utils/bascula': cargar('utils/bascula'),
    '@/stores/ui': { useUIStore: () => ({ notify: (mensaje, tipo) => alertas.push({ mensaje, tipo }) }) },
  };
  modulos['@/services/bascula'] = cargar('services/bascula', modulos);
  modulos['@/services/basculaCapacitor'] = cargar('services/basculaCapacitor', modulos);
  setActivePinia(createPinia());
  const store = cargar('stores/bascula', modulos).useBasculaStore();
  return { store, ble, llamadas, alertas, id };
}

test('iOS: conserva la primera trama, pierde señal y reconecta al mismo UUID sin otra selección', async () => {
  const { store, ble, llamadas, alertas, id } = preparar();
  assert.ok(store.soportada);
  assert.equal(llamadas.length, 0);
  await store.conectar();
  assert.equal(store.transporte, 'capacitor');
  assert.equal(store.kilos, 1.9);
  assert.deepEqual(llamadas, [
    ['inicio', undefined], ['selector', undefined], ['conectar', id], ['escuchar', numberToUUID(0xff90)],
  ]);
  const emitirViejo = ble.emitir;
  ble.perder();
  assert.equal(store.kilos, null);
  assert.equal(store.puedeReconectar, true);
  await store.conectar();
  assert.equal(store.kilos, 1.9);
  assert.equal(llamadas.filter(([k]) => k === 'selector').length, 1);
  emitirViejo(textToDataView('=22.2000'));
  assert.equal(store.paquetes, 1);
  store.desconectar();
  assert.deepEqual(llamadas.at(-1), ['desconectar', id]);
  assert.equal(store.puedeReconectar, false);
  assert.equal(store.kilos, null);
  assert.deepEqual(alertas.map(a => a.tipo), ['success', 'warning', 'success', 'info']);
});

test('iOS: permiso denegado, radio apagada y cancelación dejan disponible la captura manual', async () => {
  const { store, ble, alertas } = preparar();
  ble.initialize = async () => { throw Error('BLE permission denied'); };
  await store.conectar();
  assert.match(alertas[0].mensaje, /Privacidad y seguridad/);
  ble.initialize = async () => {};
  ble.isEnabled = async () => false;
  await store.conectar();
  assert.match(alertas[1].mensaje, /Activa Bluetooth/);
  ble.isEnabled = async () => true;
  ble.requestDevice = async () => { throw Error('requestDevice cancelled.'); };
  await store.conectar();
  assert.equal(alertas.length, 2);
  assert.equal(store.conectando, false);
  assert.equal(store.conectada, false);
});

test('iOS: una caída durante la suscripción no deja peso ni conexión falsos', async () => {
  const { store, ble, alertas } = preparar();
  ble.startNotifications = async () => ble.perder();
  await store.conectar();
  assert.equal(store.conectada, false);
  assert.equal(store.kilos, null);
  assert.equal(alertas.at(-1).tipo, 'error');
});

test('Android mantiene el permiso de dispositivos cercanos y su selector filtrado', async () => {
  const { store, ble, llamadas } = preparar('android');
  ble.isEnabled = async () => false;
  ble.requestEnable = async () => llamadas.push(['activar']);
  await store.conectar();
  assert.equal(store.kilos, 1.9);
  assert.equal(llamadas[0][1].androidNeverForLocation, true);
  assert.equal(llamadas[1][0], 'activar');
  assert.ok(llamadas[2][1].includes(numberToUUID(0xffe0)));
  assert.equal(llamadas.at(-1)[0], 'leer');
  store.desconectar();
});

test('iOS requiere la sesión de la app y ofrece el menú rápido sin depender de standalone', () => {
  const plataforma = (target, standalone) => cargar('utils/appIphone', {}, {
    process: { env: { VUE_APP_TARGET: target } }, navigator: { userAgent: 'iPhone', standalone }, window: {},
  });
  const nativa = plataforma('ios', false);
  assert.ok(nativa.iosNativo && nativa.appIphone && nativa.menuRapido);
  assert.ok(!plataforma('web', false).appIphone);
  assert.ok(plataforma('web', true).appIphone);
  assert.ok(!plataforma('android', false).appIphone);
  assert.equal(preparar('web').store.soportada, false);
});

test('iOS: abre el PDF con los mismos bytes en la caché privada del teléfono', async () => {
  const { JSDOM } = require('jsdom');
  const { window } = new JSDOM();
  const acciones = [];
  const { abrirPdfIos } = cargar('utils/pdf/abrirPdfIos', {
    '@capacitor/filesystem': { Directory: { Cache: 'CACHE' }, Filesystem: {
      async writeFile(datos) { acciones.push(datos); return { uri: 'file:///prueba.pdf' }; },
    } },
    '@capacitor-community/file-opener': { FileOpener: { async open(datos) { acciones.push(datos); } } },
  }, { Blob: window.Blob, FileReader: window.FileReader });
  try {
    const pdf = Uint8Array.from([37, 80, 68, 70, 0, 255]);
    await abrirPdfIos(pdf, 'Nota/27.pdf');
    assert.equal(acciones[0].directory, 'CACHE');
    assert.equal(acciones[0].data, Buffer.from(pdf).toString('base64'));
    assert.equal(acciones[0].path, 'reypez/Nota-27.pdf');
    assert.equal(acciones[1].filePath, 'file:///prueba.pdf');
    await assert.rejects(abrirPdfIos(new Uint8Array(), 'sin.pdf'), /vacío/);
  } finally { window.close(); }
});
