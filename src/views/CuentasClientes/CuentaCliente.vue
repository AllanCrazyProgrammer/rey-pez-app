<template>
  <div v-color-cliente="clienteId" class="rp-cuenta cuenta-cliente-container" :class="{ 'cuenta-catarro-ui': clienteId === 'catarro', 'cuenta-lorena-ui': clienteId === 'veronica', 'cuenta-moderna-ui': ['catarro', 'veronica'].includes(clienteId), 'mostrando-ganancias': clienteId === 'veronica' && pestanaCuenta === 'ganancias' }">
    <div v-if="isSaving && !showSaveMessage" class="auto-save-indicator">
      <span class="save-dot"></span> Guardando...
    </div>

    <div class="back-button-container">
      <BackButton :to="config.backPath" />
      <PreciosHistorialModal :clienteActual="config.clienteId" :compact="clienteId === 'veronica'" />
      <StashModalV2 :cliente="config.clienteId" :antes-de-abrir="clienteId === 'catarro' ? prepararStashCatarro : null" />
    </div>
    <p v-if="cargandoCatarro" role="status">Calculando los saldos de Catarro…</p>
    <div v-if="errorCatarro" role="alert" class="aviso-catarro">
      {{ errorCatarro }}
      <button type="button" class="secondary-button" @click="recargarCatarro">Recargar cuenta</button>
    </div>
    <template v-if="!cargandoCatarro && !faltaCuentaCatarro">
    <p v-if="cuentaDuplicadaCatarro" class="aviso-catarro" role="alert">
      Ya hay una nota para esta fecha.
      <router-link :to="'/cuentas-catarro/' + cuentaDuplicadaCatarro.id + '?edit=true'">Abrir nota existente</router-link>
    </p>
    <header class="cabecera-cuenta">
    <h1>{{ clienteId === 'veronica' ? 'Cuentas de Lorena' : config.titulo }}</h1>

    <div v-if="!['catarro', 'veronica'].includes(clienteId)" class="precios-button-container">
      <PreciosClienteButton :clienteId="config.clienteId" />
    </div>

    <div class="fecha-actual" :class="{ 'bloque-sin-nota': config.features.verificarEmbarques && faltaNotaCliente }">
      <div class="fecha-input">
        <label v-if="['catarro', 'veronica'].includes(clienteId)" for="fecha-cuenta-cliente" class="fecha-label">Fecha de la cuenta</label>
        <input
          id="fecha-cuenta-cliente"
          type="date"
          v-model="fechaSeleccionada"
          :class="{ 'fecha-sin-nota': config.features.verificarEmbarques && faltaNotaCliente }"
          :disabled="isNotaLocked || (clienteId === 'catarro' && !!$route.params.id)"
        >
      </div>
      <div class="fecha-display" :class="{ 'fecha-sin-nota': config.features.verificarEmbarques && faltaNotaCliente }">
        {{ fechaFormateada }}
      </div>
      <p v-if="config.features.verificarEmbarques && faltaNotaCliente" class="alerta-sin-nota">
        Existe un embarque sin nota para este día.
      </p>
    </div>
    </header>

    <!-- Lorena: pestañas Cuenta / Ganancias del día -->
    <div v-if="clienteId === 'veronica'" class="pestanas-cuenta" role="tablist">
      <button
        type="button"
        role="tab"
        :aria-selected="pestanaCuenta === 'cuenta'"
        :class="{ activa: pestanaCuenta === 'cuenta' }"
        @click="pestanaCuenta = 'cuenta'"
      >Cuenta</button>
      <button
        type="button"
        role="tab"
        :aria-selected="pestanaCuenta === 'ganancias'"
        :class="{ activa: pestanaCuenta === 'ganancias' }"
        @click="pestanaCuenta = 'ganancias'"
      >💰 Ganancias del día</button>
    </div>
    <GananciasDiaLorena
      v-if="clienteId === 'veronica' && pestanaCuenta === 'ganancias'"
      :fecha="fechaSeleccionada"
      class="panel-ganancias-dia"
    />

    <!-- Nota lock — solo Veronica -->
    <div v-if="config.features.notaLock" class="nota-lock card">
      <div class="nota-lock-info">
        <span class="nota-lock-label">Edición de nota:</span>
        <span :class="['nota-lock-status', notaBloqueada ? 'bloqueada' : 'desbloqueada']">
          {{ notaBloqueada ? 'Bloqueada' : 'Desbloqueada' }}
        </span>
      </div>
      <button class="nota-lock-btn" @click="toggleBloqueoNota">
        {{ notaBloqueada ? 'Desbloquear edición' : 'Bloquear edición' }}
      </button>
      <p class="nota-lock-help">
        El bloqueo impide cambios en kilos, medidas, costos y fletes. Los abonos siguen editables.
      </p>
    </div>

    <div v-if="!['catarro', 'veronica'].includes(clienteId)" class="input-section card">
      <h2>Ingresar Datos</h2>
      <div class="input-row">
        <input v-model.number="newItem.kilos" type="number" placeholder="Kilos" inputmode="decimal" pattern="[0-9]*" class="responsive-input" :disabled="isNotaLocked">
        <input v-model="newItem.medida" type="text" placeholder="Medida" class="responsive-input" :disabled="isNotaLocked">
        <input v-model.number="newItem.costo" type="number" placeholder="Costo" inputmode="decimal" pattern="[0-9]*" class="responsive-input" :disabled="isNotaLocked">
        <input v-model.number="newItem.precioVenta" type="number" placeholder="Precio Venta" inputmode="decimal" pattern="[0-9]*" class="responsive-input" :disabled="isNotaLocked">
        <button @click="addItem" :disabled="isNotaLocked">Agregar</button>
      </div>
    </div>

    <div v-if="!['catarro', 'veronica'].includes(clienteId)" class="toggle-costos-row">
      <button class="toggle-costos-btn" @click="mostrarTablaCostos = !mostrarTablaCostos">
        {{ mostrarTablaCostos ? 'Ocultar tabla de costos' : 'Mostrar tabla de costos' }}
      </button>
    </div>

    <div v-if="!['catarro', 'veronica'].includes(clienteId) && mostrarTablaCostos" class="table-card table-responsive">
      <table class="tabla-principal">
        <thead>
          <tr>
            <th>Kilos</th>
            <th>Medida</th>
            <th>Costo</th>
            <th>Total</th>
            <th class="desktop-only">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, index) in items" :key="index" @longpress="showMobileActionsModal(index)">
            <td @click="editField(index, 'kilos')" @touchstart="startLongPress(index, 'kilos')" @touchend="endLongPress">
              {{ editingField.index === index && editingField.field === 'kilos' ? '' : formatNumber(item.kilos) }}
              <input
                v-if="editingField.index === index && editingField.field === 'kilos'"
                v-model.number="item.kilos"
                type="number"
                @blur="finishEditing"
                @keyup.enter="finishEditing"
                ref="editInput"
                :disabled="isNotaLocked"
              >
            </td>
            <td @click="editField(index, 'medida')" @touchstart="startLongPress(index, 'medida')" @touchend="endLongPress">
              {{ editingField.index === index && editingField.field === 'medida' ? '' : item.medida }}
              <input
                v-if="editingField.index === index && editingField.field === 'medida'"
                v-model="item.medida"
                type="text"
                @blur="finishEditing"
                @keyup.enter="finishEditing"
                ref="editInput"
                :disabled="isNotaLocked"
              >
            </td>
            <td @click="editField(index, 'costo')" @touchstart="startLongPress(index, 'costo')" @touchend="endLongPress">
              {{ editingField.index === index && editingField.field === 'costo' ? '' : '$' + formatNumber(item.costo) }}
              <input
                v-if="editingField.index === index && editingField.field === 'costo'"
                v-model.number="item.costo"
                type="number"
                @blur="finishEditing"
                @keyup.enter="finishEditing"
                ref="editInput"
                :disabled="isNotaLocked"
              >
            </td>
            <td>${{ formatNumber(item.total) }}</td>
            <td class="action-column desktop-only">
              <button @click="removeItem(index)" class="delete-btn" :disabled="isNotaLocked">Eliminar</button>
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="total">
            <td colspan="3" class="text-right"><strong>Total General Costo:</strong></td>
            <td><strong>${{ formatNumber(totalGeneral) }}</strong></td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>

    <div class="venta-encabezado">
      <h2>{{ clienteId === 'catarro' ? 'Detalle de venta' : 'Precios de Venta' }}</h2>
      <div class="add-product-button">
        <button @click="showAddProductModal = true" :disabled="isNotaLocked">Agregar Producto</button>
      </div>
    </div>
    <div class="table-card table-responsive">
      <table class="tabla-venta">
        <thead>
          <tr>
            <th>Kilos</th>
            <th>Medida</th>
            <th>Precio</th>
            <th>Total</th>
            <th v-if="mostrarGanancias" class="desktop-only">Ganancias</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, index) in itemsVenta" :key="index" :class="{ 'medida-con-cabeza': clienteId === 'veronica' && esMedidaConCabeza(item.medida) }" @click="toggleGananciasMobile(index)">
            <td @click="editKilos(index)" @touchstart="startLongPress(index)" @touchend="endLongPress">
              {{ editingKilosIndex === index ? '' : formatNumber(item.kilosVenta) }}
              <input
                v-if="editingKilosIndex === index"
                v-model.number="item.kilosVenta"
                type="number"
                @blur="finishEditingKilos"
                @keyup.enter="finishEditingKilos"
                ref="kilosInput"
              >
            </td>
            <td>
              <!-- Otilio: con checkbox de verificación -->
              <div v-if="config.features.verificacionCheckbox" class="medida-container">
                <span>{{ item.medida }}</span>
                <input
                  type="checkbox"
                  :checked="item.verificado"
                  @change="toggleVerificacion(index, $event)"
                  class="verificacion-checkbox"
                  :title="item.verificado ? 'Medida verificada' : 'Marcar como verificada'"
                >
              </div>
              <span v-else>{{ item.medida }}</span>
            </td>
            <td>
              <input
                v-model.number="item.precioVenta"
                type="number"
                @input="calcularTotalVenta(index)"
                class="precio-venta-input"
                :aria-label="'Precio de venta de ' + item.medida"
                inputmode="decimal"
                pattern="[0-9]*"
                :disabled="isNotaLocked"
              >
            </td>
            <td>${{ formatNumber(item.totalVenta) }}</td>
            <td v-if="mostrarGanancias" :class="{ 'desktop-only': true, 'ganancia-positiva': item.ganancia > 0, 'ganancia-negativa': item.ganancia < 0 }">
              ${{ formatNumber(item.ganancia) }}
            </td>
          </tr>
          <tr v-if="mostrarGanancias && selectedRowIndex !== null" class="mobile-only ganancia-row">
            <td colspan="4">
              <strong>Ganancias:</strong>
              <span :class="{ 'ganancia-positiva': itemsVenta[selectedRowIndex].ganancia > 0, 'ganancia-negativa': itemsVenta[selectedRowIndex].ganancia < 0 }">
                ${{ formatNumber(itemsVenta[selectedRowIndex].ganancia) }}
              </span>
            </td>
          </tr>
        </tbody>
        <tfoot>
          <tr class="total">
            <td colspan="3" class="text-right"><strong>Total General Venta:</strong></td>
            <td><strong>${{ formatNumber(totalGeneralVenta) }}</strong></td>
            <td v-if="mostrarGanancias" class="desktop-only"><strong>${{ formatNumber(gananciaTotal) }}</strong></td>
          </tr>
        </tfoot>
      </table>
    </div>

    <div v-if="mostrarGanancias" class="ganancia-del-dia">
      <h3>Ganancia del Día</h3>
      <p :class="{ 'ganancia-positiva': gananciaDelDia > 0, 'ganancia-negativa': gananciaDelDia < 0 }">
        ${{ formatNumber(gananciaDelDia) }}
      </p>
    </div>

    <div class="gestion-cuenta">
    <div class="movimientos-cuenta">
    <h2 v-if="clienteId !== 'veronica'">{{ clienteId === 'catarro' ? 'Saldo anterior y fletes' : 'Saldo pendiente' }}</h2>
    <div v-if="clienteId !== 'veronica'" class="saldo-pendiente card">
      <div class="input-row verificacion-saldo-row">
        <span :class="{ 'saldo-a-favor': saldoAnteriorAFavor }">{{ saldoAnteriorAFavor ? 'Saldo a favor' : 'Saldo Acumulado Anterior' }}: ${{ formatNumber(saldoAnteriorAFavor ? -saldoAcumuladoAnterior : saldoAcumuladoAnterior) }}</span>
        <div v-if="clienteId !== 'catarro'" class="verificacion-saldo">
          <input
            v-model.number="saldoAnteriorEsperado"
            type="number"
            placeholder="Verificar con nota física"
            class="verificacion-input"
            inputmode="decimal"
          >
          <span v-if="saldoAnteriorDiscrepancia === 0" class="verificacion-ok">✓ Coincide</span>
          <span v-else-if="saldoAnteriorDiscrepancia !== null" class="verificacion-error">
            ⚠ Diferencia: ${{ formatNumber(saldoAnteriorDiscrepancia) }}
          </span>
        </div>
      </div>
      <div class="input-row" v-for="(cobro, index) in cobros" :key="index">
        <input v-model="cobro.descripcion" type="text" placeholder="Flete" aria-label="Descripción del flete" class="responsive-input" :disabled="isNotaLocked">
        <input v-model="cobro.monto" type="number" placeholder="Monto" aria-label="Monto del flete" class="responsive-input" :disabled="isNotaLocked">
        <button @click="removeCobro(index)" class="delete-btn" :disabled="isNotaLocked">Eliminar</button>
      </div>
      <button @click="addCobro" class="add-btn" :disabled="isNotaLocked">Agregar Flete</button>
    </div>

    <template v-if="!['catarro', 'veronica'].includes(clienteId)">
      <h2>Correcciones</h2>
      <div class="correcciones card">
        <div class="input-row" v-for="(correccion, index) in correcciones" :key="index">
          <input v-model="correccion.descripcion" type="text" placeholder="Descripción (ej: SI 406x5)" class="responsive-input" :disabled="isNotaLocked">
          <input v-model.number="correccion.monto" type="number" placeholder="Monto" class="responsive-input" :disabled="isNotaLocked">
          <button @click="removeCorreccion(index)" class="delete-btn" :disabled="isNotaLocked">Eliminar</button>
        </div>
        <button @click="addCorreccion" class="add-btn correccion-btn" :disabled="isNotaLocked">Agregar Corrección</button>
      </div>
    </template>

    <h2 class="titulo-abonos">Abonos</h2>
    <div class="abonos card">
      <div v-if="clienteId === 'catarro' && abonos.length" class="abonos-etiquetas" aria-hidden="true">
        <span>Descripción del abono</span><span>Monto ($)</span><span></span>
      </div>
      <div v-if="clienteId !== 'catarro' && $route.params.id && !config.features.abonosGenerales" class="abonos-tools">
        <button @click="reacomodarAbonosPosteriores" class="secondary-button" type="button">
          Reacomodar abonos posteriores
        </button>
      </div>
      <div class="abono-fila" v-for="(abono, index) in abonos" :key="index">
        <SelectorMetodoPagoCatarro
          v-if="clienteId === 'catarro' && abonoUsaMetodoPago(abono)"
          :metodo="abono.metodoPago"
          :otro="abono.metodoPagoOtro"
          :error="errorMetodoAbono(index)"
          @cambiar="cambiarMetodoAbono(index, $event)"
        />
        <div class="input-row">
          <input v-model="abono.descripcion" type="text" placeholder="Descripción" aria-label="Descripción del abono" class="responsive-input" @focus="abonoDescripcionEnFoco = index" @blur="cerrarDescripcionAbono(index)">
          <input v-model.number="abono.monto" type="number" placeholder="Monto" aria-label="Monto del abono" class="responsive-input"
            :min="clienteId === 'catarro' ? '0.01' : null" :step="clienteId === 'catarro' ? '0.01' : null" inputmode="decimal">
          <button @click="removeAbono(index)" class="delete-btn">Eliminar</button>
        </div>
      </div>
      <button @click="addAbono" class="add-btn">Agregar Abono</button>
    </div>

    </div>
    <div class="resumen-cuenta">
    <h2 v-if="['catarro', 'veronica'].includes(clienteId)">Resumen de la cuenta</h2>
    <div v-if="resumenNotaCatarro" class="aviso-catarro" aria-live="polite">
      <span>Pendiente de esta nota <strong>${{ formatNumber(resumenNotaCatarro.pendienteNota) }}</strong></span>
      <span>{{ resumenNotaCatarro.actual < 0 ? 'A favor en cuentas actuales' : 'Pendiente en cuentas actuales' }}
        <strong>${{ formatNumber(Math.abs(resumenNotaCatarro.actual)) }}</strong></span>
    </div>
    <table class="tabla-saldo" :class="{ 'cuenta-catarro': clienteId === 'catarro' }">
      <tr v-if="!sinSaldoAnteriorCatarro || cobros.length > 0" class="saldo-hoy">
        <td>Saldo Hoy</td>
        <td>${{ formatNumber(totalGeneralVenta) }}</td>
      </tr>
      <tr v-for="(cobro, index) in cobros" :key="index" class="flete">
        <td>{{ descripcionFlete(cobro.descripcion) }}</td>
        <td>-${{ formatNumber(cobro.monto) }}</td>
      </tr>
      <tr v-if="cobros.length > 0 || sinSaldoAnteriorCatarro" class="subtotal-neto-row subtotal" :class="{ 'total-catarro-principal': sinSaldoAnteriorCatarro }">
        <td>{{ sinSaldoAnteriorCatarro ? 'Total de hoy' : 'Subtotal' }}</td>
        <td>${{ formatNumber(subtotalSinFlete) }}</td>
      </tr>
      <tr v-if="!sinSaldoAnteriorCatarro" class="saldo-anterior" :class="{ 'saldo-a-favor': saldoAnteriorAFavor }">
        <td>{{ saldoAnteriorAFavor ? 'Saldo a favor' : 'Saldo Acumulado Anterior' }}</td>
        <td>${{ formatNumber(saldoAnteriorAFavor ? -saldoAcumuladoAnterior : saldoAcumuladoAnterior) }}</td>
      </tr>
      <tr v-if="!sinSaldoAnteriorCatarro" class="subtotal-neto-row" :class="{ 'total-catarro-principal': clienteId === 'catarro' }">
        <td><strong>{{ etiquetaTotalHoy }}</strong></td>
        <td><strong>${{ formatNumber(totalSinAbono) }}</strong></td>
      </tr>
      <template v-if="clienteId !== 'veronica'">
        <tr v-for="(correccion, index) in correcciones" :key="'correccion-'+index" class="correccion-row correccion">
          <td>{{ correccion.descripcion }} (Corrección)</td>
          <td>-${{ formatNumber(correccion.monto) }}</td>
        </tr>
      </template>
      <tr v-for="(abono, index) in abonos" :key="'abono-'+index" class="abono">
        <td>{{ abono.descripcion }} (Abono)</td>
        <td>-${{ formatNumber(abono.monto) }}</td>
      </tr>
      <tr v-if="mostrarSaldoFinal" class="total" :class="{ highlight: clienteId === 'catarro', pendiente: clienteId === 'catarro' && nuevoSaldoAcumulado > 0, 'saldo-a-favor': clienteId === 'catarro' && nuevoSaldoAcumulado < 0 }">
        <td>{{ etiquetaSaldoFinal }}</td>
        <td>${{ formatNumber(clienteId === 'catarro' && nuevoSaldoAcumulado < 0 ? -nuevoSaldoAcumulado : nuevoSaldoAcumulado) }}</td>
      </tr>
      <tr v-if="desglosarPendienteCatarro" class="total-catarro-principal saldo-nota">
        <td>Pendiente de esta nota</td>
        <td>${{ formatNumber(resumenNotaCatarro.pendienteNota) }}</td>
      </tr>
    </table>

    <div class="button-container">
      <button @click="guardarNota" class="save-button" :disabled="isGuardando || !!cuentaDuplicadaCatarro || !!errorCatarro">
        {{ isGuardando ? 'Guardando...' : 'Guardar Nota' }}
      </button>
      <button @click="imprimirTablas" class="print-button">Imprimir</button>
      <button v-if="clienteId === 'catarro'" type="button" @click="generarPdf" class="pdf-button" :disabled="generandoPdf">
        {{ generandoPdf ? 'Generando PDF…' : 'Generar PDF' }}
      </button>
    </div>
    </div>
    </div>

    <!-- Modal acciones móviles -->
    <div v-if="showMobileActions" class="mobile-actions-modal">
      <button @click="editItem(selectedItemIndex)" class="edit-btn">Editar</button>
      <button @click="removeItem(selectedItemIndex)" class="delete-btn">Eliminar</button>
      <button @click="cancelMobileActions">Cancelar</button>
    </div>

    <!-- Modal edición de item -->
    <div v-if="showEditModal" class="edit-modal">
      <h3>Editar Item</h3>
      <div class="input-row">
        <input v-model.number="editingItem.kilos" type="number" placeholder="Kilos" aria-label="Kilos" inputmode="decimal" pattern="[0-9]*" class="responsive-input">
        <input v-model="editingItem.medida" type="text" placeholder="Medida" class="responsive-input">
        <input v-model.number="editingItem.costo" type="number" placeholder="Costo" inputmode="decimal" pattern="[0-9]*" class="responsive-input">
      </div>
      <div class="button-row">
        <button @click="saveEditedItem">Guardar</button>
        <button @click="cancelEdit">Cancelar</button>
      </div>
    </div>

    <!-- Modal agregar producto -->
    <div v-if="showAddProductModal" class="modal">
      <div class="modal-content">
        <h3>Agregar Nuevo Producto</h3>
        <div class="input-row">
          <input v-model.number="newProduct.kilosVenta" type="number" placeholder="Kilos" aria-label="Kilos" inputmode="decimal" pattern="[0-9]*" class="responsive-input">
          <input v-model="newProduct.medida" type="text" aria-label="Medida" placeholder="Medida" class="responsive-input">
          <input v-model.number="newProduct.precioVenta" type="number" placeholder="Precio de Venta" aria-label="Precio de Venta" inputmode="decimal" pattern="[0-9]*" class="responsive-input">
        </div>
        <div class="button-row">
          <button @click="addNewProduct">Agregar</button>
          <button @click="showAddProductModal = false">Cancelar</button>
        </div>
      </div>
    </div>

    <div :class="['estado-cuenta', estadoCuenta.toLowerCase(), { 'no-pagado': estadoCuenta === 'No Pagado' }]">
      {{ estadoCuenta }}
    </div>

    <div class="guardar-container">
      <div class="observacion-container">
        <button @click="agregarObservacion" class="btn-agregar-observacion">
          <i class="fas fa-plus"></i> Agregar observación
        </button>
      </div>
      <div v-if="observacion" class="observacion-existente">
        <div class="observacion-header">
          <p class="observacion-titulo">Observación actual:</p>
          <div class="observacion-buttons">
            <button @click="editarObservacion" class="btn-editar">Editar</button>
            <button @click="eliminarObservacion" class="btn-eliminar" title="Eliminar observación">×</button>
          </div>
        </div>
        <p class="observacion-texto">{{ observacion }}</p>
      </div>
    </div>

    <!-- Modal observación -->
    <div v-if="showObservacionModal" class="modal-overlay">
      <div class="modal-content">
        <h3>{{ observacion ? 'Editar' : 'Agregar' }} Observación</h3>
        <textarea v-model="observacion" placeholder="Escribe tu observación aquí..." rows="4"></textarea>
        <div class="modal-buttons">
          <button @click="guardarObservacion" class="btn-guardar">Guardar</button>
          <button @click="cancelarObservacion" class="btn-cancelar">Cancelar</button>
        </div>
      </div>
    </div>

    <!-- Modal precio vacío — solo Veronica -->
    <div v-if="config.features.notaLock && showPrecioVentaVacioModal" class="modal-overlay">
      <div class="modal-content modal-alert">
        <h3>Precio de venta vacío</h3>
        <p>Hay un precio de venta vacío. Completa el campo antes de guardar o salir.</p>
        <div class="modal-buttons">
          <button @click="confirmarPrecioVentaVacio(false)" class="btn-cancelar">Revisar</button>
          <button @click="confirmarPrecioVentaVacio(true)" class="btn-guardar">Continuar</button>
        </div>
      </div>
    </div>

    </template>
    <div v-if="showSaveMessage && lastSaveMessage && lastSaveMessage !== 'Guardado automáticamente'" class="auto-save-message" role="status">
      {{ lastSaveMessage }}
    </div>
  </div>
</template>

<script>
import { db } from '@/firebase';
import {
  collection,
  getDocs,
  doc,
  deleteDoc,
  getDoc,
  writeBatch,
  query,
  where,
  orderBy,
  limit
} from 'firebase/firestore';
import BackButton from '@/components/layout/BackButton.vue';
import PreciosHistorialModal from '@/components/Precios/PreciosHistorialModal.vue';
import StashModalV2 from '@/components/Pedidos/StashModalV2.vue';
import PreciosClienteButton from '@/components/Precios/PreciosClienteButton.vue';
import GananciasDiaLorena from '@/components/Cuentas/GananciasDiaLorena.vue';
import { cargarGananciasLorenaDelDia } from '@/services/gananciasCuentaService';
import { formatNumber } from '@/utils/formatters';
import { normalizarFechaISO } from '@/utils/dateUtils';
import { redondearCentavos, sumarMontos } from '@/utils/dinero';
import { aperturaCatarro, documentoCatarro, encadenarSaldosCatarro, importePartidaCatarro, partidasVentaCatarro, saldoAnteriorCatarro,
  saldoDiaCatarro, ventaCatarro } from '@/utils/saldosCatarro';
import { confirmarCambiosCatarro, firmaCuentaCatarro } from '@/services/movimientosCatarro';
import {
  abonoCatarroParaGuardar,
  abonoUsaMetodoPago,
  aplicarMetodoPagoAbono,
  crearAbonoCatarro,
  normalizarAbonoCatarro,
  validarAbonosCatarro,
} from '@/utils/fechaAbonoCatarro';
import SelectorMetodoPagoCatarro from '@/components/Cuentas/SelectorMetodoPagoCatarro.vue';
import { idsDeCuenta } from '@/utils/cuentasPorEmbarque';
import { crearCuentaSegura as crearCuentaSeguraEnColeccion } from '@/services/EmbarqueCuentasService';
import {
  joselitoCuentas,
  veronicaCuentas,
  otilioCuentas,
  catarrosCuentas,
  otilioIndependienteCuentas,
} from '@/services/cuentas.service';
import { CLIENTES_CONFIG } from '@/constants/clientesConfig';
import { colorCliente, tintaCliente } from '@/constants/coloresClientes';
import { crearPdfCuentaCliente } from '@/utils/pdf/cuentaCliente';
import { entregarPdf } from '@/utils/pdf/delivery';

const SERVICE_MAP = {
  joselito: joselitoCuentas,
  veronica: veronicaCuentas,
  otilio: otilioCuentas,
  catarro: catarrosCuentas,
  otilioIndependiente: otilioIndependienteCuentas,
};

export default {
  name: 'CuentaCliente',
  components: { BackButton, PreciosHistorialModal, StashModalV2, PreciosClienteButton, SelectorMetodoPagoCatarro, GananciasDiaLorena },
  props: {
    clienteId: {
      type: String,
      required: true,
    },
  },
  data() {
    return {
      items: [],
      embarquesAlAbrir: null,
      newItem: { kilos: null, medida: '', costo: null, precioVenta: null },
      saldoAcumuladoAnterior: 0,
      cobros: [],
      correcciones: [],
      abonos: [],
      abonoDescripcionEnFoco: null,
      mostrarErroresMetodoPago: false,
      cuentasCatarro: [],
      cargandoCatarro: false,
      faltaCuentaCatarro: false,
      errorCatarro: '',
      ventaSinPartidas: 0,
      saldoAnteriorEsperado: null,
      fechaSeleccionada: this.obtenerFechaActual(),
      // Lorena: 'cuenta' | 'ganancias'
      pestanaCuenta: 'cuenta',
      showMobileActions: false,
      selectedItemIndex: null,
      presionTimer: null,
      itemsVenta: [],
      showEditModal: false,
      editingItem: null,
      editingIndex: null,
      estadoPagado: false,
      editingKilosIndex: null,
      longPressTimer: null,
      editingField: { index: null, field: null },
      selectedRowIndex: null,
      showAddProductModal: false,
      newProduct: { kilosVenta: null, medida: '', precioVenta: null },
      autoSaveTimer: null,
      lastSavedData: null,
      saveQueue: [],
      isSaving: false,
      lastSaveTime: null,
      saveMinInterval: 5000,
      tieneObservacion: false,
      showObservacionModal: false,
      observacion: '',
      isGuardando: false,
      generandoPdf: false,
      lastSaveMessage: '',
      showSaveMessage: false,
      saveMessageTimer: null,
      // Veronica features
      notaBloqueada: true,
      faltaNotaCliente: false,
      showPrecioVentaVacioModal: false,
      accionPendiente: null,
      // Otilio features
      isSavingVerificacion: false,
      mostrarTablaCostos: false,
    };
  },
  computed: {
    mostrarGanancias() {
      return !['catarro', 'veronica'].includes(this.clienteId);
    },
    config() {
      return CLIENTES_CONFIG[this.clienteId] || {};
    },
    service() {
      return SERVICE_MAP[this.clienteId];
    },
    isNotaLocked() {
      return this.config.features && this.config.features.notaLock && this.notaBloqueada;
    },
    fechaFormateada() {
      const fecha = new Date(this.fechaSeleccionada + 'T00:00:00');
      const opciones = { year: 'numeric', month: 'long', day: 'numeric' };
      return fecha.toLocaleDateString('es-ES', opciones);
    },
    totalGeneral() {
      return this.items.reduce((sum, item) => sum + (item.total || 0), 0);
    },
    totalGeneralVenta() {
      if (this.clienteId === 'catarro') return ventaCatarro({ itemsVenta: this.itemsVenta, totalGeneralVenta: this.ventaSinPartidas });
      return this.itemsVenta.reduce((sum, item) => sum + (item.totalVenta || 0), 0);
    },
    totalSaldo() {
      if (this.clienteId === 'catarro') return this.nuevoSaldoAcumulado;
      const totalCobros = this.cobros.reduce((sum, c) => sum + (c.monto || 0), 0);
      const totalAbonos = this.abonos.reduce((sum, a) => sum + (a.monto || 0), 0);
      return this.saldoAcumuladoAnterior + this.totalGeneralVenta + totalCobros - totalAbonos;
    },
    nuevoSaldoAcumulado() {
      const saldo = (this.saldoAcumuladoAnterior || 0) + (this.totalDiaActual || 0);
      return this.clienteId === 'catarro' ? redondearCentavos(saldo) : saldo;
    },
    cuentaDuplicadaCatarro() {
      if (this.clienteId !== 'catarro' || this.$route.params.id || this.isSaving) return null;
      return this.cuentasCatarro.find(c => c.fecha === this.fechaSeleccionada);
    },
    resumenNotaCatarro() {
      if (this.clienteId !== 'catarro' || !this.fechaSeleccionada || this.faltaCuentaCatarro || this.cargandoCatarro || this.cuentaDuplicadaCatarro) return null;
      const id = this.$route.params.id || this.fechaSeleccionada;
      const cuenta = { id, fecha: this.fechaSeleccionada, totalGeneralVenta: this.totalGeneralVenta,
        saldoInicialCatarro: aperturaCatarro(this.cuentasCatarro.find(c => c.id === id)),
        cobros: this.cobros, correcciones: this.correcciones, abonos: this.abonos };
      const cadena = encadenarSaldosCatarro([...this.cuentasCatarro.filter(c => c.id !== id), cuenta]);
      const ultima = cadena[cadena.length - 1];
      return { pendienteNota: cadena.find(c => c.id === id).pendienteNota,
        actual: ultima.nuevoSaldoAcumulado, historica: ultima.id !== id };
    },
    gananciaDelDia() {
      const costoTotal = this.items.reduce((sum, item) => sum + (item.total || 0), 0);
      return (this.totalGeneralVenta || 0) - (costoTotal || 0);
    },
    saldoPendiente() {
      if (this.clienteId === 'catarro') return this.resumenNotaCatarro?.pendienteNota ?? 0;
      return this.totalGeneralVenta - this.abonos.reduce((sum, a) => sum + (a.monto || 0), 0);
    },
    estadoCuenta() {
      if (this.clienteId === 'catarro') return this.resumenNotaCatarro?.pendienteNota === 0 ? 'Pagado' : 'No Pagado';
      return this.nuevoSaldoAcumulado <= 0.01 ? 'Pagado' : 'No Pagado';
    },
    gananciaTotal() {
      return this.itemsVenta.reduce((sum, item) => sum + (item.ganancia || 0), 0);
    },
    subtotalSinFlete() {
      if (this.clienteId === 'catarro') return saldoDiaCatarro({ totalGeneralVenta: this.totalGeneralVenta, cobros: this.cobros });
      const totalCobros = this.cobros.reduce((sum, c) => sum + (parseFloat(c.monto) || 0), 0);
      return this.totalGeneralVenta - totalCobros;
    },
    totalSinAbono() {
      const total = this.subtotalSinFlete + this.saldoAcumuladoAnterior;
      return this.clienteId === 'catarro' ? redondearCentavos(total) : total;
    },
    sinSaldoAnteriorCatarro() {
      return this.clienteId === 'catarro' && redondearCentavos(this.saldoAcumuladoAnterior) === 0;
    },
    desglosarPendienteCatarro() {
      return this.resumenNotaCatarro && (this.resumenNotaCatarro.historica ||
        (this.cuentasCatarro.length && this.nuevoSaldoAcumulado !== this.resumenNotaCatarro.pendienteNota));
    },
    mostrarSaldoFinal() {
      return this.clienteId !== 'catarro' ||
        Math.round(this.nuevoSaldoAcumulado * 100) !== Math.round(this.totalSinAbono * 100);
    },
    saldoAnteriorAFavor() {
      return this.clienteId === 'catarro' && this.saldoAcumuladoAnterior < 0;
    },
    etiquetaTotalHoy() {
      if (this.clienteId !== 'catarro') return 'Total sin abono';
      return this.saldoAnteriorAFavor ? 'Total de hoy menos saldo a favor' : 'Total de hoy + pendiente';
    },
    etiquetaSaldoFinal() {
      if (this.clienteId !== 'catarro') return 'Nuevo Saldo Acumulado';
      if (this.resumenNotaCatarro?.historica && this.nuevoSaldoAcumulado < 0) return 'Saldo a favor al cierre';
      if (this.resumenNotaCatarro && this.nuevoSaldoAcumulado !== this.resumenNotaCatarro.pendienteNota && this.nuevoSaldoAcumulado >= 0) return 'Acumulado al cierre';
      return this.nuevoSaldoAcumulado < 0 ? 'Saldo a favor — se abonará a la siguiente nota' : 'Saldo pendiente';
    },
    saldoAnteriorDiscrepancia() {
      if (this.saldoAnteriorEsperado === null || this.saldoAnteriorEsperado === '') return null;
      const diff = Math.abs(parseFloat(this.saldoAnteriorEsperado) - this.saldoAcumuladoAnterior);
      return Math.round(diff * 100) / 100;
    },
    totalDiaActual() {
      if (this.clienteId === 'catarro') return saldoDiaCatarro({ totalGeneralVenta: this.totalGeneralVenta,
        cobros: this.cobros, correcciones: this.correcciones, abonos: this.abonos });
      const totalCobros = this.cobros.reduce((sum, c) => sum + (parseFloat(c.monto) || 0), 0);
      const totalCorrecciones = this.correcciones.reduce((sum, c) => sum + (parseFloat(c.monto) || 0), 0);
      const totalAbonos = this.abonos.reduce((sum, a) => sum + (parseFloat(a.monto) || 0), 0);
      return (this.totalGeneralVenta || 0) - totalCobros - totalCorrecciones - totalAbonos;
    },
  },
  watch: {
    fechaSeleccionada: {
      async handler(newFecha, oldFecha) {
        if (!newFecha || newFecha === oldFecha || this._cargandoCuenta) return;
        if (this.clienteId === 'catarro') {
          this.saldoAcumuladoAnterior = saldoAnteriorCatarro(this.cuentasCatarro, newFecha, this.$route.params.id);
          return;
        }
        await this.loadSaldoAcumuladoAnterior();
        if (this.config.features.verificarEmbarques) {
          await this.verificarNotaFaltante();
        }
        this.handleDataChange();
      },
    },
    items: { handler: 'handleDataChange', deep: true },
    itemsVenta: { handler: 'handleDataChange', deep: true },
    cobros: { handler: 'handleDataChange', deep: true },
    correcciones: { handler: 'handleDataChange', deep: true },
    abonos: { handler: 'handleDataChange', deep: true },
    observacion: 'handleDataChange',
  },
  async beforeRouteUpdate(to, from, next) {
    if (this.clienteId !== 'catarro' || from.params.id === to.params.id) return next();
    if (!await this.puedeSalirCatarro()) return next(false);
    next();
    this.$nextTick(() => {
      this._originalCatarro = null;
      this._firmaLocal = null;
      this.escucharCatarro();
    });
  },
  async beforeRouteLeave(to, from, next) {
    if (this.clienteId !== 'catarro' || (this._idCreadoCatarro && to.params.id === this._idCreadoCatarro)) return next();
    if (await this.puedeSalirCatarro()) return next();
    next(false);
  },
  async mounted() {
    if (this.clienteId === 'catarro') {
      window.addEventListener('beforeunload', this.avisarCambiosCatarro);
      return this.escucharCatarro();
    }
    const id = this.$route.params.id;
    const isEditing = this.$route.query.edit === 'true';
    if (id && isEditing) {
      await this.loadExistingCuenta(id);
    } else {
      await this.loadSaldoAcumuladoAnterior();
    }
    if (this.config.features.verificarEmbarques) {
      await this.verificarNotaFaltante();
    }
  },
  beforeDestroy() {
    window.removeEventListener('beforeunload', this.avisarCambiosCatarro);
    this._cancelarCatarro?.();
    clearTimeout(this.autoSaveTimer);
    clearTimeout(this.saveMessageTimer);
  },
  methods: {
    formatNumber,
    esMedidaConCabeza(medida) {
      return /\bc\s*\/\s*c\b/i.test(String(medida || ''));
    },

    async puedeSalirCatarro() {
      if (!this.isSaving && !this.cambiosCatarro()) return true;
      const guardado = (this.$route.params.id || this.isSaving) && await this.guardarCatarro();
      return guardado || confirm('Hay cambios sin guardar en esta cuenta. ¿Salir y descartarlos?');
    },

    avisarCambiosCatarro(evento) {
      if (!this.isSaving && !this.cambiosCatarro()) return;
      evento.preventDefault();
      evento.returnValue = '';
    },

    escucharCatarro() {
      this._cancelarCatarro?.();
      this.cargandoCatarro = true;
      this.errorCatarro = '';
      this.faltaCuentaCatarro = false;
      this._cancelarCatarro = this.service.subscribe({ orderBy: 'fecha', includeMetadataChanges: true }, snap => {
        const cuentas = snap.docs.map(documentoCatarro);
        this.cuentasCatarro = Object.freeze(cuentas);
        const id = this.$route.params.id;
        const actual = id && cuentas.find(c => c.id === id);
        if (id && !actual) {
          if (snap.metadata?.fromCache) return;
          this.errorCatarro = 'La nota ya no existe o no se pudo leer.';
          this.faltaCuentaCatarro = !this._originalCatarro;
          this.cargandoCatarro = false;
          return;
        }
        if (actual && !this.isSaving && (!this._originalCatarro ||
            firmaCuentaCatarro(actual) !== firmaCuentaCatarro(this._originalCatarro))) {
          if (this.cambiosCatarro()) {
            this.errorCatarro = 'La nota cambió en otro dispositivo. Tus cambios aún no se han guardado.';
          } else {
            this.mostrarCuentaCatarro(actual);
          }
        }
        this.saldoAcumuladoAnterior = saldoAnteriorCatarro(cuentas, this.fechaSeleccionada, id);
        if (this.cargandoCatarro && !this._firmaLocal) this._firmaLocal = this.firmaLocalCatarro();
        this.cargandoCatarro = false;
      }, () => {
        this.errorCatarro = 'No se pudieron actualizar los saldos. Revisa la conexión.';
        this.faltaCuentaCatarro = this.cargandoCatarro;
        this.cargandoCatarro = false;
      });
    },

    mostrarCuentaCatarro(data) {
      this._originalCatarro = data;
      this.fechaSeleccionada = data.fecha;
      this.items = (data.items || []).map(item => ({ ...item, total: (Number(item.kilos) || 0) * (Number(item.costo) || 0) }));
      this.itemsVenta = partidasVentaCatarro(data).map((item, i) => {
        const totalVenta = importePartidaCatarro(item);
        return { ...item, kilosVenta: item.kilosVenta ?? item.kilos ?? null, totalVenta,
          ganancia: totalVenta - (this.items[i]?.total || 0) };
      });
      this.ventaSinPartidas = this.itemsVenta.length ? 0 : ventaCatarro(data);
      for (const campo of ['cobros', 'correcciones', 'abonos']) {
        this[campo] = (data[campo] || []).map(movimiento => ({ ...movimiento }));
      }
      this.observacion = data.observacion || '';
      this.tieneObservacion = !!data.tieneObservacion;
      this._firmaLocal = this.firmaLocalCatarro();
    },

    recargarCatarro() {
      if (this.isSaving || (this.cambiosCatarro() && !confirm('¿Descartar los cambios sin guardar y recargar la cuenta?'))) return;
      clearTimeout(this.autoSaveTimer);
      this._originalCatarro = null;
      this._firmaLocal = null;
      this.escucharCatarro();
    },

    firmaLocalCatarro() {
      return JSON.stringify([this.fechaSeleccionada, this.items, this.itemsVenta, this.cobros,
        this.correcciones, this.abonos, this.tieneObservacion, this.observacion]);
    },

    cambiosCatarro() {
      return !!this._firmaLocal && this.firmaLocalCatarro() !== this._firmaLocal;
    },

    prepararStashCatarro() {
      if (this.cargandoCatarro || this.errorCatarro) return false;
      return this.cambiosCatarro() || this.isSaving ? this.guardarCatarro() : true;
    },

    datosCatarro() {
      const abonos = this.abonosParaPersistir();
      return {
        fecha: this.fechaSeleccionada,
        items: this.items.map(i => ({ ...i })),
        itemsVenta: this.itemsVenta.map((i, index) => {
          const totalVenta = importePartidaCatarro(i);
          return { ...i, totalVenta, ganancia: totalVenta - (this.items[index]?.total || 0) };
        }),
        cobros: this.cobros.map(c => ({ ...c })),
        correcciones: this.correcciones.map(c => ({ ...c })),
        abonos: abonos.map((a, i) => ({ ...a, monto: this._originalCatarro?.abonos?.[i]?.monto === a.monto
          ? a.monto : redondearCentavos(a.monto) })),
        totalGeneral: this.totalGeneral, totalGeneralVenta: this.totalGeneralVenta,
        gananciaDelDia: this.gananciaDelDia, tieneObservacion: this.tieneObservacion,
        observacion: this.observacion, ultimaActualizacion: new Date().toISOString(),
      };
    },

    // La salida, el botón y el temporizador esperan el mismo guardado. Si se edita
    // durante la escritura, se envía después la versión más reciente.
    async guardarCatarro() {
      clearTimeout(this.autoSaveTimer);
      if (this._guardandoCatarro) return this._guardandoCatarro;
      if (this.errorCatarro || this.cargandoCatarro || this.cuentaDuplicadaCatarro) return false;
      this.isSaving = true;
      this._guardandoCatarro = this.persistirCatarro().catch(error => {
        if (error.code === 'cuenta-modificada') this.errorCatarro = error.message;
        this.showMessage(error.esDuplicado ? 'Ya existe una cuenta en esta fecha. Abre la nota registrada.'
          : 'No se guardaron los cambios. ' + (error.message || 'Intenta otra vez.'), 6000);
        return false;
      }).finally(() => {
        this.isSaving = false;
        this._guardandoCatarro = null;
      });
      return this._guardandoCatarro;
    },

    async persistirCatarro() {
      do {
        if (!this.fechaSeleccionada) {
          this.showMessage('Selecciona la fecha de la cuenta.');
          return false;
        }
        if (this.$route.params.id && this._firmaLocal === this.firmaLocalCatarro()) return true;
        if (this.avisarMetodoPagoPendiente()) return false;
        const datos = this.datosCatarro();
        const firma = this.firmaLocalCatarro();
        let id = this.$route.params.id || this._idCreadoCatarro;
        if (!id) {
          id = await this.crearCuentaSegura(datos);
          this._idCreadoCatarro = id;
          this._originalCatarro = { ...datos, id };
          if (!this.cuentasCatarro.some(c => c.id === id)) {
            this.cuentasCatarro = Object.freeze([...this.cuentasCatarro, this._originalCatarro]);
          }
          this._firmaLocal = firma;
          await this.$router.replace({ path: '/cuentas-catarro/' + id, query: { edit: 'true' } });
        } else {
          // La transacción comprueba la versión que el usuario realmente vio.
          const alGuardar = this.cuentasCatarro;
          const originales = alGuardar.map(c => c.id === id
            ? { ...this._originalCatarro, nuevoSaldoAcumulado: c.nuevoSaldoAcumulado } : c);
          const cadena = await confirmarCambiosCatarro(db, originales, new Map([[id, datos]]));
          this._originalCatarro = cadena.find(c => c.id === id);
          if (this.cuentasCatarro === alGuardar) {
            this.cuentasCatarro = Object.freeze(cadena);
          }
          this._firmaLocal = firma;
        }
      } while (this.cambiosCatarro());
      return true;
    },

    obtenerFechaActual() {
      const fecha = new Date();
      return fecha.getFullYear() + '-' +
        String(fecha.getMonth() + 1).padStart(2, '0') + '-' +
        String(fecha.getDate()).padStart(2, '0');
    },

    showMessage(msg, duration = 3000) {
      if (this.lastSaveMessage !== msg || !this.showSaveMessage) {
        this.lastSaveMessage = msg;
        this.showSaveMessage = true;
        if (this.saveMessageTimer) clearTimeout(this.saveMessageTimer);
        this.saveMessageTimer = setTimeout(() => { this.showSaveMessage = false; }, duration);
      }
    },

    async loadExistingCuenta(id) {
      this._cargandoCuenta = true;
      try {
        const data = await this.service.getById(id);
        if (!data) throw new Error('No se encontró la cuenta con el ID proporcionado');
        if (this.clienteId !== 'otilioIndependiente') this.embarquesAlAbrir = idsDeCuenta(data);
        await this.$nextTick(() => {
          this.items = (data.items || []).map(item => {
            const kilos = parseFloat(item.kilos) || 0;
            return { ...item, kilos, total: kilos * (item.costo || 0) };
          });
          this.saldoAcumuladoAnterior = data.saldoAcumuladoAnterior || 0;
          this.cobros = data.cobros || [];
          this.correcciones = data.correcciones || [];
          this.abonos = data.abonos || [];
          this.fechaSeleccionada = data.fecha || this.obtenerFechaActual();
          this.showObservacionModal = false;
          this.tieneObservacion = data.tieneObservacion || false;
          this.observacion = data.observacion || '';
          if (this.config.features.notaLock) {
            this.notaBloqueada = data.notaBloqueada !== undefined ? data.notaBloqueada : true;
          }
          this.itemsVenta = (data.itemsVenta || this.items.map(item => ({
            ...item, precioVenta: item.precioVenta || 0,
            totalVenta: (item.precioVenta || 0) * item.kilos, kilosVenta: item.kilos,
          }))).map((item, index) => {
            const kilos = parseFloat(item.kilosVenta) || 0;
            const totalVenta = kilos * (item.precioVenta || 0);
            const itemCosto = this.items[index];
            return { ...item, kilosVenta: kilos, totalVenta, ganancia: totalVenta - (itemCosto ? itemCosto.total : 0) };
          });
          this.actualizarItemsVenta();
        });
      } catch (error) {
        console.error('Error al cargar la cuenta existente:', error);
      } finally {
        await this.$nextTick();
        this._cargandoCuenta = false;
      }
    },

    async loadSaldoAcumuladoAnterior() {
      try {
        this.saldoAcumuladoAnterior = await this.obtenerSaldoAcumuladoAnterior();
      } catch (error) {
        console.error('Error al cargar saldo acumulado anterior:', error);
        this.saldoAcumuladoAnterior = 0;
      }
    },

    async obtenerSaldoAcumuladoAnterior() {
      if (this.clienteId === 'catarro') {
        return saldoAnteriorCatarro(this.cuentasCatarro, this.fechaSeleccionada, this.$route.params.id);
      }
      try {
        const q = query(
          this.service._ref(),
          where('fecha', '<', this.fechaSeleccionada),
          orderBy('fecha', 'desc'),
          limit(1)
        );
        const snap = await getDocs(q);
        if (!snap.empty) return snap.docs[0].data().nuevoSaldoAcumulado || 0;
        return 0;
      } catch (error) {
        console.error('Error al obtener saldo acumulado anterior:', error);
        return 0;
      }
    },

    async actualizarCuentasPosteriores(fechaActual) {
      try {
        const q = query(
          this.service._ref(),
          where('fecha', '>=', fechaActual),
          orderBy('fecha', 'asc'),
          limit(50)
        );
        const snap = await getDocs(q);
        const cuentas = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        let saldoAcumulado = this.nuevoSaldoAcumulado;
        await Promise.all(cuentas.map(async (cuenta) => {
          const totalDia = cuenta.totalGeneralVenta -
            (cuenta.cobros || []).reduce((sum, c) => sum + (parseFloat(c.monto) || 0), 0) -
            (cuenta.correcciones || []).reduce((sum, c) => sum + (parseFloat(c.monto) || 0), 0) -
            (cuenta.abonos || []).reduce((sum, a) => sum + (parseFloat(a.monto) || 0), 0);
          saldoAcumulado += totalDia;
          const estadoPagado = saldoAcumulado <= 0.01;
          return this.service.update(cuenta.id, {
            saldoAcumuladoAnterior: cuenta.id === this.$route.params.id ? this.saldoAcumuladoAnterior : saldoAcumulado - totalDia,
            nuevoSaldoAcumulado: estadoPagado ? 0 : saldoAcumulado,
            estadoPagado,
          });
        }));
      } catch (error) {
        console.error('Error al actualizar cuentas posteriores:', error);
      }
    },

    async addItem() {
      if (this.isNotaLocked) return;
      if (!this.newItem.kilos || !this.newItem.medida || !this.newItem.costo || !this.newItem.precioVenta) {
        this.showMessage('Por favor complete todos los campos');
        return;
      }
      try {
        const medidaNormalizada = this.newItem.medida.includes('-') && !this.newItem.medida.toLowerCase().includes('crudo')
          ? this.newItem.medida.replace(/-/g, '/')
          : this.newItem.medida;
        const kilos = parseFloat(this.newItem.kilos);
        const total = kilos * this.newItem.costo;
        this.items.push({ kilos, medida: medidaNormalizada, costo: this.newItem.costo, total });
        const kilosVenta = this.calcularKilosCrudos(medidaNormalizada, kilos, false);
        const totalVenta = kilosVenta * this.newItem.precioVenta;
        this.itemsVenta.push({
          kilosVenta, medida: medidaNormalizada,
          precioVenta: this.newItem.precioVenta, totalVenta, ganancia: totalVenta - total,
        });
        this.newItem = { kilos: null, medida: '', costo: null, precioVenta: null };
        await this.queueSave();
      } catch (error) {
        console.error('Error al guardar el item:', error);
        this.showMessage('Hubo un problema al guardar. Por favor, intente nuevamente.');
        this.items.pop();
        this.itemsVenta.pop();
      }
    },

    // La fecha normalizada (YYYY-MM-DD) es el ID del documento y la creación es
    // transaccional (misma garantía que las cuentas creadas desde embarques).
    async crearCuentaSegura(notaData) {
      const fechaISO = normalizarFechaISO(this.fechaSeleccionada);
      try {
        return await crearCuentaSeguraEnColeccion(
          this.service.coleccion,
          fechaISO,
          notaData,
          this.config.titulo || this.clienteId
        );
      } catch (error) {
        if (error.code === 'cuenta-duplicada') error.esDuplicado = true;
        throw error;
      }
    },

    async crearNuevaCuenta() {
      if (this.clienteId === 'catarro') return this.guardarCatarro();
      try {
        if (!this.abonosCatarroPuedenGuardarse()) return null;
        const notaData = {
          fecha: this.fechaSeleccionada,
          items: this.items.map(item => { const kilos = parseFloat(item.kilos) || 0; return { ...item, kilos, total: kilos * (item.costo || 0) }; }),
          itemsVenta: this.itemsVenta.map(item => { const kilos = parseFloat(item.kilosVenta) || 0; return { ...item, kilosVenta: kilos, totalVenta: kilos * (item.precioVenta || 0) }; }),
          saldoAcumuladoAnterior: await this.obtenerSaldoAcumuladoAnterior(),
          cobros: [],
          correcciones: [],
          abonos: [],
          totalGeneral: this.totalGeneral,
          totalGeneralVenta: 0,
          nuevoSaldoAcumulado: this.saldoAcumuladoAnterior,
          estadoPagado: false,
          tieneObservacion: this.tieneObservacion,
          observacion: this.observacion,
        };
        const nuevoId = await this.crearCuentaSegura(notaData);
        this.$router.replace({ name: this.$route.name, params: { id: nuevoId }, query: { edit: 'true' } });
        return nuevoId;
      } catch (error) {
        if (error.esDuplicado) {
          // El autosave reintenta cada pocos segundos: alertar solo la primera
          // vez por fecha para no bloquear la pantalla con alerts repetidos.
          const fechaISO = normalizarFechaISO(this.fechaSeleccionada);
          if (this._fechaDuplicadaAlertada !== fechaISO) {
            this._fechaDuplicadaAlertada = fechaISO;
            alert('Ya existe una nota registrada para esta fecha. No se creó otra cuenta; abre la nota existente para editarla.');
          } else {
            this.showMessage('Ya existe una nota para esta fecha; los cambios NO se están guardando.');
          }
          return null;
        }
        console.error('Error al crear nueva cuenta:', error);
        this.showMessage('Error al crear la cuenta. Por favor, intente nuevamente.');
        throw error;
      }
    },

    async guardarNota() {
      if (this.isGuardando) return;
      if (this.clienteId === 'catarro') {
        this.isGuardando = true;
        try {
          if (await this.guardarCatarro()) await this.$router.push(this.config.backPath);
        } finally { this.isGuardando = false; }
        return;
      }
      try {
        if (this.avisarMetodoPagoPendiente()) return;
        this.isGuardando = true;
        // Misma fórmula que el auto-guardado (computed totalDiaActual): incluye
        // cobros, correcciones y abonos, para que ambos caminos den el mismo saldo.
        const totalDia = this.totalDiaActual;
        const saldoActualizado = await this.obtenerSaldoAcumuladoAnterior();
        const nuevoSaldo = saldoActualizado + totalDia;
        const estadoPagado = nuevoSaldo <= 0.01;
        const notaData = {
          fecha: this.fechaSeleccionada,
          items: this.items.map(item => { const kilos = parseFloat(item.kilos) || 0; return { ...item, kilos, total: kilos * (item.costo || 0) }; }),
          itemsVenta: this.itemsVenta.map(item => { const kilos = parseFloat(item.kilosVenta) || 0; return { ...item, kilosVenta: kilos, totalVenta: kilos * (item.precioVenta || 0) }; }),
          saldoAcumuladoAnterior: saldoActualizado,
          cobros: this.cobros,
          correcciones: this.correcciones,
          abonos: this.abonosParaPersistir(),
          totalGeneral: this.totalGeneral,
          totalGeneralVenta: this.totalGeneralVenta,
          nuevoSaldoAcumulado: estadoPagado ? 0 : nuevoSaldo,
          gananciaDelDia: this.gananciaDelDia,
          estadoPagado,
          tieneObservacion: this.tieneObservacion,
          observacion: this.observacion,
          ultimaActualizacion: new Date().toISOString(),
        };
        const id = this.$route.params.id;
        const isEditing = this.$route.query.edit === 'true';
        if (id && isEditing) {
          await this.service.update(id, notaData, this.embarquesAlAbrir);
          await this.actualizarCuentasPosteriores(this.fechaSeleccionada);
        } else {
          await this.crearCuentaSegura(notaData);
          await this.actualizarCuentasPosteriores(this.fechaSeleccionada);
        }
        this.showMessage('Cuenta guardada exitosamente');
        setTimeout(() => { this.$router.push(this.config.backPath); }, 500);
      } catch (error) {
        if (error.esDuplicado) {
          alert('Ya existe una nota registrada para esta fecha. No se puede crear una nueva.');
          return;
        }
        console.error('Error al guardar la cuenta:', error);
        this.showMessage(error.code === 'embarques-modificados' ? error.message : 'Error al guardar la cuenta');
      } finally {
        this.isGuardando = false;
      }
    },

    async removeItem(index) {
      try {
        if (this.isNotaLocked) return;
        this.items.splice(index, 1);
        if (this.itemsVenta[index]) this.itemsVenta.splice(index, 1);
        await this.queueSave();
      } catch (error) {
        console.error('Error al eliminar item:', error);
      }
    },

    addCobro() { this.cobros.push({ descripcion: '', monto: 0 }); },
    removeCobro(index) { this.cobros.splice(index, 1); },
    addCorreccion() { this.correcciones.push({ descripcion: '', monto: 0 }); },
    removeCorreccion(index) { this.correcciones.splice(index, 1); },
    addAbono() {
      if (this.clienteId === 'catarro') {
        this.abonos.push(crearAbonoCatarro());
        return;
      }
      this.abonos.push({ descripcion: '', monto: 0 });
    },
    abonoUsaMetodoPago,
    errorMetodoAbono(index) {
      if (!this.mostrarErroresMetodoPago) return '';
      return validarAbonosCatarro([this.abonos[index]], [this._originalCatarro?.abonos?.[index]]).mensaje;
    },
    cambiarMetodoAbono(index, { metodoPago, metodoPagoOtro }) {
      const actual = this.abonos[index];
      if (!actual) return;
      this.$set(this.abonos, index, aplicarMetodoPagoAbono(actual, metodoPago, metodoPagoOtro));
    },
    abonosCatarroPuedenGuardarse() {
      if (this.clienteId !== 'catarro') return true;
      return validarAbonosCatarro(this.abonos, this._originalCatarro?.abonos).valido;
    },
    avisarMetodoPagoPendiente() {
      if (this.clienteId !== 'catarro') return false;
      const validacion = validarAbonosCatarro(this.abonos, this._originalCatarro?.abonos);
      if (validacion.valido) return false;
      this.mostrarErroresMetodoPago = true;
      this.showMessage(validacion.mensaje, 4500);
      return true;
    },
    cerrarDescripcionAbono(index) {
      if (this.abonoDescripcionEnFoco === index) this.abonoDescripcionEnFoco = null;
      if (this.clienteId !== 'catarro') return;
      const actual = this.abonos[index];
      const normalizado = normalizarAbonoCatarro(actual);
      if (normalizado !== actual) this.$set(this.abonos, index, normalizado);
    },
    abonosParaPersistir() {
      if (this.clienteId !== 'catarro') return this.abonos;
      return this.abonos.map((abono, index) => {
        const normalizado = abonoCatarroParaGuardar(abono);
        const descripcionCambio = normalizado && normalizado.descripcion !== abono.descripcion;
        if (descripcionCambio && index !== this.abonoDescripcionEnFoco) {
          this.$set(this.abonos, index, normalizado);
        }
        return normalizado;
      });
    },

    redondearMonto(monto) {
      return redondearCentavos(monto);
    },

    calcularSaldoPendienteNota(cuenta) {
      const totalCobros = (cuenta.cobros || []).reduce((sum, c) => sum + (parseFloat(c.monto) || 0), 0);
      const totalCorrecciones = (cuenta.correcciones || []).reduce((sum, c) => sum + (parseFloat(c.monto) || 0), 0);
      const totalAbonos = (cuenta.abonos || []).reduce((sum, a) => sum + (parseFloat(a.monto) || 0), 0);
      return this.redondearMonto((parseFloat(cuenta.totalGeneralVenta) || 0) - totalCobros - totalCorrecciones - totalAbonos);
    },

    recalcularCadenaSaldos(cuentas) {
      let saldoAcumulado = 0;

      return cuentas.map(cuenta => {
        const saldoAnterior = saldoAcumulado;
        const totalDia = this.calcularSaldoPendienteNota(cuenta);
        saldoAcumulado = this.redondearMonto(saldoAcumulado + totalDia);
        const estadoPagado = saldoAcumulado <= 0.01;
        const nuevoSaldoAcumulado = estadoPagado ? 0 : saldoAcumulado;

        if (estadoPagado) {
          saldoAcumulado = 0;
        }

        return {
          ...cuenta,
          saldoAcumuladoAnterior: saldoAnterior,
          nuevoSaldoAcumulado,
          estadoPagado,
        };
      });
    },

    obtenerFechaOrdenAbono(abono, fechaCuenta) {
      return abono.fechaOriginalStash || abono.fecha || abono.fechaAplicacion || fechaCuenta || '';
    },

    clonarAbonoParaRedistribucion(abono, monto, cuentaOrigenId, fechaRedistribucion, indicePieza, requiereNuevoId) {
      const abonoClonado = {
        ...abono,
        monto: this.redondearMonto(monto),
        redistribuidoAutomaticamente: true,
        redistribuidoEn: fechaRedistribucion,
        redistribuidoDesdeCuentaId: cuentaOrigenId,
      };

      if (requiereNuevoId && abonoClonado.id) {
        abonoClonado.id = `${abonoClonado.id}_redistribuido_${indicePieza}`;
      }

      return abonoClonado;
    },

    async redistribuirAbonosDespuesDeEliminarEnNota(abonoEliminado, abonoIndex) {
      const cuentaActualId = this.$route.params.id;
      if (!cuentaActualId) return null;

      const esReacomodoManual = typeof abonoIndex !== 'number';
      const snap = await getDocs(query(this.service._ref(), orderBy('fecha', 'asc')));
      const cuentasOriginales = snap.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data(),
        abonos: [...(docSnap.data().abonos || [])],
      }));

      const cuentas = cuentasOriginales.map(cuenta => ({
        ...cuenta,
        abonos: [...(cuenta.abonos || [])],
      }));

      const indiceInicio = cuentas.findIndex(cuenta => cuenta.id === cuentaActualId);
      if (indiceInicio === -1) {
        throw new Error('No se encontró la cuenta actual para redistribuir abonos.');
      }

      const idsConAbonosModificados = new Set([cuentaActualId]);
      const abonosParaRedistribuir = [];
      const fechaRedistribucion = new Date().toISOString();

      cuentas.forEach((cuenta, indiceCuenta) => {
        if (indiceCuenta < indiceInicio) return;

        const abonosConservar = [];
        const primerIndiceMovible = indiceCuenta === indiceInicio
          ? (esReacomodoManual ? 0 : abonoIndex + 1)
          : 0;

        (cuenta.abonos || []).forEach((abono, index) => {
          const esCuentaActual = indiceCuenta === indiceInicio;
          const esAbonoEliminado = !esReacomodoManual && esCuentaActual && index === abonoIndex;
          const esPosterior = indiceCuenta > indiceInicio || index >= primerIndiceMovible;

          if (esAbonoEliminado) {
            return;
          }

          if (esPosterior) {
            idsConAbonosModificados.add(cuenta.id);
            abonosParaRedistribuir.push({
              abono: { ...abono, monto: this.redondearMonto(abono.monto) },
              cuentaOrigenId: cuenta.id,
              fechaCuentaOrigen: cuenta.fecha,
              indiceCuenta,
              indiceAbono: index,
              fechaOrden: this.obtenerFechaOrdenAbono(abono, cuenta.fecha),
            });
            return;
          }

          abonosConservar.push(abono);
        });

        if (indiceCuenta >= indiceInicio) {
          cuenta.abonos = abonosConservar;
        }
      });

      abonosParaRedistribuir.sort((a, b) => {
        if (a.indiceCuenta !== b.indiceCuenta) return a.indiceCuenta - b.indiceCuenta;
        const fechaA = new Date(a.fechaOrden).getTime() || 0;
        const fechaB = new Date(b.fechaOrden).getTime() || 0;
        if (fechaA !== fechaB) return fechaA - fechaB;
        return a.indiceAbono - b.indiceAbono;
      });

      const abonosRedistribuidos = [];
      const abonosDevueltosAlStash = [];
      let indicePieza = 0;

      for (const item of abonosParaRedistribuir) {
        let montoRestante = this.redondearMonto(item.abono.monto);
        let piezasCreadas = 0;

        for (let indiceCuenta = indiceInicio; indiceCuenta < cuentas.length && montoRestante > 0.01; indiceCuenta++) {
          const cuentaDestino = cuentas[indiceCuenta];
          const saldoPendiente = this.calcularSaldoPendienteNota(cuentaDestino);
          const montoAAplicar = this.redondearMonto(Math.min(montoRestante, saldoPendiente));

          if (montoAAplicar <= 0.01) continue;

          indicePieza += 1;
          piezasCreadas += 1;
          const requiereNuevoId = montoAAplicar !== this.redondearMonto(item.abono.monto) || piezasCreadas > 1;
          const abonoRedistribuido = this.clonarAbonoParaRedistribucion(
            item.abono,
            montoAAplicar,
            item.cuentaOrigenId,
            fechaRedistribucion,
            indicePieza,
            requiereNuevoId
          );

          cuentaDestino.abonos.push(abonoRedistribuido);
          idsConAbonosModificados.add(cuentaDestino.id);
          abonosRedistribuidos.push({
            descripcion: abonoRedistribuido.descripcion || 'Sin descripción',
            monto: montoAAplicar,
            cuentaOrigenId: item.cuentaOrigenId,
            cuentaDestinoId: cuentaDestino.id,
            fechaCuentaOrigen: item.fechaCuentaOrigen,
            fechaCuentaDestino: cuentaDestino.fecha,
          });

          montoRestante = this.redondearMonto(montoRestante - montoAAplicar);
        }

        if (montoRestante > 0.01) {
          abonosDevueltosAlStash.push({
            fecha: this.obtenerFechaOrdenAbono(item.abono, item.fechaCuentaOrigen),
            descripcion: `${item.abono.descripcion || 'Sin descripción'} (sobrante redistribución)`,
            monto: montoRestante,
            esEfectivo: !!item.abono.esEfectivo,
            stashItemIdOriginal: item.abono.stashItemId || null,
            redistribuidoDesdeCuentaId: item.cuentaOrigenId,
            creadoPorRedistribucion: true,
            fechaCreacion: fechaRedistribucion,
          });
        }
      }

      const cuentasRecalculadas = this.recalcularCadenaSaldos(cuentas);
      const ahoraIso = new Date().toISOString();

      const actualizacionesCuentas = [];
      cuentasRecalculadas.forEach((cuenta, index) => {
        const cuentaOriginal = cuentasOriginales[index];
        const cambioSaldo =
          Math.abs((Number(cuentaOriginal.saldoAcumuladoAnterior) || 0) - (Number(cuenta.saldoAcumuladoAnterior) || 0)) > 0.01 ||
          Math.abs((Number(cuentaOriginal.nuevoSaldoAcumulado) || 0) - (Number(cuenta.nuevoSaldoAcumulado) || 0)) > 0.01 ||
          cuentaOriginal.estadoPagado !== cuenta.estadoPagado;

        if (!idsConAbonosModificados.has(cuenta.id) && !cambioSaldo) return;

        const updates = {
          saldoAcumuladoAnterior: cuenta.saldoAcumuladoAnterior,
          nuevoSaldoAcumulado: cuenta.nuevoSaldoAcumulado,
          estadoPagado: cuenta.estadoPagado,
          ultimaActualizacion: ahoraIso,
        };

        if (idsConAbonosModificados.has(cuenta.id)) {
          updates.abonos = cuenta.abonos;
        }

        actualizacionesCuentas.push({ cuentaId: cuenta.id, updates });
      });

      // Confirmación solo cuando el usuario elimina un abono (el reacomodo
      // manual ya confirma antes de llamar aquí). Todavía no se ha escrito nada.
      if (!esReacomodoManual) {
        const montoStash = sumarMontos(abonosDevueltosAlStash.map(abono => abono.monto));
        const confirmar = confirm(
          `¿Eliminar el abono "${abonoEliminado.descripcion || 'Sin descripción'}" de $${this.formatNumber(this.redondearMonto(abonoEliminado.monto))}?\n\n` +
          `Se redistribuirán los abonos posteriores y se reescribirán ${actualizacionesCuentas.length} nota(s).` +
          (montoStash > 0.01 ? `\nSe devolverán $${this.formatNumber(montoStash)} al stash.` : '')
        );
        if (!confirmar) return null;
      }

      // Todo va en el mismo batch atómico (cuentas, stash e historial): si algo
      // falla, no se pierde el registro del dinero sobrante ni queda a medias.
      const batch = writeBatch(db);
      actualizacionesCuentas.forEach(({ cuentaId, updates }) => {
        batch.update(doc(this.service._ref(), cuentaId), updates);
      });

      abonosDevueltosAlStash.forEach(abonoStash => {
        batch.set(doc(collection(db, `stash_${this.config.clienteId}`)), abonoStash);
      });

      batch.set(doc(collection(db, `historial_aplicaciones_${this.config.clienteId}`)), {
        fechaAplicacion: fechaRedistribucion,
        modo: esReacomodoManual ? 'reacomodo_abonos_nota' : 'eliminacion_abono_nota_redistribucion',
        abonoEliminado: esReacomodoManual ? null : {
          descripcion: abonoEliminado.descripcion || 'Sin descripción',
          monto: this.redondearMonto(abonoEliminado.monto),
          fechaCuenta: this.fechaSeleccionada,
          fechaCuentaFormateada: this.fechaFormateada,
        },
        cuentaAfectada: cuentaActualId,
        redistribucionAutomatica: {
          abonosRedistribuidos,
          abonosDevueltosAlStash,
          montoRedistribuido: sumarMontos(abonosRedistribuidos.map(abono => abono.monto)),
          montoDevueltoAlStash: sumarMontos(abonosDevueltosAlStash.map(abono => abono.monto)),
        },
        exitoso: true,
      });

      await batch.commit();

      const cuentaActualizada = cuentasRecalculadas.find(cuenta => cuenta.id === cuentaActualId);
      if (cuentaActualizada) {
        this.abonos = [...(cuentaActualizada.abonos || [])];
        this.saldoAcumuladoAnterior = cuentaActualizada.saldoAcumuladoAnterior || 0;
        this.estadoPagado = !!cuentaActualizada.estadoPagado;
      }

      return {
        abonosRedistribuidos,
        abonosDevueltosAlStash,
      };
    },

    async reacomodarAbonosPosteriores() {
      const confirmar = confirm(
        `¿Reacomodar los abonos desde esta nota?\n\n` +
        `Se tomarán los abonos de esta fecha y de las notas posteriores para aplicarlos otra vez desde la cuenta más antigua pendiente.`
      );

      if (!confirmar) return;

      try {
        const resultado = await this.redistribuirAbonosDespuesDeEliminarEnNota(null, null);
        if (!resultado) return;
        const totalRedistribuido = resultado.abonosRedistribuidos.reduce((sum, abono) => sum + (abono.monto || 0), 0);
        const totalStash = resultado.abonosDevueltosAlStash.reduce((sum, abono) => sum + (abono.monto || 0), 0);
        const mensajeStash = totalStash > 0 ? ` y $${this.formatNumber(totalStash)} devueltos al stash` : '';
        this.showMessage(`Abonos reacomodados: $${this.formatNumber(totalRedistribuido)}${mensajeStash}`, 5000);
      } catch (error) {
        console.error('Error al reacomodar abonos posteriores:', error);
        this.showMessage('Error al reacomodar abonos posteriores');
      }
    },

    async removeAbono(index) {
      const abonoEliminado = this.abonos[index];
      if (!abonoEliminado) return;

      // OtilioIndependiente: eliminar también de la colección de abonos generales
      if (this.config.features.abonosGenerales) {
        try {
          if (abonoEliminado.abonoGeneralId) {
            const abonoRef = doc(db, 'abonosGeneralesOtilioIndependiente', abonoEliminado.abonoGeneralId);
            const abonoDoc = await getDoc(abonoRef);
            if (abonoDoc.exists()) {
              await deleteDoc(abonoRef);
              const cuentasSnap = await getDocs(this.service._ref());
              await Promise.all(cuentasSnap.docs.map(async (docSnap) => {
                const cuentaData = docSnap.data();
                if (cuentaData.abonos) {
                  const abonosActualizados = cuentaData.abonos.filter(a => a.abonoGeneralId !== abonoEliminado.abonoGeneralId);
                  if (abonosActualizados.length !== cuentaData.abonos.length) {
                    await this.service.update(docSnap.id, { abonos: abonosActualizados });
                  }
                }
              }));
            }
          }
        } catch (error) {
          console.error('Error al eliminar abono general:', error);
          alert('Error al eliminar el abono: ' + error.message);
          return;
        }
        this.abonos.splice(index, 1);
        return;
      }
      if (this.clienteId === 'catarro') {
        await this.eliminarAbonoCatarro(index, abonoEliminado);
        return;
      }
      const id = this.$route.params.id;
      if (id) {
        try {
          const resultado = await this.redistribuirAbonosDespuesDeEliminarEnNota(abonoEliminado, index);
          if (!resultado) return; // el usuario canceló la confirmación; no se escribió nada
          this.showMessage('Abono eliminado y abonos siguientes redistribuidos');
        } catch (error) {
          console.error('Error al redistribuir después de eliminar abono:', error);
          this.showMessage('Error al eliminar y redistribuir el abono');
        }
      } else {
        this.abonos.splice(index, 1);
      }
    },

    // Catarro: borrar un abono solo quita ese abono. Los abonos de las demás
    // notas se quedan donde están (no se redistribuyen ni van al stash); solo se
    // recalcula la cadena de saldos con encadenarSaldosCatarro, que arrastra el
    // saldo a favor como saldo anterior.
    async eliminarAbonoCatarro(index, abonoEliminado) {
      const confirmar = confirm(
        `¿Eliminar el abono "${abonoEliminado.descripcion || 'Sin descripción'}" de $${this.formatNumber(this.redondearMonto(abonoEliminado.monto))}?\n\n` +
        'Solo se quita este abono. Los abonos de las otras notas no se mueven; ' +
        'solo se recalcula el saldo de las notas siguientes.'
      );
      if (!confirmar) return false;

      if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
      this.abonos.splice(index, 1);
      if (!this.$route.params.id) return true;

      if (this.avisarMetodoPagoPendiente()) return true;
      const guardado = await this.guardarCatarro();
      if (guardado) this.showMessage('Abono eliminado. Las demás notas conservan sus abonos.');
      return guardado;
    },

    editField(index, field) {
      if (this.isNotaLocked && (field === 'kilos' || field === 'costo' || field === 'medida')) return;
      this.editingField = { index, field };
      this.$nextTick(() => {
        if (this.$refs.editInput && this.$refs.editInput[0]) this.$refs.editInput[0].focus();
      });
    },

    finishEditing() {
      const { index, field } = this.editingField;
      if (index !== null && field !== null) {
        try {
          const item = this.items[index];
          if (field === 'kilos') item.kilos = parseFloat(item.kilos) || 0;
          else if (field === 'costo') item.costo = parseFloat(item.costo) || 0;
          else if (field === 'medida') {
            item.medida = item.medida.includes('-') && !item.medida.toLowerCase().includes('crudo')
              ? item.medida.replace(/-/g, '/') : item.medida;
          }
          item.total = item.kilos * item.costo;
          if (this.itemsVenta[index]) {
            const kv = parseFloat(this.itemsVenta[index].kilosVenta) || 0;
            this.itemsVenta[index].kilosVenta = kv;
            this.itemsVenta[index].totalVenta = kv * (this.itemsVenta[index].precioVenta || 0);
          }
          this.actualizarItemsVenta();
          this.queueSave();
        } catch (error) {
          console.error('Error al finalizar edición:', error);
        }
      }
      this.editingField = { index: null, field: null };
    },

    editKilos(index) {
      if (this.isNotaLocked) return;
      this.editingKilosIndex = index;
      this.$nextTick(() => {
        if (this.$refs.kilosInput && this.$refs.kilosInput[0]) this.$refs.kilosInput[0].focus();
      });
    },

    finishEditingKilos() {
      if (this.editingKilosIndex !== null) {
        const index = this.editingKilosIndex;
        const item = this.itemsVenta[index];
        if (item) {
          const kilos = parseFloat(item.kilosVenta) || 0;
          const kilosAjustados = this.calcularKilosCrudos(item.medida, kilos, false);
          item.kilosVenta = kilosAjustados;
          item.totalVenta = kilosAjustados * (item.precioVenta || 0);
          const itemCosto = this.items[index];
          item.ganancia = item.totalVenta - (itemCosto ? itemCosto.total : 0);
        }
        this.editingKilosIndex = null;
        this.queueSave();
      }
    },

    calcularTotalVenta(index) {
      const item = this.itemsVenta[index];
      if (item) {
        item.totalVenta = (item.kilosVenta || 0) * (item.precioVenta || 0);
        const itemCosto = this.items[index];
        item.ganancia = item.totalVenta - (itemCosto ? itemCosto.total : 0);
      }
    },

    actualizarItemsVenta() {
      this.itemsVenta.forEach((itemVenta, index) => {
        if (this.items[index]) {
          const kilos = parseFloat(itemVenta.kilosVenta) || 0;
          itemVenta.totalVenta = kilos * (itemVenta.precioVenta || 0);
          itemVenta.ganancia = itemVenta.totalVenta - (this.items[index].total || 0);
        }
      });
    },

    toggleGananciasMobile(index) {
      if (!this.mostrarGanancias) return;
      if (window.innerWidth <= 600) {
        this.selectedRowIndex = this.selectedRowIndex === index ? null : index;
      }
    },

    addNewProduct() {
      if (!(this.newProduct.kilosVenta && this.newProduct.medida && this.newProduct.precioVenta)) {
        this.showMessage('Por favor complete todos los campos');
        return;
      }
      const medidaNormalizada = this.newProduct.medida.includes('-') && !this.newProduct.medida.toLowerCase().includes('crudo')
        ? this.newProduct.medida.replace(/-/g, '/') : this.newProduct.medida;
      const kilos = this.calcularKilosCrudos(medidaNormalizada, parseFloat(this.newProduct.kilosVenta), false);
      const totalVenta = kilos * this.newProduct.precioVenta;
      this.itemsVenta.push({ kilosVenta: kilos, medida: medidaNormalizada, precioVenta: this.newProduct.precioVenta, totalVenta, ganancia: totalVenta });
      this.showAddProductModal = false;
      this.newProduct = { kilosVenta: null, medida: '', precioVenta: null };
      this.queueSave();
    },

    handleDataChange() {
      if (this._cargandoCuenta) return;
      if (this.clienteId === 'catarro') {
        clearTimeout(this.autoSaveTimer);
        if (this.$route.params.id && this.cambiosCatarro() && !this.cargandoCatarro && !this.errorCatarro) {
          if (this.abonosCatarroPuedenGuardarse()) this.autoSaveTimer = setTimeout(() => this.guardarCatarro(), 800);
        }
        return;
      }
      if (this.$route.params.id && this.$route.query.edit === 'true') {
        if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
        this.autoSaveTimer = setTimeout(async () => { await this.queueSave(); }, 2000);
      }
    },

    async queueSave() {
      if (this.clienteId === 'catarro') return this.guardarCatarro();
      // Si ya se detectó que esta fecha tiene una nota existente, no encolar más
      // intentos de creación: cada uno repetiría la consulta y fallaría igual.
      if (!this.$route.params.id &&
          this._fechaDuplicadaAlertada === normalizarFechaISO(this.fechaSeleccionada)) {
        this.showMessage('Ya existe una nota para esta fecha; los cambios NO se están guardando.');
        return;
      }
      if (!this.abonosCatarroPuedenGuardarse()) return;
      this.saveQueue.push({
        timestamp: Date.now(),
        operation: async () => {
          // Evaluar el ID al momento de ejecutar (no al encolar): si un guardado
          // anterior de la cola ya creó la cuenta y asignó el ID vía router.replace,
          // este guardado debe actualizarla en lugar de crear un documento extra.
          const id = this.$route.params.id;
          const isEditing = this.$route.query.edit === 'true';
          if (!id || !isEditing) await this.crearNuevaCuenta();
          else await this.autoSaveNota();
        },
      });
      if (!this.isSaving) await this.processSaveQueue();
    },

    async processSaveQueue() {
      if (this.isSaving || this.saveQueue.length === 0) return;
      this.isSaving = true;
      try {
        while (this.saveQueue.length > 0) {
          const now = Date.now();
          if (this.lastSaveTime && now - this.lastSaveTime < this.saveMinInterval) {
            await new Promise(resolve => setTimeout(resolve, this.saveMinInterval - (now - this.lastSaveTime)));
          }
          const nextSave = this.saveQueue[0];
          await this.retryOperation(nextSave.operation);
          this.lastSaveTime = Date.now();
          this.saveQueue.shift();
        }
      } catch (error) {
        console.error('Error procesando cola de guardado:', error);
        if (error.code === 'resource-exhausted') {
          await new Promise(resolve => setTimeout(resolve, 10000));
          await this.processSaveQueue();
        }
      } finally {
        this.isSaving = false;
      }
    },

    async autoSaveNota() {
      if (this.clienteId === 'catarro') return this.guardarCatarro();
      if (!this.$route.params.id) return;
      if (!this.abonosCatarroPuedenGuardarse()) return;
      try {
        const id = this.$route.params.id;
        const notaData = {
          items: this.items.map(item => {
            const kilos = parseFloat(item.kilos) || 0;
            return { ...item, kilos, total: kilos * (item.costo || 0) };
          }),
          itemsVenta: this.itemsVenta.map(item => {
            const kilosVenta = parseFloat(item.kilosVenta) || 0;
            return { ...item, kilosVenta, totalVenta: kilosVenta * (item.precioVenta || 0) };
          }),
          totalGeneral: this.totalGeneral,
          totalGeneralVenta: this.totalGeneralVenta,
          nuevoSaldoAcumulado: this.nuevoSaldoAcumulado,
          cobros: this.cobros,
          correcciones: this.correcciones,
          abonos: this.abonosParaPersistir(),
          estadoPagado: this.estadoCuenta === 'Pagado',
          tieneObservacion: this.tieneObservacion,
          observacion: this.observacion,
          ultimaActualizacion: new Date().toISOString(),
        };
        await this.service.update(id, notaData, this.embarquesAlAbrir);
        this.lastSaveMessage = '';
        this.showSaveMessage = false;
      } catch (error) {
        if (error.code === 'resource-exhausted') throw error;
        this.showMessage(error.code === 'embarques-modificados' ? error.message : 'Error en auto-guardado');
      }
    },

    async retryOperation(operation, maxRetries = 3) {
      let retries = 0;
      while (retries < maxRetries) {
        try {
          return await operation();
        } catch (error) {
          retries++;
          console.error(`Error en operación (intento ${retries}/${maxRetries}):`, error);
          const delay = error.code === 'resource-exhausted' ? 5000 * Math.pow(2, retries) : 1000 * Math.pow(2, retries);
          await new Promise(resolve => setTimeout(resolve, delay));
          if (retries >= maxRetries) throw error;
        }
      }
    },

    startLongPress(index, field) {
      this.longPressTimer = setTimeout(() => { this.showMobileActionsModal(index); }, 500);
    },
    endLongPress() { clearTimeout(this.longPressTimer); },
    showMobileActionsModal(index) {
      this.selectedItemIndex = index;
      this.showMobileActions = true;
    },
    cancelMobileActions() {
      this.showMobileActions = false;
      this.selectedItemIndex = null;
    },
    editItem(index) {
      this.editingItem = { ...this.items[index] };
      this.editingIndex = index;
      this.showEditModal = true;
      this.cancelMobileActions();
    },
    saveEditedItem() {
      if (this.editingIndex !== null && this.editingItem) {
        this.items[this.editingIndex] = { ...this.editingItem, total: this.editingItem.kilos * this.editingItem.costo };
        if (this.itemsVenta[this.editingIndex]) {
          this.itemsVenta[this.editingIndex].medida = this.editingItem.medida;
        }
      }
      this.showEditModal = false;
      this.editingItem = null;
      this.editingIndex = null;
      this.queueSave();
    },
    cancelEdit() {
      this.showEditModal = false;
      this.editingItem = null;
      this.editingIndex = null;
    },

    normalizarMedida(medida) {
      if (!medida) return '';
      return medida.toString().toLowerCase().replace(/\s+/g, '').replace(/[\[\]()]/g, '').replace(/-/g, '/').trim();
    },

    calcularKilosCrudos(medida, kilosOriginales, esParaCostos = false) {
      if (!medida) return kilosOriginales;
      const medidaLower = medida.toLowerCase().trim();
      if (!medidaLower.includes('crudo')) return kilosOriginales;
      const formatoGuion = /^(\d+)-(\d+)$/.exec(medidaLower);
      if (formatoGuion) {
        const cajas = parseInt(formatoGuion[1]) || 0;
        const kilosPorCaja = parseInt(formatoGuion[2]) || 0;
        const kiloPorCaja = (kilosPorCaja === 19 && !esParaCostos) ? 20 : kilosPorCaja;
        return cajas * kiloPorCaja;
      }
      const formatoEstrella = /^(\d+)\*(\d+)(\+(\d+))?$/.exec(medidaLower);
      if (formatoEstrella) {
        const cajas = parseInt(formatoEstrella[1]) || 0;
        const kilosPorCaja = parseInt(formatoEstrella[2]) || 0;
        const kiloPorCaja = (kilosPorCaja === 19 && !esParaCostos) ? 20 : kilosPorCaja;
        return cajas * kiloPorCaja + (parseInt(formatoEstrella[4]) || 0);
      }
      return kilosOriginales;
    },

    descripcionFlete(descripcion) {
      if (!['veronica', 'catarro'].includes(this.clienteId)) return descripcion;
      const texto = String(descripcion || '').trim();
      if (!texto) return 'Flete';
      return /\bfletes?\b/i.test(texto) ? texto : texto + ' (Flete)';
    },

    crearHtmlImpresion({ ganancias = null } = {}) {
      const fondo = colorCliente(this.clienteId);
      const esCatarro = this.clienteId === 'catarro';
      const escapar = valor => String(valor == null ? '' : valor).replace(/[&<>"']/g,
        caracter => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[caracter]));
      const seccionGanancias = this.clienteId === 'veronica' ? this.htmlGananciasDia(ganancias, escapar) : '';
      const resumenCatarro = `
        ${!this.sinSaldoAnteriorCatarro || this.cobros.length ? `<tr class="saldo-hoy"><td>Saldo Hoy</td><td>$${this.formatNumber(this.totalGeneralVenta)}</td></tr>` : ''}
        ${this.cobros.map(c => `<tr class="flete"><td>${escapar(this.descripcionFlete(c.descripcion))}</td><td>-$${this.formatNumber(c.monto)}</td></tr>`).join('')}
        ${this.cobros.length || this.sinSaldoAnteriorCatarro ? `<tr class="subtotal${this.sinSaldoAnteriorCatarro ? ' total-sin-abono total-hoy' : ''}"><td>${this.sinSaldoAnteriorCatarro ? 'Total de hoy' : 'Subtotal'}</td><td>$${this.formatNumber(this.subtotalSinFlete)}</td></tr>` : ''}
        ${!this.sinSaldoAnteriorCatarro ? `<tr class="saldo-anterior${this.saldoAnteriorAFavor ? ' saldo-a-favor' : ''}"><td>${this.saldoAnteriorAFavor ? 'Saldo a favor' : 'Saldo Acumulado Anterior'}</td><td>$${this.formatNumber(this.saldoAnteriorAFavor ? -this.saldoAcumuladoAnterior : this.saldoAcumuladoAnterior)}</td></tr>
        <tr class="total-sin-abono"><td>${this.etiquetaTotalHoy}</td><td>$${this.formatNumber(this.totalSinAbono)}</td></tr>` : ''}
        ${this.correcciones.map(c => `<tr class="correccion"><td>${escapar(c.descripcion)} (Corrección)</td><td>-$${this.formatNumber(c.monto)}</td></tr>`).join('')}
        ${this.abonos.map(a => `<tr class="abono"><td>${escapar(a.descripcion)} (Abono)</td><td>-$${this.formatNumber(a.monto)}</td></tr>`).join('')}`;
      const html = `<html lang="es"><head><meta charset="utf-8"><title>${escapar(this.config.titulo)} - ${escapar(this.fechaFormateada)}</title>
        <style>body{font-family:Arial,sans-serif;font-size:14pt;max-width:800px;margin:0 auto;padding:15px;text-align:center}
        h1{font-size:22pt;background:${fondo};color:${tintaCliente(fondo)};print-color-adjust:exact;-webkit-print-color-adjust:exact}h2{font-size:18pt;margin-top:20px}table{width:100%;border-collapse:collapse;margin-bottom:20px}
        th,td{border:1px solid #ddd;padding:8px 10px;text-align:left}th{background-color:#f2f2f2;font-weight:bold}
        .total{font-weight:bold}.highlight{background-color:#e8f5e9;font-weight:bold}
        .cuenta-catarro{color:#243047;font-size:11pt;print-color-adjust:exact;-webkit-print-color-adjust:exact}
        .cuenta-catarro h1{font-size:21pt;margin:8px 0 24px}
        .cuenta-catarro h2{font-size:15pt;color:#a91f27;background:#fff1f2;border-left:6px solid #a91f27;padding:8px 12px;text-align:left;margin:20px 0 10px;break-after:avoid}
        .cuenta-catarro table{border:3px solid #a91f27}
        .cuenta-catarro th{background:#a91f27;color:#fff}
        .cuenta-catarro th,.cuenta-catarro td{padding:9px 12px;border-color:#ead3d5;overflow-wrap:anywhere}
        .cuenta-catarro td:last-child,.cuenta-catarro th:last-child{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
        .cuenta-catarro .tabla-resumen td:last-child{width:28%}
        .cuenta-lorena .tabla-resumen{print-color-adjust:exact;-webkit-print-color-adjust:exact}
        .cuenta-lorena .tabla-resumen td:last-child{text-align:right;font-weight:bold}
        .cuenta-lorena .tabla-resumen .highlight{background:#fff7ed;color:#78350f}
        .cuenta-lorena .tabla-resumen .total{background:#dbeafe;color:#1e40af}
        .cuenta-lorena .flete,.cuenta-catarro .flete{background:#fff7e6;color:#92400e}
        .cuenta-catarro .subtotal{background:#eff6ff;color:#1d4ed8;font-weight:bold}
        .cuenta-lorena .saldo-anterior,.cuenta-catarro .saldo-anterior{background:#fff1f2;color:#a91f27;font-weight:bold}
        .cuenta-catarro .total-sin-abono{background:#dbeafe;color:#1e40af;font-weight:bold;font-size:14pt;border-top:2px solid #2563eb;border-bottom:2px solid #2563eb}
        .cuenta-catarro .total-sin-abono td{padding:14px 12px}
        .cuenta-lorena .correccion,.cuenta-catarro .correccion{background:#f5f3ff;color:#6d28d9}
        .cuenta-lorena .abono,.cuenta-catarro .abono{background:#ecfdf5;color:#166534}
        .cuenta-catarro .total{background:#eef2f6}
        .cuenta-catarro .highlight{background:#dcfce7;color:#166534;font-size:12pt;border-top:2px solid #86efac}
        .cuenta-catarro .highlight.pendiente{background:#fff1f2;color:#9f2020;border-top-color:#fda4af}
        .cuenta-catarro .saldo-a-favor{background:#fff7ed;color:#c2410c;font-weight:bold;border-color:#fdba74}
        .cuenta-catarro .saldo-hoy{background:#fff;color:#243047}
        .cuenta-catarro tr{break-inside:avoid;page-break-inside:avoid}
        .cuenta-catarro thead{display:table-header-group}
        .cuenta-catarro tfoot{display:table-row-group}
        .marco-catarro{position:fixed;inset:8px;border:2px solid #a91f27;border-radius:10px;pointer-events:none}
        ${esCatarro ? '@page{margin:14mm}' : ''}
        .seccion-ganancias{break-before:page;page-break-before:always}
        .tabla-ganancias td:not(:first-child),.tabla-ganancias th:not(:first-child){text-align:right;white-space:nowrap}
        .nota-ganancias{font-size:11pt;color:#92400e}
        @media print{.cuenta-catarro{max-width:none;padding:6mm}.marco-catarro{inset:0;border-radius:3mm}}
        </style></head>
        <body class="${esCatarro ? 'cuenta-catarro' : this.clienteId === 'veronica' ? 'cuenta-lorena' : ''}">${esCatarro ? '<div class="marco-catarro" aria-hidden="true"></div>' : ''}<h1>${escapar(this.config.titulo)} - ${escapar(this.fechaFormateada)}</h1>
        <h2>Precios de Venta</h2><table><thead><tr><th>Kilos</th><th>Medida</th><th>Precio</th><th>Total</th></tr></thead>
        <tbody>${this.itemsVenta.map(i => `<tr><td>${this.formatNumber(i.kilosVenta)}</td><td>${escapar(i.medida)}</td><td>$${this.formatNumber(i.precioVenta)}</td><td>$${this.formatNumber(i.totalVenta)}</td></tr>`).join('')}</tbody>
        <tfoot><tr class="total"><td colspan="3">Total Venta</td><td>$${this.formatNumber(this.totalGeneralVenta)}</td></tr></tfoot></table>
        <h2>Resumen de saldo</h2><table class="tabla-resumen">
        ${esCatarro ? resumenCatarro : `
        <tr class="saldo-anterior"><td>Saldo Acumulado Anterior</td><td>$${this.formatNumber(this.saldoAcumuladoAnterior)}</td></tr>
        <tr><td>Saldo Hoy</td><td>$${this.formatNumber(this.totalGeneralVenta)}</td></tr>
        ${this.cobros.map(c => `<tr class="flete"><td>${escapar(this.descripcionFlete(c.descripcion))}</td><td>-$${this.formatNumber(c.monto)}</td></tr>`).join('')}
        ${this.correcciones.map(c => `<tr class="correccion"><td>${escapar(c.descripcion)} (Corrección)</td><td>-$${this.formatNumber(c.monto)}</td></tr>`).join('')}
        ${this.abonos.map(a => `<tr class="abono"><td>${escapar(a.descripcion)} (Abono)</td><td>-$${this.formatNumber(a.monto)}</td></tr>`).join('')}
        <tr class="total"><td>Total</td><td>$${this.formatNumber(this.totalDiaActual)}</td></tr>`}
        ${this.mostrarSaldoFinal ? `<tr class="highlight${esCatarro && this.nuevoSaldoAcumulado > 0 ? ' pendiente' : ''}${esCatarro && this.nuevoSaldoAcumulado < 0 ? ' saldo-a-favor' : ''}"><td>${this.etiquetaSaldoFinal}</td><td>$${this.formatNumber(esCatarro && this.nuevoSaldoAcumulado < 0 ? -this.nuevoSaldoAcumulado : this.nuevoSaldoAcumulado)}</td></tr>` : ''}
        ${this.desglosarPendienteCatarro
          ? `<tr class="total-sin-abono saldo-nota"><td>Pendiente de esta nota</td><td>$${this.formatNumber(this.resumenNotaCatarro.pendienteNota)}</td></tr>` : ''}
        </table>
        ${seccionGanancias}</body></html>`;
      return html;
    },

    // Lorena: sección "Ganancias del día" para la impresión (por separado de la cuenta).
    htmlGananciasDia(datos, escapar) {
      if (!datos) return '';
      const dinero = (v) => { const n = Math.round(Number(v) || 0); return `${n < 0 ? '-' : ''}$${this.formatNumber(Math.abs(n))}`; };
      let cuerpo;
      if (!datos.embarques.length) cuerpo = '<p>No hay embarque con producto de Lorena este día.</p>';
      else if (!datos.filas.length) cuerpo = '<p>El embarque no tiene análisis de ganancia guardado (abrir Rendimientos).</p>';
      else {
        cuerpo = `<table class="tabla-ganancias"><thead><tr><th>Medida</th><th>Kilos</th><th>Precio</th><th>Costo/kg</th><th>Ganancia</th></tr></thead>
        <tbody>${datos.filas.map(f => `<tr><td>${escapar(f.medida)}${f.tipo !== 'limpio' ? ` (${f.tipo})` : ''}${f.sinCosto ? ' · sin costo' : ''}</td><td>${this.formatNumber(f.kilos)}</td><td>$${this.formatNumber(f.precio)}</td><td>$${this.formatNumber(f.costoKg)}</td><td>${dinero(f.ganancia)}</td></tr>`).join('')}</tbody>
        <tfoot><tr class="total"><td>Total</td><td>${this.formatNumber(datos.kilos)}</td><td colspan="2">Venta $${this.formatNumber(datos.venta)}</td><td>${dinero(datos.total)}</td></tr></tfoot></table>`;
      }
      const sinAnalisis = !datos.sinResumen && datos.sinAnalisis && datos.sinAnalisis.length
        ? `<p class="nota-ganancias">Sin análisis de ganancia: ${datos.sinAnalisis.map(escapar).join(', ')}</p>` : '';
      return `<div class="seccion-ganancias"><h2>Ganancias del día</h2>${cuerpo}${sinAnalisis}</div>`;
    },

    async imprimirTablas() {
      // Lorena: la ventana se abre antes de leer las ganancias (bloqueador de ventanas).
      const w = window.open('', '_blank');
      let ganancias = null;
      if (this.clienteId === 'veronica') {
        try {
          ganancias = await cargarGananciasLorenaDelDia(this.fechaSeleccionada);
        } catch (error) {
          console.error('Error al leer las ganancias del día para imprimir:', error);
        }
      }
      const html = this.crearHtmlImpresion({ ganancias });
      if (!w) return;
      w.document.write(html);
      w.document.close();
      w.print();
    },
    async generarPdf() {
      if (this.generandoPdf) return;
      this.generandoPdf = true;
      try {
        const bytes = await crearPdfCuentaCliente(this.crearHtmlImpresion(), this.clienteId);
        await entregarPdf(null, `Cuenta-Catarro-${this.fechaSeleccionada}.pdf`, 'download', bytes);
      } catch (error) {
        this.showMessage(error.message || 'No se pudo generar el PDF. Intenta de nuevo.', 6000);
      } finally {
        this.generandoPdf = false;
      }
    },

    agregarObservacion() { this.showObservacionModal = true; },
    guardarObservacion() {
      if (this.observacion.trim()) this.tieneObservacion = true;
      this.showObservacionModal = false;
    },
    cancelarObservacion() {
      if (!this.tieneObservacion) this.observacion = '';
      this.showObservacionModal = false;
    },
    editarObservacion() { this.showObservacionModal = true; },
    eliminarObservacion() {
      if (confirm('¿Estás seguro de que deseas eliminar esta observación?')) {
        this.observacion = '';
        this.tieneObservacion = false;
      }
    },

    // ── Veronica only ──────────────────────────────────────────────────────────

    async toggleBloqueoNota() {
      if (!this.config.features.notaLock) return;
      if (!this.$route.params.id) {
        this.notaBloqueada = !this.notaBloqueada;
        return;
      }
      const nuevoEstado = !this.notaBloqueada;
      const mensaje = nuevoEstado
        ? '¿Bloquear la nota para evitar cambios en kilos y medidas?'
        : '¿Desbloquear la nota para editar kilos y medidas?';
      if (!confirm(mensaje)) return;
      try {
        await this.service.update(this.$route.params.id, {
          notaBloqueada: nuevoEstado, ultimaActualizacion: new Date().toISOString(),
        });
        this.notaBloqueada = nuevoEstado;
      } catch (error) {
        console.error('Error al actualizar el bloqueo de la nota:', error);
        alert('No se pudo actualizar el bloqueo. Intenta nuevamente.');
      }
    },

    async verificarNotaFaltante() {
      if (!this.config.features.verificarEmbarques) return;
      try {
        const notaExistente = await getDocs(query(
          this.service._ref(), where('fecha', '==', this.fechaSeleccionada), limit(1)
        ));
        if (!notaExistente.empty) { this.faltaNotaCliente = false; return; }
        const embarquesSnap = await getDocs(query(
          collection(db, 'embarques'), where('fecha', '==', this.fechaSeleccionada)
        ));
        let existeEmbarqueCliente = false;
        for (const docSnap of embarquesSnap.docs) {
          const data = docSnap.data() || {};
          const clientes = data.clientes || [];
          const clienteId = this.config.clienteId;
          const encontrado = clientes.some(cliente => {
            const id = (cliente.id ?? cliente.clienteId ?? '').toString();
            const nombre = (cliente.nombre || '').toLowerCase();
            const esCliente = id === '5' || nombre.includes(clienteId);
            const tieneProductos = Array.isArray(cliente.productos) && cliente.productos.some(p => p && p.medida);
            const tieneCrudos = Array.isArray(cliente.crudos) && cliente.crudos.length > 0;
            return esCliente && (tieneProductos || tieneCrudos);
          });
          if (encontrado) { existeEmbarqueCliente = true; break; }
        }
        this.faltaNotaCliente = existeEmbarqueCliente;
      } catch (error) {
        console.error('Error al verificar nota faltante:', error);
        this.faltaNotaCliente = false;
      }
    },

    solicitarConfirmacionPrecioVenta(accion) {
      this.accionPendiente = accion;
      this.showPrecioVentaVacioModal = true;
    },

    confirmarPrecioVentaVacio(continuar) {
      this.showPrecioVentaVacioModal = false;
      if (!continuar) { this.accionPendiente = null; return; }
      if (this.accionPendiente === 'guardar') {
        this.accionPendiente = null;
        this.guardarNota();
      }
    },

    // ── Otilio only ─────────────────────────────────────────────────────────────

    async toggleVerificacion(index, event) {
      if (!this.config.features.verificacionCheckbox || this.isSavingVerificacion) return;
      try {
        this.isSavingVerificacion = true;
        this.$set(this.itemsVenta[index], 'verificado', event.target.checked);
        const id = this.$route.params.id;
        if (!id) return;
        await this.service.update(id, {
          itemsVenta: this.itemsVenta.map(item => ({
            ...(item.embarqueId && { embarqueId: item.embarqueId }),
            kilosVenta: Number(item.kilosVenta) || 0,
            medida: String(item.medida || ''),
            precioVenta: Number(item.precioVenta) || 0,
            totalVenta: Number(item.totalVenta) || 0,
            ganancia: Number(item.ganancia) || 0,
            verificado: Boolean(item.verificado),
          })),
        }, this.embarquesAlAbrir);
        this.showMessage('Verificación guardada', 2000);
      } catch (error) {
        console.error('Error al guardar verificación:', error);
        this.$set(this.itemsVenta[index], 'verificado', !event.target.checked);
      } finally {
        this.isSavingVerificacion = false;
      }
    },
  },
  beforeUnmount() {
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    if (this.saveQueue.length > 0) this.processSaveQueue();
  },
};
</script>

<style scoped>
.aviso-catarro {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
  gap: 10px; margin: 12px 0; padding: 12px; font-size: .96rem;
  background: var(--rp-panel, #fff); color: var(--rp-texto, #182038);
  border: 1px solid var(--rp-borde, #a3afbe); border-radius: var(--rp-radio, 8px);
}
.aviso-catarro strong { display: block; font-size: 1.18rem; }

.pestanas-cuenta { display: flex; gap: 6px; margin: 0 0 18px; padding: 4px; border-radius: 12px; background: #eef1f5; }
.pestanas-cuenta button { flex: 1 1 0; min-height: 42px; padding: 8px 12px; border: 0; border-radius: 9px; background: transparent; color: #475569; font-size: 15px; font-weight: 800; cursor: pointer; }
.pestanas-cuenta button.activa { background: var(--cuenta-acento, #a41021); color: #fff; box-shadow: 0 2px 6px rgba(0, 0, 0, .15); }
/* En la pestaña de ganancias se ocultan las secciones de la cuenta. */
.mostrando-ganancias > *:not(.back-button-container):not(.cabecera-cuenta):not(.pestanas-cuenta):not(.panel-ganancias-dia) { display: none !important; }
.cuenta-cliente-container {
  max-width: 1200px;
  width: 95%;
  margin: 0 auto;
  padding: 20px;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  background-color: #f9f9f9;
  border-radius: 8px;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
}

.card {
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.08);
  padding: 16px;
}

.back-button-container {
  display: flex;
  gap: 15px;
  margin-bottom: 20px;
  flex-wrap: wrap;
  justify-content: flex-start;
  align-items: center;
  position: sticky;
  top: 0;
  z-index: 10;
  background: linear-gradient(180deg, rgba(249,249,249,1) 65%, rgba(249,249,249,0));
  padding-top: 10px;
  padding-bottom: 10px;
}

.back-button-container a,
.back-button-container button {
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 16px;
  text-decoration: none;
  color: white;
  transition: all 0.3s ease;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  border: none;
  cursor: pointer;
  min-width: 120px;
  text-align: center;
}

.back-button-container a:hover,
.back-button-container button:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
}

.back-button-container a:first-child { background-color: #6c757d; }
.back-button-container a:first-child:hover { background-color: #5a6268; }
.back-button-container button:nth-child(2) { background-color: #4CAF50; }
.back-button-container button:nth-child(2):hover { background-color: #45a049; }
.back-button-container button:last-child { background-color: #9c27b0; }
.back-button-container button:last-child:hover { background-color: #7b1fa2; }

.fecha-actual {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  margin-bottom: 20px;
}
.fecha-input { margin-bottom: 5px; }
.fecha-input input[type="date"] { padding: 5px; border: 1px solid #ddd; border-radius: 4px; }
.fecha-display { font-weight: bold; }
.fecha-sin-nota { border-color: #e53935 !important; color: #e53935; }
.alerta-sin-nota { color: #e53935; font-size: 0.85rem; margin: 4px 0 0; }
.bloque-sin-nota { border-left: 4px solid #e53935; padding-left: 8px; }

.nota-lock {
  margin-bottom: 16px;
  padding: 12px 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.nota-lock-info { display: flex; gap: 8px; align-items: center; }
.nota-lock-label { font-weight: bold; }
.nota-lock-status.bloqueada { color: #e53935; font-weight: bold; }
.nota-lock-status.desbloqueada { color: #43a047; font-weight: bold; }
.nota-lock-btn { padding: 6px 14px; font-size: 14px; }
.nota-lock-help { width: 100%; font-size: 0.8rem; color: #666; margin: 0; }

.input-section { margin-bottom: 20px; }
.input-row { display: flex; gap: 10px; margin-bottom: 10px; flex-wrap: nowrap; align-items: center; }
.responsive-input { width: 100%; max-width: 180px; padding: 10px; border: 1px solid #ddd; border-radius: 5px; transition: border-color 0.3s ease; font-size: 15px; }
.responsive-input:focus { border-color: #4CAF50; outline: none; }

button {
  padding: 10px 20px;
  background-color: #4CAF50;
  color: white;
  border: none;
  border-radius: 5px;
  cursor: pointer;
  transition: background-color 0.3s ease, transform 0.2s ease;
}
button:hover { background-color: #45a049; transform: translateY(-2px); }
button:active { transform: translateY(0); }
button:disabled { background-color: #aaa; cursor: not-allowed; transform: none; }

.delete-btn { background-color: #f44336; }
.delete-btn:hover { background-color: #da190b; }
.secondary-button { background-color: #607d8b; }
.secondary-button:hover { background-color: #546e7a; }

table { width: 100%; border-collapse: collapse; margin-bottom: 20px; background-color: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1); }
th, td { padding: 12px 15px; text-align: left; border-bottom: 1px solid #ddd; }
th { background-color: #4CAF50; color: white; position: sticky; top: 0; z-index: 1; }
.total { font-weight: bold; background-color: #f5f5f5; }
.text-right { text-align: right; }

.table-card { margin-bottom: 20px; }
.table-responsive { overflow-x: auto; }

.precio-venta-input { width: 80px; padding: 5px; border: 1px solid #ddd; border-radius: 4px; }

.medida-container { display: flex; align-items: center; gap: 8px; }
.verificacion-checkbox { cursor: pointer; width: 16px; height: 16px; }

.ganancia-del-dia { margin-bottom: 20px; padding: 15px; background-color: white; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
.ganancia-positiva { color: #4CAF50; font-weight: bold; }
.ganancia-negativa { color: #f44336; font-weight: bold; }

.saldo-pendiente, .correcciones, .abonos { margin-bottom: 20px; }

.verificacion-saldo-row { flex-direction: column; align-items: flex-start; gap: 6px; }
.verificacion-saldo { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.verificacion-input { width: 200px; padding: 6px 10px; border: 1px solid #ddd; border-radius: 4px; font-size: 14px; }
.verificacion-ok { color: #4CAF50; font-weight: bold; font-size: 14px; }
.verificacion-error { color: #f44336; font-weight: bold; font-size: 14px; }

.correccion-btn { background-color: #f57c00; }
.correccion-btn:hover { background-color: #e65100; }
.correccion-row td { color: #e65100; font-style: italic; }

.subtotal-neto-row td { border-top: 1px solid #ddd; padding-top: 8px; color: #1565c0; }
.tabla-saldo .total-catarro-principal td { background: #dbeafe; color: #1e40af; font-size: 1.2em; font-weight: 800; padding: 16px 12px; border-top: 2px solid #2563eb; border-bottom: 2px solid #2563eb; }
.saldo-a-favor, .tabla-saldo .saldo-a-favor td { color: #c2410c; background: #fff7ed; font-weight: 700; }
.cuenta-moderna-ui .tabla-saldo { color: #243047; }
.cuenta-moderna-ui .tabla-saldo tr > td { color: inherit; background: inherit; }
.cuenta-moderna-ui .tabla-saldo .saldo-hoy { background: #fff; color: #243047; }
.cuenta-moderna-ui .tabla-saldo .flete { background: #fff7e6; color: #92400e; }
.cuenta-moderna-ui .tabla-saldo .subtotal { background: #eff6ff; color: #1d4ed8; font-weight: bold; }
.cuenta-moderna-ui .tabla-saldo .saldo-anterior { background: #fff1f2; color: #a91f27; font-weight: bold; }
.cuenta-moderna-ui .tabla-saldo .subtotal-neto-row:not(.subtotal),
.cuenta-moderna-ui .tabla-saldo .total-catarro-principal { background: #dbeafe; color: #1e40af; }
.cuenta-moderna-ui .tabla-saldo .correccion { background: #f5f3ff; color: #6d28d9; }
.cuenta-moderna-ui .tabla-saldo .abono { background: #ecfdf5; color: #166534; }
.cuenta-moderna-ui .tabla-saldo .highlight { background: #dcfce7; color: #166534; border-top: 2px solid #86efac; }
.cuenta-moderna-ui .tabla-saldo .highlight.pendiente { background: #fff1f2; color: #9f2020; border-top-color: #fda4af; }
.cuenta-moderna-ui .tabla-saldo .saldo-a-favor { background: #fff7ed; color: #c2410c; border-color: #fdba74; }
.abonos-tools { display: flex; justify-content: flex-end; margin-bottom: 12px; }

.button-container { display: flex; gap: 10px; margin-bottom: 20px; flex-wrap: wrap; }
.save-button { background-color: #2196F3; }
.save-button:hover { background-color: #1976D2; }
.print-button { background-color: #FF9800; }
.print-button:hover { background-color: #F57C00; }
.pdf-button { background-color: #a91f27; color: #fff; }
.pdf-button:hover { background-color: #891921; }
.pdf-button:disabled { opacity: .65; cursor: wait; }

.mobile-actions-modal, .edit-modal {
  position: fixed; bottom: 0; left: 0; right: 0;
  background: white; padding: 20px; box-shadow: 0 -4px 12px rgba(0,0,0,0.2);
  display: flex; gap: 10px; justify-content: center; z-index: 100; flex-wrap: wrap;
}
.edit-modal { position: fixed; top: 50%; left: 50%; transform: translate(-50%,-50%); border-radius: 8px; flex-direction: column; }
.button-row { display: flex; gap: 10px; justify-content: flex-end; }

.modal { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 100; }
.modal-content { background: white; border-radius: 8px; padding: 20px; max-width: 400px; width: 90%; }
.modal-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 200; }
.modal-buttons { display: flex; gap: 10px; justify-content: flex-end; margin-top: 15px; }
.btn-guardar { background-color: #4CAF50; color: white; border: none; padding: 8px 16px; border-radius: 5px; cursor: pointer; }
.btn-cancelar { background-color: #9e9e9e; color: white; border: none; padding: 8px 16px; border-radius: 5px; cursor: pointer; }

.estado-cuenta { padding: 15px; border-radius: 8px; text-align: center; font-size: 1.2rem; font-weight: bold; margin-bottom: 20px; }
.estado-cuenta.pagado { background-color: #e8f5e9; color: #2e7d32; }
.estado-cuenta.no-pagado { background-color: #ffebee; color: #c62828; }

.guardar-container { margin-bottom: 20px; }
.observacion-container { margin-bottom: 10px; }
.btn-agregar-observacion { background-color: #607d8b; padding: 8px 16px; font-size: 14px; }
.toggle-costos-row { margin-bottom: 12px; display: flex; justify-content: flex-end; }
.toggle-costos-btn { background-color: #607d8b; padding: 8px 16px; font-size: 14px; }
.toggle-costos-btn:hover { background-color: #546e7a; }
.observacion-existente { background-color: #fff3e0; border-left: 4px solid #ff9800; padding: 12px; border-radius: 4px; margin-top: 10px; }
.observacion-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.observacion-titulo { font-weight: bold; margin: 0; }
.observacion-buttons { display: flex; gap: 8px; }
.btn-editar { background-color: #2196F3; padding: 4px 10px; font-size: 12px; }
.btn-eliminar { background-color: #f44336; padding: 4px 10px; font-size: 12px; }
.observacion-texto { margin: 0; white-space: pre-wrap; }

.auto-save-indicator { position: fixed; bottom: 20px; right: 20px; background: rgba(0,0,0,0.7); color: white; padding: 8px 14px; border-radius: 20px; font-size: 13px; display: flex; align-items: center; gap: 8px; z-index: 50; }
.save-dot { width: 8px; height: 8px; background: #4CAF50; border-radius: 50%; animation: pulse 1s infinite; }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }

.auto-save-message { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: rgba(0,0,0,0.8); color: white; padding: 10px 20px; border-radius: 20px; z-index: 50; font-size: 14px; }

.precios-button-container { margin-bottom: 16px; }
.add-product-button { margin-bottom: 10px; }

.ganancia-row td { font-size: 1.1rem; }

/* Diseño compartido de Catarro y Lorena. Los estilos de impresión son independientes. */
.cuenta-moderna-ui {
  box-sizing: border-box;
  background: #e9edf2;
  border: 1px solid #c5cdd6;
  border-top: 5px solid var(--cuenta-acento, #a41021);
  border-radius: 12px;
  padding: 24px;
}
.cuenta-moderna-ui .back-button-container {
  background: #e9edf2;
  border-bottom: 1px solid #c5cdd6;
  margin-bottom: 18px;
}
.cuenta-moderna-ui .cabecera-cuenta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
  padding: 24px;
  margin-bottom: 24px;
  border-radius: 10px;
  background: var(--cuenta-cabecera, #991326);
  border-left: 7px solid var(--cuenta-borde, #dc263a);
  color: #fff;
}
.cuenta-moderna-ui .cabecera-cuenta h1 {
  color: #fff;
  font-size: clamp(28px, 3vw, 36px);
  line-height: 1.15;
  letter-spacing: -.5px;
  margin: 0;
}
.cuenta-moderna-ui .fecha-actual { margin: 0; gap: 8px; align-items: flex-end; }
.cuenta-moderna-ui .fecha-input { margin: 0; display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.cuenta-moderna-ui .fecha-label { color: #fff; font-size: 13px; font-weight: 600; }
.cuenta-moderna-ui .fecha-input input { padding: 8px 10px; border: 1px solid #fff; border-radius: 6px; background: #fff; color: var(--cuenta-oscuro, #671222); font: inherit; font-weight: 600; }
.cuenta-moderna-ui .fecha-display { color: #fff; font-size: 14px; font-weight: 500; }
.cuenta-moderna-ui .venta-encabezado {
  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;
  margin: 0; padding: 14px 18px; border-radius: 8px 8px 0 0; background: #202b3c; color: #fff;
}
.cuenta-moderna-ui .venta-encabezado h2 { color: #fff; font-size: 20px; line-height: 1.3; margin: 0; }
.cuenta-moderna-ui .add-product-button { margin: 0; }
.cuenta-moderna-ui .table-card { margin-bottom: 26px; border: 1px solid var(--cuenta-acento, #a41021); border-radius: 0 0 8px 8px; background: #fff; }
.cuenta-moderna-ui .tabla-venta { margin: 0; border-radius: 0; box-shadow: none; font-variant-numeric: tabular-nums; }
.cuenta-moderna-ui .tabla-venta th { background: var(--cuenta-acento, #a41021); padding: 14px 16px; font-size: 14px; font-weight: 700; }
.cuenta-moderna-ui .tabla-venta td { padding: 12px 16px; color: #202b3c; border-color: #d7dde4; }
.cuenta-moderna-ui .tabla-venta th:not(:nth-child(2)), .cuenta-moderna-ui .tabla-venta td:not(:nth-child(2)) { text-align: right; }
.cuenta-moderna-ui .tabla-venta tbody tr:nth-child(even) { background: #f0f2f5; }
.cuenta-moderna-ui .tabla-venta tbody tr:hover { background: #e2e7ee; }
.cuenta-moderna-ui .tabla-venta tbody td:first-child,
.cuenta-moderna-ui .tabla-venta td:nth-child(2) { font-weight: 700; }
.cuenta-moderna-ui .tabla-venta tfoot td { background: var(--cuenta-oscuro, #831122); color: #fff; border-top: 2px solid var(--cuenta-acento, #a41021); padding: 16px; font-size: 17px; }
.cuenta-moderna-ui .tabla-venta tfoot td:last-child { text-align: right; }
.cuenta-moderna-ui .precio-venta-input { width: 100px; max-width: 100%; min-height: 38px; box-sizing: border-box; padding: 8px 10px; text-align: right; font: inherit; font-weight: 600; color: #202b3c; background: #fff; border: 1px solid #98a4b3; border-radius: 6px; }
.cuenta-moderna-ui .gestion-cuenta { display: grid; gap: 24px; align-items: start; margin-bottom: 24px; }
.cuenta-moderna-ui .movimientos-cuenta, .cuenta-moderna-ui .resumen-cuenta { min-width: 0; }
.cuenta-moderna-ui .movimientos-cuenta > h2 { color: #202b3c; font-size: 20px; line-height: 1.3; margin: 0 0 12px; padding-left: 10px; border-left: 5px solid var(--cuenta-acento, #b5162a); }
.cuenta-moderna-ui .movimientos-cuenta > h2:not(:first-child) { margin-top: 24px; }
.cuenta-moderna-ui .saldo-pendiente, .cuenta-moderna-ui .abonos { background: #fff; border: 1px solid #bdc6d2; border-top: 3px solid var(--cuenta-acento, #a41021); border-radius: 8px; padding: 16px; box-shadow: 0 3px 9px #202b3c0a; margin-bottom: 0; }
.cuenta-moderna-ui .movimientos-cuenta .input-row:not(.verificacion-saldo-row) { display: grid; grid-template-columns: minmax(0, 1fr) minmax(90px, .6fr) auto; gap: 10px; }
.cuenta-moderna-ui .movimientos-cuenta .responsive-input { max-width: none; width: 100%; min-width: 0; box-sizing: border-box; min-height: 40px; border: 1px solid #a2adba; background: #fff; color: #202b3c; }
.cuenta-moderna-ui .movimientos-cuenta input[type=number] { text-align: right; font-variant-numeric: tabular-nums; }
.cuenta-moderna-ui .verificacion-saldo-row { color: #202b3c; line-height: 1.5; }
.cuenta-moderna-ui .verificacion-input { max-width: 100%; box-sizing: border-box; min-height: 36px; border-color: #a2adba; }
.cuenta-moderna-ui .abonos-etiquetas { display: grid; grid-template-columns: minmax(0, 1fr) minmax(90px, .6fr) 70px; gap: 10px; color: #354256; font-size: 12px; font-weight: 700; margin-bottom: 8px; }
.cuenta-moderna-ui .abono-fila { min-width: 0; }
.cuenta-moderna-ui .abono-fila + .abono-fila { margin-top: 14px; padding-top: 14px; border-top: 1px solid #e6ebf1; }
.cuenta-moderna-ui .abonos-etiquetas span:nth-child(2) { text-align: right; }
.cuenta-moderna-ui .movimientos-cuenta .delete-btn { min-width: 70px; padding: 7px 10px; background: #fff; color: var(--cuenta-acento, #a41021); border: 1px solid var(--cuenta-acento, #a41021); font-size: 12px; font-weight: 600; }
.cuenta-moderna-ui .movimientos-cuenta .delete-btn:hover { background: var(--cuenta-acento, #a41021); color: #fff; }
.cuenta-moderna-ui .add-btn, .cuenta-moderna-ui .add-product-button button { padding: 7px 12px; min-height: 36px; border: 1px solid var(--cuenta-acento, #bd182e); border-radius: 6px; background: var(--cuenta-acento, #bd182e); color: #fff; font-size: 13px; font-weight: 700; }
.cuenta-moderna-ui .add-btn:hover, .cuenta-moderna-ui .add-product-button button:hover { background: var(--cuenta-oscuro, #8e1023); border-color: var(--cuenta-oscuro, #8e1023); transform: none; }
.cuenta-moderna-ui .add-btn:disabled, .cuenta-moderna-ui .add-product-button button:disabled { opacity: .5; cursor: not-allowed; }
.cuenta-moderna-ui .resumen-cuenta { padding: 18px; border: 1px solid #a3aebd; border-top: 4px solid #202b3c; border-radius: 8px; background: #fff; }
.cuenta-moderna-ui .resumen-cuenta > h2 { margin: 0 0 16px; color: #202b3c; font-size: 20px; line-height: 1.3; }
.cuenta-moderna-ui .resumen-cuenta .tabla-saldo { margin-bottom: 18px; }
.cuenta-moderna-ui .button-container { margin: 0; gap: 8px; }
.cuenta-moderna-ui .button-container button { min-height: 42px; font-size: 13px; font-weight: 600; border-radius: 6px; flex: 1 1 auto; }
.cuenta-moderna-ui .save-button { background: var(--cuenta-acento, #a41021); }
.cuenta-moderna-ui .save-button:hover { background: var(--cuenta-oscuro, #7f0f1d); }
.cuenta-moderna-ui .print-button { background: #fff; color: #202b3c; border: 1px solid #67758a; }
.cuenta-moderna-ui .print-button:hover { background: #e2e7ee; }
.cuenta-moderna-ui .pdf-button { background: #202b3c; }
.cuenta-moderna-ui .pdf-button:hover { background: #0f172a; }
.cuenta-moderna-ui .estado-cuenta { width: fit-content; padding: 8px 18px; border-radius: 6px; font-size: 15px; text-align: left; }
.cuenta-moderna-ui .estado-cuenta.pagado { background: #166534; color: #fff; }
.cuenta-moderna-ui .estado-cuenta.no-pagado { background: var(--cuenta-acento, #a41021); color: #fff; }
.cuenta-moderna-ui .btn-agregar-observacion { background: #354256; }
.cuenta-moderna-ui .precio-venta-input:focus-visible, .cuenta-moderna-ui .movimientos-cuenta input:focus-visible, .cuenta-moderna-ui .fecha-input input:focus-visible { outline: 2px solid var(--cuenta-acento, #a41021); outline-offset: 2px; border-color: var(--cuenta-acento, #a41021); }
.cuenta-moderna-ui button:focus-visible { outline: 2px solid var(--cuenta-acento, #a41021); outline-offset: 3px; }
@media (min-width: 960px) {
  .cuenta-moderna-ui .gestion-cuenta { grid-template-columns: minmax(0, 1fr) minmax(0, 1.08fr); }
}

@media (max-width: 600px) {
  .back-button-container { justify-content: center; gap: 10px; }
  .back-button-container a, .back-button-container button { min-width: 100px; padding: 8px 15px; font-size: 14px; }
  .responsive-input { max-width: 120px; padding: 8px; font-size: 13px; }
  .input-row { flex-wrap: wrap; }
  .abonos-tools { justify-content: stretch; }
  .abonos-tools .secondary-button { width: 100%; }
  .desktop-only { display: none; }
  .mobile-only { display: table-row; }
  th, td { padding: 8px 10px; font-size: 13px; }
  .button-container { flex-direction: column; }
  .save-button, .print-button { width: 100%; }
  .cuenta-moderna-ui { box-sizing: border-box; width: 100%; padding: 14px; }
  .cuenta-moderna-ui .cabecera-cuenta { padding: 18px; gap: 18px; }
  .cuenta-moderna-ui .fecha-actual { align-items: flex-start; }
  .cuenta-moderna-ui .fecha-input { align-items: flex-start; }
  .cuenta-moderna-ui .venta-encabezado { padding: 12px; }
  .cuenta-moderna-ui .venta-encabezado h2 { font-size: 18px; }
  .cuenta-moderna-ui .tabla-venta th, .cuenta-moderna-ui .tabla-venta td { padding: 10px 8px; font-size: 13px; }
  .cuenta-moderna-ui .precio-venta-input { width: 84px; padding: 7px 6px; }
  .cuenta-moderna-ui .movimientos-cuenta .input-row:not(.verificacion-saldo-row) { grid-template-columns: minmax(0, 1fr) auto; }
  .cuenta-moderna-ui .movimientos-cuenta .input-row > input[type=text] { grid-column: 1 / -1; }
  .cuenta-moderna-ui .abonos-etiquetas { display: none; }
  .cuenta-moderna-ui .resumen-cuenta { padding: 12px; }
  .cuenta-moderna-ui .add-btn, .cuenta-moderna-ui .add-product-button button, .cuenta-moderna-ui .abonos .delete-btn { min-height: 44px; }
}
@media (min-width: 601px) {
  .mobile-only { display: none; }
}

/* Lorena mantiene sus herramientas de costos, correcciones y bloqueo. */
.cuenta-lorena-ui {
  --cuenta-acento: #b45309;
  --cuenta-cabecera: #92400e;
  --cuenta-borde: #f59e0b;
  --cuenta-oscuro: #78350f;
}
.cuenta-lorena-ui .back-button-container { position: static; display: flex; justify-content: flex-start; gap: 10px; padding: 0 0 16px; }
.cuenta-lorena-ui .back-button-container ::v-deep .precio-historial-btn,
.cuenta-lorena-ui .back-button-container ::v-deep .stash-button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; min-width: 100px; margin: 0; padding: 10px 16px; border: 1px solid #b7c2d0; border-radius: 7px; background: #fff; color: #334155; font-family: inherit; font-size: 14px; font-weight: 600; line-height: 1.3; letter-spacing: normal; text-transform: none; box-shadow: none; text-shadow: none; animation: none; }
.cuenta-lorena-ui .back-button-container ::v-deep .precio-historial-btn:hover,
.cuenta-lorena-ui .back-button-container ::v-deep .stash-button:hover { background: #fff7ed; border-color: #b45309; transform: none; }
.cuenta-lorena-ui .cabecera-cuenta { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 24px; padding: 24px; margin-bottom: 16px; }
.cuenta-lorena-ui .cabecera-cuenta h1 { text-align: left; min-width: 0; }
.cuenta-lorena-ui .fecha-actual { align-items: flex-start; min-width: 0; text-align: left; }
.cuenta-lorena-ui .fecha-input { display: grid; gap: 6px; width: 100%; }
.cuenta-lorena-ui .fecha-input input { box-sizing: border-box; min-height: 42px; width: 100%; min-width: 0; }
.cuenta-lorena-ui .fecha-display { margin-top: 6px; font-size: 13px; }
.cuenta-lorena-ui .nota-lock { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; border: 1px solid #c5cdd6; border-left: 4px solid #b45309; border-radius: 8px; padding: 18px 20px; gap: 6px 24px; margin-bottom: 24px; text-align: left; }
.cuenta-lorena-ui .nota-lock-info { grid-column: 1; grid-row: 1; justify-content: flex-start; flex-wrap: wrap; }
.cuenta-lorena-ui .nota-lock-label { color: #334155; }
.cuenta-lorena-ui .nota-lock-btn { grid-column: 2; grid-row: 1 / 3; justify-self: end; width: auto; margin: 0; background: #243047; min-height: 42px; border-radius: 6px; }
.cuenta-lorena-ui .nota-lock-help { grid-column: 1; grid-row: 2; width: auto; font-size: 13px; line-height: 1.5; }
.cuenta-lorena-ui .input-section { border: 1px solid #c5cdd6; margin-bottom: 16px; }
.cuenta-lorena-ui .input-section h2 { margin: 0 0 16px; color: #243047; font-size: 20px; }
.cuenta-lorena-ui .input-section .input-row { display: flex; flex-wrap: wrap; gap: 10px; }
.cuenta-lorena-ui .input-section input { flex: 1 1 130px; min-width: 0; max-width: none; min-height: 42px; border: 1px solid #a2adba; background: #fff; color: #243047; box-sizing: border-box; }
.cuenta-lorena-ui .input-section button { background: #b45309; min-height: 42px; border-radius: 6px; }
.cuenta-lorena-ui .toggle-costos-btn { background: #fff; border: 1px solid #a2adba; color: #334155; min-height: 40px; border-radius: 6px; }
.cuenta-lorena-ui .tabla-principal { margin: 0; box-shadow: none; font-variant-numeric: tabular-nums; }
.cuenta-lorena-ui .tabla-principal th { background: #334155; }
.cuenta-lorena-ui .tabla-venta tbody tr.medida-con-cabeza > td { background: #eff6ff; }
.cuenta-lorena-ui .tabla-venta tbody tr.medida-con-cabeza > td:nth-child(2) { color: #1d4ed8; }
.cuenta-lorena-ui .tabla-venta tbody tr.medida-con-cabeza > td:first-child { box-shadow: inset 4px 0 #2563eb; }
.cuenta-lorena-ui .tabla-venta tbody tr.medida-con-cabeza:hover > td { background: #dbeafe; }
.cuenta-lorena-ui .tabla-venta td.ganancia-positiva { color: #166534; }
.cuenta-lorena-ui .tabla-venta td.ganancia-negativa { color: #b91c1c; }
.cuenta-lorena-ui .ganancia-del-dia { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; padding: 16px 20px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; }
.cuenta-lorena-ui .ganancia-del-dia h3 { margin: 0; font-size: 17px; color: #334155; }
.cuenta-lorena-ui .ganancia-del-dia p { margin: 0; font-size: 24px; font-variant-numeric: tabular-nums; }
.cuenta-lorena-ui .correcciones { background: #fff; border: 1px solid #bdc6d2; border-top: 3px solid #b45309; border-radius: 8px; padding: 16px; margin-bottom: 0; }
.cuenta-lorena-ui .tabla-saldo { box-shadow: none; font-variant-numeric: tabular-nums; }
.cuenta-lorena-ui .tabla-saldo td:last-child { text-align: right; white-space: nowrap; }
.cuenta-lorena-ui .tabla-saldo .total { background: #fff7ed; color: #78350f; border-top: 2px solid #b45309; }
.cuenta-lorena-ui .fecha-actual.bloque-sin-nota { background: #fff1f2; border-radius: 6px; padding: 12px; }
.cuenta-lorena-ui .bloque-sin-nota .fecha-label, .cuenta-lorena-ui .bloque-sin-nota .fecha-display, .cuenta-lorena-ui .alerta-sin-nota { color: #9f1239; }
.cuenta-lorena-ui button:disabled, .cuenta-lorena-ui input:disabled { opacity: .6; cursor: not-allowed; }
@media (max-width: 600px) {
  .cuenta-lorena-ui .back-button-container { justify-content: flex-start; }
  .cuenta-lorena-ui .cabecera-cuenta { grid-template-columns: minmax(0, 1fr); padding: 18px; gap: 20px; }
  .cuenta-lorena-ui .fecha-actual { width: 100%; }
  .cuenta-lorena-ui .nota-lock { grid-template-columns: minmax(0, 1fr); padding: 16px; gap: 10px; }
  .cuenta-lorena-ui .nota-lock-btn { grid-column: 1; grid-row: 3; justify-self: stretch; width: 100%; margin-top: 4px; }
  .cuenta-lorena-ui .input-section input { flex-basis: calc(50% - 10px); width: calc(50% - 10px); }
  .cuenta-lorena-ui .input-section button { width: 100%; }
}
</style>
