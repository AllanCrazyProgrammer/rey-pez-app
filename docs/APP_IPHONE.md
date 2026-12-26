# Rey Pez en iPhone

[Abre la guía de instalación](https://reypezapp-1ced2.web.app/iphone) en Safari. Si estás en la computadora, escanea el QR de esa página con la cámara del iPhone.

1. En Safari toca **Compartir**. En algunas versiones está dentro del menú **•••**.
2. Toca **Agregar a Inicio**. Si ves **Abrir como app web**, déjalo activado. Si falta la acción, busca **Editar acciones** al final del menú.
3. Toca **Agregar**, abre el ícono **Rey Pez** e inicia sesión con internet. Usa tu cuenta habitual. Es posible que Safari y el ícono guarden sesiones separadas.

En **Inicio → Menú rápido** están los accesos al pedido y al embarque del día. En **☰ → Mi cuenta** puedes cerrar sesión o compartir la guía de instalación. Si hay capturas pendientes, revisa Pesadas o Embarques y espera a que se sincronicen antes de cambiar de cuenta. Usa un dispositivo de confianza, ya que guarda datos para trabajar sin conexión.

## Dar y quitar acceso

El enlace y el QR son públicos. Permiten guardar el ícono. Para usar los datos se exige una cuenta de Firebase Authentication. Compartir la guía nunca incluye la contraseña, el usuario ni la sesión actual.

- Para autorizar a otra persona, el administrador puede ir a [Usuarios de Firebase](https://console.firebase.google.com/project/reypezapp-1ced2/authentication/users) y agregar una cuenta con correo `usuario@reypez.app` y una contraseña exclusiva. La persona escribe `usuario` al entrar. También existe el [script de administración](../scripts/admin/crear-cuentas.js).
- Las cuentas existentes conservan sus permisos. Cada cuenta autorizada tiene acceso a los datos compartidos de Rey Pez. Para quitarle el acceso, inhabilita esa cuenta en Firebase. Inhabilitarla no borra copias locales ya guardadas en el teléfono.
- El registro de usuarios desde clientes está desactivado en el proyecto de producción (`client.permissions.disabledUserSignup` en Firebase Authentication). El despliegue de Hosting no modifica esta opción. [Configuración de cuentas en Firebase](https://firebase.google.com/docs/auth/users#user_self-service).

## Instalación y actualizaciones

Es la app web completa en modo independiente. Usa el mismo Hosting y el mismo mecanismo de actualización de la web. Si aparece **Actualizar web**, termina la captura y toca el botón. La primera descarga necesita conexión. La disponibilidad sin red depende de lo que se haya guardado en ese dispositivo. La lectura Bluetooth directa de la báscula no está disponible en Safari.

El manifiesto conserva `/embarques` como identificador de las instalaciones anteriores. La ruta de arranque es `/login`. Con una sesión válida se abre el panel inicial. La calculadora sigue disponible en la web normal sin iniciar sesión. Las áreas seguras se calculan con los márgenes que proporciona iOS. Referencia de pruebas del iPhone 16 de 393 × 852 puntos a escala 3, también en horizontal.

## Prueba local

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
