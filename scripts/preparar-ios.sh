#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

# Hay Macs en los que xcode-select apunta a CommandLineTools.
if [ -z "${DEVELOPER_DIR:-}" ] && [ -d /Applications/Xcode.app/Contents/Developer ]; then
  export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
fi
xcodebuild -version
if ! command -v pod >/dev/null; then
  echo "Falta CocoaPods. Instálalo con brew install cocoapods y vuelve a ejecutar npm run ios:open." >&2
  exit 1
fi

export VUE_APP_TARGET=ios
unset VUE_APP_VARIANTE
npm run build:ios:web
# El Podfile declara los complementos locales. Copiar sin borrar el build de Xcode.
./node_modules/.bin/cap copy ios
(cd ios/App && pod install)

# Capacitor puede mostrar un aviso y continuar si falla la copia o falta un plugin.
cmp ios-dist/index.html ios/App/App/public/index.html
node -e '
  const config = require("./ios/App/App/capacitor.config.json");
  for (const plugin of ["BluetoothLe", "AppPlugin", "FilesystemPlugin", "FileOpenerPlugin"]) {
    if (!config.packageClassList.includes(plugin)) throw Error("Falta el plugin iOS " + plugin);
  }
'
cmp ios/App/Podfile.lock ios/App/Pods/Manifest.lock
