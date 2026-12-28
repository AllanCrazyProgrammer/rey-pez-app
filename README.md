# rey-pez

## Revisar un pedido en Embarques

Abre un embarque y pulsa **Revisar pedido**. La lista compara el pedido del día
con la carga del **camión abierto**. Si repartiste el pedido entre varios camiones,
revisa cada uno por separado antes de cargar más producto.

- **Faltantes** muestra cuánto falta por cliente, medida y presentación. **De más**
  incluye los excedentes y las capturas sin pedido. **Todas** incluye las medidas cubiertas.
- Toca una fila para ir a su tarjeta o celda de crudo. Si falta la tarjeta, se abre
  el cliente. Un embarque protegido sigue siendo de solo lectura.
- Elige un cliente y pulsa **Copiar faltantes** para copiar solo esa lista, sin precios.
  Si el pedido aún no se ha confirmado, el texto incluye un aviso.
- Al expandir el panel, **Medidas** cuenta las medidas cubiertas y **Peso** muestra
  el avance global en kilos. Un excedente de otro cliente puede completar el peso total
  aunque todavía falte una medida.

## Android: inventarios de limpios y crudos

`npm run android:apk` genera el APK de prueba de ReyPez Inventarios, conectado
a la misma base de Firebase. Consulta [la guía de Android](docs/README_Android_Inventarios.md)
para compilar, instalar y verificar sus pantallas.

## Project setup
```
npm install
```

## Node version
```
20.15.0
```

### Compiles and hot-reloads for development
```
npm run start
```

### Compiles and minifies for production
```
npm run build
```

### Lints files
```
npm run lint
```

## Plan de mejoras
Ver [docs/PLAN_MEJORAS.md](docs/PLAN_MEJORAS.md).

### Customize configuration
See [Configuration Reference](https://cli.vuejs.org/config/).
