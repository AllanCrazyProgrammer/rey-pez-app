<template>
  <div class="impresion-container">
    <h2>Vista previa de impresión - Pedido de Camarón Limpio</h2>
    <div class="scale-control">
      <label for="escala-contenido">Escala del contenido:</label>
      <input
        id="escala-contenido"
        type="range" 
        v-model="contentScale" 
        min="0.5" 
        max="2" 
        step="0.01"
        class="scale-slider"
      >
      <span class="scale-value">{{ (contentScale * 100).toFixed(0) }}%</span>
    </div>
    <label class="medidas-color-toggle">
      <input v-model="resaltarMedidas" type="checkbox" role="switch" :disabled="generandoPreviewPdf">
      <span class="medidas-color-track" aria-hidden="true"></span>
      <span>Resaltar medidas con color</span>
      <span class="medidas-color-state">{{ resaltarMedidas ? 'Activado' : 'Apagado' }}</span>
    </label>
    <div class="buttons-container">
      <button @click="abrirVistaPreviaPDF" class="btn-preview-pdf" :disabled="generandoPreviewPdf">
        <i class="fas fa-eye"></i>
        {{ generandoPreviewPdf ? 'Preparando vista...' : 'Previsualizar PDF' }}
      </button>
      <button @click="$router.push('/procesos/pedidos')" class="btn-menu">
        Menú
      </button>
      <button @click="volverAEditar" class="btn-volver">
        Editar Pedido
      </button>
      <button @click="irASacadaDelDia" class="btn-sacada">
        Ir a Sacada del día
      </button>
      <button @click="irAPedidoCrudosDelDia" class="btn-crudos">
        Ir a Pedido de Crudos
      </button>
    </div>

    <div
      v-if="mostrarPreviewPdf"
      class="pdf-preview-overlay"
      @click.self="cerrarVistaPreviaPDF"
    >
      <section
        class="pdf-preview-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdf-preview-title"
      >
        <header class="pdf-preview-header">
          <div>
            <span class="pdf-preview-kicker">VISTA REAL DEL ARCHIVO</span>
            <h3 id="pdf-preview-title">Así se imprimirá el PDF</h3>
            <p>Revisa los saltos de página y que ningún contenido quede cortado.</p>
          </div>
          <button
            type="button"
            class="pdf-preview-close"
            aria-label="Cerrar vista previa del PDF"
            @click="cerrarVistaPreviaPDF"
          >×</button>
        </header>

        <div class="pdf-preview-toolbar">
          <label for="pdf-preview-scale">Escala del contenido</label>
          <input
            id="pdf-preview-scale"
            v-model="contentScale"
            type="range"
            min="0.5"
            max="2"
            step="0.01"
          >
          <strong>{{ (contentScale * 100).toFixed(0) }}%</strong>
          <span class="pdf-page-count">
            {{ pdfPreviewPageCount }} {{ pdfPreviewPageCount === 1 ? 'página' : 'páginas' }}
          </span>
          <button
            type="button"
            class="btn-refresh-preview"
            :disabled="generandoPreviewPdf"
            @click="actualizarVistaPreviaPDF"
          >
            <i class="fas fa-sync-alt"></i>
            {{ generandoPreviewPdf ? 'Actualizando...' : 'Aplicar escala' }}
          </button>
          <button type="button" class="btn-download-preview" :disabled="generandoPreviewPdf" @click="generarPDF">
            <i class="fas fa-download"></i> {{ puedeGuardarEnTelefono && puedeAbrirPdf ? 'Guardar y abrir PDF' : (puedeGuardarEnTelefono ? 'Guardar PDF' : (esAppNativa ? 'Compartir PDF' : 'Descargar PDF')) }}
          </button>
        </div>

    <label class="medidas-color-toggle medidas-color-toggle-modal">
      <input v-model="resaltarMedidas" type="checkbox" role="switch" :disabled="generandoPreviewPdf" @change="actualizarVistaPreviaPDF">
      <span class="medidas-color-track" aria-hidden="true"></span>
      <span>Resaltar medidas con color</span>
      <span class="medidas-color-state">{{ resaltarMedidas ? 'Activado' : 'Apagado' }}</span>
    </label>

        <div class="pdf-preview-frame-shell">
          <div v-if="generandoPreviewPdf" class="pdf-preview-loading">
            <i class="fas fa-circle-notch fa-spin"></i>
            Generando páginas…
          </div>
          <div v-else-if="pdfPreviewPageImages.length" class="pdf-preview-pages-grid">
            <article
              v-for="pagina in pdfPreviewPageCount"
              :key="`pdf-page-${pagina}`"
              class="pdf-page-card"
            >
              <header>
                <span>Página {{ pagina }}</span>
                <small>{{ pagina }} / {{ pdfPreviewPageCount }}</small>
              </header>
              <img
                v-if="pdfPreviewPageImages[pagina - 1]"
                :src="pdfPreviewPageImages[pagina - 1]"
                class="pdf-preview-page-frame"
                :alt="`Vista previa de la página ${pagina} del PDF`"
              >
            </article>
          </div>
        </div>
      </section>
    </div>

    <div id="pdfPreview" class="pdf-preview">
      <div class="preview-page">
        <h3 v-color-cliente="'otilio'" class="cliente-header rp-cliente otilio-header">Otilio</h3>
        <table class="preview-table">
          <thead>
            <tr>
              <th>✓</th>
              <th>Kilos/Taras</th>
              <th>Medida</th>
              <th>Tipo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(item, index) in (pedidoOtilio || [])" :key="'otilio-'+index">
              <td><input type="checkbox" v-model="item.completado" @change="actualizarCompletado('otilio', index, item.completado)" class="pedido-checkbox" :aria-label="'Preparado · ' + 'Otilio' + ', fila ' + (index + 1)"></td>
              <td>{{ item.kilos }}<i v-if="item.esTara" class="tara-marca">T</i></td>
              <td :class="{ 'text-orange': esMedidaMacuil(item.medida) }">
                <span class="medida-sombreada" :style="estiloMedida(item.medida)">{{ item.medida }}</span>
                <span v-if="item.etiqueta" class="etiqueta-tag" :style="estiloEtiquetaItem(item)">{{ textoEtiquetaItem(item) }}</span>
                <span v-if="item.proveedor" class="proveedor-tag" v-color-cliente.proveedor="item.proveedor">{{ item.proveedor }}</span>
              </td>
              <td :class="{ 
                'text-blue': item.tipo === 'C/H20', 
                'text-blue compact': item.tipo === '1.35 y .15' || item.tipo === '1.5 y .3'
              }">
                {{ tipoParaImpresion(item.tipo) }}
                <span v-if="item.tipo === 'C/H20' && aguaPersonalizada(item)" class="neto-tag">Neto {{ textoAgua(item) }}</span>
                <span v-if="item.nota" class="nota-tag">{{ item.nota }}</span>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="total-cliente-row">
              <td></td>
              <td class="total-kilos-cliente">{{ calcularTotalKilosCliente(pedidoOtilio, 'otilio') }} kg</td>
              <td></td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>

      <!-- Vista previa de otros clientes -->
      <div class="preview-page">
        <!-- Joselito -->
        <div class="cliente-seccion" :class="{ compacto: pedidoJoselito && pedidoJoselito.length >= 5 }">
          <h4 v-color-cliente="'joselito'" class="cliente-header rp-cliente joselito-header" :class="{ compacto: pedidoJoselito && pedidoJoselito.length >= 5 }">Joselito</h4>
          <table class="preview-table" :class="{ compacto: pedidoJoselito && pedidoJoselito.length >= 5 }">
            <thead>
              <tr>
                <th>✓</th>
                <th>Kilos/Taras</th>
                <th>Medida</th>
                <th>Tipo</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in (pedidoJoselito || [])" :key="'joselito-'+index">
                <td><input type="checkbox" v-model="item.completado" @change="actualizarCompletado('joselito', index, item.completado)" class="pedido-checkbox" :aria-label="'Preparado · ' + 'Joselito' + ', fila ' + (index + 1)"></td>
                <td>{{ item.kilos }}<i v-if="item.esTara" class="tara-marca">T</i></td>
                <td :class="{ 'text-orange': esMedidaMacuil(item.medida) }">
                  <span class="medida-sombreada" :style="estiloMedida(item.medida)">{{ item.medida }}</span>
                  <span v-if="item.etiqueta" class="etiqueta-tag" :style="estiloEtiquetaItem(item)">{{ textoEtiquetaItem(item) }}</span>
                  <span v-if="item.proveedor" class="proveedor-tag" v-color-cliente.proveedor="item.proveedor">{{ item.proveedor }}</span>
                </td>
                <td :class="{
                  'text-blue': item.tipo === 'C/H20',
                  'text-blue compact': item.tipo === '1.35 y .15' || item.tipo === '1.3 y .2' || item.tipo === '1.5 y .3'
                }">
                  {{ tipoParaImpresion(item.tipo) }}
                  <span v-if="item.tipo === 'C/H20' && aguaPersonalizada(item)" class="neto-tag">Neto {{ textoAgua(item) }}</span>
                  <span v-if="item.nota" class="nota-tag">{{ item.nota }}</span>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="total-cliente-row">
                <td></td>
                <td class="total-kilos-cliente">{{ calcularTotalKilosCliente(pedidoJoselito, 'joselito') }} kg</td>
                <td></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>

        <!-- Lorena -->
        <div class="cliente-seccion" :class="{ compacto: pedidoLorena && pedidoLorena.length >= 5 }">
          <h4 v-color-cliente="'lorena'" class="cliente-header rp-cliente lorena-header" :class="{ compacto: pedidoLorena && pedidoLorena.length >= 5 }">Lorena</h4>
          <table class="preview-table" :class="{ compacto: pedidoLorena && pedidoLorena.length >= 5 }">
            <thead>
              <tr>
                <th>✓</th>
                <th>Kilos/Taras</th>
                <th>Medida</th>
                <th>Tipo</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in (pedidoLorena || [])" :key="'lorena-'+index">
                <td><input type="checkbox" v-model="item.completado" @change="actualizarCompletado('lorena', index, item.completado)" class="pedido-checkbox" :aria-label="'Preparado · ' + 'Lorena' + ', fila ' + (index + 1)"></td>
                <td>{{ item.kilos }}<i v-if="item.esTara" class="tara-marca">T</i></td>
                <td :class="{ 'text-orange': esMedidaMacuil(item.medida) }">
                  <span class="medida-sombreada" :style="estiloMedida(item.medida)">{{ item.medida }}</span>
                  <span v-if="item.etiqueta" class="etiqueta-tag" :style="estiloEtiquetaItem(item)">{{ textoEtiquetaItem(item) }}</span>
                  <span v-if="item.proveedor" class="proveedor-tag" v-color-cliente.proveedor="item.proveedor">{{ item.proveedor }}</span>
                </td>
                <td :class="{ 
                  'text-blue': item.tipo === 'C/H20', 
                  'text-blue compact': item.tipo === '1.35 y .15' || item.tipo === '1.5 y .3'
                }">
                  {{ tipoParaImpresion(item.tipo) }}
                  <span v-if="item.tipo === 'C/H20' && aguaPersonalizada(item)" class="neto-tag">Neto {{ textoAgua(item) }}</span>
                  <span v-if="item.nota" class="nota-tag">{{ item.nota }}</span>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="total-cliente-row">
                <td></td>
                <td class="total-kilos-cliente">{{ calcularTotalKilosCliente(pedidoLorena, 'lorena') }} kg</td>
                <td></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div class="bottom-section">
          <!-- Catarro -->
          <div class="bottom-cliente">
            <h4 v-color-cliente="'catarro'" class="cliente-header rp-cliente catarro-header">Catarro</h4>
            <table class="preview-table">
              <thead>
                <tr>
                  <th>✓</th>
                  <th>Kilos/Taras</th>
                  <th>Medida</th>
                  <th>Tipo</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(item, index) in (pedidoCatarro || [])" :key="'catarro-'+index">
                  <td><input type="checkbox" v-model="item.completado" @change="actualizarCompletado('catarro', index, item.completado)" class="pedido-checkbox" :aria-label="'Preparado · ' + 'Catarro' + ', fila ' + (index + 1)"></td>
                  <td>{{ item.kilos }}<i v-if="item.esTara" class="tara-marca">T</i></td>
                  <td :class="{ 'text-orange': esMedidaMacuil(item.medida) }">
                    <span class="medida-sombreada" :style="estiloMedida(item.medida)">{{ item.medida }}</span>
                    <span v-if="item.etiqueta" class="etiqueta-tag" :style="estiloEtiquetaItem(item)">{{ textoEtiquetaItem(item) }}</span>
                    <span v-if="item.proveedor" class="proveedor-tag" v-color-cliente.proveedor="item.proveedor">{{ item.proveedor }}</span>
                  </td>
                  <td :class="{ 
                    'text-blue': item.tipo === 'C/H20' || item.tipo === '.7 y .3', 
                    'text-blue compact': item.tipo === '1.35 y .15' || item.tipo === '1.5 y .3'
                  }">
                    {{ tipoParaImpresion(item.tipo) }}
                    <span v-if="item.tipo === 'C/H20' && aguaPersonalizada(item)" class="neto-tag">Neto {{ textoAgua(item) }}</span>
                    <span v-if="item.nota" class="nota-tag">{{ item.nota }}</span>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="total-cliente-row">
                  <td></td>
                  <td class="total-kilos-cliente">{{ calcularTotalKilosCliente(pedidoCatarro, 'catarro') }} kg</td>
                  <td></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <!-- Ozuna -->
          <div class="bottom-cliente">
            <h4 v-color-cliente="'ozuna'" class="cliente-header rp-cliente ozuna-header">Ozuna</h4>
            <table class="preview-table">
              <thead>
                <tr>
                  <th>✓</th>
                  <th>Kilos/Taras</th>
                  <th>Medida</th>
                  <th>Tipo</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(item, index) in (pedidoOzuna || [])" :key="'ozuna-'+index">
                  <td><input type="checkbox" v-model="item.completado" @change="actualizarCompletado('ozuna', index, item.completado)" class="pedido-checkbox" :aria-label="'Preparado · ' + 'Ozuna' + ', fila ' + (index + 1)"></td>
                  <td>{{ item.kilos }}<i v-if="item.esTara" class="tara-marca">T</i></td>
                  <td :class="{ 'text-orange': esMedidaMacuil(item.medida) }">
                    <span class="medida-sombreada" :style="estiloMedida(item.medida)">{{ item.medida }}</span>
                    <span v-if="item.etiqueta" class="etiqueta-tag" :style="estiloEtiquetaItem(item)">{{ textoEtiquetaItem(item) }}</span>
                    <span v-if="item.proveedor" class="proveedor-tag" v-color-cliente.proveedor="item.proveedor">{{ item.proveedor }}</span>
                  </td>
                  <td :class="{ 
                    'text-blue': item.tipo === 'C/H20' || item.tipo === '.7 y .3', 
                    'text-blue compact': item.tipo === '1.35 y .15' || item.tipo === '1.5 y .3'
                  }">
                    {{ tipoParaImpresion(item.tipo) }}
                    <span v-if="item.tipo === 'C/H20' && aguaPersonalizada(item)" class="neto-tag">Neto {{ textoAgua(item) }}</span>
                    <span v-if="item.nota" class="nota-tag">{{ item.nota }}</span>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr class="total-cliente-row">
                  <td></td>
                  <td class="total-kilos-cliente">{{ calcularTotalKilosCliente(pedidoOzuna, 'ozuna') }} kg</td>
                  <td></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      <!-- Clientes Temporales -->
      <div v-if="clientesTemporales && Object.keys(clientesTemporales).length > 0" class="preview-page">
        <div v-for="(cliente, id) in clientesTemporales" :key="id" class="cliente-seccion temporal">
          <h3 v-color-cliente="cliente" class="cliente-header rp-cliente temporal-header">{{ cliente.nombre }}</h3>
          <table class="preview-table">
            <thead>
              <tr>
                <th>✓</th>
                <th>Kilos/Taras</th>
                <th>Medida</th>
                <th>Tipo</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in (cliente.pedidos || [])" :key="'temp-'+id+'-'+index">
                <td><input type="checkbox" v-model="item.completado" class="pedido-checkbox" :aria-label="'Preparado · ' + cliente.nombre + ', fila ' + (index + 1)"></td>
                <td>{{ item.kilos }}<i v-if="item.esTara" class="tara-marca">T</i></td>
                <td :class="{ 'text-orange': esMedidaMacuil(item.medida) }">
                  <span class="medida-sombreada" :style="estiloMedida(item.medida)">{{ item.medida }}</span>
                  <span v-if="item.etiqueta" class="etiqueta-tag" :style="estiloEtiquetaItem(item)">{{ textoEtiquetaItem(item) }}</span>
                  <span v-if="item.proveedor" class="proveedor-tag" v-color-cliente.proveedor="item.proveedor">{{ item.proveedor }}</span>
                </td>
                <td :class="{ 
                  'text-blue': item.tipo === 'C/H20', 
                  'text-blue compact': item.tipo === '1.35 y .15' || item.tipo === '1.5 y .3'
                }">
                  {{ tipoParaImpresion(item.tipo) }}
                  <span v-if="item.tipo === 'C/H20' && aguaPersonalizada(item)" class="neto-tag">Neto {{ textoAgua(item) }}</span>
                  <span v-if="item.nota" class="nota-tag">{{ item.nota }}</span>
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr class="total-cliente-row">
                <td></td>
                <td class="total-kilos-cliente">{{ calcularTotalKilosCliente(cliente.pedidos) }} kg</td>
                <td></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- Sección de resumen por medida (solo en vista previa) -->
      <div class="resumen-con-refri" :class="{ 'con-refri': refriAnterior.filas.length }">
      <div class="resumen-medidas">
        <div class="resumen-header-row">
          <h3 class="resumen-header">Resumen por Medida</h3>
          <div class="resumen-header-actions">
            <div class="resumen-tabs" role="tablist" aria-label="Pestañas de resumen">
              <button
                type="button"
                class="resumen-tab-button"
                :class="{ activo: activeResumenTab === 'medida' }"
                @click="activeResumenTab = 'medida'"
              >
                Por Medida
              </button>
              <button
                type="button"
                class="resumen-tab-button"
                :class="{ activo: activeResumenTab === 'sacada-pedido' }"
                @click="activeResumenTab = 'sacada-pedido'"
              >
                Resumen del Día ({{ fecha.split('-').reverse().join('/') }})
              </button>
              <button
                type="button"
                class="resumen-tab-button"
                :class="{ activo: showCalculadoraResumen }"
                @click="showCalculadoraResumen = !showCalculadoraResumen"
              >
                {{ showCalculadoraResumen ? 'Ocultar Calculadora' : 'Calculadora' }}
              </button>
            </div>
            <button
              type="button"
              class="resumen-refrigerados-btn"
              :disabled="acomodandoKilosRefrigerados || resumenSacadaPedido.loading"
              :aria-busy="acomodandoKilosRefrigerados ? 'true' : 'false'"
              @click="acomodarKilosRefrigeradosAutomaticamente"
            >
              <span aria-hidden="true">🧊</span>
              {{ acomodandoKilosRefrigerados ? 'Acomodando…' : 'Acomodar refrigerados' }}
            </button>
            <button
              type="button"
              class="resumen-refrigerados-btn"
              :aria-expanded="mostrarFormularioRefri ? 'true' : 'false'"
              @click="mostrarFormularioRefri = !mostrarFormularioRefri"
            >+ Medida refrigerada</button>
            <button
              type="button"
              class="resumen-medidas-sacar-btn"
              :disabled="cargandoSacadaParaModal"
              :aria-busy="cargandoSacadaParaModal ? 'true' : 'false'"
              @click="abrirModalMedidasSacadaPedido"
            >
              {{ cargandoSacadaParaModal ? 'Cargando…' : 'Medidas a sacar' }}
            </button>
            <button type="button" class="resumen-medidas-sacar-btn" @click="abrirImagenCajas">
              Crear imagen para WhatsApp
            </button>
          </div>
        </div>
        <form
          v-if="mostrarFormularioRefri"
          class="medida-refri-form"
          @submit.prevent="guardarNuevaMedidaRefrigerada"
        >
          <label>
            Medida
            <input v-model="nuevaMedidaRefri" type="text" placeholder="41/50 o 51/60 Selecta" required :disabled="guardandoMedidaRefri">
          </label>
          <label>
            Kilos refrigerados
            <input v-model.number="nuevosKilosRefri" type="number" min="0" step="any" inputmode="decimal" required :disabled="guardandoMedidaRefri">
          </label>
          <button type="submit" class="resumen-refrigerados-btn" :disabled="guardandoMedidaRefri">
            {{ guardandoMedidaRefri ? 'Guardando…' : 'Guardar' }}
          </button>
          <button type="button" class="resumen-refrigerados-btn" :disabled="guardandoMedidaRefri" @click="mostrarFormularioRefri = false">Cancelar</button>
          <p v-if="errorMedidaRefri" class="medida-refri-error" role="alert">{{ errorMedidaRefri }}</p>
        </form>
        <p
          v-if="mensajeAcomodoRefrigerados"
          class="resumen-refrigerados-estado"
          :class="{ error: errorAcomodoRefrigerados }"
          role="status"
        >
          {{ mensajeAcomodoRefrigerados }}
        </p>
        <ResumenCalculadora
          v-if="showCalculadoraResumen"
          class="resumen-calculadora-panel"
        />
        <div v-if="activeResumenTab === 'medida'" class="medidas-grid" aria-label="Resumen por medida">
          <TarjetaMedidaResumen
            v-for="medida in medidasResumen"
            :key="medida.grupo.clave"
            ref="tarjetasResumen"
            :medida="medida"
            :rendimiento="rendimientos[medida.medida]"
            :divisor="divisores[medida.medida]"
            :kilos-refri="obtenerKilosRefrigerados(medida.medida)"
            :faltantes="obtenerKilosFaltantes(medida)"
            :es-granja="esMedidaGranja(medida.medida)"
            @abrir-refri="abrirModalKilosRefrigerados(medida)"
            @renombrar="abrirCambioNombreMedida(medida.grupo)"
            @input-rendimiento="asignarRendimientoMedida(medida, $event)"
            @toggle-divisor="toggleDivisor(medida, $event)"
          />
          <p v-if="!medidasResumen.length" class="medidas-vacio">Sin medidas en este pedido.</p>
          <div class="medidas-total-general" :class="{ 'con-maquila': totalesResumen.tieneMaquila }" aria-label="Totales de pedidos limpios sin Robalo">
            <div v-for="total in totalesResumenVisibles" :key="total.nombre" class="medidas-total-item">
              <span class="medidas-total-label">{{ total.nombre }}</span>
              <strong>
                <span class="medidas-total-valor">{{ total.kilos.toLocaleString('en-US', { maximumFractionDigits: 2 }) }}</span>
                <span class="medidas-total-unidad">kg</span>
              </strong>
            </div>
          </div>
        </div>
        <div v-else class="resumen-dia-panel">
          <p v-if="resumenSacadaPedido.loading" class="resumen-dia-estado">
            Cargando resumen del día...
          </p>
          <p v-else-if="resumenSacadaPedido.error" class="resumen-dia-estado error">
            {{ resumenSacadaPedido.error }}
          </p>
          <template v-else-if="resumenSacadaPedido.disponible">
            <p class="resumen-dia-total">Total Entradas: {{ formatDecimal(resumenSacadaPedido.totalEntradas) }} kg</p>
            <p class="resumen-dia-total">Total Salidas: {{ formatDecimal(resumenSacadaPedido.totalSalidas) }} kg</p>
          
            <h4>Salidas clientes:</h4>
            <table class="resumen-dia-table">
              <thead>
                <tr>
                  <th>Medida</th>
                  <th>Total (kg)</th>
                  <th>Rendimientos</th>
                  <th>Limpios (kg)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!resumenSacadaPedido.salidasClientes.length">
                  <td colspan="4">Sin salidas de clientes registradas para esta fecha.</td>
                </tr>
                <tr v-for="item in resumenSacadaPedido.salidasClientes" :key="item.key">
                  <td>{{ item.medida }} (<span v-color-cliente.proveedor="item.proveedor">{{ item.proveedor }}</span>)</td>
                  <td>{{ formatDecimal(item.total) }}</td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      v-model.number="rendimientosResumen[item.key]"
                      placeholder="1.20"
                      class="resumen-rendimiento-input"
                    >
                  </td>
                  <td>
                    <span v-if="Number(rendimientosResumen[item.key]) > 0">
                      {{ formatDecimal(item.total / Number(rendimientosResumen[item.key])) }}
                    </span>
                    <span v-else>-</span>
                  </td>
                </tr>
              </tbody>
            </table>

            <h4>Salidas maquilas:</h4>
            <table class="resumen-dia-table">
              <thead>
                <tr>
                  <th>Maquila</th>
                  <th>Medida</th>
                  <th>Total (kg)</th>
                  <th>Rendimientos</th>
                  <th>Limpios (kg)</th>
                </tr>
              </thead>
              <tbody>
                <tr v-if="!resumenSacadaPedido.salidasMaquilas.length">
                  <td colspan="5">Sin salidas de maquila registradas para esta fecha.</td>
                </tr>
                <tr v-for="fila in resumenSacadaPedido.salidasMaquilas" :key="fila.key">
                  <td><span v-color-cliente.proveedor="fila.maquila">{{ fila.maquila }}</span></td>
                  <td>{{ fila.medida }}</td>
                  <td>{{ formatDecimal(fila.total) }}</td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      v-model.number="rendimientosResumenMaquilas[fila.key]"
                      placeholder="1.20"
                      class="resumen-rendimiento-input"
                    >
                  </td>
                  <td>
                    <span v-if="Number(rendimientosResumenMaquilas[fila.key]) > 0">
                      {{ formatDecimal(fila.total / Number(rendimientosResumenMaquilas[fila.key])) }}
                    </span>
                    <span v-else>-</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </template>
          <p v-else class="resumen-dia-estado">
            No hay sacadas registradas para la fecha del pedido.
          </p>
        </div>
      </div>
      <aside v-if="refriAnterior.filas.length" class="refri-anterior" aria-labelledby="refri-anterior-titulo">
        <header class="refri-anterior-header">
          <span class="refri-anterior-icono" aria-hidden="true">🧊</span>
          <div>
            <h3 id="refri-anterior-titulo">Refri del embarque anterior</h3>
            <p>{{ refriAnterior.fecha.split('-').reverse().join('/') }}</p>
          </div>
        </header>
        <p class="refri-anterior-descripcion">Lo que quedó refrigerado en ese embarque.</p>
        <ul class="refri-anterior-lista">
          <li v-for="fila in refriAnterior.filas" :key="fila.id">
            <div class="refri-anterior-producto">
              <strong>{{ fila.medida }}</strong>
              <small v-if="fila.etiqueta || fila.proveedor">{{ [fila.etiqueta, fila.proveedor].filter(Boolean).join(' · ') }}</small>
              <small v-if="fila.tipo">{{ fila.tipo }}<template v-if="fila.agua !== null"> · Neto {{ fila.agua }}</template></small>
            </div>
            <span class="refri-anterior-kilos">{{ formatDecimal(fila.kilos) }} <small>kg</small></span>
          </li>
        </ul>
        <footer class="refri-anterior-total">
          <span>Total refrigerado</span>
          <strong>{{ formatDecimal(refriAnterior.filas.reduce((total, fila) => total + fila.kilos, 0)) }} kg</strong>
        </footer>
        <p class="refri-anterior-nota">Solo consulta · Kilos netos registrados</p>
      </aside>
      </div>
      <p v-if="refriAnterior.error" class="refri-anterior-error" role="status">{{ refriAnterior.error }}</p>
    </div>

    <dialog
      v-if="edicionMedida"
      ref="dialogoNombre"
      class="dialogo-nombre-medida"
      aria-labelledby="titulo-nombre-medida"
      aria-describedby="alcance-nombre-medida"
      @cancel.prevent="cerrarCambioNombreMedida"
      @click.self="cerrarCambioNombreMedida"
      @contextmenu.self.prevent
    >
      <form v-if="unionMedidas" key="juntar" @submit.prevent="guardarNombreMedida">
        <h3 id="titulo-nombre-medida" ref="tituloUnion" tabindex="-1">¿Juntar las medidas?</h3>
        <p id="alcance-nombre-medida">
          Los kilos de <strong>{{ unionMedidas.origen.medida }}</strong> se sumarán a
          <strong>{{ unionMedidas.nombre }}</strong>. Quedará una sola tarjeta en este pedido.
        </p>
        <dl class="sumas-medidas">
          <div v-for="suma in sumasMedidas" :key="suma.etiqueta">
            <dt>{{ suma.etiqueta }}</dt>
            <dd>{{ suma.origen }} + {{ suma.destino }} = <strong>{{ suma.total }} kg</strong></dd>
          </div>
        </dl>
        <small v-if="unionMedidas.rendimiento || unionMedidas.divisor">
          <template v-if="unionMedidas.rendimiento">Rendimiento de {{ unionMedidas.rendimiento }}</template>
          <template v-if="unionMedidas.rendimiento && unionMedidas.divisor"> · </template>
          <template v-if="unionMedidas.divisor">Máster de {{ unionMedidas.divisor }} kg</template>
        </small>
        <p v-if="edicionMedida.error" role="alert">{{ edicionMedida.error }}</p>
        <footer>
          <button type="button" class="rp-boton" :disabled="edicionMedida.guardando" @click="volverAlNombreMedida">Volver</button>
          <button type="submit" class="rp-boton rp-principal" :disabled="!puedeGuardarNombreMedida">
            {{ edicionMedida.preparando || edicionMedida.guardando ? 'Juntando…' : 'Juntar medidas' }}
          </button>
        </footer>
      </form>
      <form v-else key="renombrar" @submit.prevent="guardarNombreMedida">
        <h3 id="titulo-nombre-medida">Cambiar nombre de la medida</h3>
        <p id="alcance-nombre-medida">
          <template v-if="edicionMedida.grupo.soloRefri">Se conservarán los {{ formatDecimal(obtenerKilosRefrigerados(edicionMedida.grupo.medida)) }} kg refrigerados de este pedido.</template>
          <template v-else-if="edicionMedida.grupo.filas.length === 1">El cambio se aplicará solo a esta fila del pedido.</template>
          <template v-else>El cambio se aplicará a las {{ edicionMedida.grupo.filas.length }} filas de esta medida en el pedido.</template>
        </p>
        <label for="nuevo-nombre-medida">Nuevo nombre</label>
        <input
          id="nuevo-nombre-medida"
          ref="nuevoNombreMedida"
          v-model="edicionMedida.nombre"
          type="text"
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck="false"
          enterkeyhint="done"
          required
          autofocus
          :disabled="edicionMedida.preparando || edicionMedida.guardando"
          @input="edicionMedida.error = ''"
        >
        <small v-if="edicionMedida.grupo.sufijo">Se conserva «{{ edicionMedida.grupo.sufijo.trim() }}» al final del nombre.</small>
        <p v-if="edicionMedida.error" role="alert">{{ edicionMedida.error }}</p>
        <footer>
          <button type="button" class="rp-boton" :disabled="edicionMedida.guardando" @click="cerrarCambioNombreMedida">Cancelar</button>
          <button type="submit" class="rp-boton rp-principal" :disabled="!puedeGuardarNombreMedida">
            {{ edicionMedida.preparando || edicionMedida.guardando ? 'Guardando…' : 'Guardar' }}
          </button>
        </footer>
      </form>
    </dialog>

    <ImagenCajasModal
      v-if="mostrarImagenCajas"
      :iniciales="filasImagenCajas"
      :pendientes="pendientesImagenCajas"
      :fecha="fecha"
      @close="mostrarImagenCajas = false"
    />

    <!-- Modal de Kilos Refrigerados -->
    <KilosRefrigeradosModal
      :mostrar="modalKilosVisible"
      :medida="medidaSeleccionada"
      :total-kilos="totalKilosSeleccionados"
      :kilos-refrigerados-iniciales="obtenerKilosRefrigerados(medidaSeleccionada)"
      :desglose="obtenerDesgloseRefrigerados(medidaSeleccionada)"
      :origen="origenSeleccionado"
      :cargando="cargandoOrigen || cargandoCapturas"
      :error-origen="errorOrigen || errorCapturas"
      @cerrar="cerrarModalKilosRefrigerados"
      @guardar="guardarKilosRefrigerados"
    />

    <ListaMedidasPedidoModal
      :is-open="isListaMedidasModalOpen"
      :is-saving="isSavingListaMedidas"
      :sacada="selectedSacadaForMeasures"
      :medidas="medidasCatalogo"
      @close="closeListaMedidasModal"
      @save="saveListaMedidas"
      @medida-created="cargarMedidasCatalogo"
      @medida-deleted="cargarMedidasCatalogo"
    />
  </div>
</template>

<script>
import { crearPreviewPedidoLimpio } from '@/utils/pdf/pedidoLimpio'
import { renderizarPaginasPdf } from '@/utils/pdf/previewPdf'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { FileOpener } from '@capacitor-community/file-opener'
import moment from 'moment'
import KilosRefrigeradosModal from '@/components/Existencias/KilosRefrigeradosModal.vue'
import ListaMedidasPedidoModal from '@/components/Medidas/ListaMedidasPedidoModal.vue'
import ResumenCalculadora from '@/components/Existencias/ResumenCalculadora.vue'
import ImagenCajasModal from '@/components/Clientes/ImagenCajasModal.vue'
import TarjetaMedidaResumen from './components/TarjetaMedidaResumen.vue'
import { colorParaEtiqueta } from '@/utils/coloresEtiquetas'
import { fondoMedidaPorNombre } from '@/utils/coloresMedidas'
import { resumirTotalesPedidoLimpio } from '@/utils/resumenTotalesPedidoLimpio'
import { pedidoDeVista, agruparMedidasPedidoLimpio, kilosGrupoMedida, cambiosNombreMedida, ErrorNombreMedida } from '@/utils/medidasPedidoLimpio'
import { formatearAgua, aguaEsPersonalizada } from '@/utils/factorAgua'
import { embarquesAnteriores } from '../../../functions/lib/embarquesAnteriores'
import { normalizarFechaValor } from '@/utils/dateUtils'
import {
  desglosarKilosRefriPorMedida,
  desglosarRefrigerados,
  fuenteRefrigerados,
  ultimasCapturasRefrigerados,
  desglosarRefriEmbarques,
  sumarLimpiosResumenDiaPorMedida,
  combinarKilosRefrigerados,
  normalizarClaveMedida
} from '@/utils/kilosRefrigerados'
import { calcularTotalesClientePedidoLimpio } from '@/utils/calculosPedidoLimpio'
import { colorCliente, tintaCliente } from '@/constants/coloresClientes'
import { db } from '@/firebase'
import { useUIStore } from '@/stores/ui'
import { doc, getDoc, updateDoc, collection, getDocs, query, where, runTransaction } from 'firebase/firestore'
import { formatearUnDecimal } from '@/utils/formatters';

const PDF_PREVIEW_MODAL_ID = 'pedido-limpio-pdf-preview'

function crearResumenSacada(fecha = null) {
  return {
    fecha,
    loading: Boolean(fecha),
    disponible: false,
    totalEntradas: 0,
    totalSalidas: 0,
    salidasClientes: [],
    salidasMaquilas: [],
    error: ''
  }
}

export default {
  name: 'PedidoLimpioImpresion',
  components: {
    KilosRefrigeradosModal,
    ListaMedidasPedidoModal,
    ResumenCalculadora,
    ImagenCajasModal,
    TarjetaMedidaResumen
  },
  props: {
    fecha: {
      type: String,
      required: true
    },
    id: {
      type: String,
      default: ''
    },
    pedidoOtilio: {
      type: Array,
      required: true
    },
    pedidoCatarro: {
      type: Array,
      required: true
    },
    pedidoJoselito: {
      type: Array,
      required: true
    },
    pedidoLorena: {
      type: Array,
      required: true
    },
    pedidoOzuna: {
      type: Array,
      required: true
    },
    clientesTemporales: {
      type: Object,
      default: () => ({})
    },
    etiquetasPedido: {
      type: Array,
      default: () => []
    },
    etiquetasColoresPedido: {
      type: Object,
      default: () => ({})
    },
    rendimientosGuardados: {
      type: Object,
      default: () => ({})
    },
    divisoresGuardados: {
      type: Object,
      default: () => ({})
    },
    completadosGuardados: {
      type: Object,
      default: () => ({})
    },
    kilosRefrigeradosGuardados: {
      type: Object,
      default: () => ({})
    },
    // { medida: [{ concepto, kilos }] }, lo escribe el asistente
    kilosRefrigeradosDesglose: {
      type: Object,
      default: () => ({})
    }
  },
  data() {
    return {
      refriAnterior: { fecha: null, filas: [], error: '' },
      refriAnteriorSolicitud: 0,
      // Marcador del refri anterior ya sumado a los refrigerados del pedido
      // ({ fecha, kilosPorMedida }). Evita sumarlo dos veces al recargar.
      refriAnteriorAplicado: null,
      desgloseRefrigerados: {},
      conceptosAsistente: null,
      capturasRefrigerados: null,
      cargandoOrigen: false,
      cargandoCapturas: false,
      errorOrigen: '',
      errorCapturas: '',
      rendimientos: this.rendimientosGuardados || {},
      divisores: this.divisoresGuardados || {},
      mostrarImagenCajas: false,
      filasImagenCajas: [],
      pendientesImagenCajas: [],
      contentScale: 1,
      resaltarMedidas: false,
      mostrarPreviewPdf: false,
      generandoPreviewPdf: false,
      pdfPreviewPageImages: [],
      pdfPreviewPageCount: 1,
      bodyOverflowAntesPreview: '',
      completados: this.completadosGuardados || {},
      kilosRefrigerados: this.kilosRefrigeradosGuardados || {},
      edicionMedida: null,
      mostrarFormularioRefri: false,
      nuevaMedidaRefri: '',
      nuevosKilosRefri: '',
      guardandoMedidaRefri: false,
      errorMedidaRefri: '',
      modalKilosVisible: false,
      medidaSeleccionada: '',
      totalKilosSeleccionados: 0,
      showCalculadoraResumen: false,
      editando: false,
      pedidoId: null,
      activeResumenTab: 'medida',
      resumenSacadaPedido: crearResumenSacada(),
      rendimientosResumen: {},
      rendimientosResumenMaquilas: {},
      isListaMedidasModalOpen: false,
      selectedSacadaForMeasures: null,
      isSavingListaMedidas: false,
      medidasCatalogo: [],
      cargandoSacadaParaModal: false,
      acomodandoKilosRefrigerados: false,
      mensajeAcomodoRefrigerados: '',
      errorAcomodoRefrigerados: false
    }
  },
  computed: {
    origenSeleccionado() {
      return this.modalKilosVisible ? this.obtenerOrigenRefrigerados(this.medidaSeleccionada) : {}
    },
    esAppNativa() {
      return Capacitor.isNativePlatform();
    },
    // Guardar en Documentos solo existe con la APK 0.3.21+ (plugin Filesystem).
    // Con la APK anterior el botón comparte el archivo, como hasta ahora.
    puedeGuardarEnTelefono() {
      return this.esAppNativa && Capacitor.isPluginAvailable('Filesystem');
    },
    // Abrir el PDF en el visor del teléfono solo existe con la APK 0.3.22+
    // (plugin FileOpener).
    puedeAbrirPdf() {
      return this.esAppNativa && Capacitor.isPluginAvailable('FileOpener');
    },
    medidasResumen() {
      return this.calcularTotalesPorMedida(true)
    },
    unionMedidas() {
      return this.edicionMedida?.union
    },
    sumasMedidas() {
      const union = this.unionMedidas
      if (!union) return []
      const kg = n => n.toLocaleString('es-MX', { maximumFractionDigits: 6 })
      const suma = (campo, etiqueta) => ({
        etiqueta, origen: kg(union.origen[campo]), destino: kg(union.destino[campo]), total: kg(union[campo])
      })
      const sumas = []
      if (union.origen.filas || union.destino.filas) sumas.push(suma('pedido', 'Pedido'))
      if (union.refrigerados) sumas.push(suma('refrigerados', 'Refrigerados'))
      return sumas
    },
    puedeGuardarNombreMedida() {
      const edicion = this.edicionMedida
      if (!edicion || edicion.preparando || edicion.guardando) return false
      const nombre = edicion.nombre.trim()
      return !!normalizarClaveMedida(nombre) && nombre !== edicion.grupo.base
    },
    totalesResumen() {
      return resumirTotalesPedidoLimpio(pedidoDeVista(this))
    },
    totalesResumenVisibles() {
      const totales = [{ nombre: 'Venta', kilos: this.totalesResumen.venta }]
      if (this.totalesResumen.tieneMaquila) {
        totales.push({ nombre: 'Maquila', kilos: this.totalesResumen.maquila })
      }
      totales.push({ nombre: 'Total', kilos: this.totalesResumen.total })
      return totales
    }
  },
  created() {
    // Inicializar los estados de completado si no existen
    if (!this.completados.otilio) this.completados.otilio = {};
    if (!this.completados.catarro) this.completados.catarro = {};
    if (!this.completados.joselito) this.completados.joselito = {};
    if (!this.completados.lorena) this.completados.lorena = {};
    if (!this.completados.ozuna) this.completados.ozuna = {};
    
    // Inicializar los estados desde las props
    this.rendimientos = { ...this.rendimientosGuardados };
    this.divisores = { ...this.divisoresGuardados };
    this.completados = { ...this.completadosGuardados };
    this.kilosRefrigerados = { ...this.kilosRefrigeradosGuardados };
    if (!this.completados.otilio) this.$set(this.completados, 'otilio', {});
    if (!this.completados.catarro) this.$set(this.completados, 'catarro', {});
    if (!this.completados.joselito) this.$set(this.completados, 'joselito', {});
    if (!this.completados.lorena) this.$set(this.completados, 'lorena', {});
    if (!this.completados.ozuna) this.$set(this.completados, 'ozuna', {});
    
    // Si tenemos ID, activar modo edición para permitir guardado automático
    if (this.id) {
      this.editando = true;
      this.pedidoId = this.id;
    }
    
    // Aplicar estados guardados a los pedidos
    this.aplicarEstadosCompletado();
    this.cargarResumenSacadaPedido();
    this._cargaMedidasCatalogo = this.cargarMedidasCatalogo();
    this._cargaOrigen = this.cargarOrigenRefrigerados();
    this._cargaRefriAnterior = this.cargarRefriAnterior();
  },
  methods: {
    async cargarOrigenRefrigerados() {
      if (!this.pedidoId) return
      this.cargandoOrigen = true
      try {
        const snap = await getDoc(doc(db, 'pedidos', this.pedidoId))
        const pedido = snap.exists() ? snap.data() : {}
        this.refriAnteriorAplicado = pedido.refriAnteriorAplicado || null
        this.desgloseRefrigerados = pedido.desgloseRefrigerados || {}
        this.conceptosAsistente = pedido.kilosRefrigeradosDesglose || {}
      } catch (error) {
        this.errorOrigen = 'No se pudo consultar el origen guardado en el pedido.'
      } finally {
        this.cargandoOrigen = false
      }
    },
    async cargarCapturasRefrigerados() {
      if (!this.pedidoId || this.capturasRefrigerados || this.cargandoCapturas) return
      this.cargandoCapturas = true
      this.errorCapturas = ''
      try {
        const snap = await getDocs(query(
          collection(db, 'asistenteLog'),
          where('operation', '==', 'pedidos_limpio_refrigerados'),
          where('pedidoId', '==', this.pedidoId)
        ))
        this.capturasRefrigerados = ultimasCapturasRefrigerados(snap.docs.map(d => d.data()))
      } catch (error) {
        this.errorCapturas = 'No se pudo consultar el historial del asistente.'
      } finally {
        this.cargandoCapturas = false
      }
    },
    async cargarRefriAnterior() {
      const solicitud = ++this.refriAnteriorSolicitud
      this.refriAnterior = { fecha: null, filas: [], error: '', cargando: true }
      try {
        const anterior = await this.obtenerEmbarquesAnteriores()
        if (solicitud !== this.refriAnteriorSolicitud) return
        this.refriAnterior = { fecha: anterior.fecha, filas: desglosarRefriEmbarques(anterior.embarques), error: '' }
        // Si hay refri del embarque anterior, sumarlo a los refrigerados del
        // pedido (no solo mostrarlo aparte). Es idempotente: el marcador
        // refriAnteriorAplicado evita sumarlo dos veces.
        await this.aplicarRefriAnteriorAutomaticamente()
      } catch (error) {
        if (solicitud !== this.refriAnteriorSolicitud) return
        this.refriAnterior = { fecha: null, filas: [], error: 'No se pudo consultar el Refri del embarque anterior.' }
      }
    },
    // Suma el refri del embarque anterior a los kilosRefrigerados del pedido,
    // por medida, y lo guarda. No depende de las medidas del pedido (usa las
    // filas del refri tal como vienen del embarque), así funciona aunque el
    // pedido no tenga líneas. Solo corre en un pedido existente y una sola vez
    // por cada embarque anterior (marcador refriAnteriorAplicado en el doc).
    async aplicarRefriAnteriorAutomaticamente() {
      if (!this.editando || !this.pedidoId) return
      await this._cargaOrigen
      if (this.errorOrigen || this.refriAnterior.cargando || this.refriAnterior.error) return
      const anterior = this.refriAnteriorAplicado
      if (anterior && anterior.fecha === this.refriAnterior.fecha) return
      if (!anterior && !this.refriAnterior.filas?.length) return
      const kilosPorMedida = {}
      const filasPorMedida = {}
      this.refriAnterior.filas.forEach((fila) => {
        const nombre = (fila.medida || 'Sin medida').toString().trim()
        const medida = this.resolverClaveRefrigerados(nombre) || nombre
        const kilos = Number(fila.kilos) || 0
        if (!(kilos > 0)) return
        kilosPorMedida[medida] = Math.round(((kilosPorMedida[medida] || 0) + kilos) * 10) / 10
        if (!filasPorMedida[medida]) filasPorMedida[medida] = []
        filasPorMedida[medida].push(fila)
      })
      const nuevosKilos = { ...this.kilosRefrigerados }
      const desglose = { ...this.desgloseRefrigerados }
      // Si apareció un embarque intermedio, sustituir solo el Refri que
      // sigue documentado en el total. Conservar las capturas independientes.
      if (anterior) {
        for (const [clave, detalle] of Object.entries(desglose)) {
          if (detalle?.refri?.fecha !== anterior.fecha || detalle.total !== nuevosKilos[clave]) continue
          const base = Number((detalle.total - detalle.refri.kilos - (detalle.redondeo || 0)).toFixed(6))
          if (base > 0) {
            nuevosKilos[clave] = base
            desglose[clave] = { ...detalle, total: base }
            delete desglose[clave].refri
            delete desglose[clave].redondeo
          } else {
            delete nuevosKilos[clave]
            delete desglose[clave]
          }
        }
      }
      Object.entries(kilosPorMedida).forEach(([clave, kilos]) => {
        const base = Number(nuevosKilos[clave]) || 0
        const total = Math.round((base + kilos) * 10) / 10
        nuevosKilos[clave] = total
        const guardado = desglose[clave]
        const previo = guardado?.total === base && !guardado.refri ? guardado : { sinDetalle: base }
        desglose[clave] = {
          ...previo,
          total,
          refri: { fecha: this.refriAnterior.fecha, kilos, filas: filasPorMedida[clave] },
          redondeo: Number((total - base - kilos).toFixed(6))
        }
      })
      this.kilosRefrigerados = nuevosKilos
      this.desgloseRefrigerados = desglose
      const marcador = Object.keys(kilosPorMedida).length ? { fecha: this.refriAnterior.fecha, kilosPorMedida } : null
      this.refriAnteriorAplicado = marcador
      try {
        await this.persistirKilosRefrigerados({ refriAnteriorAplicado: marcador })
      } catch (error) {
        console.error('Error al aplicar el refri anterior a los refrigerados:', error)
        return
      }
    },
    abrirImagenCajas() {
      this.pendientesImagenCajas = []
      this.filasImagenCajas = this.calcularTotalesPorMedida().filter(medida => !medida.soloRefri).reduce((filas, medida) => {
        const rendimiento = Number(this.rendimientos[medida.medida])
        if (!Number.isFinite(rendimiento) || rendimiento <= 0) {
          this.pendientesImagenCajas.push(medida.medida)
          return filas
        }
        const master = this.esMedidaGranja(medida.medida) ? Number(this.divisores[medida.medida]) : 0
        const kilos = Math.max(0, this.obtenerKilosFaltantes(medida)) * rendimiento
        filas.push({ medida: medida.medida, cantidad: Math.round(master > 0 ? kilos / master : kilos), unidad: master > 0 ? 'cajas' : 'kg', master: master || 20 })
        return filas
      }, [])
      this.mostrarImagenCajas = true
    },
    mapSacadaFromDoc(docSnapshot) {
      const data = docSnapshot.data() || {};
      let fecha;
      if (data.fecha instanceof Date) {
        fecha = moment(data.fecha).toDate();
      } else if (data.fecha && typeof data.fecha.toDate === 'function') {
        fecha = moment(data.fecha.toDate()).toDate();
      } else {
        fecha = moment(data.fecha).toDate();
      }
      fecha = moment(fecha).toDate();
      return {
        id: docSnapshot.id,
        ...data,
        fecha,
        fechaTexto: moment(fecha).format('DD [de] MMMM [de] YYYY'),
        totalEntradas: data.totalEntradas || 0,
        totalSalidas: data.totalSalidas || 0,
        listaMedidasPedido: Array.isArray(data.listaMedidasPedido) ? data.listaMedidasPedido : []
      };
    },
    async cargarMedidasCatalogo() {
      try {
        const querySnapshot = await getDocs(collection(db, 'medidas'));
        this.medidasCatalogo = querySnapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        return true;
      } catch (e) {
        console.error('Error al cargar medidas:', e);
        return false;
      }
    },
    async prepararColoresPDF() {
      if (!this.resaltarMedidas) return;
      // Esperar el catálogo evita imprimir colores por defecto mientras llegan los guardados.
      const cargadas = await this._cargaMedidasCatalogo;
      if (!cargadas) {
        this._cargaMedidasCatalogo = this.cargarMedidasCatalogo();
        if (!await this._cargaMedidasCatalogo) throw new Error('No se pudieron cargar los colores de las medidas');
      }
    },
    async abrirModalMedidasSacadaPedido() {
      this.cargandoSacadaParaModal = true;
      try {
        const inicio = new Date(`${this.fecha}T00:00:00`);
        const fin = new Date(`${this.fecha}T23:59:59.999`);
        const q = query(
          collection(db, 'sacadas'),
          where('fecha', '>=', inicio),
          where('fecha', '<=', fin)
        );
        const snap = await getDocs(q);
        if (snap.empty) {
          alert(
            'No hay registro de sacada para la fecha de este pedido. Usa «Ir a Sacada del día» para crearla.'
          );
          return;
        }
        this.selectedSacadaForMeasures = this.mapSacadaFromDoc(snap.docs[0]);
        this.isListaMedidasModalOpen = true;
      } catch (err) {
        console.error('Error al abrir medidas a sacar:', err);
        alert('No se pudo cargar la sacada del día.');
      } finally {
        this.cargandoSacadaParaModal = false;
      }
    },
    closeListaMedidasModal() {
      this.isListaMedidasModalOpen = false;
      this.selectedSacadaForMeasures = null;
    },
    async saveListaMedidas(lista, options = {}) {
      if (!this.selectedSacadaForMeasures?.id) {
        return false;
      }
      const { closeOnSuccess = true, showSuccessAlert = true } = options;
      this.isSavingListaMedidas = true;
      try {
        await updateDoc(doc(db, 'sacadas', this.selectedSacadaForMeasures.id), {
          listaMedidasPedido: lista
        });
        this.selectedSacadaForMeasures = {
          ...this.selectedSacadaForMeasures,
          listaMedidasPedido: lista
        };
        if (showSuccessAlert) {
          alert('Lista de medidas guardada con éxito');
        }
        if (closeOnSuccess) {
          this.closeListaMedidasModal();
        }
        return true;
      } catch (error) {
        console.error('Error al guardar lista de medidas:', error);
        alert('No se pudo guardar la lista de medidas');
        return false;
      } finally {
        this.isSavingListaMedidas = false;
      }
    },
    formatDecimal: formatearUnDecimal,
    async cargarResumenSacadaPedido() {
      const fecha = normalizarFechaValor(this.fecha);
      const resumen = crearResumenSacada(fecha);
      this.resumenSacadaPedido = resumen;
      if (!fecha) return;

      try {
        const inicio = new Date(`${fecha}T00:00:00`);
        const fin = new Date(`${fecha}T23:59:59.999`);

        const q = query(
          collection(db, 'sacadas'),
          where('fecha', '>=', inicio),
          where('fecha', '<=', fin)
        );

        const snap = await getDocs(q);

        if (this.resumenSacadaPedido !== resumen) return;
        if (snap.empty) {
          resumen.loading = false;
          return;
        }

        let totalEntradas = 0;
        let totalSalidas = 0;
        const clientesMap = new Map();
        const maquilasMap = new Map();

        snap.docs.forEach((docSnapshot) => {
          const data = docSnapshot.data() || {};
          const entradas = Array.isArray(data.entradas) ? data.entradas : [];
          const salidas = Array.isArray(data.salidas) ? data.salidas : [];

          totalEntradas += Number(data.totalEntradas || entradas.reduce((acc, item) => acc + Number(item.kilos || 0), 0));
          totalSalidas += Number(data.totalSalidas || salidas.reduce((acc, item) => acc + Number(item.kilos || 0), 0));

          salidas
            .filter((item) => item && item.tipo === 'proveedor')
            .forEach((item) => {
              const medida = item.medida || 'Sin medida';
              const proveedor = item.proveedor || 'Sin proveedor';
              const key = `${medida}-${proveedor}`;

              if (!clientesMap.has(key)) {
                clientesMap.set(key, { key, medida, proveedor, total: 0 });
              }
              clientesMap.get(key).total += Number(item.kilos || 0);
            });

          salidas
            .filter((item) => item && item.tipo === 'maquila')
            .forEach((item) => {
              const maquila = item.proveedor || 'Sin maquila';
              const medida = item.medida || 'Sin medida';
              const key = `${maquila}-${medida}`;

              if (!maquilasMap.has(key)) {
                maquilasMap.set(key, { key, maquila, medida, total: 0 });
              }
              maquilasMap.get(key).total += Number(item.kilos || 0);
            });
        });

        this.resumenSacadaPedido = {
          ...resumen,
          loading: false,
          disponible: true,
          totalEntradas,
          totalSalidas,
          salidasClientes: Array.from(clientesMap.values()).sort((a, b) => a.medida.localeCompare(b.medida)),
          salidasMaquilas: Array.from(maquilasMap.values()).sort((a, b) => a.maquila.localeCompare(b.maquila))
        };
      } catch (error) {
        resumen.loading = false;
        resumen.error = 'No se pudo cargar el resumen de sacadas para la fecha del pedido.';
      }
    },
    async obtenerEmbarquesAnteriores() {
      const fechaPedido = normalizarFechaValor(this.fecha)
      if (!fechaPedido) return { fecha: null, embarques: [] }

      const snapshot = await getDocs(collection(db, 'embarques'))
      return embarquesAnteriores(snapshot.docs, fechaPedido, normalizarFechaValor)
    },
    async acomodarKilosRefrigeradosAutomaticamente() {
      const medidasPedido = this.calcularTotalesPorMedida().filter(medida => !medida.soloRefri)
      if (!medidasPedido.length) {
        this.errorAcomodoRefrigerados = true
        this.mensajeAcomodoRefrigerados = 'No hay medidas en el pedido para acomodar.'
        return
      }

      this.acomodandoKilosRefrigerados = true
      this.errorAcomodoRefrigerados = false
      this.mensajeAcomodoRefrigerados = ''

      try {
        // El acomodo automático usa 1.2 cuando una salida del Resumen del Día
        // todavía no tiene rendimiento. Los valores capturados por el usuario
        // se respetan y no se reemplazan.
        (this.resumenSacadaPedido.salidasClientes || []).forEach((fila) => {
          if (!(Number(this.rendimientosResumen[fila.key]) > 0)) {
            this.$set(this.rendimientosResumen, fila.key, 1.2)
          }
        })
        ;(this.resumenSacadaPedido.salidasMaquilas || []).forEach((fila) => {
          if (!(Number(this.rendimientosResumenMaquilas[fila.key]) > 0)) {
            this.$set(this.rendimientosResumenMaquilas, fila.key, 1.2)
          }
        })
        const resumenDia = sumarLimpiosResumenDiaPorMedida({
          salidasClientes: this.resumenSacadaPedido.salidasClientes,
          salidasMaquilas: this.resumenSacadaPedido.salidasMaquilas,
          rendimientosClientes: this.rendimientosResumen,
          rendimientosMaquilas: this.rendimientosResumenMaquilas,
          medidasPedido
        })
        const embarqueAnterior = await this.obtenerEmbarquesAnteriores()
        this.refriAnterior = { fecha: embarqueAnterior.fecha, filas: desglosarRefriEmbarques(embarqueAnterior.embarques), error: '' }
        const desgloseAnterior = desglosarKilosRefriPorMedida(
          embarqueAnterior.embarques,
          medidasPedido
        )
        const kilosRefriAnteriores = desgloseAnterior.kilosPorMedida
        const nuevosKilos = combinarKilosRefrigerados(
          medidasPedido,
          resumenDia.kilosPorMedida,
          kilosRefriAnteriores
        )
        const totalResumen = Object.values(resumenDia.kilosPorMedida)
          .reduce((suma, kilos) => suma + Number(kilos || 0), 0)
        const totalAnterior = Object.values(kilosRefriAnteriores)
          .reduce((suma, kilos) => suma + Number(kilos || 0), 0)

        if (!Object.keys(nuevosKilos).length) {
          const detalleRendimientos = resumenDia.filasSinRendimiento
            ? ` Faltan rendimientos en ${resumenDia.filasSinRendimiento} fila(s) del Resumen del Día.`
            : ''
          this.errorAcomodoRefrigerados = true
          this.mensajeAcomodoRefrigerados = `No se encontraron kilos refrigerados para las medidas de este pedido.${detalleRendimientos}`
          return
        }

        // Conservar las fuentes tal como se usaron, aunque luego cambien
        // el resumen del día, los rendimientos o los productos del embarque.
        await this._cargaOrigen
        const desglose = {}
        Object.entries(nuevosKilos).forEach(([medida, total]) => {
          desglose[medida] = {
            total,
            resumen: fuenteRefrigerados(resumenDia, medida, this.resumenSacadaPedido.fecha),
            refri: fuenteRefrigerados(desgloseAnterior, medida, embarqueAnterior.fecha)
          }
        })
        // Conservar las medidas manuales que todavía no pertenecen a un pedido.
        const clavesPedido = new Set(medidasPedido.map(item => normalizarClaveMedida(item.medida)))
        Object.entries(this.kilosRefrigerados).forEach(([clave, kilos]) => {
          if (Number(kilos) > 0 && !clavesPedido.has(normalizarClaveMedida(clave))) {
            nuevosKilos[clave] = kilos
            if (this.desgloseRefrigerados[clave]) desglose[clave] = this.desgloseRefrigerados[clave]
          }
        })
        this.kilosRefrigerados = { ...nuevosKilos }
        this.desgloseRefrigerados = desglose
        // El acomodo ya incluye el refri anterior: registrar el marcador para
        // que el auto-aplicado no lo vuelva a sumar al recargar.
        const marcadorRefri = embarqueAnterior.fecha
          ? { fecha: embarqueAnterior.fecha, kilosPorMedida: kilosRefriAnteriores }
          : null
        this.refriAnteriorAplicado = marcadorRefri
        await this.persistirKilosRefrigerados({
          refriAnteriorAplicado: marcadorRefri,
          ...this.quitarConceptosAsistente(clavesPedido)
        })

        const fechaAnteriorTexto = embarqueAnterior.fecha
          ? embarqueAnterior.fecha.split('-').reverse().join('/')
          : 'sin embarque anterior'
        const avisoRendimientos = resumenDia.filasSinRendimiento
          ? ` ${resumenDia.filasSinRendimiento} fila(s) sin rendimiento no se incluyeron.`
          : ''
        this.mensajeAcomodoRefrigerados = `Refrigerados acomodados: ${this.formatDecimal(totalResumen)} kg del Resumen del Día + ${this.formatDecimal(totalAnterior)} kg de Refri del embarque anterior (${fechaAnteriorTexto}).${avisoRendimientos}`
      } catch (error) {
        console.error('Error al acomodar kilos refrigerados:', error)
        this.errorAcomodoRefrigerados = true
        this.mensajeAcomodoRefrigerados = 'No se pudieron acomodar los kilos refrigerados. Intenta nuevamente.'
      } finally {
        this.acomodandoKilosRefrigerados = false
      }
    },
    itemTieneDatos(item) {
      if (!item) return false;
      const kilos = Number(item.kilos);
      const tieneKilos = item.kilos !== null && item.kilos !== '' && !Number.isNaN(kilos) && kilos !== 0;
      return tieneKilos;
    },
    obtenerItemsConDatos(items) {
      if (!Array.isArray(items)) return [];
      return items.filter(item => this.itemTieneDatos(item));
    },
    obtenerItemsParaPDF(items) {
      return this.obtenerItemsConDatos(items).filter(item => !this.esMedidaMacuil(item?.medida));
    },
    clienteTieneDatos(items) {
      return this.obtenerItemsConDatos(items).length > 0;
    },
    clienteTieneDatosParaPDF(items) {
      return this.obtenerItemsParaPDF(items).length > 0;
    },
    obtenerClientesTemporalesConDatosParaPDF() {
      if (!this.clientesTemporales || typeof this.clientesTemporales !== 'object') return [];
      return Object.entries(this.clientesTemporales)
        .filter(([_, cliente]) => this.clienteTieneDatosParaPDF(cliente?.pedidos))
        .map(([id, cliente]) => ({ id, ...cliente }));
    },
    obtenerClientesTemporalesConDatos() {
      if (!this.clientesTemporales || typeof this.clientesTemporales !== 'object') return [];
      return Object.entries(this.clientesTemporales)
        .filter(([_, cliente]) => this.clienteTieneDatos(cliente?.pedidos))
        .map(([id, cliente]) => ({ id, ...cliente }));
    },
    async irASacadaDelDia() {
      try {
        // Buscar si existe una sacada para la fecha del pedido
        const inicio = new Date(this.fecha + 'T00:00:00')
        const fin = new Date(this.fecha + 'T23:59:59.999')
        const q = query(
          collection(db, 'sacadas'),
          where('fecha', '>=', inicio),
          where('fecha', '<=', fin)
        )
        const snap = await getDocs(q)
        const queryParams = { pedidoFecha: this.fecha }
        if (this.id) queryParams.pedidoId = this.id
        queryParams.pedidoTipo = 'limpio'

        if (!snap.empty) {
          const sacadaId = snap.docs[0].id
          this.$router.push({ name: 'DetalleSacada', params: { id: sacadaId }, query: queryParams })
        } else {
          // No existe: ir a nueva sacada con fecha preseleccionada
          this.$router.push({ name: 'NuevaSacada', query: { ...queryParams, fecha: this.fecha } })
        }
      } catch (err) {
        console.error('Error al navegar a la sacada del día:', err)
        this.$router.push('/sacadas')
      }
    },
    async irAPedidoCrudosDelDia() {
      try {
        const q = query(
          collection(db, 'pedidos'),
          where('tipo', '==', 'crudo'),
          where('fecha', '==', this.fecha)
        )
        const snap = await getDocs(q)
        if (!snap.empty) {
          const pedidoId = snap.docs[0].id
          this.$router.push({
            path: '/procesos/pedidos/crudo',
            query: {
              edit: 'true',
              id: pedidoId,
              fecha: this.fecha,
              origen: 'limpio',
              limpioId: this.id || '',
              limpioFecha: this.fecha
            }
          })
        } else {
          this.$router.push({
            path: '/procesos/pedidos/crudo',
            query: {
              fecha: this.fecha,
              origen: 'limpio',
              limpioId: this.id || '',
              limpioFecha: this.fecha
            }
          })
        }
      } catch (err) {
        console.error('Error al navegar al pedido de crudos del día:', err)
        this.$router.push('/procesos/pedidos/crudo')
      }
    },
    volverAEditar() {
      if (this.id) {
        const target = {
          path: '/procesos/pedidos/limpio',
          query: { edit: 'true', id: this.id, fecha: this.fecha }
        };

        // Si ya estamos en el mismo destino (vista de edición) dentro del mismo componente,
        // solo emitimos el evento para volver sin hacer navegación redundante
        const isSameRoute =
          this.$route.path === target.path &&
          this.$route.query.edit === target.query.edit &&
          this.$route.query.id === target.query.id &&
          this.$route.query.fecha === target.query.fecha;

        if (isSameRoute || this.$route.name === 'PedidosLimpio') {
          this.$emit('volver');
          return;
        }

        this.$router.push(target).catch((err) => {
          // Ignorar navegación duplicada y solo emitir volver
          if (err && err.name === 'NavigationDuplicated') {
            this.$emit('volver');
          }
        });
      } else {
        this.$router.push('/procesos/pedidos');
      }
    },
    aplicarEstadosCompletado() {
      // Aplicar estados a Otilio
      if (this.pedidoOtilio && Array.isArray(this.pedidoOtilio)) {
        this.pedidoOtilio.forEach((item, index) => {
          if (this.completados.otilio && this.completados.otilio[index] !== undefined) {
            this.$set(item, 'completado', this.completados.otilio[index]);
          }
        });
      }
       
      // Aplicar estados a Catarro
      if (this.pedidoCatarro && Array.isArray(this.pedidoCatarro)) {
        this.pedidoCatarro.forEach((item, index) => {
          if (this.completados.catarro && this.completados.catarro[index] !== undefined) {
            this.$set(item, 'completado', this.completados.catarro[index]);
          }
        });
      }
      
      // Aplicar estados a Joselito
      if (this.pedidoJoselito && Array.isArray(this.pedidoJoselito)) {
        this.pedidoJoselito.forEach((item, index) => {
          if (this.completados.joselito && this.completados.joselito[index] !== undefined) {
            this.$set(item, 'completado', this.completados.joselito[index]);
          }
        });
      }
    
    // Aplicar estados a Lorena
    if (this.pedidoLorena && Array.isArray(this.pedidoLorena)) {
      this.pedidoLorena.forEach((item, index) => {
        if (this.completados.lorena && this.completados.lorena[index] !== undefined) {
          this.$set(item, 'completado', this.completados.lorena[index]);
        }
      });
    }
    
    // Aplicar estados a Ozuna
      if (this.pedidoOzuna && Array.isArray(this.pedidoOzuna)) {
        this.pedidoOzuna.forEach((item, index) => {
          if (this.completados.ozuna && this.completados.ozuna[index] !== undefined) {
            this.$set(item, 'completado', this.completados.ozuna[index]);
          }
        });
      }
    },
    actualizarCompletado(cliente, index, valor) {
      // La transacción ya trasladó las marcas al reordenar las filas.
      if (this.edicionMedida?.guardando) return
      if (!this.completados[cliente]) {
        this.$set(this.completados, cliente, {});
      }
      this.$set(this.completados[cliente], index, valor);
      
      // Si estamos en modo edición, guardar directamente en Firebase
      if (this.editando && this.pedidoId) {
        updateDoc(doc(db, 'pedidos', this.pedidoId), {
          completados: this.completados
        }).catch(error => {
          console.error('Error al actualizar estados completados:', error);
        });
      }
      
      // También emitir el evento para compatibilidad
      this.$emit('actualizar-completados', this.completados);
    },
    obtenerDiaSemana(fecha) {
      const dias = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
      const date = new Date(fecha);
      return dias[date.getDay()];
    },
    esMedidaMacuil(medida) {
      return (medida || '').toString().trim().toLowerCase() === 'macuil';
    },
    textoAgua(item) {
      return formatearAgua(item);
    },
    aguaPersonalizada(item) {
      return aguaEsPersonalizada(item);
    },
    obtenerMedidaVisible(medida) {
      return this.esMedidaMacuil(medida) ? '' : (medida || '');
    },
    estiloMedida(medida) {
      if (!this.resaltarMedidas || this.esMedidaMacuil(medida)) return {};
      return {
        backgroundColor: this.colorMedida(medida),
        color: '#000000'
      };
    },
    colorMedida(medida) {
      return fondoMedidaPorNombre(medida, this.medidasCatalogo);
    },
    bloqueMedidaPDF(medida, fontSize) {
      const text = this.obtenerMedidaVisible(medida);
      return {
        text,
        fontSize,
        color: '#000000',
        ...(this.resaltarMedidas ? { background: this.colorMedida(medida) } : {})
      };
    },
    tipoParaImpresion(tipo) {
      const tipoNormalizado = (tipo || '').toString().trim();
      return tipoNormalizado === '1.4' || tipoNormalizado === '1.5'
        ? `${tipoNormalizado} S/H20`
        : tipoNormalizado;
    },
    colorEtiquetaItem(item) {
      if (!item || !item.etiqueta) return null;
      return colorParaEtiqueta(item.etiqueta, this.etiquetasPedido, this.etiquetasColoresPedido);
    },
    estiloEtiquetaItem(item) {
      const color = this.colorEtiquetaItem(item);
      if (!color) return {};
      return { backgroundColor: color.bg, color: color.text };
    },
    textoEtiquetaItem(item) {
      if (!item || !item.etiqueta) return '';
      return item.etiqueta;
    },
    bloqueEtiquetaPDF(item, fontSize) {
      if (!item || !item.etiqueta) return null;
      return {
        text: this.textoEtiquetaItem(item),
        fontSize: fontSize * 1.1,
        color: '#FFFFFF',
        background: '#000000',
        bold: true,
        margin: [0, 2, 0, 0],
        padding: [2, 1],
        alignment: 'center'
      };
    },
    bloqueEncabezadoClientePDF(contenido, color, margin = [0, 0, 0, 0]) {
      // El relleno de la celda cubre el ancho disponible, incluso en columnas.
      return {
        table: {
          widths: ['*'],
          body: [[{ ...contenido, fillColor: color, color: tintaCliente(color) }]]
        },
        layout: {
          hLineWidth: () => 0,
          vLineWidth: () => 0,
          paddingLeft: () => 0,
          paddingRight: () => 0,
          paddingTop: () => 0,
          paddingBottom: () => 0
        },
        margin
      };
    },
    generarTablaCliente(items, fontSize = 16) {
      const itemsConDatos = this.obtenerItemsParaPDF(items);
      if (itemsConDatos.length === 0) return null;

      const reducirEspacio = itemsConDatos.length > 7;
      const paddingValue = reducirEspacio ? 2 : 16;

      const body = itemsConDatos.map(item => [
        { 
          text: item.kilos ? (item.esTara ? [
            { text: item.kilos.toString(), fontSize: fontSize * 2 },
            { text: 'T', fontSize: fontSize * 1.2, italics: true, alignment: 'right', margin: [0, -8, 0, 0] }
          ] : { text: item.kilos.toString(), fontSize: fontSize * 2 }) : '', 
          alignment: 'center',
          margin: [0, -2, 0, -2]
        },
        {
          stack: [
            this.bloqueMedidaPDF(item.medida, fontSize * 2),
            (item.etiqueta || item.proveedor) ? {
              columns: [
                ...(item.etiqueta ? [{ ...this.bloqueEtiquetaPDF(item, fontSize), width: 'auto' }] : []),
                ...(item.proveedor ? [{
                  text: item.proveedor,
                  fontSize: fontSize * 1.1,
                  color: '#FFFFFF',
                  background: '#000000',
                  margin: [0, 2, 0, 0],
                  padding: [2, 1],
                  alignment: 'center',
                  width: 'auto'
                }] : [])
              ],
              columnGap: 4
            } : ''
          ],
          margin: [0, 2, 0, 2]
        },
        {
          stack: [
            {
              text: [
                {
                  text: this.tipoParaImpresion(item.tipo),
                  fontSize: (item.tipo === '1.4' || item.tipo === '1.5') ? fontSize * 1.8 : fontSize * 2,
                  noWrap: item.tipo === '1.4' || item.tipo === '1.5',
                  color: (item.tipo === 'C/H20' || item.tipo === '1.35 y .15' || item.tipo === '1.3 y .2' || item.tipo === '1.5 y .3') ? '#0000FF' : undefined,
                  margin: (item.tipo === '1.35 y .15' || item.tipo === '1.3 y .2' || item.tipo === '1.5 y .3') ? [0, 0, 0, 0] : [0, 2, 0, 2]
                }
              ]
            },
            (item.tipo === 'C/H20' && aguaEsPersonalizada(item)) ? {
              text: 'Neto ' + formatearAgua(item),
              fontSize: fontSize * 1.1,
              margin: [0, 1, 0, 0],
              padding: [1, 1],
              bold: true,
              background: '#FF0000',
              color: '#FFFFFF'
            } : '',
            item.nota ? {
              text: item.nota, 
              fontSize: fontSize * 1.1,
              margin: [0, 1, 0, 0],
              padding: [1, 1],
              bold: true,
              background: '#000000',
              color: '#FFFFFF'
            } : ''
          ],
          margin: [0, 2, 0, 2]
        }
      ]);

      return {
        table: {
          widths: ['30%', '35%', '35%'],
          body
        },
        layout: {
          hLineWidth: () => 0,
          vLineWidth: () => 0,
          paddingLeft: () => 8,
          paddingRight: () => 8,
          paddingTop: () => paddingValue,
          paddingBottom: () => paddingValue
        }
      };
    },
    construirDefinicionPDF() {
      const tieneOtilio = this.clienteTieneDatosParaPDF(this.pedidoOtilio);
      const tieneJoselito = this.clienteTieneDatosParaPDF(this.pedidoJoselito);
      const tieneLorena = this.clienteTieneDatosParaPDF(this.pedidoLorena);
      const tieneCatarro = this.clienteTieneDatosParaPDF(this.pedidoCatarro);
      const tieneOzuna = this.clienteTieneDatosParaPDF(this.pedidoOzuna);
      const clientesTemporalesConDatos = this.obtenerClientesTemporalesConDatosParaPDF();

      const necesitaCompacto =
        (tieneJoselito && this.obtenerItemsParaPDF(this.pedidoJoselito).length >= 5) ||
        (tieneLorena && this.obtenerItemsParaPDF(this.pedidoLorena).length >= 5);
      const espaciadoReducido = necesitaCompacto ? 0.5 : 30;
      const fontSizeJoselito = necesitaCompacto ? 22 : 26;
      const fontSizeInferior = necesitaCompacto ? 24 : 36;

      const escala = this.contentScale;
      const fontSizeBase = {
        otilio: 48 * escala,
        joselito: (necesitaCompacto ? 24 : 48) * escala,
        inferior: fontSizeInferior * escala,
        tabla: 26 * escala,
        tablaJoselito: fontSizeJoselito * escala
      };
      
      const content = [];

      if (tieneOtilio) {
        const seccionOtilio = [
          this.bloqueEncabezadoClientePDF({
            columns: [
              {
                text: 'OTILIO',
                style: 'clienteHeader',
                fontSize: fontSizeBase.otilio,
                width: '*',
                alignment: 'left'
              },
              {
                text: this.fecha,
                fontSize: fontSizeBase.otilio * 0.75,
                italics: true,
                width: 'auto',
                alignment: 'right'
              }
            ]
          }, colorCliente('otilio'), [0, 0, 0, 10 * escala]),
          this.generarTablaCliente(this.pedidoOtilio, fontSizeBase.tabla)
        ];
        content.push(...seccionOtilio);

        const hayMasContenido = tieneJoselito || tieneLorena || tieneCatarro || tieneOzuna || clientesTemporalesConDatos.length > 0;
        if (hayMasContenido) {
          content.push({ text: '', pageBreak: 'after' });
        }
      }

      const seccionesCentrales = [];

      if (tieneJoselito) {
        seccionesCentrales.push(
          this.bloqueEncabezadoClientePDF({
            text: 'JOSELITO',
            style: 'clienteHeader',
            fontSize: fontSizeBase.joselito
          }, colorCliente('joselito'), [0, 0, 0, necesitaCompacto ? 0.5 : 0]),
          this.generarTablaCliente(this.pedidoJoselito, fontSizeBase.tablaJoselito),
          { text: '', margin: [0, espaciadoReducido, 0, 0] }
        );
      }

      if (tieneLorena) {
        seccionesCentrales.push(
          this.bloqueEncabezadoClientePDF({
            text: 'LORENA',
            style: 'clienteHeader',
            fontSize: fontSizeBase.inferior
          }, colorCliente('lorena'), [0, 0, 0, necesitaCompacto ? 1 : 0]),
          this.generarTablaCliente(this.pedidoLorena, fontSizeBase.tablaJoselito),
          { text: '', margin: [0, espaciadoReducido, 0, 0] }
        );
      }

      const columnasInferiores = [];
      if (tieneCatarro) {
        columnasInferiores.push({
          stack: [
            this.bloqueEncabezadoClientePDF({
              text: 'CATARRO',
              style: 'clienteHeader',
              fontSize: fontSizeBase.inferior
            }, colorCliente('catarro'), [0, 0, 0, necesitaCompacto ? 1 : 0]),
            this.generarTablaClienteReducido(this.pedidoCatarro, fontSizeBase.tablaJoselito)
          ],
          width: tieneCatarro && tieneOzuna ? '47%' : '*'
        });
      }

      if (tieneCatarro && tieneOzuna) {
        columnasInferiores.push({
          stack: [{
            canvas: [{
              type: 'line',
              x1: 10,
              y1: 0,
              x2: 10,
              y2: necesitaCompacto ? 30 : 150,
              lineWidth: necesitaCompacto ? 0.3 : 1.5
            }]
          }],
          width: '6%',
          margin: [0, necesitaCompacto ? 2 : 20, 0, 0]
        });
      }

      if (tieneOzuna) {
        columnasInferiores.push({
          stack: [
            this.bloqueEncabezadoClientePDF({
              text: 'OZUNA',
              style: 'clienteHeader',
              fontSize: fontSizeBase.inferior
            }, colorCliente('ozuna'), [0, 0, 0, necesitaCompacto ? 1 : 0]),
            this.generarTablaClienteReducido(this.pedidoOzuna, fontSizeBase.tablaJoselito)
          ],
          width: tieneCatarro && tieneOzuna ? '47%' : '*'
        });
      }

      if (columnasInferiores.length > 0) {
        seccionesCentrales.push({ columns: columnasInferiores });
      }

      if (seccionesCentrales.length > 0) {
        content.push(...seccionesCentrales);
        if (clientesTemporalesConDatos.length > 0) {
          content.push({ text: '', pageBreak: 'after' });
        }
      }

      if (clientesTemporalesConDatos.length > 0) {
        clientesTemporalesConDatos.forEach(cliente => {
          const tabla = this.generarTablaCliente(cliente.pedidos, 22);
          if (!tabla) return;
          content.push(
            this.bloqueEncabezadoClientePDF({
              text: cliente.nombre.toUpperCase(),
              style: 'clienteHeader',
              fontSize: 36
            }, colorCliente(cliente), [0, 0, 0, 10]),
            tabla,
            { text: '', margin: [0, 20, 0, 20] }
          );
        });
      }

      if (content.length === 0) {
        content.push({
          text: 'No hay productos para generar el PDF.',
          alignment: 'center',
          margin: [0, 40, 0, 0],
          fontSize: 18
        });
      }

      const docDefinition = {
        pageSize: 'letter',
        pageOrientation: 'portrait',
        pageMargins: [10, 10, 10, 10],
        content,
        styles: {
          header: {
            alignment: 'center',
            margin: [0, 0, 0, 20],
            bold: true
          },
          clienteHeader: {
            bold: true,
            alignment: 'center'
          },
          tableHeader: {
            bold: true,
            fontSize: 14,
            color: 'black',
            alignment: 'center'
          }
        },
        defaultStyle: {
          font: 'Roboto'
        }
      };

      return docDefinition;
    },
    async generarPDF() {
      try {
        const { blob } = await this.crearBlobPDF();
        const nombre = 'Ped-limpio-' + this.fecha + '.pdf';
        // 1) En la app, guardar el archivo en Documentos del teléfono
        // (requiere la APK 0.3.21+, que trae el plugin Filesystem).
        // Ahí queda guardado para imprimirlo o compartirlo desde Archivos.
        if (this.puedeGuardarEnTelefono) {
          try {
            const base64 = await new Promise((resolve, reject) => {
              const lector = new FileReader();
              lector.onloadend = () => resolve(lector.result.split(',')[1]);
              lector.onerror = reject;
              lector.readAsDataURL(blob);
            });
            const guardado = await Filesystem.writeFile({
              path: nombre,
              data: base64,
              directory: Directory.Documents
            });
            // Abrirlo en cuanto se descarga, con el visor de PDF del teléfono
            // (requiere la APK 0.3.22+, que trae el plugin FileOpener).
            if (this.puedeAbrirPdf) {
              try {
                let uri = guardado && guardado.uri ? guardado.uri : null;
                if (!uri) {
                  const ubicacion = await Filesystem.getUri({ directory: Directory.Documents, path: nombre });
                  uri = ubicacion.uri;
                }
                await FileOpener.open({ filePath: uri, contentType: 'application/pdf', openWithDefault: true });
                return;
              } catch (error) {
                console.warn('No se pudo abrir el PDF, quedó guardado:', error);
              }
            }
            alert('PDF guardado en Documentos/' + nombre + '. Ábrelo desde Archivos para imprimirlo o compartirlo.');
            return;
          } catch (error) {
            console.warn('No se pudo guardar en Documentos, intentando compartir:', error);
          }
        }
        // 2) Compartir con la hoja del sistema (ahí se puede guardar en el
        // teléfono, en Drive o mandarlo por WhatsApp), que es el mismo
        // mecanismo que ya usa la app para compartir imágenes.
        const archivo = new File([blob], nombre, { type: 'application/pdf' });
        if (this.esAppNativa && navigator.share && navigator.canShare && navigator.canShare({ files: [archivo] })) {
          try {
            await navigator.share({ files: [archivo] });
            return;
          } catch (error) {
            if (error && error.name === 'AbortError') return;
            // Si compartir falla, intentar la descarga directa del navegador.
          }
        }
        // 3) Web (o respaldo en la app): descarga con el enlace del navegador.
        const url = URL.createObjectURL(blob);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = nombre;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (error) {
        console.error('Error al generar PDF:', error);
        alert('No se pudo generar el PDF con los colores de las medidas. Intenta nuevamente.');
      }
    },
    async crearBlobPDF() {
      await this.prepararColoresPDF();
      return crearPreviewPedidoLimpio(this.construirDefinicionPDF());
    },
    async actualizarVistaPreviaPDF() {
      if (this.generandoPreviewPdf) return;

      this.generandoPreviewPdf = true;
      try {
        const { blob, pageCount } = await this.crearBlobPDF();
        if (!this.mostrarPreviewPdf) return;
        this.pdfPreviewPageCount = pageCount;
        // Las páginas se renderizan a imagen: el WebView de Android no tiene
        // visor de PDF y los iframes se veían en blanco.
        this.pdfPreviewPageImages = await renderizarPaginasPdf(blob);
      } catch (error) {
        console.error('Error al generar la vista previa del PDF:', error);
        alert('No se pudo preparar la vista previa del PDF. Intenta nuevamente.');
      } finally {
        this.generandoPreviewPdf = false;
      }
    },
    async abrirVistaPreviaPDF() {
      this.contentScale = 1;
      this.bodyOverflowAntesPreview = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      useUIStore().openModal(PDF_PREVIEW_MODAL_ID);
      this.mostrarPreviewPdf = true;
      await this.actualizarVistaPreviaPDF();
    },
    cerrarVistaPreviaPDF() {
      this.mostrarPreviewPdf = false;
      this.pdfPreviewPageImages = [];
      document.body.style.overflow = this.bodyOverflowAntesPreview;
      const uiStore = useUIStore();
      if (uiStore.isModalOpen(PDF_PREVIEW_MODAL_ID)) {
        uiStore.closeModal();
      }
    },
    generarTablaClienteReducido(items, fontSize = 16) {
      const itemsConDatos = this.obtenerItemsParaPDF(items);
      if (itemsConDatos.length === 0) return null;

      const body = itemsConDatos.map(item => [
        { 
          text: item.kilos ? (item.esTara ? [
            { text: item.kilos.toString(), fontSize: fontSize * 2 },
            { text: 'T', fontSize: fontSize * 1.2, italics: true, alignment: 'right', margin: [0, -8, 0, 0] }
          ] : { text: item.kilos.toString(), fontSize: fontSize * 2 }) : '', 
          alignment: 'center',
          margin: [0, -2, 0, -2]
        },
        { 
          stack: [
            this.bloqueMedidaPDF(item.medida, fontSize * 2),
            (item.tipo && item.tipo !== 'S/H20') ? {
              text: (item.tipo === 'C/H20' && aguaEsPersonalizada(item))
                ? [{ text: this.tipoParaImpresion(item.tipo) }, { text: '  Neto ' + formatearAgua(item), background: '#FF0000', color: '#FFFFFF' }]
                : this.tipoParaImpresion(item.tipo),
              fontSize: (item.tipo === '1.4' || item.tipo === '1.5') ? fontSize * 1.8 : fontSize * 1.5,
              noWrap: item.tipo === '1.4' || item.tipo === '1.5',
              color: '#0000FF',
              bold: true,
              margin: [0, 2, 0, 2]
            } : '',
            (item.etiqueta || item.proveedor) ? {
              columns: [
                ...(item.etiqueta ? [{ ...this.bloqueEtiquetaPDF(item, fontSize), width: 'auto' }] : []),
                ...(item.proveedor ? [{
                  text: item.proveedor,
                  fontSize: fontSize * 1.1,
                  color: '#FFFFFF',
                  background: '#000000',
                  padding: [2, 1],
                  alignment: 'center',
                  width: 'auto'
                }] : [])
              ],
              columnGap: 4
            } : '',
            item.nota ? { 
              text: item.nota, 
              fontSize: fontSize * 0.9,
              padding: [1, 0],
              bold: true,
              background: '#000000',
              color: '#FFFFFF'
            } : ''
          ],
          margin: [0, 1, 0, 1]
        }
      ]);

      return {
        table: {
          widths: ['45%', '55%'],
          body
        },
        layout: {
          hLineWidth: () => 0,
          vLineWidth: () => 0,
          paddingLeft: () => 1,
          paddingRight: () => 1,
          paddingTop: () => 1,
          paddingBottom: () => 1
        }
      };
    },
    obtenerNombreCliente(clienteId) {
      // Convertir el ID a un nombre más presentable
      return clienteId.split('-').map(word => 
        word.charAt(0).toUpperCase() + word.slice(1)
      ).join(' ');
    },
    calcularTotalesTemporales(clienteId) {
      if (!this.clientesTemporales[clienteId]) return { tarasTotal: '0', kilosTotal: '0' };
      const cliente = this.clientesTemporales[clienteId]
      const items = Array.isArray(cliente) ? cliente : cliente?.pedidos
      const totales = calcularTotalesClientePedidoLimpio(items, 'temporal')
      return {
        tarasTotal: totales.tarasTotal.toString(),
        kilosTotal: totales.kilosTotal.toString()
      }
    },
    calcularTotalesPorMedida(incluirGrupo = false) {
      return agruparMedidasPedidoLimpio(pedidoDeVista(this)).map(grupo => ({
        medida: grupo.medida,
        total: Math.round(kilosGrupoMedida(grupo)),
        ...(incluirGrupo ? { grupo } : {}),
        ...(grupo.soloRefri ? { soloRefri: true } : {})
      }))
    },
    abrirCambioNombreMedida(grupo) {
      if (this.edicionMedida || this.modalKilosVisible) return
      this.edicionMedida = { grupo, nombre: grupo.base, union: null, error: '', preparando: false, guardando: false }
      this.$nextTick(() => {
        this.$refs.dialogoNombre.showModal()
        this.$refs.nuevoNombreMedida.select()
      })
    },
    cerrarCambioNombreMedida() {
      if (this.edicionMedida?.guardando) return
      this.$refs.dialogoNombre.close()
      this.edicionMedida = null
    },
    volverAlNombreMedida() {
      this.edicionMedida = { ...this.edicionMedida, union: null, error: '', preparando: false }
      this.$nextTick(() => this.$refs.nuevoNombreMedida?.select())
    },
    async guardarNombreMedida() {
      if (!this.puedeGuardarNombreMedida) return
      const edicion = this.edicionMedida
      const nombre = edicion.nombre.trim()
      const confirmacion = edicion.union
      if (this.acomodandoKilosRefrigerados || this.guardandoMedidaRefri) {
        edicion.error = 'Espera a que termine el guardado de refrigerados.'
        return
      }
      edicion.preparando = true
      edicion.error = ''
      let actualizado
      try {
        const medida = edicion.grupo.medida
        await this._cargaRefriAnterior
        await this.prepararOrigenRefrigerados(medida)
        if (confirmacion) await this.prepararOrigenRefrigerados(confirmacion.destino.medida)
        if (this.edicionMedida !== edicion || this._isDestroyed) return
        const captura = this.capturasRefrigerados?.[normalizarClaveMedida(medida)]
        const capturaDestino = confirmacion && this.capturasRefrigerados?.[normalizarClaveMedida(confirmacion.destino.medida)]
        edicion.preparando = false
        edicion.guardando = true
        const ref = doc(db, 'pedidos', this.pedidoId)
        actualizado = await runTransaction(db, async transaccion => {
          const snap = await transaccion.get(ref)
          const datos = snap.data()
          if (!datos || datos.tipo !== 'limpio') {
            throw new ErrorNombreMedida('El pedido ya no está disponible.')
          }
          const campos = cambiosNombreMedida(datos, edicion.grupo, nombre, {
            anterior: this.refriAnterior, captura, capturaDestino, confirmacion
          })
          transaccion.update(ref, campos)
          return { ...datos, ...campos }
        })
      } catch (error) {
        edicion.preparando = false
        edicion.guardando = false
        if (error instanceof ErrorNombreMedida) {
          edicion.union = error.union
          edicion.error = error.union && !confirmacion ? '' : error.message
        } else {
          edicion.error = 'No se pudo guardar. Revisa la conexión e intenta de nuevo.'
        }
        this.$nextTick(() => (this.$refs.tituloUnion || this.$refs.nuevoNombreMedida)?.focus())
        return
      }
      if (this._isDestroyed) return
      this.mostrarPedidoActualizado(actualizado)
      await this.$nextTick()
      edicion.guardando = false
      this.cerrarCambioNombreMedida()
      const final = confirmacion?.nombre || nombre + edicion.grupo.sufijo
      const tarjeta = this.$refs.tarjetasResumen?.find(t => t.medida.medida === final)
      tarjeta?.$refs.franja.focus()
    },
    mostrarPedidoActualizado(pedido) {
      // Usar también las filas de destino leídas por la transacción. Pueden
      // haber cambiado en otro dispositivo mientras se confirmaba la suma.
      this.refriAnteriorAplicado = pedido.refriAnteriorAplicado || null
      this.desgloseRefrigerados = pedido.desgloseRefrigerados || {}
      this.conceptosAsistente = pedido.kilosRefrigeradosDesglose || {}
      const temporales = pedido.clientesTemporales || {}
      for (const [id, cliente] of Object.entries(temporales)) {
        const filas = Array.isArray(cliente) ? cliente : cliente?.pedidos || []
        // Los checks de clientes temporales solo existen en la vista previa.
        const locales = this.clientesTemporales[id]?.pedidos || []
        filas.forEach((fila, i) => {
          if (locales[i]?.completado !== undefined) fila.completado = locales[i].completado
        })
      }
      if (this.$listeners['medida-renombrada']) {
        this.$emit('medida-renombrada', pedido)
        return
      }
      // Al imprimir desde el historial, las filas llegan como parámetros de la ruta.
      for (const [campo, filas] of Object.entries(pedidoDeVista(this))) {
        if (Array.isArray(filas)) filas.splice(0, filas.length, ...(pedido[campo] || []))
      }
      for (const id of Object.keys(this.clientesTemporales)) {
        if (!temporales[id]) this.$delete(this.clientesTemporales, id)
      }
      for (const [id, cliente] of Object.entries(temporales)) {
        if (cliente) this.$set(this.clientesTemporales, id, Array.isArray(cliente) ? { id, nombre: id, pedidos: cliente } : cliente)
      }
      this.rendimientos = pedido.rendimientos || {}
      this.divisores = pedido.divisores || {}
      this.completados = pedido.completados || {}
      this.kilosRefrigerados = pedido.kilosRefrigerados || {}
      this.aplicarEstadosCompletado()
    },
    asignarRendimientoMedida(medida, valor) {
      this.$set(this.rendimientos, medida.medida, valor)
      this.calcularRendimiento(medida)
    },
    calcularRendimiento(medida) {
      // Asegurarse de que el valor sea numérico
      const valor = parseFloat(this.rendimientos[medida.medida]);
      if (isNaN(valor)) {
        this.rendimientos[medida.medida] = '';
      }
      
      // Si estamos en modo edición, guardar directamente en Firebase
      if (this.editando && this.pedidoId) {
        updateDoc(doc(db, 'pedidos', this.pedidoId), {
          rendimientos: this.rendimientos
        }).catch(error => {
          console.error('Error al actualizar rendimientos:', error);
        });
      }
      
      // También emitir el evento para compatibilidad
      this.$emit('actualizar-rendimientos', this.rendimientos);
    },
    toggleDivisor(medida, valor) {
      // Si el valor seleccionado es el mismo que ya está, lo deseleccionamos
      if (this.divisores[medida.medida] === valor) {
        this.$set(this.divisores, medida.medida, null);
      } else {
        // Si no, establecemos el nuevo valor
        this.$set(this.divisores, medida.medida, valor);
      }
      
      // Si estamos en modo edición, guardar directamente en Firebase
      if (this.editando && this.pedidoId) {
        updateDoc(doc(db, 'pedidos', this.pedidoId), {
          divisores: this.divisores
        }).catch(error => {
          console.error('Error al actualizar divisores:', error);
        });
      }
      
      // También emitir el evento para compatibilidad
      this.$emit('actualizar-divisores', this.divisores);
    },
    esMedidaGranja(medida) {
      // Verifica si la medida comienza con un número
      return /^\d/.test(medida);
    },
    async abrirModalKilosRefrigerados(medida) {
      if (this.edicionMedida) return
      this.medidaSeleccionada = medida.medida;
      this.totalKilosSeleccionados = medida.total;
      this.modalKilosVisible = true;
      await this.prepararOrigenRefrigerados(medida.medida)
    },
    async prepararOrigenRefrigerados(medida) {
      await this._cargaOrigen
      if (this.obtenerOrigenRefrigerados(medida).sinDetalle && !this.obtenerDesgloseRefrigerados(medida).length) {
        await this.cargarCapturasRefrigerados()
      }
    },
    cerrarModalKilosRefrigerados() {
      this.modalKilosVisible = false;
      this.medidaSeleccionada = '';
      this.totalKilosSeleccionados = 0;
    },
    resolverClaveRefrigerados(medida, mapa = this.kilosRefrigerados) {
      if (Object.prototype.hasOwnProperty.call(mapa, medida)) return medida
      const normalizada = normalizarClaveMedida(medida)
      return Object.keys(mapa).find(clave => normalizarClaveMedida(clave) === normalizada)
    },
    obtenerDesgloseRefrigerados(medida) {
      const mapa = this.conceptosAsistente || this.kilosRefrigeradosDesglose || {}
      const lineas = mapa[this.resolverClaveRefrigerados(medida, mapa)]
      return Array.isArray(lineas) ? lineas : []
    },
    obtenerKilosRefrigerados(medida) {
      return Number(this.kilosRefrigerados[this.resolverClaveRefrigerados(medida)]) || 0
    },
    obtenerOrigenRefrigerados(medida) {
      const clave = this.resolverClaveRefrigerados(medida) || medida
      return desglosarRefrigerados({
        medida: clave,
        total: this.obtenerKilosRefrigerados(clave),
        guardado: this.desgloseRefrigerados[clave],
        marcador: this.refriAnteriorAplicado,
        anterior: this.refriAnterior,
        captura: this.capturasRefrigerados?.[normalizarClaveMedida(clave)]
      })
    },
    quitarConceptosAsistente(claves) {
      const mapa = this.conceptosAsistente || this.kilosRefrigeradosDesglose || {}
      const restantes = Object.entries(mapa).filter(([medida]) => !claves.has(normalizarClaveMedida(medida)))
      if (restantes.length === Object.keys(mapa).length) return null
      this.conceptosAsistente = Object.fromEntries(restantes)
      this.$emit('actualizar-desglose-refrigerados', this.conceptosAsistente)
      return { kilosRefrigeradosDesglose: this.conceptosAsistente }
    },
    registrarCapturaManual(clave, kilos) {
      if (kilos === this.obtenerKilosRefrigerados(clave)) return null
      // Un nuevo importe sustituye los conceptos del asistente de esa medida.
      const extras = this.quitarConceptosAsistente(new Set([normalizarClaveMedida(clave)]))
      if (!kilos) {
        this.$delete(this.kilosRefrigerados, clave)
        if (this.desgloseRefrigerados) this.$delete(this.desgloseRefrigerados, clave)
        return extras
      }
      const origen = extras ? { total: 0 } : this.obtenerOrigenRefrigerados(clave)
      const manual = Number(((origen.manual || 0) + kilos - origen.total).toFixed(6))
      this.desgloseRefrigerados = { ...this.desgloseRefrigerados, [clave]: { ...origen, total: kilos, manual } }
      this.$set(this.kilosRefrigerados, clave, kilos)
      return extras
    },
    async guardarNuevaMedidaRefrigerada() {
      const medida = this.nuevaMedidaRefri.trim()
      const kilos = Number(this.nuevosKilosRefri)
      this.errorMedidaRefri = ''
      if (!normalizarClaveMedida(medida) || !Number.isFinite(kilos) || kilos <= 0) {
        this.errorMedidaRefri = 'Captura una medida y kilos mayores a 0.'
        return
      }
      const existente = this.calcularTotalesPorMedida().find(item => (
        normalizarClaveMedida(item.medida) === normalizarClaveMedida(medida)
      ))
      const clave = this.resolverClaveRefrigerados(medida) || (existente && existente.medida) || medida
      this.guardandoMedidaRefri = true
      try {
        await this._cargaOrigen
        const extras = this.registrarCapturaManual(clave, kilos)
        await this.persistirKilosRefrigerados(extras)
        this.mostrarFormularioRefri = false
        this.nuevaMedidaRefri = ''
        this.nuevosKilosRefri = ''
      } catch (error) {
        this.errorMedidaRefri = 'No se pudo guardar. Intenta nuevamente.'
      } finally {
        this.guardandoMedidaRefri = false
      }
    },
    async guardarKilosRefrigerados(datos) {
      if (this.cargandoOrigen) await this._cargaOrigen
      const clave = this.resolverClaveRefrigerados(datos.medida) || datos.medida
      const kilos = Number(datos.kilosRefrigerados)
      if (!Number.isFinite(kilos) || kilos < 0) return
      const extras = this.registrarCapturaManual(clave, kilos)
      await this.persistirKilosRefrigerados(extras).catch(() => {
        // El método ya registra el detalle; se evita una promesa rechazada sin manejar.
      });
    },
    async persistirKilosRefrigerados(extras = null) {
      // Si estamos en modo edición, guardar directamente en Firebase
      if (this.editando && this.pedidoId) {
        try {
          await updateDoc(doc(db, 'pedidos', this.pedidoId), {
            kilosRefrigerados: this.kilosRefrigerados,
            ...(!this.errorOrigen && { desgloseRefrigerados: this.desgloseRefrigerados }),
            ...(extras || {})
          })
        } catch (error) {
          console.error('Error al actualizar kilos refrigerados:', error);
          throw error
        }
      }
      
      // También emitir el evento para compatibilidad
      this.$emit('actualizar-kilos-refrigerados', this.kilosRefrigerados);
    },
    obtenerKilosFaltantes(medida) {
      const refrigerados = this.obtenerKilosRefrigerados(medida.medida);
      return Math.round((medida.total - refrigerados) * 10) / 10;
    },
    calcularTotalKilosCliente(pedido, clienteId = 'temporal') {
      return calcularTotalesClientePedidoLimpio(pedido, clienteId).kilosTotal
    }
  },
  watch: {
    fecha() {
      this._cargaRefriAnterior = this.cargarRefriAnterior()
      this.cargarResumenSacadaPedido()
    },
    // Observar cambios en las props para actualizar los estados locales
    rendimientosGuardados: {
      handler(newVal) {
        this.rendimientos = { ...newVal };
      },
      deep: true,
      immediate: true
    },
    divisoresGuardados: {
      handler(newVal) {
        this.divisores = { ...newVal };
      },
      deep: true,
      immediate: true
    },
    completadosGuardados: {
      handler(newVal) {
        this.completados = { ...newVal };
        this.aplicarEstadosCompletado();
      },
      deep: true,
      immediate: true
    },
    kilosRefrigeradosGuardados: {
      handler(newVal) {
        this.kilosRefrigerados = { ...newVal };
        // Si el refri anterior ya cargó, intentar sumarlo ahora que los
        // refrigerados del pedido están listos (idempotente por marcador).
        this.aplicarRefriAnteriorAutomaticamente();
      },
      deep: true,
      immediate: true
    },
    // Observar cambios en los pedidos para actualizar los estados completados
    pedidoOtilio: {
      deep: true,
      handler(newVal) {
        if (newVal && Array.isArray(newVal)) {
          newVal.forEach((item, index) => {
            if (item && item.completado !== undefined) {
              this.actualizarCompletado('otilio', index, item.completado);
            }
          });
        }
      }
    },
    pedidoJoselito: {
      deep: true,
      handler(newVal) {
        if (newVal && Array.isArray(newVal)) {
          newVal.forEach((item, index) => {
            if (item && item.completado !== undefined) {
              this.actualizarCompletado('joselito', index, item.completado);
            }
          });
        }
      }
    },
    pedidoCatarro: {
      deep: true,
      handler(newVal) {
        if (newVal && Array.isArray(newVal)) {
          newVal.forEach((item, index) => {
            if (item && item.completado !== undefined) {
              this.actualizarCompletado('catarro', index, item.completado);
            }
          });
        }
      }
    },
    pedidoOzuna: {
      deep: true,
      handler(newVal) {
        if (newVal && Array.isArray(newVal)) {
          newVal.forEach((item, index) => {
            if (item && item.completado !== undefined) {
              this.actualizarCompletado('ozuna', index, item.completado);
            }
          });
        }
      }
    }
  },
  beforeDestroy() {
    document.body.style.overflow = this.bodyOverflowAntesPreview;
    const uiStore = useUIStore();
    if (uiStore.isModalOpen(PDF_PREVIEW_MODAL_ID)) {
      uiStore.closeModal();
    }
    this.pdfPreviewPageImages = [];
  }
}
</script>

<style scoped>
.impresion-container {
  max-width: 100%;
  width: 100%;
  margin: 0 auto;
  padding: 15px;
  box-sizing: border-box;
  overflow-x: hidden;
}

/* Asegurar que todos los elementos internos se ajusten */
.impresion-container * {
  max-width: 100%;
  box-sizing: border-box;
}

.impresion-container table {
  width: 100% !important;
  table-layout: auto;
}

.impresion-container h2,
.impresion-container h3,
.impresion-container h4 {
  word-wrap: break-word;
  overflow-wrap: break-word;
}

.dialogo-nombre-medida {
  width: min(420px, calc(100vw - 32px));
  margin: auto;
  padding: 0;
  color: var(--rp-texto);
  background: var(--rp-panel);
  border: 1px solid var(--rp-borde);
  border-radius: 16px;
  box-shadow: 0 14px 50px #0005;
  overflow-wrap: anywhere;
}

.dialogo-nombre-medida::backdrop { background: #060b19a6; }
.dialogo-nombre-medida form { padding: clamp(16px, 5vw, 24px); }
.dialogo-nombre-medida h3 {
  color: inherit;
  font-size: 1.25rem;
  text-align: left;
  margin: 0;
}
.dialogo-nombre-medida p { color: var(--rp-suave); margin: 8px 0 18px; }
.sumas-medidas {
  padding: 12px 16px;
  margin: 0;
  border-radius: 10px;
  background: var(--rp-alto);
  font-variant-numeric: tabular-nums;
}
.sumas-medidas div + div { border-top: 1px solid var(--rp-linea); margin-top: 10px; padding-top: 10px; }
.sumas-medidas dt { font-size: .9rem; color: var(--rp-suave); }
.sumas-medidas dd { margin: 2px 0 0; font-size: 1.05rem; }
.sumas-medidas strong { font-size: 1.15rem; white-space: nowrap; }
.dialogo-nombre-medida label { font-weight: 700; margin-bottom: 6px; }
.dialogo-nombre-medida input {
  width: 100%;
  min-height: 48px;
  padding: 8px 12px;
  border: 1px solid var(--rp-linea);
  border-radius: 8px;
  color: inherit;
  background: var(--rp-alto);
  font-size: 18px;
}
.dialogo-nombre-medida small { display: block; margin-top: 8px; color: var(--rp-suave); }
.dialogo-nombre-medida [role="alert"] { color: var(--rp-rojo); }
.dialogo-nombre-medida footer { display: flex; justify-content: flex-end; gap: 12px; flex-wrap: wrap; margin-top: 22px; }
.dialogo-nombre-medida button:disabled { opacity: .6; cursor: default; }
@media print {
  .dialogo-nombre-medida { display: none; }
}

.scale-control {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 20px;
  color: #17233a;
  background-color: #f5f5f5;
  padding: 10px;
  border-radius: 8px;
}

.scale-slider {
  flex: 1;
  -webkit-appearance: none;
  appearance: none;
  height: 8px;
  background: #ddd;
  border-radius: 4px;
  outline: none;
  opacity: 0.7;
  transition: opacity 0.2s;
}

.scale-slider:hover {
  opacity: 1;
}

.scale-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  background: #34495e;
  border-radius: 50%;
  cursor: pointer;
}

.scale-slider::-moz-range-thumb {
  width: 20px;
  height: 20px;
  background: #34495e;
  border-radius: 50%;
  cursor: pointer;
}

.scale-value {
  min-width: 60px;
  text-align: center;
  font-weight: bold;
  color: #34495e;
}

@media print {
  .scale-control {
    display: none;
  }
}

.buttons-container {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 20px;
}

.btn-generar,
.btn-preview-pdf,
.btn-menu,
.btn-volver,
.btn-sacada,
.btn-crudos {
  padding: 10px 20px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1em;
  transition: background-color 0.3s ease;
  display: flex;
  align-items: center;
  gap: 8px;
}

.btn-preview-pdf {
  border: 2px solid #22d3ee;
  background: #073042;
  color: #ecfeff;
  font-weight: 700;
  box-shadow: 0 0 0 1px rgba(34, 211, 238, .18);
}

.btn-preview-pdf:hover:not(:disabled) {
  background: #073042;
  color: #ecfeff;
  box-shadow: 0 0 16px rgba(34, 211, 238, .25);
}

.btn-preview-pdf:disabled {
  opacity: .65;
  cursor: wait;
}

.btn-generar {
  background-color: #34495e;
  color: white;
}

.btn-generar:hover {
  background-color: #2c3e50;
}

.pdf-preview-overlay {
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  background: rgba(1, 7, 5, .92);
  backdrop-filter: blur(6px);
}

.pdf-preview-dialog {
  display: flex;
  flex-direction: column;
  width: min(1180px, 100%);
  height: 100%;
  max-height: 920px;
  overflow: hidden;
  border: 1px solid rgba(34, 211, 238, .65);
  border-radius: 0;
  background: #07110c;
  color: #eefcf3;
  box-shadow: 0 0 36px rgba(34, 211, 238, .16);
  font-family: 'Share Tech Mono', monospace;
}

.pdf-preview-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding: 16px 20px;
  border-bottom: 1px solid rgba(34, 211, 238, .35);
  background: #0a1a12;
}

.pdf-preview-kicker {
  color: #22d3ee;
  font-size: .7rem;
  letter-spacing: .12em;
}

.pdf-preview-header h3 {
  margin: 4px 0;
  color: #ffffff;
  font: 2rem/1 'VT323', monospace;
  letter-spacing: .03em;
}

.pdf-preview-header p {
  margin: 0;
  color: #a8c8b3;
  font-size: .78rem;
}

.pdf-preview-close {
  min-width: 42px;
  min-height: 42px;
  border: 1px solid rgba(255, 95, 86, .55);
  border-radius: 0;
  background: transparent;
  color: #ff5f56;
  cursor: pointer;
  font-size: 1.45rem;
}

.pdf-preview-close:hover {
  background: transparent;
  color: #ff5f56;
}

.pdf-preview-toolbar {
  display: grid;
  grid-template-columns: auto minmax(160px, 1fr) 62px auto auto auto;
  align-items: center;
  gap: 12px;
  padding: 12px 20px;
  border-bottom: 1px solid rgba(0, 255, 136, .25);
  background: #06100b;
}

.pdf-preview-toolbar label {
  color: #b7d2c0;
  font-size: .78rem;
}

.pdf-preview-toolbar input[type='range'] {
  width: 100%;
  accent-color: #22d3ee;
}

.pdf-preview-toolbar strong {
  color: #ffb000;
  font-variant-numeric: tabular-nums;
}

.pdf-page-count {
  padding: 5px 8px;
  border: 1px solid rgba(168, 200, 179, .35);
  color: #b7d2c0;
  font-size: .7rem;
  white-space: nowrap;
}

.btn-refresh-preview,
.btn-download-preview {
  min-height: 40px;
  padding: 9px 14px;
  border-radius: 0;
  cursor: pointer;
  font: .76rem 'Share Tech Mono', monospace;
}

.btn-refresh-preview {
  border: 1px solid #22d3ee;
  background: transparent;
  color: #22d3ee;
}

.btn-download-preview {
  border: 1px solid #00ff88;
  background: #00ff88;
  color: #021008;
  font-weight: 700;
}

.btn-refresh-preview:hover:not(:disabled),
.btn-download-preview:hover:not(:disabled) {
  box-shadow: none;
  transform: none;
}

.btn-refresh-preview:hover:not(:disabled) {
  background: transparent;
  color: #22d3ee;
}

.btn-download-preview:hover:not(:disabled) {
  background: #00ff88;
  color: #021008;
}

.btn-refresh-preview:disabled {
  opacity: .55;
  cursor: wait;
}

.pdf-preview-frame-shell {
  position: relative;
  flex: 1;
  min-height: 0;
  padding: 12px;
  background: #020805;
}

.pdf-preview-pages-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(235px, 1fr));
  gap: 12px;
  height: 100%;
  overflow: auto;
  padding: 2px;
  align-content: start;
}

.pdf-page-card {
  overflow: hidden;
  border: 1px solid rgba(34, 211, 238, .42);
  background: #0a1510;
  box-shadow: 0 5px 16px rgba(0, 0, 0, .24);
}

.pdf-page-card > header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 34px;
  padding: 7px 10px;
  border-bottom: 1px solid rgba(34, 211, 238, .28);
  color: #e6fff0;
  font-size: .72rem;
}

.pdf-page-card > header small {
  color: #8fae9a;
  font-size: .64rem;
}

.pdf-preview-page-frame {
  display: block;
  width: 100%;
  /* La página del PDF es carta (612 x 792 pt): con la proporción fija la
     altura ya se conoce antes de que cargue la imagen, así la fila de la
     cuadrícula no se queda con la altura de cuando aún no había imagen
     (en el WebView de Android eso dejaba solo una franja de cada página). */
  aspect-ratio: 612 / 792;
  height: auto;
  object-fit: contain;
  border: 0;
  background: #525659;
}

.pdf-preview-loading {
  position: absolute;
  inset: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border: 1px dashed rgba(34, 211, 238, .38);
  color: #a8c8b3;
}

@media (max-width: 760px) {
  .buttons-container {
    flex-wrap: wrap;
  }

  .pdf-preview-overlay {
    inset: 0;
    padding: 0;
  }

  .pdf-preview-dialog {
    width: 100%;
    height: 100vh;
  }

  .pdf-preview-toolbar {
    grid-template-columns: 1fr 62px;
  }

  .pdf-preview-toolbar label {
    grid-column: 1 / -1;
  }

  .pdf-preview-toolbar input[type='range'] {
    grid-column: 1;
  }

  .btn-refresh-preview,
  .btn-download-preview {
    grid-column: 1 / -1;
  }

  .pdf-page-count {
    grid-column: 1 / -1;
    width: fit-content;
  }

  .pdf-preview-pages-grid {
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  }
}

.btn-menu {
  background-color: #95a5a6;
  color: white;
}

.btn-menu:hover {
  background-color: #7f8c8d;
}

.btn-volver {
  background-color: #3498db;
  color: white;
}

.btn-volver:hover {
  background-color: #2980b9;
}

.btn-sacada {
  background: linear-gradient(135deg, #8e44ad 0%, #6c5ce7 100%);
  color: #fff;
  box-shadow: 0 4px 10px rgba(108, 92, 231, 0.25);
}

.btn-sacada:hover {
  background: linear-gradient(135deg, #7d3cb2 0%, #5b4bd6 100%);
}

.btn-crudos {
  background: linear-gradient(135deg, #16a085 0%, #1abc9c 100%);
  color: #fff;
  box-shadow: 0 4px 10px rgba(22, 160, 133, 0.25);
}

.btn-crudos:hover {
  background: linear-gradient(135deg, #138d75 0%, #17a589 100%);
}

.icon {
  font-size: 1.2em;
}

.pdf-preview {
  margin-top: 20px;
  border: 1px solid #ddd;
  padding: 20px;
}

.preview-page {
  margin-bottom: 40px;
  page-break-after: always;
  position: relative;
}

.preview-page:last-child {
  page-break-after: avoid;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.cliente-seccion {
  margin-bottom: 30px;
  position: relative;
}

.cliente-seccion.compacto {
  margin-bottom: 8px;
}

.bottom-section {
  margin-top: 20px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  width: 100%;
  position: relative;
  padding-top: 20px;
  border-top: none;
}

.bottom-cliente {
  width: 47%;
  position: relative;
}

.bottom-cliente:first-child {
  margin-right: 5%;
}

.bottom-cliente:last-child {
  margin-left: 5%;
}

/* La tabla es papel blanco aunque se abra desde el editor oscuro. */
.preview-table {
  color: #10182c;
  color-scheme: light;
  background-color: #fff;
  width: 100%;
  border-collapse: collapse;
  margin-top: 5px;
  margin-bottom: 10px;
}

.preview-table.compacto {
  margin-top: 1px;
  margin-bottom: 2px;
}

.preview-table th,
.preview-table td {
  border: 1px solid #000;
  padding: 8px;
  text-align: center;
}

/* Fondo opaco: sin esto el gradiente del layout se ve a través de las celdas */
.preview-table tbody td {
  background-color: #ffffff;
}

.preview-table.compacto th,
.preview-table.compacto td {
  padding: 2px;
  font-size: 0.9em;
}

h3 {
  text-align: center;
  margin-bottom: 20px;
  font-size: 24px;
  color: #2c3e50;
}

h4 {
  color: #2c3e50;
  margin-bottom: 10px;
  font-size: 20px;
}

@media print {
  .buttons-container {
    display: none !important;
  }

  .impresion-container > h2 {
    display: none;
  }

  .pdf-preview {
    border: none;
    padding: 0;
  }

  .preview-table tbody td {
    background-color: #ffffff !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .preview-page {
    page-break-after: always;
  }

  .bottom-section {
    border-top: 2px solid #000 !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
    justify-content: space-between;
    align-items: flex-start;
  }
  
  .bottom-cliente:first-child {
    margin-right: 5%;
  }
  
 .bottom-cliente:last-child {
    margin-left: 5%;
  }
}

.text-blue {
  color: #0000FF;
}

.text-blue.compact {
  font-size: 0.9em;
  margin-left: -5px;
}

.cliente-separator {
  border: none;
  height: 1px;
  background-color: #000;
  margin: 30px 0;
}

@media print {
  .cliente-separator {
    background-color: #000;
    height: 1px;
    margin: 30px 0;
  }
}

.cliente-header {
  padding: 8px;
  border-radius: 8px;
  margin-bottom: 15px;
  color: #000;
}

.cliente-header.compacto {
  padding: 4px;
  margin-bottom: 5px;
  font-size: 0.9em;
}

@media screen {
  .impresion-container > .scale-control {
    background: var(--rp-panel);
    color: var(--rp-texto);
    border: 1px solid var(--rp-borde);
  }
  .scale-control .scale-value { color: var(--rp-menta); }
  .scale-control .scale-slider { background: var(--rp-linea); }
  .scale-control .scale-slider::-webkit-slider-thumb { background: var(--rp-menta); }
  .scale-control .scale-slider::-moz-range-thumb { background: var(--rp-menta); }
  .impresion-container > .pdf-preview { border-color: var(--rp-borde); border-radius: 9px; }
  .buttons-container :is(.btn-menu, .btn-volver, .btn-sacada, .btn-crudos) {
    background: var(--rp-control);
    border: 1px solid var(--rp-linea);
    font-weight: 700;
    box-shadow: var(--rp-sombra);
  }
  .buttons-container button:hover { border-color: var(--rp-oro); }
}

/* Responsive para tablets y móviles */
@media (max-width: 768px) {
  .impresion-container {
    padding: 10px;
  }

  .pdf-preview {
    padding: 12px;
  }

  .preview-page {
    margin-bottom: 28px;
  }
  
  .scale-control {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
  
  .buttons-container {
    flex-direction: column;
    gap: 8px;
  }

  .buttons-container > button {
    width: 100%;
    justify-content: center;
    padding: 10px;
    font-size: 14px;
  }

  /* En escritorio estas dos tablas comparten fila. En móvil necesitan todo el
     ancho para que sus columnas y etiquetas no invadan al cliente vecino. */
  .bottom-section {
    flex-direction: column;
    gap: 24px;
    padding-top: 0;
  }

  .bottom-cliente,
  .bottom-cliente:first-child,
  .bottom-cliente:last-child {
    width: 100%;
    min-width: 0;
    margin: 0;
  }

  .impresion-container .preview-table {
    table-layout: fixed;
  }

  .preview-table th,
  .preview-table td {
    min-width: 0;
    overflow-wrap: anywhere;
    word-break: normal;
  }

  .preview-table th:first-child,
  .preview-table td:first-child {
    width: 10%;
  }

  .preview-table th:nth-child(2),
  .preview-table td:nth-child(2) {
    width: 29%;
  }

  .preview-table th:nth-child(3),
  .preview-table td:nth-child(3) {
    width: 33%;
  }

  .preview-table th:nth-child(4),
  .preview-table td:nth-child(4) {
    width: 28%;
  }
  
  .total-kilos-cell {
    min-width: auto !important;
  }
  
  .preview-table th,
  .preview-table td {
    padding: 6px 4px;
    font-size: 0.9em;
  }
}

/* Estilos para dispositivos móviles pequeños */
@media (max-width: 375px) {
  .impresion-container {
    padding: 8px;
  }
  
  h2, h3, h4 {
    font-size: 16px !important;
    margin: 10px 0;
  }
  
  .preview-table th,
  .preview-table td {
    padding: 4px 2px;
    font-size: 0.75em;
    word-break: break-word;
  }
  
  .bottom-cliente {
    padding: 10px 0;
    border-top: none;
  }

  .preview-table {
    font-size: 14px;
  }

  .preview-table th,
  .preview-table td {
    padding: 4px;
  }

  h4.cliente-header {
    font-size: 18px;
    text-align: center;
    margin-bottom: 15px;
  }
}

/* Estilos para las etiquetas de proveedor y notas */
.proveedor-tag {
  display: inline-block;
  background-color: #9b59b6;
  color: white;
  padding: 2px 4px;
  border-radius: 3px;
  font-size: 0.8em;
  margin-top: 2px;
  margin-right: 4px;
  vertical-align: middle;
}

.etiqueta-tag {
  display: inline-block;
  color: white;
  padding: 2px 4px;
  border-radius: 3px;
  font-size: 0.8em;
  font-weight: bold;
  margin-top: 2px;
  margin-right: 4px;
  vertical-align: middle;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

.nota-tag {
  display: block;
  background-color: #e74c3c;
  color: white;
  padding: 2px 4px;
  border-radius: 3px;
  font-size: 0.8em;
  margin-top: 2px;
}

.neto-tag {
  display: inline-block;
  background-color: #e74c3c;
  color: white;
  padding: 1px 5px;
  border-radius: 3px;
  font-size: 0.75em;
  font-weight: bold;
  margin-left: 4px;
  white-space: nowrap;
}

/* Ajustes responsivos para las etiquetas */
@media (max-width: 375px) {
  .proveedor-tag,
  .etiqueta-tag,
  .nota-tag {
    font-size: 0.7em;
    padding: 1px 2px;
  }
}

.seccion-cliente.temporal {
  border: 2px solid #95a5a6;
  background-color: #f8f9fa;
}

.seccion-cliente.temporal h3 {
  color: #7f8c8d;
}

.cliente-seccion.temporal {
  margin-top: 30px;
  padding: 20px;
  background-color: #f8f9fa;
  border-radius: 8px;
  border: 2px solid #95a5a6;
}

@media print {
  .cliente-seccion.temporal {
    page-break-inside: avoid;
    border: 2px solid #95a5a6 !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }


}

.preview-table th {
  background-color: #f2f2f2;
  font-weight: bold;
}

.preview-table.compacto th,
.preview-table.compacto td {
  padding: 4px;
}

.resumen-medidas {
  margin-top: 30px;
  page-break-before: avoid;
  max-width: 100%;
  margin-left: auto;
  margin-right: auto;
}

.resumen-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 15px;
  margin-left: auto;
  margin-right: auto;
}

/* Ajustar los anchos de las columnas */
.resumen-table th:nth-child(1),
.resumen-table td:nth-child(1) {
  width: 15%; /* Columna de Medida */
}

.resumen-table th:nth-child(2),
.resumen-table td:nth-child(2) {
  width: 15%; /* Columna de Total Kilos */
}

.resumen-table th:nth-child(3),
.resumen-table td:nth-child(3) {
  width: 35%; /* Aumentada ligeramente para acomodar el input más grande */
}

.resumen-table th:nth-child(4),
.resumen-table td:nth-child(4) {
  width: 18%; /* Reducida ligeramente */
}

.resumen-table th:nth-child(5),
.resumen-table td:nth-child(5) {
  width: 17%; /* Reducida ligeramente */
}

.resumen-table th,
.resumen-table td {
  padding: 8px;
  vertical-align: middle;
  text-align: center;
  border: 1px solid #ddd;
}

.resumen-table th {
  background-color: #f2f2f2;
  font-weight: bold;
  color: #333;
}

/* Fondo opaco (evita que el gradiente del layout se vea en el cuerpo de la tabla) */
.resumen-table tbody td {
  background-color: #ffffff;
}

.resumen-table tbody tr.total-row td {
  background-color: #f8f9fa;
}

.rendimientos-column {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  justify-content: center;
  flex-wrap: nowrap;
  margin: 0 auto;
  width: fit-content;
}

.rendimiento-box {
  width: 80px;
  min-width: 80px;
  max-width: 80px;
  padding: 6px 8px;
  font-size: 16px;
  border: 2px solid #237436;
  border-radius: 4px;
  color: #4CAF50;
  text-align: center;
  outline: none;
  box-sizing: border-box;
}

.rendimiento-total {
  min-width: 60px;
  font-size: 16px;
  color: #666;
}

.checkbox-group {
  display: flex;
  justify-content: center;
  gap: 16px;
  margin: 0 auto;
  width: fit-content;
  padding: 4px 8px;
}

.checkbox-group label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  user-select: none;
  padding: 4px 8px;
  border-radius: 4px;
  transition: background-color 0.2s ease;
}

.checkbox-group label:hover {
  background-color: #f0f0f0;
}

.checkbox-group input[type="radio"] {
  width: 18px;
  height: 18px;
  cursor: pointer;
  margin: 0;
  accent-color: #667eea;
  flex-shrink: 0;
}

.checkbox-group input[type="radio"]:checked + span {
  color: #667eea;
  font-weight: bold;
}

.cajas-result {
  display: inline-block;
  text-align: center;
  font-size: 16px;
  font-weight: bold;
  color: #2196F3;
  min-width: 40px;
  line-height: 1.4;
}

.cajas-result:not([data-granja]) {
  color: #4CAF50;
}

.cajas-result.cajas-faltantes {
  position: relative;
  background: linear-gradient(135deg, #ff9800 0%, #ff5722 100%);
  color: white;
  padding: 6px 12px;
  border-radius: 6px;
  font-weight: 600;
  box-shadow: 0 2px 4px rgba(255, 152, 0, 0.3);
  min-width: 60px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
}

.cajas-result.cajas-faltantes::before {
  content: '📦';
  font-size: 0.9em;
  flex-shrink: 0;
}

/* Tooltip para explicar que se calculó con kilos faltantes */
.cajas-result.cajas-faltantes::after {
  content: 'Calculado con kilos faltantes (restando refrigerados)';
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.8);
  color: white;
  padding: 6px 8px;
  border-radius: 4px;
  font-size: 0.7em;
  font-weight: normal;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s ease;
  z-index: 1000;
  margin-bottom: 5px;
}

.cajas-result.cajas-faltantes:hover::after {
  opacity: 1;
}

/* Ajustes para impresión */
@media print {
  .rendimiento-box {
    border: none;
    background: none;
  }
  
  .cajas-result.cajas-faltantes {
    background: none !important;
    color: #000 !important;
    padding: 0 !important;
    box-shadow: none !important;
    border-radius: 0 !important;
  }
  
  .cajas-result.cajas-faltantes::before {
    display: none;
  }
  
  .cajas-result.cajas-faltantes::after {
    display: none !important;
  }
}

.resumen-header {
  background-color: #343a40;
  color: white;
  padding: 12px;
  border-radius: 4px;
  margin-bottom: 0;
}

.resumen-header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 15px;
  flex-wrap: wrap;
}

.resumen-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  flex: 1;
  justify-content: flex-end;
  min-width: 0;
}

.resumen-medidas-sacar-btn {
  background-color: #3760b0;
  color: #fff;
  border: none;
  padding: 8px 14px;
  border-radius: 20px;
  font-size: 0.9rem;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}

.medida-refri-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
  padding: 14px;
  margin: 12px 0;
  border: 1px solid #91d7d4;
  border-radius: 8px;
  background: #e8f8f7;
}

.medida-refri-form label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1 1 180px;
  min-width: 0;
  color: #126763;
}

.medida-refri-form input {
  width: 100%;
  box-sizing: border-box;
  min-height: 44px;
  padding: 8px;
  border: 1px solid #91d7d4;
  border-radius: 6px;
  font-size: 16px;
}

.medida-refri-error { flex-basis: 100%; margin: 0; color: #b42318; }

.resumen-refrigerados-btn {
  background-color: #0f9f9a;
  color: #fff;
  border: none;
  padding: 8px 14px;
  border-radius: 20px;
  font-size: 0.9rem;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}

.resumen-refrigerados-btn:hover:not(:disabled) {
  background-color: #087c78;
}

.resumen-refrigerados-btn:disabled {
  opacity: 0.65;
  cursor: wait;
}

.resumen-refrigerados-estado {
  margin: -4px 0 14px;
  padding: 9px 12px;
  border: 1px solid #91d7d4;
  border-radius: 8px;
  background: #e8f8f7;
  color: #126763;
  font-size: 0.9rem;
}

.resumen-refrigerados-estado.error {
  border-color: #efb0b0;
  background: #fff0f0;
  color: #a12626;
}

.resumen-medidas-sacar-btn:hover:not(:disabled) {
  background-color: #2a4a87;
}

.resumen-medidas-sacar-btn:disabled {
  opacity: 0.65;
  cursor: wait;
}

.resumen-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.resumen-tab-button {
  border: 1px solid #343a40;
  background: #fff;
  color: #343a40;
  border-radius: 20px;
  padding: 8px 12px;
  font-size: 0.9rem;
  cursor: pointer;
}

.resumen-tab-button.activo {
  background: #343a40;
  color: #fff;
}

.resumen-calculadora-panel {
  margin-bottom: 14px;
}

.resumen-dia-panel {
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 12px;
  background: #fff;
  color: #10182c;
  color-scheme: light;
}

/* El editor aplica el color del tema directamente a los títulos. */
.resumen-dia-panel > h4 {
  --rp-texto: #2c3e50;
}

.resumen-dia-total {
  margin: 6px 0;
  font-weight: 600;
}

.resumen-dia-table {
  width: 100%;
  color: inherit;
  border-collapse: collapse;
  margin-top: 8px;
  margin-bottom: 14px;
}

.resumen-dia-table th,
.resumen-dia-table td {
  border: 1px solid #ddd;
  padding: 8px;
  text-align: left;
}

.resumen-dia-table th {
  background: #f2f2f2;
}

.resumen-dia-estado {
  margin: 0;
  color: #4b5563;
}

.resumen-dia-estado.error {
  color: #b91c1c;
}

/* Inputs de rendimiento en tabla de resumen del día */
.resumen-rendimiento-input {
  width: 80px;
  min-width: 70px;
  max-width: 100px;
  padding: 4px 6px;
  font-size: 0.9rem;
  text-align: center;
  border: 1px solid #4CAF50;
  border-radius: 4px;
  outline: none;
}

.resumen-rendimiento-input:focus {
  border-color: #2e7d32;
  box-shadow: 0 0 0 1px rgba(46, 125, 50, 0.25);
}

@media (max-width: 375px) {
  .resumen-rendimiento-input {
    width: 60px;
    min-width: 55px;
    font-size: 0.8rem;
  }
}

@media print {
  .resumen-medidas {
    display: none; /* Ocultar en impresión */
  }
}

.preview-table td:first-child,
.preview-table td:nth-child(2),
.preview-table td:nth-child(3),
.preview-table td:nth-child(4) {
  font-size: 1.6em;
  line-height: 1;
  padding-top: 2px;
  padding-bottom: 2px;
  vertical-align: middle;
}

.preview-table td:first-child i {
  font-size: 0.7em;
  font-style: italic;
  vertical-align: super;
  margin-left: 2px;
}

/* Sufijo T (tara) en columna Kilos/Taras — mismo fondo blanco que la celda */
.preview-table .tara-marca {
  color: #212529;
  font-size: 0.7em;
  font-style: italic;
  vertical-align: super;
  margin-left: 2px;
  background-color: #ffffff;
}

.preview-table.compacto td:first-child,
.preview-table.compacto td:nth-child(2),
.preview-table.compacto td:nth-child(3),
.preview-table.compacto td:nth-child(4) {
  font-size: 1.6em;
  padding-top: 2px;
  padding-bottom: 2px;
}

/* Ajustar el tamaño de los elementos secundarios */
.proveedor-tag,
.etiqueta-tag,
.nota-tag {
  font-size: 0.6em;
  margin-top: 4px;
}

.nota-tag {
  display: block;
}

.proveedor-tag,
.etiqueta-tag {
  display: inline-block;
}

/* Ajustes responsivos */
@media (max-width: 375px) {
  .resumen-header-row {
    flex-direction: column;
    align-items: stretch;
  }

  .resumen-header-actions {
    flex-direction: column;
    align-items: stretch;
    width: 100%;
  }

  .resumen-tabs {
    width: 100%;
  }

  .resumen-tab-button {
    width: 100%;
  }

  .resumen-medidas-sacar-btn {
    width: 100%;
    text-align: center;
  }

  .preview-table td:first-child,
  .preview-table td:nth-child(2),
  .preview-table td:nth-child(3),
  .preview-table td:nth-child(4) {
    font-size: 1.4em;
  }
  
  .preview-table td {
    padding: 4px;
  }
  
  .proveedor-tag,
  .etiqueta-tag,
  .nota-tag {
    font-size: 0.5em;
  }
}

/* Asegurar que el tipo solo cambie el color */
.text-blue,
.text-blue.compact {
  color: #0000FF;
}

.medida-sombreada {
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}

.text-orange {
  color: #a64a00;
}

/* Estilos para los checkboxes */
.pedido-checkbox {
  width: 20px;
  height: 20px;
  cursor: pointer;
  border: 2px solid #237436;
  border-radius: 4px;
  appearance: none;
  -webkit-appearance: none;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto;
  transition: all 0.2s ease;
}

.pedido-checkbox:checked {
  background-color: #237436;
  position: relative;
}

.pedido-checkbox:checked::after {
  content: '✓';
  color: white;
  font-size: 14px;
  position: absolute;
}

.preview-table td:first-child {
  width: 40px;
  text-align: center;
  vertical-align: middle;
}

@media print {
  .pedido-checkbox {
    border: 2px solid #000;
  }
  
  .pedido-checkbox:checked {
    background-color: #000;
  }
}

@media (max-width: 375px) {
  .pedido-checkbox {
    width: 16px;
    height: 16px;
  }
  
  .pedido-checkbox:checked::after {
    font-size: 12px;
  }
}

/* Estilos para el total de kilos por cliente */
.total-cliente-row {
  background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
}

.total-cliente-row td {
  border-top: 2px solid #34495e !important;
  padding: 8px !important;
}

.total-kilos-cliente {
  font-weight: bold;
  font-size: 1.3em;
  color: #263b6a;
}

@media print {
  .total-kilos-cliente {
    -webkit-text-fill-color: #2c3e50;
    background: none;
  }
}

@media (max-width: 375px) {
  .total-kilos-cliente {
    font-size: 1.1em;
  }
}

.resumen-table tr.total-row {
  background-color: #f8f9fa;
  font-weight: bold;
}

.resumen-table tr.total-row td {
  border-top: 2px solid #000;
  padding: 12px 8px;
}

@media print {
  .resumen-table tbody td {
    background-color: #ffffff !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .resumen-table tbody tr.total-row td {
    background-color: #f8f9fa !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .resumen-table tr.total-row {
    background-color: #f8f9fa !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
}

/* Estilos para kilos refrigerados */
.total-kilos-cell {
  padding: 12px !important;
  min-width: 200px;
}

.kilos-container {
  display: flex !important;
  flex-direction: row !important;
  align-items: center !important;
  justify-content: flex-end !important;
  gap: 16px !important;
  width: 100% !important;
  flex-wrap: wrap !important;
  padding: 4px 0 !important;
}

.kilos-column {
  display: flex !important;
  align-items: center !important;
  justify-content: flex-end !important;
  min-width: fit-content !important;
  white-space: nowrap;
  margin: 0 4px;
}

.total-kilos-clickeable {
  font-weight: bold;
  color: #2c3e50;
  cursor: pointer;
  padding: 6px 12px;
  border-radius: 6px;
  transition: all 0.2s ease;
  background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%);
  border: 2px solid transparent;
  min-width: 80px;
  text-align: center;
  display: inline-block;
}

.total-kilos-clickeable:hover {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
  border-color: #667eea;
}

.total-kilos-clickeable:active {
  transform: translateY(0);
}

.kilos-refrigerados-column,
.kilos-faltantes-column {
  font-size: 0.95em;
}

.kilos-refrigerados {
  background: linear-gradient(135deg, #17a2b8 0%, #20c997 100%);
  color: white;
  padding: 6px 12px;
  border-radius: 12px;
  font-weight: 600;
  font-size: 0.9em;
  display: flex;
  align-items: center;
  gap: 6px;
  box-shadow: 0 2px 4px rgba(23, 162, 184, 0.3);
  white-space: nowrap;
}

.kilos-faltantes {
  background: linear-gradient(135deg, #dc3545 0%, #e74c3c 100%);
  color: white;
  padding: 5px 10px;
  border-radius: 10px;
  font-weight: 600;
  font-size: 0.85em;
  box-shadow: 0 2px 4px rgba(220, 53, 69, 0.3);
  white-space: nowrap;
}

.kilos-faltantes.suficientes {
  background: linear-gradient(135deg, #28a745 0%, #20c997 100%);
  box-shadow: 0 2px 4px rgba(40, 167, 69, 0.3);
}

.kilos-faltantes.suficientes::before {
  content: '✓ ';
}

.kilos-faltantes.sobra {
  background: linear-gradient(135deg, #17a2b8 0%, #20c997 100%);
  box-shadow: 0 2px 4px rgba(23, 162, 184, 0.3);
}



/* Responsive para kilos refrigerados - Solo en pantallas muy pequeñas */
@media (max-width: 320px) {
  .kilos-container {
    flex-direction: column !important;
    align-items: flex-end !important;
    gap: 4px !important;
  }
  
  .kilos-column {
    justify-content: flex-end !important;
    width: 100% !important;
  }
}

@media (max-width: 375px) {
  .kilos-container {
    gap: 8px !important;
  }
  
  .kilos-column {
    margin: 0 2px;
  }
  
  .total-kilos-clickeable {
    padding: 5px 10px;
    font-size: 0.85em;
    min-width: 70px;
  }
  
  .kilos-refrigerados-column,
  .kilos-faltantes-column {
    font-size: 0.85em;
  }
  
  .kilos-refrigerados {
    font-size: 0.8em;
    padding: 4px 8px;
    gap: 4px;
  }
  
  .kilos-faltantes {
    font-size: 0.75em;
    padding: 3px 6px;
  }
}

/* Ocultar kilos refrigerados en impresión */
@media print {
  .kilos-refrigerados-column,
  .kilos-faltantes-column {
    display: none;
  }
  
  .kilos-container {
    justify-content: flex-start;
  }
  
  .total-kilos-clickeable {
    background: none !important;
    color: #000 !important;
    border: none !important;
    box-shadow: none !important;
    transform: none !important;
    cursor: default;
    padding: 0;
  }
  
  .total-kilos-clickeable:hover {
    background: none !important;
    color: #000 !important;
    transform: none !important;
    box-shadow: none !important;
  }
}

/* El resumen se apila en móvil para mantener las cajas siempre a la vista. */
@media screen and (max-width: 768px) {
  .resumen-medidas {
    width: 100%;
    min-width: 0;
    margin-top: 20px;
  }

  .resumen-header-row {
    flex-direction: column;
    align-items: stretch;
  }

  .resumen-header {
    font-size: 20px;
    padding: 12px;
  }

  .resumen-header-actions,
  .resumen-tabs {
    width: 100%;
    justify-content: flex-start;
  }

  .resumen-header-actions > button,
  .resumen-tab-button {
    flex: 1 1 140px;
    min-height: 44px;
    white-space: normal;
  }

  .resumen-table,
  .resumen-table tbody {
    display: block;
    min-width: 0;
  }

  .resumen-table thead {
    display: none;
  }

  .resumen-table tr {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin-bottom: 12px;
    border: 1px solid #ddd;
    border-radius: 10px;
    overflow: hidden;
    background: #fff;
  }

  .resumen-table tbody tr td:nth-child(n) {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    width: auto;
    min-width: 0;
    padding: 10px;
    border: 0;
    border-bottom: 1px solid #eee;
    overflow-wrap: anywhere;
    font-size: 16px;
  }

  .resumen-table td::before {
    content: attr(data-label);
    color: #596675;
    font-size: 13px;
    font-weight: 600;
  }

  .resumen-table td:nth-child(-n+3) {
    grid-column: 1 / -1;
  }

  .resumen-table td:first-child {
    background: #343a40;
    color: #fff;
    font-size: 18px;
    font-weight: bold;
  }

  .resumen-table td:first-child::before {
    content: none;
  }

  .resumen-table td.total-kilos-cell .kilos-container {
    justify-content: center !important;
    flex-direction: row !important;
    gap: 8px !important;
  }

  .resumen-table .kilos-column {
    min-width: 0 !important;
    width: auto !important;
    margin: 0;
    white-space: normal;
  }

  .resumen-table .kilos-column span {
    white-space: normal;
  }

  .resumen-table .rendimientos-column {
    width: 100%;
    flex-wrap: wrap;
    gap: 12px;
  }

  .resumen-table .rendimiento-box {
    width: 88px;
    min-width: 88px;
    max-width: 88px;
    min-height: 44px;
    font-size: 16px;
  }

  .resumen-table .checkbox-group {
    flex-wrap: wrap;
    gap: 4px;
    padding: 0;
  }

  .resumen-table .checkbox-group label {
    min-height: 44px;
    padding: 4px 6px;
  }

  .resumen-table td:last-child {
    background: #eef8f0;
  }

  .resumen-table .cajas-result {
    font-size: 22px;
  }

  .resumen-table .cajas-result.cajas-faltantes {
    min-width: 0;
    white-space: normal;
  }

  .resumen-table .cajas-result.cajas-faltantes::after {
    display: none;
  }

  .resumen-table tr.total-row {
    display: flex;
    justify-content: space-between;
    background: #f8f9fa;
  }

  .resumen-table tr.total-row td {
    background: transparent;
    color: #212529;
    border: 0;
    padding: 12px;
    font-size: 18px;
  }

  .resumen-table tr.total-row td::before,
  .resumen-table tr.total-row td:nth-child(n+3) {
    display: none;
  }
}

</style> 

<style scoped>
.resumen-con-refri { max-width: 1200px; margin: 30px auto 0; }
.resumen-con-refri.con-refri { display: grid; grid-template-columns: minmax(0, 1fr) 310px; gap: 24px; align-items: start; }
.resumen-con-refri > .resumen-medidas { width: 100%; min-width: 0; margin-top: 0; }
.refri-anterior { margin-top: 0; border: 1px solid #53c9c8; border-radius: 16px; overflow: hidden; background: #f5fffd; color: #193e43; box-shadow: 0 12px 28px #001d3933; }
.refri-anterior-header { display: flex; align-items: center; gap: 12px; padding: 20px 18px; background: linear-gradient(120deg, #087e8b, #119d8b); color: white; }
.refri-anterior-icono { font-size: 28px; }
.refri-anterior-header h3 { margin: 0; font-size: 18px; line-height: 1.3; text-align: left; background: none; padding: 0; color: white; }
.refri-anterior-header p { margin: 5px 0 0; font-size: 14px; color: #defffa; }
.refri-anterior-descripcion { margin: 0; padding: 16px 18px 8px; font-size: 13px; line-height: 1.5; }
.refri-anterior-lista { list-style: none; margin: 0; padding: 0 18px; }
.refri-anterior-lista li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 16px 0; border-bottom: 1px solid #d2e9e5; }
.refri-anterior-producto { min-width: 0; overflow-wrap: anywhere; }
.refri-anterior-producto strong { display: block; font-size: 18px; }
.refri-anterior-producto small { display: block; margin-top: 4px; color: #506b70; font-size: 12px; }
.refri-anterior-kilos { flex-shrink: 0; font-size: 20px; font-weight: 700; color: #087e80; font-variant-numeric: tabular-nums; }
.refri-anterior-kilos small { font-size: 12px; }
.refri-anterior-total { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 14px 12px 0; padding: 14px 10px; background: #ddf3ec; border-radius: 8px; font-size: 13px; }
.refri-anterior-total strong { font-size: 18px; white-space: nowrap; }
.refri-anterior-nota { margin: 12px 18px 16px; font-size: 11px; color: #506b70; }
.refri-anterior-error { max-width: 1200px; margin: 12px auto; color: #9e3019; background: #fff2e9; padding: 12px; }
@media (max-width: 1050px) {
  .resumen-con-refri.con-refri { grid-template-columns: minmax(0, 1fr); }
  .refri-anterior { width: 100%; max-width: 800px; margin: 0 auto; }
}
@media print { .refri-anterior, .refri-anterior-error { display: none !important; } }

.medidas-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  width: 100%;
  min-width: 0;
  align-items: stretch;
}

.medidas-vacio {
  grid-column: 1 / -1;
  margin: 0;
  padding: 14px;
  border: 1px dashed #c5d0d6;
  border-radius: 16px;
  background: #fff;
  color: #5c6e78;
  text-align: center;
  font-size: 13px;
}

.medidas-total-general {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 8px;
  margin: 0;
  padding: 12px 14px;
  background: #f8f9fa;
  color: #212529;
  border: 1px solid rgba(28, 43, 51, 0.12);
  border-radius: 18px;
  box-shadow: 0 6px 16px rgba(16, 32, 48, 0.08);
  font-weight: 800;
}

.medidas-total-general.con-maquila {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.medidas-total-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  gap: 4px;
  text-align: center;
}

.medidas-total-label,
.medidas-total-unidad {
  font-size: 0.75em;
}

.medidas-total-valor {
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}

@media screen {
  .medidas-total-general {
    font-size: 24px;
  }
}

.medidas-total-general strong {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: baseline;
  min-width: 0;
  max-width: 100%;
  gap: 0 0.25em;
  font-variant-numeric: tabular-nums;
}

@media (min-width: 768px) {
  .medidas-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }
}

@media (min-width: 1100px) {
  .medidas-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media print {
  .medidas-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
}
</style>

<style scoped>
.medidas-color-toggle {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  width: fit-content;
  max-width: 100%;
  min-height: 48px;
  margin: 12px auto;
  padding: 10px 14px;
  border: 1px solid #587563;
  border-radius: 8px;
  background: #07110c;
  color: #eefcf3;
  font: 1rem/1.5 Arial, sans-serif;
  cursor: pointer;
}
.medidas-color-toggle input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
}
.medidas-color-track {
  position: relative;
  width: 46px;
  height: 26px;
  flex-shrink: 0;
  border: 1px solid #b6c9bd;
  border-radius: 16px;
  background: #46584d;
}
.medidas-color-track::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
}
.medidas-color-toggle input:checked + .medidas-color-track { background: #39f6a0; border-color: #39f6a0; }
.medidas-color-toggle input:checked + .medidas-color-track::after { left: 23px; background: #07110c; }
.medidas-color-toggle input:focus-visible + .medidas-color-track { outline: 3px solid #ffc247; outline-offset: 3px; }
.medidas-color-toggle input:disabled ~ span { opacity: .65; cursor: wait; }
.medidas-color-state { color: #c5ddce; font-weight: 700; }
.medidas-color-toggle-modal { margin: 12px 20px; }
@media print { .medidas-color-toggle { display: none !important; } }
</style>
