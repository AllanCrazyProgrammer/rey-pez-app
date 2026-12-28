# Conector de Rey Pez para Claude

La función `conector` (`functions/conector.js`) permite que Claude lea el pedido de crudos de hoy directamente de Firestore. La usa el widget de iPhone hecho en la app de Claude. Es un servidor MCP con una sola herramienta, `pedido_crudos_hoy`, de **solo lectura**: no recibe fechas ni otros datos y no puede cambiar nada.

Entrega taras, kilos (19 por tara), medidas y clientes con las reglas del panel de inicio. El día es el de México.

## Activarlo (una sola vez, en la Mac)

Desde la carpeta del proyecto, en la rama o versión que ya tenga `functions/conector.js`:

```sh
npm ci --prefix functions
npx firebase login
openssl rand -hex 32 | npx firebase functions:secrets:set CONECTOR_CLAVE --data-file -
npx firebase deploy --only functions:conector
```

`--only functions:conector` publica solo esta función. Al terminar aparece la dirección, `Function URL (conector(us-central1)): https://...`. Para comprobarla sin clave (debe responder `401`):

```sh
curl -s -o /dev/null -w "%{http_code}\n" DIRECCION
```

Copiar la clave al portapapeles, sin mostrarla:

```sh
npx firebase functions:secrets:access CONECTOR_CLAVE | tr -d '\n' | pbcopy
```

En https://claude.ai/customize/connectors, desde la computadora: **Add → Add custom connector**, pegar la dirección, nombre **Rey Pez**, en **Sign-in method** elegir **API key**, pegar la clave y en **Send as** elegir **Authorization: Bearer**.

La clave no se escribe en un chat, en el código ni en el widget.

## Cambiar la clave o apagarlo

- Cambiarla: repetir los comandos de `secrets:set` y `deploy`, y poner la nueva en el conector de Claude. La anterior deja de servir al terminar el despliegue.
- Apagarlo: `npx firebase functions:delete conector --region us-central1`. La app sigue igual.
- `CONECTOR_CLAVE` es distinta a `ASISTENTE_API_KEY`, que también permite escribir. No usar esa aquí.
- Un `firebase deploy --only functions` desde una versión sin `functions/conector.js` propone borrar esta función. Responder que no.

## Pruebas

- `node --test tests/conector-resumen.test.cjs` compara los totales con el panel de inicio.
- `node scripts/test-conector.cjs` corre la función en los emuladores con el cliente oficial de MCP (requiere `npm ci --prefix functions` y Java 21). No toca la base real.
