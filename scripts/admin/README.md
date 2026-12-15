# Scripts de administración

Consultas de diagnóstico contra Firestore con `firebase-admin`: **solo leen**
colecciones y muestran resultados en consola. La excepción es `crear-cuentas.js`,
que crea o actualiza cuentas de **Firebase Auth** (nunca toca Firestore).

Requieren la llave de servicio `admin-key.json` en la raíz del repo (está en
`.gitignore`, nunca se sube) y `firebase-admin` instalado aparte
(`npm install --no-save firebase-admin`).

```
node scripts/admin/test-read.js          # lista colecciones y 3 proveedores
node scripts/admin/get-existencias.js    # existencias de limpios como Existencias.vue
node scripts/admin/crear-cuentas.js allan edgar   # cuentas de Firebase Auth (pide contraseñas)
node scripts/admin/abonos-movidos-catarro.js 2026-12-04   # abonos de Catarro que se movieron de nota al eliminar uno
```

`abonos-movidos-catarro.js` lee `historial_aplicaciones_catarro`, `cuentasCatarro` y
`stash_catarro`, y dice qué abonos se pasaron a otra nota (o al stash) al eliminar un
abono con la versión vieja, si las notas siguen igual y cuánto regresar a cada nota.
Con `--json` saca el mismo plan en JSON. Pruebas: `node --test tests/abonos-movidos-catarro.test.cjs`.

Ver `docs/SEGURIDAD_Y_RESPALDOS.md` para el orden completo del cambio de inicio de sesión.
