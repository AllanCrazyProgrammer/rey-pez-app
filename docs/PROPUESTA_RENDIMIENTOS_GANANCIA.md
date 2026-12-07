# Propuesta: rediseño de Rendimientos y Análisis de ganancia

Rama: `claude/rendimientos-rediseno-propuesta`. Es una propuesta de estructura y
de interfaz. **No cambia datos, campos de Firestore, cálculos ni PDFs.**

## 1. Cómo está hoy (lo que se ve en el código)

`src/views/Embarques/Rendimientos.vue` tiene ~8,250 líneas y una sola vista que
mezcla dos trabajos distintos:

- **Capturar**: kilos en crudo, rendimiento manual, nombre de la medida,
  ocultar en PDF.
- **Analizar**: precio, costo, costo extra, ganancia, maquila, macuil, refri.

Cada tarjeta de medida apila todo: nombre editable, 3 casillas ("Ocultar en
PDF", "Analizar ganancia", "Maquila ganancia" + precio), captura de kilos,
total/rendimiento, proporción de rezaga, y luego la tarjeta de ganancia entera
(precio, costo, costo final, +$18, ganancia/kg, ganancia total, precio por
cliente, avisos, medida del precio, fecha). Las tallas de crudo viven en otra
sección más abajo con su propia tarjeta y su propia casilla.

Fricciones concretas:

1. **Tarjetas muy largas**: para comparar medidas hay que bajar mucho; no se ve
   de un vistazo cuánto deja cada una.
2. **Captura y análisis mezclados**: quien solo teclea kilos ve todo el análisis
   y quien revisa ganancia tiene que pasar por los campos de captura.
3. **Pendientes dispersos**: "Completar", "Faltan N costos", "sin precio",
   "sin costo · agregar", "sin ligar a inventario" aparecen en lugares
   distintos y no hay una lista única de qué falta.
4. **Análisis opcional por tarjeta**: hasta que se prende la casilla no se ve
   si a esa medida le falta precio o costo.
5. **Cabecera con 7 botones** del mismo peso (Embarque, Ver pesadas, Nota,
   Costos, Preparación, Pesos, PDF).
6. **Pestañas incompletas**: solo hay "Resumen de sacadas" y "Medidas para hoy";
   la vista principal no tiene pestaña, es "lo que queda cuando ninguna está
   activa".
7. Limpios y crudos se analizan con interfaces distintas aunque responden la
   misma pregunta (¿cuánto gané?).

## 2. Propuesta de estructura

Cuatro pestañas fijas: **Captura · Ganancia · Sacadas · Medidas hoy**. Las dos
últimas ya existen; se agregan las dos primeras partiendo la pantalla actual.

### Barra superior (siempre visible)

```
Rendimientos por medida        [← Embarque]  [PDF]  [⋯ Más]
Ganancia total del día  $73,290   ⚠ 3 pendientes   [● Analizar ganancia]
```

- Primarios: **Embarque** y **PDF**. En **⋯ Más**: Ver pesadas, Nota, Costos,
  Preparación, Pesos.
- **Pendientes** pasa a ser un solo botón/panel que junta lo que hoy está
  repartido (kilos sin capturar, costos faltantes, medidas sin precio, crudos
  sin ligar). Tocar un pendiente salta a su fila y abre el editor que ya existe.
- El toggle general de "Analizar ganancia" ya está en esta barra.

### Pestaña Captura (lo que se teclea)

Una fila compacta por medida, en lugar de una tarjeta:

```
Medida        Kilos en crudo     Embarcado   Rend.    PDF
51/60         [ 420        ]     500 kg      1.19     👁
61/70 mix     [ 80 ] [ 120 ]     210 kg      1.05     👁
refri         rend. [ 1.18 ]     135 kg      —        👁
```

- Mismos campos: `kilosCrudos`, `rendimientoManual`, `medidaOculta`,
  `nombresMedidasPersonalizados`.
- El estado de la fila (✓ completo / ⚠ Completar) sale de las mismas reglas que
  hoy (`requiereCompletarMedida`, `debeAlertarCero`).
- Proporción de rezaga y "mostrar en PDF" quedan como acción de la fila rezaga.

### Pestaña Ganancia (lo que se revisa)

Tabla primero, detalle bajo demanda. Limpios y crudos juntos:

```
              Kg vend.   Precio    Costo fin.   Gan./kg   Ganancia      Analizar
LIMPIOS
51/60           500      $185      $112         $73       $36,500   ▸    ●
61/70           210      $190      —  ⚠ sin costo                   ▸    ●
CRUDOS
Med c/c         320      $120      $95          $25       $8,000    ▸    ●
```

- Cada fila se expande (▸) y muestra **exactamente lo que hoy muestra la
  tarjeta**: precio por cliente (con 🚫 excluir y el nombre de la nota PDF),
  fuente del costo, +$18, costo del macuil, maquila, medida del precio, fecha.
- Los editores actuales (precio, costo, despicados, barco) se abren igual, como
  modales o paneles.
- Ordenar por ganancia, y color por fila (verde/rojo/gris "sin analizar") para
  ver rápido dónde se gana y dónde no.
- Filas sin analizar muestran el motivo ("falta precio", "falta costo") en
  lugar de quedar vacías.

### Pestañas Sacadas y Medidas hoy

Sin cambios de contenido.

### Móvil (< 600 px)

La tabla se vuelve lista de tarjetas cortas: nombre, ganancia total y 2-3
valores clave; el detalle sigue en el desplegable. Hoy el ancho angosto obliga a
mucho scroll vertical.

## 3. Qué NO cambia (garantía de datos y captura)

Se conservan tal cual, con el mismo nombre y forma:

| Grupo | Campos (`CAMPOS_RENDIMIENTOS`) |
| --- | --- |
| Captura | `kilosCrudos`, `rendimientoManual`, `medidaOculta`, `nombresMedidasPersonalizados`, `notaRendimientos` |
| Análisis | `analizarGanancia`, `analizarGananciaCrudos`, `analizarMaquilaGanancia`, `precioMaquila`, `aplicarCostoExtra`, `costoExtraDecidido` |
| Costos | `costosPorMedida`, `costosPorMedidaManuales`, `proveedorActivoPorMedida`, `costosCrudoBarco`, `costosOmitidos`, `kilosDespicadosMacuil` |
| Precios | `medidaPrecioAsignada`, `ventasExcluidasGanancia` |
| Pesos | `pesoTaraCosto`, `pesoTaraVenta`, `cargoTaraCrudo` |
| Resultado | `totalGanancias`, `resumenGanancias` (lo lee la cuenta de Lorena), `mostrarProporcionRezagaEnPdf` |

- Los cálculos (`gananciasRendimientos.js`, `calcularGanancias`,
  `calcularGananciasCrudos`) y los generadores de PDF no se tocan: la vista nueva
  lee los mismos `gananciasCalculadas` y `gananciasCalculadasCrudos`.
- Guardado, conflictos entre equipos y modo sin conexión siguen pasando por
  `persistirCamposRendimientos`.
- El único estado nuevo es de interfaz (qué filas están expandidas, orden);
  no se guarda en Firestore.

## 4. Cómo hacerlo sin romper nada

Por fases, cada una desplegable y reversible:

1. **Extraer componentes de presentación** de `Rendimientos.vue` (fila de
   captura, fila de ganancia, detalle de ganancia, lista de precio por cliente,
   costo del macuil, panel de pendientes). Reciben props y emiten eventos; la
   lógica y el estado se quedan en el componente padre. Resultado visible: nada.
2. **Pestañas Captura / Ganancia detrás de un interruptor** (por ejemplo
   `localStorage`), de modo que la pantalla actual sigue siendo la de siempre
   hasta que se prenda. Se puede probar con datos reales sin riesgo.
3. **Panel de pendientes unificado** y menú "Más" en la cabecera.
4. **Vista móvil** de la tabla.
5. Cuando esté validada, volverla la predeterminada y borrar la tarjeta
   antigua.

Notas técnicas:

- Existe `src/views/Embarques/Rendimientos/` (versión modular, **no conectada a
  rutas**; solo la usa `scripts/test-precios-alias-rutas.cjs` como referencia
  de paridad). Antes de reutilizar sus tarjetas hay que compararlas con la
  pantalla real; no se asume que estén al día.
- La plantilla referencia `gananciasCalculadas[medida]` unas 55 veces: al
  extraer componentes conviene pasar el objeto de la medida como una sola prop.
- Cada fase se verifica con el mismo embarque en ambas vistas y comparando la
  ganancia total del día (debe coincidir al peso).

## 5. Riesgos y decisiones abiertas

- **Tabla vs. tarjetas**: la tabla gana en comparar; las tarjetas ganan en
  móvil. La propuesta usa tabla en escritorio y tarjetas cortas en móvil.
  ¿Dónde se usa más la pantalla, en celular o en escritorio?
- **Crudos junto a limpios** en la misma tabla cambia dónde se buscan hoy. Si
  prefieres mantenerlos como sección aparte, la tabla se divide igual.
- **Pendientes**: falta decidir cuáles bloquean (hoy "Faltan costos" pregunta al
  entrar) y cuáles solo avisan.

## 6. Estado

### Fase 1: componentes extraídos (hecha, sin cambio visible)

Carpeta `src/views/Embarques/components/rendimientos/`:

| Componente | Qué presenta |
| --- | --- |
| `GananciaLimpioDetalle.vue` | Tarjeta "Análisis de Ganancia" de una medida limpia |
| `PrecioPorClienteLista.vue` | Desglose "Precio por cliente" (con 🚫 excluir) |
| `CostoMacuil.vue` | Costo del macuil (crudo + gastos + taras) y edición de kg despicados |
| `SinPrecioVenta.vue` | Aviso "sin precio" y formulario para asignar la medida del precio |
| `formatoRendimientos.js` | Funciones puras compartidas (antes métodos de `Rendimientos.vue`) |

Reglas que se respetaron: los componentes solo reciben props y emiten eventos; la
lógica, el estado y el guardado siguen en `Rendimientos.vue`.

Cómo se verificó que no cambió nada: con datos de ejemplo (varios clientes,
refri, excluidos, macuil, sin precio, avisos, formularios abiertos y maquila) se
comparó el DOM renderizado y los estilos calculados antes y después, y no hay
diferencias de texto, atributos ni de las 614 propiedades de estilo. Solo hay
variaciones de subpíxel en anchos y altos (<0.4 px).

Pendiente de limpieza (fase 5): los estilos de estas piezas se copiaron a cada
componente (`<style scoped>`) y las reglas originales siguen en
`Rendimientos.vue`; se borran cuando se retire la tarjeta antigua.

No se extrajeron aún la fila de captura ni el panel de pendientes: son interfaz
nueva y entran en las fases 2 y 3.

### Fase 2: pestañas Captura y Ganancia detrás de un interruptor (hecha)

Botón **Vista nueva / Vista clásica** en la cabecera (se recuerda en cada equipo,
clave `rendimientos:vistaNueva` en `localStorage`). La vista clásica sigue siendo
la predeterminada y no se tocó.

Con la vista nueva las pestañas son **Captura · Ganancia · Resumen de sacadas ·
Medidas para hoy**:

- **Captura** (`CapturaMedidaFila.vue`): una fila por medida con kilos en crudo
  (o las dos medidas del mix, o el rendimiento manual del refri), embarcado,
  rendimiento, "PDF" para ocultar/mostrar, renombrar la medida y, en rezaga,
  ver/mostrar la proporción. Escribe en los mismos campos de siempre
  (`kilosCrudos`, `rendimientoManual`, `medidaOculta`,
  `nombresMedidasPersonalizados`).
- **Ganancia** (`GananciaFila.vue`): tabla de limpios, maquila y crudos por talla
  con kg vendidos, precio, costo final, ganancia por kg y total, un interruptor
  "Analizar" por fila y un detalle desplegable. El detalle reutiliza
  `GananciaLimpioDetalle`, `SinPrecioVenta` y `GananciaCrudoDetalle`. Las filas
  sin analizar o incompletas dicen por qué (falta precio, costo o kilos).
  "Expandir todo / Contraer todo" y control de maquila dentro de cada medida.
- En celular las filas pasan a tarjetas cortas.

Pendiente: panel de pendientes unificado y menú "Más" (fase 3).
