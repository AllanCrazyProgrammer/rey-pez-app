# Rey Pez en iPhone

## App para iOS con báscula Bluetooth

La app para iOS 15 o posterior usa la interfaz completa de Rey Pez, empaquetada con Capacitor. Incluye Embarques, Pesadas, Pedidos, Existencias, Cuentas y los demás módulos del menú. La sesión y las capturas locales se guardan por separado de Safari. Antes de cambiar de instalación, termina de sincronizar los datos en el dispositivo de origen.

### Instalar desde la Mac

1. Abre Xcode al menos una vez y agrega tu cuenta de Apple en **Xcode → Settings → Apple Accounts**. Si falta CocoaPods, instálalo con `brew install cocoapods`.
2. Ejecuta `npm ci` en la raíz del repositorio si es una copia nueva. Ejecuta `npm run ios:open` para compilar la interfaz, sincronizar complementos y abrir `ios/App/App.xcworkspace` en Xcode.
3. Conecta el iPhone por USB, desbloquéalo y acepta **Confiar**. Si el teléfono solicita el modo de desarrollador, actívalo en **Configuración → Privacidad y seguridad** y sigue las indicaciones.
4. En Xcode elige el proyecto **App** y el destino **App**. En **Signing & Capabilities** verifica la firma automática y el equipo de tu cuenta. El identificador es `com.reypez.app`. Elige el iPhone como dispositivo y pulsa **▶ Run**.
5. Inicia sesión con tu cuenta de Rey Pez y conexión a internet. Para actualizar, usa la versión más reciente del proyecto, repite `npm run ios:open` y vuelve a pulsar **Run**. Conserva el identificador y el equipo para actualizar la misma instalación.

El despliegue de Firebase actualiza la web y los paquetes de escritorio y Android. El binario de iOS se instala y se actualiza desde Xcode. La compilación sin firma sirve para comprobar el proyecto y no se puede instalar directamente.

### Probar el peso sin guardar nada

1. Enciende la báscula y libera su conexión si está en uso desde otra app. Dentro de Rey Pez abre **☰ → Mi cuenta → Conectar báscula**. Permite Bluetooth y elige tu indicador en la lista. El permiso se solicita al conectar.
2. Comprueba el cero y compara dos pesos conocidos con la pantalla del indicador. Retira la carga y comprueba que regresa a cero. Si hay diferencias, usa captura manual hasta revisar las lecturas.
3. En **Embarques** toca el campo de kilos y luego **Registrar**. En **Pesadas → Pesar rápido** revisa también el traste antes de registrar la pesada. La conexión se conserva entre pantallas.
4. Apaga y vuelve a encender la báscula y toca **Reconectar báscula**. Para cambiar de indicador, toca **Báscula conectada** y vuelve a elegir. Si denegaste el permiso, habilita Rey Pez en **Configuración → Privacidad y seguridad → Bluetooth**.

Se admiten básculas Bluetooth LE que notifican tramas de peso compatibles con el lector de Rey Pez, como las tramas NVK. Una báscula que solo ofrece Bluetooth clásico por puerto serie requiere otra conexión. La prueba de radio se hace con el iPhone físico y la app en primer plano. La vista previa de reportes de embarque permite abrir el visor de iOS para compartir o imprimir.

### Widget del pedido de crudos

Muestra en la pantalla de inicio el pedido de crudos de hoy. El chico y el mediano enseñan taras, kilos y medidas. El grande detalla cada cliente. Los totales son los mismos del panel de inicio (19 kg por tara) y las medidas sin etiqueta son con cabeza.

1. Instala la versión nueva desde Xcode y abre Rey Pez con tu sesión iniciada. Si ya la tenías abierta, basta con volver a abrirla.
2. Mantén presionada la pantalla de inicio, toca **Editar → Agregar widget**, busca **Rey Pez** y elige el tamaño.
3. Al tocarlo se abre el pedido de hoy. Si hay varios pedidos de crudos, o ninguno, abre la lista. Si estabas capturando un pedido, no te saca de él.

El widget consulta Firestore por su cuenta, solo para leer, más o menos cada 30 minutos (iOS decide el momento exacto). También se actualiza al salir de la app. Sin internet conserva el último pedido de hoy con su hora. A medianoche deja de mostrar el del día anterior. Al cerrar sesión, o si se inhabilita la cuenta, se borran la sesión y los datos del widget.

La app y el widget comparten el App Group `group.com.reypez.app` y la sesión se guarda en el Llavero del teléfono. Con la firma automática, Xcode registra ese grupo y el identificador `com.reypez.app.widget` la primera vez. Si marca un error de firma, revisa que los destinos **App** y **ReyPezWidget** tengan el mismo equipo. Al subir la versión, cambia `MARKETING_VERSION` en los dos destinos.

El código está en `ios/App/Widget` y `src/services/widgetIos.js`. `PedidoCrudos.swift` repite en Swift la regla de `agregarCrudos` (`src/utils/inicio.js`): si cambia una, cambia la otra. `node --test tests/widget-ios.test.cjs` compara las dos (necesita `swiftc`). La imagen de ejemplo se genera con `scripts/ios/vista-previa-widget.swift`.

### Verificación

Con `npm run ios:sync` se crea el paquete local en `ios-dist`, se copia al proyecto y se comprueba el registro de los complementos. Para probar sin báscula usa `node --test tests/ios-nativo.test.cjs tests/bascula*.test.cjs`. La prueba con periférico simulado cubre permisos, lectura inicial, desconexión y reconexión.

[Instalación y firma con Xcode](https://developer.apple.com/documentation/xcode/running-your-app-on-simulated-or-physical-devices) · [Bluetooth LE para Capacitor](https://github.com/capacitor-community/bluetooth-le)

## Acceso web desde Safari, sin báscula

[Abre la guía de instalación](https://reypezapp-1ced2.web.app/iphone) en Safari. Si estás en la computadora, escanea el QR de esa página con la cámara del iPhone.

1. En Safari toca **Compartir**. En algunas versiones está dentro del menú **•••**.
2. Toca **Agregar a Inicio**. Si ves **Abrir como app web**, déjalo activado. Si falta la acción, busca **Editar acciones** al final del menú.
3. Toca **Agregar**, abre el ícono **Rey Pez** e inicia sesión con internet. Usa tu cuenta habitual. Es posible que Safari y el ícono guarden sesiones separadas.

En **Inicio → Menú rápido** están los accesos al pedido y al embarque del día. En **☰ → Mi cuenta** puedes cerrar sesión o compartir la guía de instalación. Si hay capturas pendientes, revisa Pesadas o Embarques y espera a que se sincronicen antes de cambiar de cuenta. Usa un dispositivo de confianza, ya que guarda datos para trabajar sin conexión.

### Dar y quitar acceso

El enlace y el QR son públicos. Permiten guardar el ícono. Para usar los datos se exige una cuenta de Firebase Authentication. Compartir la guía nunca incluye la contraseña, el usuario ni la sesión actual.

- Para autorizar a otra persona, el administrador puede ir a [Usuarios de Firebase](https://console.firebase.google.com/project/reypezapp-1ced2/authentication/users) y agregar una cuenta con correo `usuario@reypez.app` y una contraseña exclusiva. La persona escribe `usuario` al entrar. También existe el [script de administración](../scripts/admin/crear-cuentas.js).
- Las cuentas existentes conservan sus permisos. Cada cuenta autorizada tiene acceso a los datos compartidos de Rey Pez. Para quitarle el acceso, inhabilita esa cuenta en Firebase. Inhabilitarla no borra copias locales ya guardadas en el teléfono.
- El registro de usuarios desde clientes está desactivado en el proyecto de producción (`client.permissions.disabledUserSignup` en Firebase Authentication). El despliegue de Hosting no modifica esta opción. [Configuración de cuentas en Firebase](https://firebase.google.com/docs/auth/users#user_self-service).

### Instalación y actualizaciones

Es la app web completa en modo independiente. Usa el mismo Hosting y el mismo mecanismo de actualización de la web. Si aparece **Actualizar web**, termina la captura y toca el botón. La primera descarga necesita conexión. La disponibilidad sin red depende de lo que se haya guardado en ese dispositivo. La lectura Bluetooth directa de la báscula no está disponible en Safari.

El manifiesto conserva `/embarques` como identificador de las instalaciones anteriores. La ruta de arranque es `/login`. Con una sesión válida se abre el panel inicial. La calculadora sigue disponible en la web normal sin iniciar sesión. Las áreas seguras se calculan con los márgenes que proporciona iOS. Referencia de pruebas del iPhone 16 de 393 × 852 puntos a escala 3, también en horizontal.

### Prueba local

Desde la raíz del proyecto, con Java 21 o posterior y las dependencias de npm instaladas, ejecuta lo siguiente.

```sh
npx playwright install webkit
VUE_APP_AUTH_EMULATOR=http://127.0.0.1:9399 \
VUE_APP_FIRESTORE_EMULATOR=127.0.0.1:8385 \
VUE_APP_DATABASE_EMULATOR=127.0.0.1:9300 \
VUE_APP_LOGIN_LOCAL=off npx vue-cli-service build --dest out/iphone-qa
npx firebase emulators:exec --project demo-reypez --config seguridad/firebase.despique-local.json \
  --only auth,firestore,database "node scripts/test-iphone.cjs"
```

La prueba usa una cuenta temporal en el emulador. Verifica la guía y los íconos, la validación de sesión, las dos orientaciones, el arranque con el servidor web detenido, la opción de compartir y el cierre de sesión. La confirmación final de **Agregar** se hace en el propio iPhone, como indica la [guía de Apple](https://support.apple.com/es-mx/guide/iphone/iphea86e5236/ios).
