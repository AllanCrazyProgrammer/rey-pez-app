<template>
  <dialog ref="dialogo" class="llenado-crudos" aria-labelledby="titulo-crudos" @cancel.prevent="cerrar" @keydown="atajoHistorial">
    <header v-if="abierto" class="cabecera">
      <button type="button" class="volver" @click="cerrar">
        <i class="fas fa-arrow-left" aria-hidden="true"></i> Medidas
      </button>
      <h2 id="titulo-crudos">Pedido de crudos <time :datetime="fechaEmbarque">{{ fechaEmbarque }}</time></h2>
      <span v-if="embarqueBloqueado" class="protegido"><i class="fas fa-lock" aria-hidden="true"></i> Protegido</span>
      <span v-else class="estado" role="status">{{ estadoGuardado }}</span>
    </header>

    <section v-if="abierto" class="hoja" aria-label="Pedido de crudos por cliente y talla">
      <div class="resumen">
        <strong v-if="tabla.total.pedido">Taras<span class="aclaracion"> cargadas / pedidas</span> <b>{{ tabla.total.taras }} / {{ tabla.total.pedido }}</b></strong>
        <strong v-else>Taras cargadas <b>{{ tabla.total.taras }}</b></strong>
        <span v-if="tabla.total.pedido" role="status">
          <button v-if="tabla.total.faltan" type="button" class="estado-pedido pendiente"
              aria-haspopup="dialog" title="Ver faltantes por cliente y talla" @click="$refs.pendientes.showModal()">
            {{ textoFaltantes(tabla.total.faltan, true) }} <i class="fas fa-chevron-right" aria-hidden="true"></i>
          </button>
          <span v-else class="estado-pedido completa"><i class="fas fa-check" aria-hidden="true"></i> Taras completas</span>
        </span>
        <span v-if="cargando" role="status">Consultando pedido…</span>
        <div v-if="errorPedido" class="herramientas" role="alert">
          Pedido sin actualizar
          <button type="button" @click="$emit('reintentar-pedido')">Reintentar</button>
        </div>
        <div v-if="!embarqueBloqueado" class="herramientas">
          <button type="button" aria-haspopup="dialog" :disabled="cargando || errorPedido"
              @click="abrirConteo">Contar taras</button>
          <button type="button" aria-label="Agregar cliente" @click="$emit('nuevo-cliente')">+ Cliente</button>
          <button type="button" aria-label="Deshacer" title="Deshacer (Ctrl / ⌘ Z)" :disabled="!puedeDeshacer" @click="$emit('undo')">
            <i class="fas fa-undo" aria-hidden="true"></i>
          </button>
          <button type="button" aria-label="Rehacer" title="Rehacer (Ctrl / ⌘ Shift Z)" :disabled="!puedeRehacer" @click="$emit('redo')">
            <i class="fas fa-redo" aria-hidden="true"></i>
          </button>
        </div>
        <div v-if="campoNumerico && !embarqueBloqueado" class="herramientas teclado-taras"
            :style="{ bottom: margenTeclado + 'px' }" @pointerdown.prevent>
          <button type="button" aria-label="Insertar guion" @mousedown.prevent @click="insertarSeparador('-')">−</button>
          <button type="button" @mousedown.prevent @click="insertarSeparador('-19')">−19</button>
        </div>
        <label v-if="hayClientesSinDatos">
          <input type="checkbox" v-model="verTodos" aria-label="Todos los clientes"> <span>Todos<span class="aclaracion"> los clientes</span></span>
        </label>
      </div>
      <div ref="tablaScroll" class="tabla-scroll" tabindex="0" role="region" aria-label="Tabla de crudos">
        <table aria-label="Taras cargadas y pedidas por talla">
          <thead>
            <tr>
              <th scope="col">Cliente</th>
              <th v-for="columna in tabla.columnas" :key="columna.clave" scope="col"
                  :title="embarqueBloqueado ? null : 'Clic para cambiar talla · Clic derecho para eliminar la columna'"
                  @contextmenu="pedirEliminar($event, columna)"
                  @keydown.shift.f10="pedirEliminar($event, columna)">
                <button v-if="!embarqueBloqueado" type="button" class="cambiar-talla" @click="editarTalla(columna)">
                  {{ columna.talla || 'Sin talla' }} <i class="fas fa-pen" aria-hidden="true"></i>
                </button>
                <template v-else>{{ columna.talla || 'Sin talla' }}</template>
              </th>
              <th scope="col">Total</th>
              <th v-if="!embarqueBloqueado" class="nueva-columna" scope="col"
                  @keydown.esc.stop.prevent="cerrarTallas" @focusout="salirTallas">
                <button ref="botonTalla" class="mas-columna" type="button" title="Agregar columna"
                    aria-label="Agregar columna" :aria-expanded="String(menuTallas)" @click="alternarTallas">+</button>
                <div v-if="menuTallas" ref="listaTallas" class="lista-tallas" :style="{ maxHeight: alturaLista + 'px' }">
                  <strong>Agregar talla</strong>
                  <button v-for="talla in disponibles" :key="talla" type="button" @click="agregarColumna(talla)">
                    {{ talla }}
                  </button>
                  <form @submit.prevent="agregarColumna(tallaNueva)">
                    <input v-model.trim="tallaNueva" aria-label="Otra talla" placeholder="Otra talla" maxlength="60">
                    <button type="submit" aria-label="Agregar talla personalizada" :disabled="!tallaNueva || tallaRepetida">+</button>
                  </form>
                  <small v-if="tallaRepetida" role="status">Esta talla ya está en la tabla.</small>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="fila in filasVisibles" :key="fila.id" :data-cliente="fila.id" v-color-cliente="fila">
              <th class="rp-cliente" scope="row"
                  @contextmenu.prevent="abrirHilos(fila)"
                  @touchstart.passive="iniciarPulsacionCliente($event, fila)"
                  @touchmove.passive="moverPulsacionCliente"
                  @touchcancel="cancelarPulsacionCliente"
                  @touchend="terminarPulsacionCliente">
                <button type="button" class="nombre" :aria-pressed="fila.id === clienteId ? 'true' : 'false'"
                    :title="embarqueBloqueado ? null : 'Mantén presionado o haz clic derecho para asignar hilos'"
                    :aria-keyshortcuts="embarqueBloqueado ? null : 'Shift+F10'"
                    @keydown.shift.f10.prevent="abrirHilos(fila)"
                    @click="!edicionHilos && seleccionar(fila.id)">
                  {{ nombreCorto(fila) }}
                </button>
              </th>
              <td v-for="celda in fila.celdas" :key="celda.clave" :data-talla="celda.clave"
                  :tabindex="embarqueBloqueado && celda.faltan ? -1 : null"
                  :class="{
                    pendiente: celda.faltan && !celda.taras,
                    parcial: celda.faltan && celda.taras,
                    completa: celda.cubierto
                  }">
                <div class="celda" @contextmenu="abrirBarco($event, fila, celda)" :class="{
                    seleccionada: fila.id === clienteId && celda.items.some(item => item.id === itemId),
                    multiple: !embarqueBloqueado && celda.items.length > 1
                  }">
                  <span v-if="celda.pedido || celda.items.length" class="avance">
                    <span class="cantidad">{{ celda.taras }}<span v-if="celda.pedido" class="pedido"> / {{ celda.pedido }}</span>
                      <i v-if="celda.cubierto" class="fas fa-check" aria-hidden="true"></i>
                    </span>
                    <span v-if="celda.faltan" class="faltante">{{ textoFaltantes(celda.faltan) }}</span>
                  </span>
                  <span v-else-if="!embarqueBloqueado && celda.talla" class="mas" aria-hidden="true">+</span>
                  <template v-if="embarqueBloqueado">
                    <div v-for="(item, index) in celda.items" :key="item.id">
                      <small v-if="item.barco || celda.items.length > 1" class="nombre-barco">{{ item.barco || 'Barco ' + (index + 1) }}</small>
                      <small v-if="item.precio != null" class="precio-celda">${{ item.precio }}</small>
                      <small v-if="item.taras || tieneExtras(item)" class="extras">
                        <span v-if="item.taras">{{ item.taras }}</span>
                        <span v-for="(valor, i) in valoresExtra(item)" :key="i">+ {{ valor }}</span>
                      </small>
                    </div>
                    <button v-if="celda.items.length" type="button" class="ver-celda"
                        :aria-label="etiquetaCelda(fila, celda)" @click="seleccionarCelda(fila, celda.items[0])"></button>
                  </template>
                  <template v-else-if="celda.talla || celda.items.length">
                    <!-- Conservar el mismo campo y el foco al crear la primera partida. -->
                    <div v-for="(item, index) in (celda.items.length ? celda.items : [null])"
                        :key="celda.items.length > 1 ? item.id : 'unico'" class="campo-taras"
                        @mousedown.right.prevent @contextmenu.stop="abrirBarco($event, fila, celda, item)">
                      <input type="text" inputmode="numeric" class="taras-celda" placeholder="Ej. 5-19"
                        :id="item && 'taras-celda-' + item.id"
                        autocomplete="off" spellcheck="false" enterkeyhint="next"
                        :title="(item && item.barco ? item.barco + ' · ' : '') + 'Clic derecho para editar el barco, el precio o las taras extra'"
                        aria-keyshortcuts="Shift+F10"
                        :value="item && item.taras" :aria-label="etiquetaCelda(fila, celda, item, index)"
                        v-campo-colaborativo="presenciaCampo(fila, item, 'taras')"
                        @focus="enfocarNumero(fila, item, $event.target)" @blur="campoNumerico = null"
                        @input="escribirCampo(fila, celda, item, 'taras', $event.target.value)"
                        @keydown.shift.f10.prevent="abrirBarco($event, fila, celda, item)"
                        @touchstart.passive="inicioPulsacion = $event.touches.length === 1 ? $event.timeStamp : null"
                        @touchmove.passive="inicioPulsacion = null" @touchcancel="inicioPulsacion = null"
                        @touchend="terminarPulsacion($event, fila, celda, item)"
                        @keydown.exact="navegar($event)" @keydown.shift.enter.exact="navegar($event)"
                        @keydown.esc.stop.prevent="$event.target.blur()">
                      <div v-if="editandoBarco(fila, celda, item)" class="editor-celda"
                          @focusout="cerrarEditorCelda($event)">
                        <div class="acciones-celda">
                          <button type="button" class="editar-precio" aria-label="Modificar precio" title="Modificar precio"
                              @mousedown.prevent @click="editarPrecio(fila, celda, item)">$</button>
                          <span v-if="item && item.precio != null" class="precio-celda">${{ item.precio }}</span>
                          <button v-if="siguienteExtra(item)" type="button" class="agregar-extra"
                              aria-label="Agregar tara extra" title="Agregar tara extra"
                              @mousedown.prevent @click="agregarExtra(item)">+</button>
                        </div>
                        <small v-if="item && item.taras" class="extras">{{ item.taras }}</small>
                        <input type="text" class="barco-celda"
                          placeholder="Barco" autocomplete="off" spellcheck="false" enterkeyhint="done"
                          :aria-label="'Barco de ' + fila.nombre + ', ' + (celda.talla || 'sin talla') + (celda.items.length > 1 ? ', fila ' + (index + 1) : '')"
                          :aria-describedby="barcoSugerido ? 'sugerencia-barco' : null"
                          :value="item && item.barco" v-campo-colaborativo="presenciaCampo(fila, item, 'barco')"
                          @focus="seleccionarCelda(fila, item); $event.target.select()"
                          @input="edicionBarco.sugerir = true; escribirCampo(fila, celda, item, 'barco', $event.target.value)"
                          @blur="if (edicionBarco) edicionBarco.sugerir = false"
                          @keydown.tab.exact="completarBarco($event, fila, celda, item)"
                          @keydown.enter.prevent="$event.target.blur()"
                          @keydown.esc.stop.prevent="$event.target.blur()">
                        <div role="status">
                          <button v-if="barcoSugerido" id="sugerencia-barco" class="sugerencia-barco"
                              type="button" tabindex="-1" :aria-label="'Completar con ' + barcoSugerido + ' (Tab)'"
                              @mousedown.prevent @click="completarBarco($event, fila, celda, item)">
                            <span>{{ barcoSugerido }}</span> <kbd>Tab</kbd>
                          </button>
                        </div>
                        <div v-for="campo in extrasVisibles(item)" :key="campo" class="fila-extra">
                          <input class="extra-celda"
                            type="text" inputmode="numeric" placeholder="1-10" autocomplete="off" enterkeyhint="done"
                            :aria-label="campo === 'sobrante' ? 'Tara extra 1' : 'Tara extra 2'"
                            :data-extra="campo" :value="item && item[campo]"
                            v-campo-colaborativo="presenciaCampo(fila, item, campo)"
                            @focus="enfocarNumero(fila, item, $event.target)" @blur="campoNumerico = null"
                            @input="escribirCampo(fila, celda, item, campo, $event.target.value)"
                            @keydown.enter.prevent="$event.target.blur()"
                            @keydown.esc.stop.prevent="$event.target.blur()">
                          <button type="button" :aria-label="campo === 'sobrante' ? 'Quitar tara extra 1' : 'Quitar tara extra 2'"
                              @mousedown.prevent @click="quitarExtra(fila, item, campo)">×</button>
                        </div>
                        <button v-if="item" type="button" class="quitar-barco" title="Quitar solo este barco"
                            @mousedown.prevent @click="pedirEliminar($event, celda, fila, item, index)">
                          Quitar barco
                        </button>
                        <button v-if="item || celda.pedido" type="button" class="quitar-pedido"
                            title="Eliminar pedido del cliente" aria-label="Eliminar pedido del cliente"
                            @mousedown.prevent @click="pedirEliminar($event, celda, fila)">
                          Eliminar pedido
                        </button>
                      </div>
                      <label v-else-if="item" :for="'taras-celda-' + item.id" :title="item.barco">
                        <small v-if="item.barco || celda.items.length > 1" class="nombre-barco">{{ item.barco || 'Barco ' + (index + 1) }}</small>
                        <small v-if="item.precio != null" class="precio-celda">${{ item.precio }}</small>
                        <small v-if="item.taras || tieneExtras(item)" class="extras">
                        <span v-if="item.taras">{{ item.taras }}</span>
                          <span v-for="(valor, i) in valoresExtra(item)" :key="i">+ {{ valor }}</span>
                        </small>
                      </label>
                    </div>
                  </template>
                </div>
              </td>
              <td class="subtotal">
                {{ fila.subtotal.taras }}<span v-if="fila.subtotal.pedido"> / {{ fila.subtotal.pedido }}</span>
                <small v-if="fila.subtotal.faltan" class="faltante">{{ textoFaltantes(fila.subtotal.faltan) }}</small>
              </td>
              <td v-if="!embarqueBloqueado" aria-hidden="true"></td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="total">
              <th scope="row">Taras</th>
              <td v-for="c in tabla.columnas" :key="c.clave">
                {{ c.taras }}<span v-if="c.pedido"> / {{ c.pedido }}</span>
                <small v-if="c.faltan" class="faltante">{{ textoFaltantes(c.faltan) }}</small>
              </td>
              <td>
                {{ tabla.total.taras }}<span v-if="tabla.total.pedido"> / {{ tabla.total.pedido }}</span>
                <small v-if="tabla.total.faltan" class="faltante">{{ textoFaltantes(tabla.total.faltan) }}</small>
              </td>
              <td v-if="!embarqueBloqueado" aria-hidden="true"></td>
            </tr>
            <tr v-if="tabla.total.pedido" class="kilos-pedido">
              <th scope="row">Kg pedido</th>
              <td v-for="c in tabla.columnas" :key="c.clave">{{ kilosPedido(c.pedido) }}</td>
              <td>{{ kilosPedido(tabla.total.pedido) }}</td>
              <td v-if="!embarqueBloqueado" aria-hidden="true"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>

    <dialog v-if="abierto && edicionHilos && !embarqueBloqueado" ref="dialogoHilos"
        class="pendientes-crudos hilos-crudos" aria-labelledby="titulo-hilos-crudos"
        @cancel.stop.prevent="cerrarHilos" @click.self="cerrarHilos">
      <form @submit.prevent="aplicarHilos">
        <header>
          <h3 id="titulo-hilos-crudos">Hilos de {{ edicionHilos.nombre }}</h3>
          <button type="button" aria-label="Cerrar hilos" :disabled="guardandoHilos" @click="cerrarHilos">×</button>
        </header>
        <div class="medidas-hilos">
          <p v-if="cargando || errorPedido">Espera a que se actualice el pedido del día.</p>
          <p v-else-if="!edicionHilos.medidas.length">Este cliente aún no tiene medidas pedidas ni capturadas.</p>
          <template v-else>
            <p>El hilo aparecerá en la nota PDF. Deja el campo vacío para quitarlo.</p>
            <label v-for="(medida, i) in edicionHilos.medidas" :key="i">
              <span>{{ medida.talla }}
                <small>{{ medida.taras }} {{ medida.taras === 1 ? 'tara' : 'taras' }}{{ medida.manual ? ' · Embarque' : '' }}</small>
              </span>
              <input v-if="medida.origen || medida.manual" v-model="medida.hilo" :disabled="guardandoHilos"
                  maxlength="50" placeholder="Color del hilo" :aria-label="'Hilo de ' + medida.talla">
              <small v-else>Pedido sin sincronizar</small>
            </label>
          </template>
          <p v-if="errorHilos" role="alert">{{ errorHilos }}</p>
        </div>
        <footer>
          <button type="button" :disabled="guardandoHilos" @click="cerrarHilos">Cancelar</button>
          <button v-if="edicionHilos.medidas.some(m => m.origen || m.manual)" type="submit"
              :disabled="guardandoHilos || cargando || errorPedido">{{ guardandoHilos ? 'Guardando…' : 'Guardar hilos' }}</button>
        </footer>
      </form>
    </dialog>

    <dialog v-if="abierto && !embarqueBloqueado" ref="contador" class="pendientes-crudos contador"
        aria-labelledby="titulo-contador" @cancel.stop>
      <header>
        <h3 id="titulo-contador">Contar taras de crudo</h3>
        <button type="button" aria-label="Cerrar contador" @click="$refs.contador.close()">×</button>
      </header>
      <div class="conteo">
        <p v-if="!medidasConteo.length">No hay pedidos de crudo para contar.</p>
        <template v-else>
          <label>Medida
            <select v-model="medidaConteo" @change="clienteConteo = null; partidaConteo = ''">
              <option value="" disabled>Elige una medida</option>
              <option v-for="c in medidasConteo" :key="c.clave" :value="c.clave">
                {{ c.talla }} · {{ c.faltan ? textoFaltantes(c.faltan) : 'Completa' }}
              </option>
            </select>
          </label>
          <label>Cliente
            <select v-model="clienteConteo" :disabled="!medidaConteo" @change="partidaConteo = ''">
              <option :value="null" disabled>Elige un cliente</option>
              <option v-for="{ fila, celda } in clientesConteo" :key="fila.id" :value="fila.id">
                {{ nombreCorto(fila) }} · {{ celda.taras }} / {{ celda.pedido }} {{ celda.cubierto ? '✓' : '' }}
              </option>
            </select>
          </label>
          <template v-if="conteo">
            <label v-if="partidasConteo.length > 1">Barco para el conteo
              <select v-model="partidaConteo">
                <option disabled value="">Elige un barco</option>
                <option v-for="(item, i) in partidasConteo" :key="item.id" :value="item.id">
                  {{ item.barco || 'Fila ' + (i + 1) }} · {{ item.taras || 'Sin taras' }}
                </option>
              </select>
            </label>
            <div class="avance-conteo" role="status">
              <strong>{{ conteo.celda.taras }} / {{ conteo.celda.pedido }}</strong> taras
              <progress :value="conteo.celda.taras" :max="conteo.celda.pedido" aria-label="Taras preparadas"></progress>
              <b v-if="conteo.celda.cubierto">✓ Pedido completo</b>
              <span v-else>{{ textoFaltantes(conteo.celda.faltan, true) }}</span>
            </div>
            <div class="pasos">
              <button type="button" :disabled="!puedeContar || !cantidadPartida" @click="contar(-1)">−1</button>
              <button type="button" :disabled="!puedeContar || conteo.celda.faltan < 1" @click="contar(1)">+1</button>
              <button type="button" :disabled="!puedeContar || pasoConteo < 2" @click="contar(pasoConteo)">+{{ pasoConteo > 1 ? pasoConteo : 5 }}</button>
            </div>
            <small v-if="conteo.celda.faltan % 1">Captura la fracción de tara manualmente en la tabla.</small>
            <small v-else>Taras de 19 kg{{ itemConteo && itemConteo.barco ? ' · ' + itemConteo.barco : '' }}. Cada toque actualiza el embarque.</small>
            <small v-if="estadoGuardado">{{ estadoGuardado }}</small>
          </template>
        </template>
      </div>
    </dialog>

    <dialog v-if="abierto && tabla.total.faltan" ref="pendientes" class="pendientes-crudos"
        aria-labelledby="titulo-pendientes" @click.self="$refs.pendientes.close()">
      <header>
        <h3 id="titulo-pendientes">Taras por llenar</h3>
        <button type="button" aria-label="Cerrar faltantes" @click="$refs.pendientes.close()">
          <i class="fas fa-xmark" aria-hidden="true"></i>
        </button>
      </header>
      <div class="lista-pendientes">
        <button v-for="{ fila, celda } in pendientes" :key="fila.id + ':' + celda.clave"
            type="button" v-color-cliente="fila" @click="irAFaltante(fila.id, celda.clave)">
          <span class="rp-cliente">{{ nombreCorto(fila) }}</span>
          <span>{{ celda.talla || 'Sin talla' }}</span>
          <strong :class="celda.taras ? 'parcial' : 'pendiente'">{{ textoFaltantes(celda.faltan) }}</strong>
          <i class="fas fa-chevron-right" aria-hidden="true"></i>
        </button>
      </div>
    </dialog>

    <!-- Sin formulario. Mantener los observadores de precios activos al recibir el catálogo. -->
    <template v-for="fila in clientes">
      <CrudoItem v-for="crudo in fila.grupos" :key="crudo.id"
        :crudo="crudo" :cliente-id="fila.id" :nombre-cliente="fila.nombre"
        :embarque-bloqueado="embarqueBloqueado"
        :precios-actuales="preciosActuales" :fecha-embarque="fechaEmbarque" />
    </template>
    <dialog ref="cambio" class="confirmar-baja" aria-labelledby="titulo-cambio" @close="columnaEditar = null">
      <form v-if="columnaEditar" @submit.prevent="cambiarTalla">
        <h3 id="titulo-cambio">Cambiar {{ columnaEditar.talla || 'Sin talla' }}</h3>
        <p>Se moverán los pedidos y barcos de todos los clientes a la nueva talla de este embarque.</p>
        <select v-model="seleccionTalla" aria-label="Nueva talla">
          <option disabled value="">Elige una talla</option>
          <option v-for="nombre in disponibles" :key="nombre">{{ nombre }}</option>
          <option value="otra">Otra talla…</option>
        </select>
        <input v-if="seleccionTalla === 'otra'" v-model.trim="personalizada" maxlength="60" aria-label="Talla personalizada" placeholder="Escribe la talla">
        <p v-if="duplicada">Esta talla ya está en la tabla.</p>
        <div>
          <button type="button" @click="$refs.cambio.close()">Cancelar</button>
          <button type="submit" :disabled="embarqueBloqueado || !destino || duplicada">Cambiar talla</button>
        </div>
      </form>
    </dialog>
    <dialog ref="confirmacion" class="confirmar-baja" aria-labelledby="titulo-baja" @close="baja = null">
      <template v-if="baja">
        <template v-if="baja.itemId">
          <h3 id="titulo-baja">Quitar barco</h3>
          <p>¿Quitar {{ baja.barco }} y sus taras de {{ baja.talla }} de {{ baja.destino }}? El pedido y los demás barcos se conservan.</p>
        </template>
        <template v-else>
          <h3 id="titulo-baja">{{ baja.clienteId === null ? 'Eliminar columna' : 'Eliminar pedido del cliente' }}</h3>
          <p>¿Quitar <strong>{{ baja.talla }}</strong> del embarque para <strong>{{ baja.destino }}</strong>?</p>
          <p>Se quitarán {{ baja.taras }} taras cargadas y {{ baja.pedido }} pedidas, incluidos todos los barcos de esa talla. El pedido original del día se conserva.</p>
        </template>
        <div>
          <button type="button" autofocus @click="$refs.confirmacion.close()">Cancelar</button>
          <button type="button" class="quitar-pedido" :disabled="embarqueBloqueado" @click="confirmarBaja">Eliminar</button>
        </div>
      </template>
    </dialog>
  </dialog>
</template>

<script>
import CrudoItem from './CrudoItem.vue';
import campoColaborativo from '@/directives/campoColaborativo';
import { claveCrudo, sugerirBarco, tablaCrudos, tallasParaAgregar, textoFaltantes } from '@/utils/embarqueCrudos';
import { formatearKilos } from '@/utils/embarqueTotales';
import { KILOS_POR_TARA_CRUDO } from '@/utils/progresoEmbarque';

export default {
  name: 'LlenadoCrudos',
  components: { CrudoItem },
  directives: { campoColaborativo },
  props: {
    clientes: { type: Object, required: true },
    origenesHilos: Map,
    guardarHilos: Function,
    puedeDeshacer: Boolean,
    puedeRehacer: Boolean,
    omisiones: Object,
    columnasAdicionales: Object,
    fechaEmbarque: String,
    embarqueBloqueado: Boolean,
    cargando: Boolean,
    errorPedido: Boolean,
    estadoGuardado: String,
    preciosActuales: Array,
    editoresColaboracion: Array
  },
  data() {
    return { medidaConteo: '', clienteConteo: null, partidaConteo: '', campoNumerico: null, margenTeclado: 6,
      edicionHilos: null, guardandoHilos: false, errorHilos: '',
      columnaEditar: null, seleccionTalla: '', personalizada: '', agregados: [],
      menuTallas: false, tallaNueva: '', alturaLista: 300,
      baja: null, abierto: false, clienteId: null, itemId: null, verTodos: false, edicionBarco: null, inicioPulsacion: null };
  },
  beforeDestroy() {
    this.dejarDeSeguirTeclado();
    this.cancelarPulsacionCliente();
  },
  watch: {
    campoNumerico(campo) {
      if (!campo) return this.dejarDeSeguirTeclado();
      this.posicionarTeclado();
      window.visualViewport?.addEventListener('resize', this.posicionarTeclado);
      window.visualViewport?.addEventListener('scroll', this.posicionarTeclado);
    },
    fechaEmbarque() { this.descartarHilos(); },
    embarqueBloqueado(bloqueado) { if (bloqueado) this.descartarHilos(); }
  },
  computed: {
    tabla() { return tablaCrudos(Object.values(this.clientes), this.omisiones, this.columnasAdicionales); },
    medidasConteo() { return this.tabla.columnas.filter(c => c.pedido > 0 && c.clave); },
    clientesConteo() {
      return this.tabla.filas.map(fila => ({ fila, celda: fila.resumen.get(this.medidaConteo) }))
        .filter(({ celda }) => celda?.pedido > 0);
    },
    conteo() { return this.clientesConteo.find(({ fila }) => fila.id === this.clienteConteo); },
    partidasConteo() {
      // Nunca cambiar el peso de una captura manual ni sus sobrantes.
      return (this.conteo?.celda.items || []).filter(item =>
        !item.taras || (/^\d+-\d+$/.test(item.taras) && Number(String(item.taras).split('-')[1]) === KILOS_POR_TARA_CRUDO));
    },
    itemConteo() {
      return this.partidasConteo.length <= 1 ? this.partidasConteo[0]
        : this.partidasConteo.find(item => item.id === this.partidaConteo);
    },
    cantidadPartida() { return parseInt(this.itemConteo?.taras, 10) || 0; },
    pasoConteo() { return Math.min(5, Math.floor(this.conteo?.celda.faltan || 0)); },
    puedeContar() {
      return !!this.conteo && !this.embarqueBloqueado && !this.cargando && !this.errorPedido &&
        (!this.partidasConteo.length || !!this.itemConteo);
    },
    barcoSugerido() {
      if (!this.edicionBarco?.sugerir) return '';
      const { clienteId, clave, itemId } = this.edicionBarco;
      const items = this.clientes[clienteId]?.resumen.get(clave)?.items || [];
      const actual = itemId ? items.find(item => item.id === itemId) : items[0];
      return sugerirBarco(this.tabla.filas, clave, actual?.barco);
    },
    pendientes() {
      return this.tabla.filas.flatMap(fila => fila.celdas.filter(celda => celda.faltan).map(celda => ({ fila, celda })));
    },
    disponibles() { return tallasParaAgregar(this.tabla.columnas); },
    tallaRepetida() {
      return this.tallaNueva && this.tabla.columnas.some(c => c.clave === claveCrudo(this.tallaNueva));
    },
    destino() { return this.seleccionTalla === 'otra' ? this.personalizada : this.seleccionTalla; },
    duplicada() { return this.destino && this.tabla.columnas.some(c => c.clave === claveCrudo(this.destino)); },
    hayClientesSinDatos() {
      return this.tabla.filas.some(f => f.resumen.size) && this.tabla.filas.some(f => !f.resumen.size);
    },
    filasVisibles() {
      if (this.verTodos || !this.hayClientesSinDatos) return this.tabla.filas;
      return this.tabla.filas.filter(f => f.resumen.size || f.id === this.clienteId || this.agregados.includes(f.id));
    }
  },
  methods: {
    iniciarPulsacionCliente(evento, fila) {
      this.cancelarPulsacionCliente();
      if (this.embarqueBloqueado || evento.touches.length !== 1) return;
      const { clientX, clientY } = evento.touches[0];
      this._pulsacionCliente = {
        clientX, clientY,
        temporizador: setTimeout(() => this.abrirHilos(fila), 500)
      };
    },
    moverPulsacionCliente(evento) {
      const inicio = this._pulsacionCliente;
      if (!inicio) return;
      const punto = evento.touches[0];
      if (evento.touches.length !== 1 || Math.hypot(punto.clientX - inicio.clientX, punto.clientY - inicio.clientY) > 10) {
        this.cancelarPulsacionCliente();
      }
    },
    cancelarPulsacionCliente() {
      clearTimeout(this._pulsacionCliente?.temporizador);
      this._pulsacionCliente = null;
    },
    terminarPulsacionCliente(evento) {
      if (this.edicionHilos && evento.cancelable) evento.preventDefault();
      this.cancelarPulsacionCliente();
    },
    abrirHilos(fila) {
      this.cancelarPulsacionCliente();
      if (this.embarqueBloqueado || !this.abierto || this.edicionHilos) return;
      const porTalla = this.origenesHilos?.get(fila.id);
      const medidas = [];
      for (const { clave, talla, pedido, items, taras, hiloManual } of fila.celdas) {
        if (!pedido) {
          if (clave && items.length) {
            medidas.push({ clave, talla, taras, manual: true, hilo: hiloManual, inicial: hiloManual, hiloManual });
          }
          continue;
        }
        const origenes = porTalla?.get(clave) || [];
        if (!origenes.length) medidas.push({ clave, talla, taras: pedido });
        // Dos pedidos para una misma talla pueden tener hilos distintos.
        const usarManual = hiloManual && !origenes.some(origen => origen.hilo);
        origenes.forEach((origen, i) => {
          const hilo = usarManual && i === 0 ? hiloManual : origen.hilo;
          medidas.push({
            clave, origen, taras: origen.taras, hilo, inicial: hilo, hiloManual,
            talla: origenes.length > 1 ? talla + ' · ' + (i + 1) : talla
          });
        });
      }
      this.errorHilos = '';
      this.edicionHilos = { fecha: this.fechaEmbarque, clienteId: fila.id, nombre: this.nombreCorto(fila), medidas };
      this.$nextTick(() => this.$refs.dialogoHilos?.showModal());
    },
    descartarHilos() {
      this.cancelarPulsacionCliente();
      this.$refs.dialogoHilos?.close();
      this.edicionHilos = null;
    },
    cerrarHilos() {
      if (!this.guardandoHilos) this.descartarHilos();
    },
    cambiosHilosEmbarque(edicion, cambios) {
      const fila = this.clientes[edicion.clienteId];
      const actualizaciones = new Map();
      for (const medida of cambios) {
        if (!medida.manual && !medida.hiloManual) continue;
        const celda = fila?.resumen.get(medida.clave);
        // Consultar la captura actual, sin reemplazar barcos, precios o cantidades
        // que hayan cambiado mientras estaba abierto el diálogo.
        if (!celda?.items.length || (medida.manual && celda.pedido) || celda.hiloManual !== medida.hiloManual) {
          throw new Error('La captura cambió');
        }
        // Si ya existe un pedido para esta talla, el color editado queda en el pedido.
        actualizaciones.set(celda, medida.manual ? medida.hilo.trim() : '');
      }
      return actualizaciones;
    },
    async aplicarHilos() {
      const edicion = this.edicionHilos;
      if (!edicion || this.embarqueBloqueado || this.guardandoHilos || this.cargando || this.errorPedido) return;
      this.guardandoHilos = true;
      this.errorHilos = '';
      let pedidoGuardado = false;
      try {
        const cambios = edicion.medidas.filter(m => (m.origen || m.manual) && m.hilo.trim() !== m.inicial);
        const delPedido = cambios.filter(m => m.origen);
        let manuales = this.cambiosHilosEmbarque(edicion, cambios);
        if (delPedido.length) {
          await this.guardarHilos({ ...edicion, medidas: delPedido });
          if (this.edicionHilos !== edicion || this.embarqueBloqueado) return;
          pedidoGuardado = true;
          // El embarque pudo actualizarse mientras se guardaba el pedido.
          if (manuales.size) manuales = this.cambiosHilosEmbarque(edicion, cambios);
        }
        for (const [celda, color] of manuales) {
          for (const item of celda.items) {
            if (color) this.$set(item, 'hiloCrudo', color);
            else this.$delete(item, 'hiloCrudo');
          }
        }
        if (manuales.size) this.$emit('update:crudos', edicion.clienteId, this.clientes[edicion.clienteId].grupos);
        this.descartarHilos();
      } catch {
        this.errorHilos = pedidoGuardado
          ? 'Se guardó el pedido, pero cambió el embarque. Vuelve a abrir los hilos para revisar las capturas.'
          : 'No se guardaron los hilos. Revisa la conexión y vuelve a abrir los hilos si cambiaron los datos.';
      } finally {
        this.guardandoHilos = false;
      }
    },
    abrirConteo() {
      this.medidaConteo = '';
      this.clienteConteo = null;
      this.partidaConteo = '';
      this.$refs.contador.showModal();
    },
    contar(paso) {
      if (!this.puedeContar || !paso || paso > this.pasoConteo || paso < -this.cantidadPartida) return;
      const { fila, celda } = this.conteo;
      const cantidad = this.cantidadPartida + paso;
      const valor = cantidad ? cantidad + '-' + KILOS_POR_TARA_CRUDO : '';
      this.escribirCampo(fila, celda, this.itemConteo, 'taras', valor);
    },
    posicionarTeclado() {
      // En iOS el teclado reduce la zona visible y Safari puede desplazarla al enfocar.
      const vista = window.visualViewport;
      if (vista) this.margenTeclado = Math.max(0, window.innerHeight - vista.height - vista.offsetTop) + 6;
    },
    dejarDeSeguirTeclado() {
      window.visualViewport?.removeEventListener('resize', this.posicionarTeclado);
      window.visualViewport?.removeEventListener('scroll', this.posicionarTeclado);
    },
    enfocarNumero(fila, item, campo) {
      this.seleccionarCelda(fila, item);
      this.campoNumerico = campo;
      campo.select();
    },
    insertarSeparador(texto) {
      const campo = this.campoNumerico;
      if (!campo || this.embarqueBloqueado || !/^\d+$/.test(campo.value)) return;
      campo.setRangeText(texto, campo.value.length, campo.value.length, 'end');
      campo.dispatchEvent(new Event('input', { bubbles: true }));
    },
    textoFaltantes,
    nombreCorto(fila) { return fila.id === '1' && fila.nombre === 'Joselito' ? '8a' : fila.nombre; },
    filaTabla(id) {
      return [...this.$refs.tablaScroll.querySelectorAll('tbody tr')].find(tr => tr.dataset.cliente === id);
    },
    irAFaltante(id, talla) {
      this.$refs.pendientes?.close();
      const fila = this.filaTabla(id);
      const celda = fila && [...fila.cells].find(td => td.dataset.talla === talla);
      if (!celda) return;
      this.seleccionar(id);
      const campos = [...celda.querySelectorAll('.taras-celda')];
      const destino = campos.find(campo => !campo.value) || campos[0] || celda.querySelector('.ver-celda') || celda;
      destino.focus({ preventScroll: true });
      celda.scrollIntoView({ block: 'center', inline: 'center' });
    },
    kilosPedido(taras) { return formatearKilos(taras * KILOS_POR_TARA_CRUDO); },
    etiquetaCelda(fila, celda, item, index) {
      const accion = this.embarqueBloqueado ? 'Ver' : 'Taras de';
      const barco = item?.barco || (item && celda.items.length > 1 ? 'Barco ' + (index + 1) : '');
      const avance = celda.faltan ? ', ' + textoFaltantes(celda.faltan) : celda.cubierto ? ', completo' : '';
      return `${accion} ${celda.talla || 'sin talla'} de ${fila.nombre}${barco ? ', ' + barco : ''}, ${celda.taras} taras cargadas, ${celda.pedido} pedidas${avance}`;
    },
    presenciaCampo(fila, item, campo) {
      if (!item) return null;
      const grupo = fila.grupos.find(g => g.items?.includes(item));
      return {
        campo: { tipo: 'crudo', crudoId: grupo.id, itemId: item.id, campo },
        editores: this.editoresColaboracion
      };
    },
    abrir(id, talla) {
      const filas = this.tabla.filas;
      const inicial = this.clientes[id] || filas.find(f => f.resumen.size) || filas[0];
      this.verTodos = !filas.some(f => f.resumen.size);
      this.abierto = true;
      this.seleccionar(inicial?.id);
      this.$nextTick(() => {
        this.$refs.dialogo.showModal();
        if (talla != null) this.irAFaltante(id, talla);
      });
    },
    cerrar() {
      this.campoNumerico = null;
      this.descartarHilos();
      this.menuTallas = false;
      this.$refs.dialogo.close();
      this.edicionBarco = null;
      this.abierto = false;
    },
    seleccionar(id) {
      this.clienteId = id;
      this.itemId = null;
    },
    seleccionarCelda(fila, item) {
      this.seleccionar(fila.id);
      if (item) this.itemId = item.id;
      this.$nextTick(() => {
        // Reservar el espacio de los encabezados fijos al navegar con Tab o tocar el borde.
        const tabla = this.$refs.tablaScroll;
        const campo = tabla?.querySelector('.campo-taras input:focus');
        if (campo) {
          const esquina = tabla.querySelector('thead th');
          tabla.style.scrollPadding = `${esquina.offsetHeight}px 0 0 ${esquina.offsetWidth}px`;
          (campo.closest('.editor-celda') || campo).scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      });
    },
    terminarPulsacion(evento, fila, celda, item) {
      const inicio = this.inicioPulsacion;
      this.inicioPulsacion = null;
      if (inicio !== null && evento.timeStamp - inicio >= 500) this.abrirBarco(evento, fila, celda, item);
    },
    abrirBarco(evento, fila, celda, item = celda.items[0]) {
      if (this.embarqueBloqueado || (!item && !celda.talla)) return;
      // Chrome también dispara contextmenu al seleccionar las taras con un toque corto.
      if (evento.pointerType === 'touch') {
        if (this.inicioPulsacion !== null) evento.preventDefault();
        return;
      }
      evento.preventDefault();
      if (this.editandoBarco(fila, celda, item)) {
        this.edicionBarco = null;
        return;
      }
      this.$refs.tablaScroll.querySelector('.editor-celda :focus')?.blur();
      this.edicionBarco = { clienteId: fila.id, clave: celda.clave, itemId: item?.id, extra: null, sugerir: false };
      this.$nextTick(() => {
        this.$refs.tablaScroll?.querySelector('.barco-celda')?.focus({ preventScroll: true });
      });
    },
    editandoBarco(fila, celda, item) {
      const edicion = this.edicionBarco;
      if (!edicion || edicion.clienteId !== fila.id || edicion.clave !== celda.clave) return false;
      // Una celda vacía adquiere su ID al escribir el primer carácter.
      return edicion.itemId ? edicion.itemId === item?.id : celda.items.length <= 1;
    },
    completarBarco(evento, fila, celda, item) {
      const barco = this.barcoSugerido;
      if (!barco || evento.isComposing || this.embarqueBloqueado) return;
      evento.preventDefault();
      this.edicionBarco.sugerir = false;
      this.escribirCampo(fila, celda, item, 'barco', barco);
    },
    alternarTallas() {
      if (this.menuTallas) return this.cerrarTallas();
      const tabla = this.$refs.tablaScroll;
      tabla.scrollLeft = tabla.scrollWidth;
      this.alturaLista = Math.max(100, tabla.clientHeight - tabla.querySelector('thead').offsetHeight - 6);
      this.menuTallas = true;
      this.$nextTick(() => this.$refs.listaTallas?.querySelector('button, input')?.focus({ preventScroll: true }));
    },
    salirTallas(evento) {
      if (!evento.currentTarget.contains(evento.relatedTarget)) this.menuTallas = false;
    },
    cerrarTallas() {
      this.menuTallas = false;
      this.tallaNueva = '';
      this.$refs.botonTalla?.focus({ preventScroll: true });
    },
    agregarColumna(talla) {
      const clave = claveCrudo(talla);
      if (this.embarqueBloqueado || !clave || this.tabla.columnas.some(c => c.clave === clave)) return;
      this.$emit('agregar-columna', talla);
      this.cerrarTallas();
      this.$nextTick(() => {
        const tabla = this.$refs.tablaScroll;
        tabla.scrollLeft = tabla.scrollWidth;
      });
    },
    pedirEliminar(evento, celda, fila = null, item = null, index = 0) {
      if (this.embarqueBloqueado) return;
      evento.preventDefault();
      this.baja = {
        itemId: item?.id, barco: item?.barco || 'Barco ' + (index + 1),
        clave: celda.clave, talla: celda.talla || 'Sin talla', clienteId: fila?.id ?? null,
        destino: fila ? fila.nombre : 'todos los clientes', taras: celda.taras, pedido: celda.pedido
      };
      this.$nextTick(() => this.$refs.confirmacion.showModal());
    },
    confirmarBaja() {
      if (!this.baja || this.embarqueBloqueado) return;
      if (this.baja.itemId) this.$emit('quitar-barco', this.baja.clienteId, this.baja.itemId);
      else this.$emit('quitar-pedido', this.baja.clave, this.baja.clienteId);
      this.$refs.confirmacion.close();
      this.$nextTick(() => this.$refs.tablaScroll?.focus());
    },
    editarPrecio(fila, celda, item) {
      if (this.embarqueBloqueado) return;
      if (item) this.$emit('mostrar-modal-precio', item);
      else if (celda.talla) {
        this.$emit('mostrar-modal-precio', null, {
          clienteId: fila.id, clave: celda.clave, talla: celda.talla, pedido: celda.pedido
        });
      }
    },
    cerrarEditorCelda(evento) {
      if (!evento.currentTarget.contains(evento.relatedTarget)) this.edicionBarco = null;
    },
    tieneExtras(item) {
      return Boolean(item.sobrante || item.sobrante2);
    },
    valoresExtra(item) {
      return [item.sobrante, item.sobrante2].filter(Boolean);
    },
    extrasVisibles(item) {
      return ['sobrante', 'sobrante2'].filter(campo => item?.[campo] || this.edicionBarco?.extra === campo);
    },
    siguienteExtra(item) {
      if (!item?.sobrante) return 'sobrante';
      if (!item.sobrante2) return 'sobrante2';
      return null;
    },
    agregarExtra(item) {
      const campo = this.siguienteExtra(item);
      if (this.embarqueBloqueado || !this.edicionBarco || !campo) return;
      this.edicionBarco.extra = campo;
      this.$nextTick(() => {
        this.$refs.tablaScroll?.querySelector('[data-extra="' + campo + '"]')?.focus({ preventScroll: true });
      });
    },
    escribirCampo(fila, celda, item, campo, valor) {
      if (this.embarqueBloqueado) return;
      if (item) {
        if (campo === 'sobrante' || campo === 'sobrante2') {
          if (this.edicionBarco) this.edicionBarco.extra = campo;
          this.$set(item, campo === 'sobrante' ? 'mostrarSobrante' : 'mostrarSobrante2', true);
        }
        this.$set(item, campo, valor);
        this.$emit('update:crudos', fila.id, fila.grupos);
      } else if (celda.talla && valor.trim()) {
        this.$emit('agregar-crudo-item', fila.id, 0, celda.talla, celda.pedido, { [campo]: valor });
        this.$nextTick(() => {
          const nuevo = this.clientes[fila.id]?.resumen.get(celda.clave)?.items[0];
          if (nuevo && this.clienteId === fila.id) this.seleccionarCelda(fila, nuevo);
        });
      }
    },
    mostrarCliente(id) {
      if (!this.abierto) return;
      this.agregados.push(id);
      this.seleccionar(id);
      this.$nextTick(() => {
        const fila = this.filaTabla(id);
        (fila?.querySelector('.taras-celda') || fila?.querySelector('.nombre'))?.focus();
      });
    },
    editarTalla(columna) {
      if (this.embarqueBloqueado) return;
      this.columnaEditar = columna;
      this.seleccionTalla = '';
      this.personalizada = '';
      this.$nextTick(() => this.$refs.cambio.showModal());
    },
    cambiarTalla() {
      if (this.embarqueBloqueado || !this.destino || this.duplicada) return;
      this.$emit('cambiar-columna', this.columnaEditar.clave, this.destino);
      this.$refs.cambio.close();
      this.$nextTick(() => this.$refs.tablaScroll?.focus());
    },
    quitarExtra(fila, item, campo) {
      if (this.embarqueBloqueado) return;
      this.$refs.tablaScroll.querySelector('.barco-celda')?.focus();
      if (this.edicionBarco) this.edicionBarco.extra = null;
      if (!item) return;
      this.$set(item, campo, null);
      this.$set(item, campo === 'sobrante' ? 'mostrarSobrante' : 'mostrarSobrante2', false);
      this.$emit('update:crudos', fila.id, fila.grupos);
    },
    atajoHistorial(evento) {
      if (this.embarqueBloqueado || !(evento.ctrlKey || evento.metaKey) ||
          evento.target.closest('dialog') !== this.$refs.dialogo || this.menuTallas) return;
      const tecla = evento.key.toLowerCase();
      if (tecla !== 'z' && tecla !== 'y') return;
      evento.preventDefault();
      evento.stopPropagation();
      this.$emit(tecla === 'y' || evento.shiftKey ? 'redo' : 'undo');
      this.$nextTick(() => {
        if (document.activeElement === document.body) this.$refs.tablaScroll?.focus();
      });
    },
    navegar(evento) {
      const tecla = evento.key;
      if (evento.altKey || evento.ctrlKey || evento.metaKey ||
          !['Enter', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(tecla)) return;
      evento.preventDefault();
      const campo = evento.target;
      const td = campo.closest('td');
      const fila = td.parentElement;
      const campos = [...td.querySelectorAll('.taras-celda')];
      const indice = campos.indexOf(campo);
      const horizontal = tecla === 'ArrowRight' || tecla === 'ArrowLeft';
      const paso = tecla === 'ArrowLeft' || tecla === 'ArrowUp' || (tecla === 'Enter' && evento.shiftKey) ? -1 : 1;
      let siguiente = horizontal ? null : campos[indice + paso];
      const lista = horizontal ? fila.cells : fila.parentElement.rows;
      for (let i = (horizontal ? td.cellIndex : fila.sectionRowIndex) + paso; !siguiente && lista[i]; i += paso) {
        const celda = horizontal ? lista[i] : lista[i].cells[td.cellIndex];
        const opciones = celda.querySelectorAll('.taras-celda');
        siguiente = opciones[horizontal ? Math.min(indice, opciones.length - 1) : paso > 0 ? 0 : opciones.length - 1];
      }
      if (siguiente) siguiente.focus();
      else if (tecla === 'Enter') campo.blur();
    }
  }
};
</script>

<style scoped>
.llenado-crudos {
  --listo: #6ceda7;
  --campo: #0a1229;
  --margen: clamp(10px, 2vw, 32px);
  position: fixed;
  inset: 0;
  margin: 0;
  padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  border: 0;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  background: var(--panel);
  color: var(--texto);
  font: 19px/1.25 system-ui, sans-serif;
  font-variant-numeric: tabular-nums;
  overscroll-behavior: contain;
  overflow: hidden;
}
.llenado-crudos[open] { display: flex; flex-direction: column; }
.llenado-crudos:not([open]) { display: none; }
.llenado-crudos::backdrop { background: var(--bg-profundo); }
.llenado-crudos ::v-deep button { margin: 0; cursor: pointer; }
.llenado-crudos ::v-deep :disabled { cursor: not-allowed; opacity: .7; }
.llenado-crudos ::v-deep :focus-visible { outline: 3px solid var(--oro); outline-offset: 1px; }
.cabecera, .resumen {
  display: flex;
  align-items: center;
  flex: none;
  gap: 10px 18px;
  padding: 10px var(--margen);
}
.cabecera { background: var(--bg-profundo); }
.cabecera h2 { margin: 0; font-size: clamp(24px, 2.35vw, 35px); font-weight: 800; }
.cabecera time { color: var(--texto-suave); font-size: .8em; font-weight: 550; margin-left: .4em; }
.cabecera span { margin-left: auto; font-size: 17px; font-weight: 650; color: var(--cian); }
.cabecera .protegido { color: var(--oro); }
.cabecera button {
  min-height: 44px;
  border-radius: 6px;
  padding: 6px 12px;
  background: #27365f;
  border: 1px solid #7185b2;
  color: var(--texto);
  font-size: 18px;
  font-weight: 700;
}
.cabecera button i { margin-right: 5px; }
.cabecera button:hover { filter: brightness(1.2); }
.hoja {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  padding: 0 var(--margen) 14px;
  background: var(--bg-profundo);
  color: var(--texto);
  color-scheme: dark;
}
.resumen { padding-inline: 0; flex-wrap: wrap; font-size: clamp(18px, 1.65vw, 24px); color: var(--texto-suave); }
.resumen b { font-size: 1.2em; margin-left: 3px; color: var(--cian); }
.estado-pedido {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 4px 10px;
  border: 1px solid var(--estado-borde, currentColor);
  border-radius: 6px;
  font-size: .94em;
  font-weight: 750;
}
.estado-pedido i, .lista-pendientes i { font-size: .75em; }
button.estado-pedido:hover { box-shadow: inset 0 0 0 1px currentColor; }
.pendientes-crudos {
  width: min(480px, 94vw);
  max-width: 94vw;
  max-height: 85vh;
  max-height: 85dvh;
  padding: 0;
  background: var(--panel);
  color: var(--texto);
  border: 1px solid var(--borde);
  border-radius: 12px;
  overscroll-behavior: contain;
}
.conteo { display: grid; gap: 16px; padding: 16px; }
.conteo label { display: grid; gap: 6px; font-weight: 650; min-width: 0; }
.conteo select { width: 100%; min-width: 0; padding: 12px 8px; color: var(--texto); background: var(--campo); border: 1px solid var(--borde); border-radius: 8px; font: inherit; }
.avance-conteo { text-align: center; }
.avance-conteo strong { font-size: 2rem; }
.avance-conteo b { color: var(--listo); }
.avance-conteo progress { display: block; width: 100%; margin: 8px 0; accent-color: var(--listo); }
.pasos { display: grid; grid-template-columns: 1fr 1fr 1.5fr; gap: 8px; }
.contador .pasos button { min-height: 68px; border-radius: 10px; background: var(--panel-claro); font-size: 1.6rem; font-weight: 750; touch-action: manipulation; }
.contador .pasos button:last-child:enabled { background: #08755b; color: white; }
.contador .pasos button:disabled { opacity: .42; }
.contador header button { font-size: 1.7rem; }
.resumen .teclado-taras {
  position: fixed;
  left: calc(env(safe-area-inset-left) + 6px);
  z-index: 5;
  flex-wrap: nowrap;
  touch-action: manipulation;
}
.resumen .teclado-taras button {
  min-width: 48px;
  min-height: 46px;
  padding: 4px;
  font-size: 20px;
  box-shadow: 0 2px 6px #0006;
}
.resumen .teclado-taras button:first-child { font-size: 28px; }
@media (hover: hover) and (pointer: fine) and (not (any-pointer: coarse)) { .resumen .teclado-taras { display: none; } }
.pendientes-crudos::backdrop { background: #0009; }
.pendientes-crudos header, .lista-pendientes button {
  display: grid;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
}
.pendientes-crudos header {
  position: sticky;
  top: 0;
  grid-template-columns: 1fr auto;
  padding-block: 8px;
  background: var(--panel-claro);
}
.pendientes-crudos h3 { margin: 0; font-size: 1.25rem; font-weight: 750; }
.pendientes-crudos button {
  color: inherit;
  border: 0;
  background: transparent;
  font-size: 1rem;
}
.pendientes-crudos header button { width: 44px; height: 44px; border-radius: 6px; }
.hilos-crudos { width: min(410px, 94vw); font-size: 1rem; overflow-wrap: anywhere; }
.hilos-crudos header button { font-size: 1.6rem; }
.medidas-hilos { padding: 0 16px; }
.medidas-hilos p { margin: 12px 0; color: var(--texto-suave); font-size: .9rem; line-height: 1.4; }
.medidas-hilos p[role="alert"] { color: var(--oro); }
.medidas-hilos label {
  display: grid;
  grid-template-columns: 2fr 3fr;
  gap: 10px;
  align-items: center;
  padding: 10px 0;
  border-top: 1px solid var(--borde);
  font-weight: 650;
}
.medidas-hilos small { display: block; color: var(--texto-suave); font-weight: 400; }
.medidas-hilos input {
  box-sizing: border-box;
  min-width: 0;
  width: 100%;
  min-height: 44px;
  padding: 8px;
  color: var(--texto);
  background: var(--campo);
  border: 1px solid var(--borde);
  border-radius: 6px;
  font: inherit;
}
.hilos-crudos footer {
  position: sticky;
  bottom: 0;
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  background: var(--panel);
  padding: 10px 16px;
}
.hilos-crudos footer button { min-height: 44px; padding: 8px 12px; border-radius: 6px; font-weight: 650; }
.hilos-crudos button[type="submit"] { background: #08755b; color: white; }
.lista-pendientes { container: faltantes / inline-size; font-size: 1rem; }
.lista-pendientes button {
  grid-template-columns: max(28%, 5.2em) 1fr auto auto;
  width: 100%;
  border-top: 1px solid var(--borde);
  font-weight: 650;
  text-align: left;
  overflow-wrap: anywhere;
  scroll-margin-top: 60px;
}
.lista-pendientes :is(.rp-cliente, strong) { text-align: center; border-radius: 5px; padding: 5px; }
.lista-pendientes button:hover { background: var(--panel-claro); }
.pendientes-crudos button:focus-visible, .tabla-scroll td:focus { outline: 3px solid var(--cian); outline-offset: -3px; }
.resumen label { display: inline-flex; align-items: center; gap: 7px; margin: 0 0 0 auto; font-size: 17px; cursor: pointer; }
.resumen input { height: 18px; width: 18px; accent-color: var(--cian); }
.tabla-scroll { min-height: 0; overflow: auto; overscroll-behavior: contain; }
.tabla-scroll { flex: 1; }
table { height: 100%; }
thead, tfoot { height: 1px; }
table {
  width: 100%;
  color: var(--texto);
  background: var(--panel);
  border-collapse: separate;
  border-spacing: 0;
  font-size: clamp(19px, 1.75vw, 28px);
  line-height: 1.15;
  text-align: center;
}
th, td { padding: 0; border-right: 1px solid var(--borde); border-bottom: 1px solid var(--borde); vertical-align: middle; }
th { font-weight: 800; }
tr > :first-child { position: sticky; left: 0; z-index: 1; border-left: 1px solid var(--borde); min-width: 106px; }
thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  padding: 12px 6px;
  border-top: 1px solid var(--borde);
  background: var(--panel-claro);
  box-shadow: inset 0 2px #ffffff12;
}
thead th:first-child { z-index: 3; }
thead th:not(:first-child) { min-width: 108px; max-width: 240px; overflow-wrap: anywhere; }
thead th.nueva-columna:not(:first-child) { width: 52px; min-width: 52px; padding: 3px; z-index: 4; }
.mas-columna, .lista-tallas form button {
  width: 38px;
  height: 38px;
  border: 1px solid #58ebcc;
  background: #153d46;
  border-radius: 8px;
  color: var(--cian);
  font: 800 29px/1 system-ui, sans-serif;
}
.mas-columna:hover, .mas-columna[aria-expanded="true"] { color: var(--campo); background: var(--cian); }
.lista-tallas {
  position: absolute;
  top: 100%;
  right: 0;
  width: min(224px, 85vw);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 6px;
  background: var(--panel);
  border: 1px solid var(--borde);
  border-radius: 8px;
  box-shadow: 0 8px 24px #0008;
  text-align: left;
  font-size: 18px;
}
.lista-tallas strong { display: block; color: var(--cian); padding: 8px; }
.lista-tallas > button {
  display: block;
  width: 100%;
  background: transparent;
  color: var(--texto);
  border: 0;
  border-radius: 5px;
  text-align: left;
  padding: 10px;
  font-weight: 650;
}
.lista-tallas > button:hover, .lista-tallas > button:focus { background: var(--panel-claro); }
.lista-tallas form { display: flex; gap: 6px; margin-top: 5px; }
.lista-tallas input { flex: 1; min-width: 0; border: 1px solid var(--borde); border-radius: 6px; background: var(--campo); color: var(--texto); font-size: 19px; padding: 6px; }
.lista-tallas small { display: block; padding: 6px; color: #ffbc82; }
tbody th, tbody td { height: 1px; }
tbody .nombre, .celda {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-height: clamp(44px, 6vh, 86px);
  padding: 4px 6px;
  margin: 0;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 750;
}
.nombre {
  min-width: 105px;
  max-width: 190px;
  overflow-wrap: anywhere;
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
}
.nombre[aria-pressed="true"] { box-shadow: inset 0 0 0 3px var(--cliente-tinta); }
.celda { position: relative; isolation: isolate; display: flex; flex-direction: column; justify-content: center; }
.celda small {
  display: block;
  max-width: clamp(104px, 11vw, 230px);
  margin: 3px auto 0;
  font-size: max(16px, .75em);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.celda .pedido { font-weight: 550; }
.faltante { display: block; margin-top: 3px; font-size: max(15px, .77em); font-weight: 750; line-height: 1.2; }
.subtotal .faltante, .total .faltante { color: #ffbdc9; }
.celda .mas { color: #91a4cc; font-size: 22px; font-weight: 450; }
.campo-taras, .campo-taras label { display: block; margin: 0; }
.campo-taras label { cursor: text; }
.taras-celda, .barco-celda, .extra-celda {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  padding: 3px;
  border: 1px solid var(--borde);
  border-radius: 5px;
  background: var(--campo);
  color: var(--texto);
  caret-color: var(--cian);
  font: inherit;
  text-align: center;
}
.campo-taras input::placeholder { color: var(--texto-suave); font-weight: 500; font-size: 19px; }
.editor-celda { position: relative; }
.editor-celda .sugerencia-barco {
  display: block;
  width: 0;
  min-width: 100%;
  margin-top: 4px;
  padding: 5px 4px;
  border: 1px solid var(--cian);
  border-radius: 5px;
  background: var(--panel-claro);
  color: var(--cian);
  font: 650 16px/1.2 system-ui, sans-serif;
  overflow-wrap: anywhere;
}
.sugerencia-barco kbd {
  display: inline-block;
  padding: 2px 4px;
  border: 1px solid currentColor;
  border-radius: 4px;
  background: transparent;
  color: inherit;
  font: 600 13px/1.1 system-ui, sans-serif;
}
thead th[tabindex] { cursor: context-menu; }
.confirmar-baja {
  font-size: 19px;
  width: min(400px, 90vw);
  padding: 22px;
  border-radius: 12px;
  border: 1px solid var(--borde);
  background: var(--panel);
  color: var(--texto);
}
.confirmar-baja::backdrop { background: #030818ba; }
.confirmar-baja h3 { font-size: 25px; margin-bottom: 16px; }
.confirmar-baja p:last-of-type { color: var(--texto-suave); }
.confirmar-baja div { display: flex; justify-content: flex-end; gap: 10px; }
.confirmar-baja button, .editor-celda .quitar-pedido {
  border: 1px solid var(--borde);
  border-radius: 6px;
  background: var(--panel-claro);
  color: var(--texto);
  padding: 8px 12px;
  font-weight: 700;
}
.editor-celda .quitar-pedido { width: 100%; padding: 6px 0; margin-top: 4px; font-size: 15px; }
.llenado-crudos .quitar-pedido { color: #ffbdc9; background: #472036; border-color: #ad526d; }
.llenado-crudos .quitar-pedido:hover { background: #702a43; }
.acciones-celda {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  margin: 3px 0;
}
.acciones-celda button {
  flex: none;
  width: 31px;
  height: 31px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid #58ebcc;
  color: #07262a;
  background: var(--cian);
  box-shadow: 0 2px 5px #0008;
  font: 800 26px/1 system-ui, sans-serif;
}
.acciones-celda .editar-precio { background: var(--listo); border-color: #a7ffce; font-size: 21px; }
.acciones-celda button:hover { filter: brightness(1.15); }
.celda .precio-celda { color: var(--listo); font-size: max(17px, .78em); font-weight: 800; }
.acciones-celda .precio-celda { margin: auto; }
@media (min-width: 1100px) {
  .celda:not(.multiple) .acciones-celda button { position: absolute; bottom: calc(100% + 2px); }
  .celda:not(.multiple) .editar-precio { left: -2px; }
  .celda:not(.multiple) .agregar-extra { right: -2px; }
  .celda:not(.multiple):has(.acciones-celda) :is(.avance, .mas) { padding-inline: 31px; min-height: 31px; }
}
.celda .extras { display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 6px; color: var(--cian); font-weight: 750; }
.extras span { white-space: nowrap; }
.extra-celda { color: var(--cian); border-color: #2c9488; }
.barco-celda, .extra-celda {
  position: relative;
  display: block;
  width: 0;
  min-width: 100%;
  height: 35px;
  margin-top: 3px;
  font-size: 18px;
  font-weight: 550;
}
.multiple .taras-celda { width: 0; min-width: 100%; height: 40px; margin-top: 3px; }
.multiple .campo-taras + .campo-taras { margin-top: 5px; border-top: 1px solid var(--borde); }

.multiple small { color: var(--texto-suave); font-size: max(16px, .75em); }
.ver-celda, .celda:not(.multiple) .taras-celda {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: 0;
}
.ver-celda, .celda:not(.multiple) .taras-celda:not(:focus) {
  background: transparent;
  color: transparent;
}
.celda:not(.multiple) .taras-celda:not(:focus)::placeholder { color: transparent; }
.celda:has(.avance) { min-height: max(58px, 2.45em); }
.celda:not(.multiple) .avance ~ .campo-taras .taras-celda:focus { padding-bottom: 22px; }
.celda:not(.multiple):has(.taras-celda:focus) .avance {
  position: absolute;
  inset: auto 0 4px;
  z-index: 1;
  pointer-events: none;
  font-size: 14px;
}
.celda:not(.multiple):has(.taras-celda:focus) .avance:has(.faltante) .cantidad { display: none; }
.llenado-crudos .campo-taras input:focus { outline: 2px solid var(--cian); outline-offset: -2px; }
.pendiente { color: #ffadba; background: #352039; }
.parcial { color: #ffbc82; background: #402d25; }
.completa { color: var(--listo); background: #123d37; }
.celda i { font-size: .8em; margin-left: 5px; }
@media (hover: hover) {
  .celda:hover { background: #ffffff0d; box-shadow: inset 0 0 0 2px var(--texto-suave); }
  .celda:hover .mas { color: var(--cian); }
}
.celda.seleccionada { box-shadow: inset 0 0 0 3px var(--violeta); }
.llenado-crudos tbody button:focus-visible { outline-offset: -3px; }
tfoot th, tfoot td { padding: 6px; font-size: .92em; font-weight: 750; }
tfoot th { font-size: .82em; }
.total > * { background: #27365f; color: var(--texto); box-shadow: inset 0 2px #526796; }
.kilos-pedido > * { color: #dfd2ff; background: #2b2348; }
.herramientas, .fila-extra { display: flex; gap: 5px; }
.herramientas { flex-wrap: wrap; }
.herramientas button, .fila-extra button, .quitar-barco {
  background: var(--panel-claro);
  border: 1px solid #526796;
  border-radius: 6px;
  padding: 7px 10px;
  min-width: 36px;
  color: var(--texto);
  font-size: 18px;
  font-weight: 700;
}
.herramientas button:first-child { color: var(--cian); background: #153d46; border-color: #2c9488; }
.herramientas button:enabled:hover, .quitar-barco:hover { filter: brightness(1.3); }
.cambiar-talla { color: inherit; font: inherit; background: none; padding: 0; border: 0; width: 100%; }
.cambiar-talla i { font-size: .6em; color: var(--texto-suave); }
.cambiar-talla:hover, .cambiar-talla:hover i { color: var(--cian); }
.subtotal { font-weight: 800; background: #192e48; color: var(--cian); }
.subtotal span { font-weight: 550; color: var(--texto-suave); }
.confirmar-baja select, .confirmar-baja input {
  width: 100%; padding: 9px; margin-bottom: 12px; background: var(--campo); color: var(--texto);
  border: 1px solid var(--borde); border-radius: 6px; color-scheme: dark;
}
.confirmar-baja button[type="submit"] { background: var(--cian); color: var(--campo); }
.editor-celda { min-width: 114px; }
.fila-extra .extra-celda { flex: 1; min-width: 0; }
.quitar-barco { display: block; width: 100%; margin-top: 4px; font-size: 15px; padding: 6px 0; }
.celda .nombre-barco, .celda .barco-celda {
  color: #fff;
  font-size: clamp(18px, .86em, 25px);
  font-weight: 750;
}
.celda .nombre-barco {
  margin-top: 5px;
  white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.2;
}
.fila-extra button { margin-top: 4px; color: #ffbdc9; font-size: 20px; padding: 0; min-width: 29px; }
@media (max-width: 760px) {
  .cabecera, .resumen { gap: 6px 10px; padding-block: 6px; }
  .cabecera h2 { font-size: 20px; }
  .cabecera { flex-wrap: wrap; }
  .cabecera time { display: block; margin-left: 0; font-size: 17px; }
  .cabecera span { font-size: 14px; text-align: right; flex: 0 0 5em; }
  .cabecera button { padding-inline: 7px; font-size: 17px; white-space: nowrap; }
  .resumen label { min-height: 30px; }
  .barco-celda, .extra-celda { height: 37px; font-size: 19px; }
  .hoja { padding-bottom: 8px; }
  tr > :first-child, .nombre { min-width: 94px; max-width: 104px; }
  thead th { padding-block: 8px; }
  thead th:not(:first-child) { min-width: 93px; }
  tfoot th, tfoot td { padding: 5px 2px; }
}
@media (max-width: 480px) {
  .cabecera {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 2px 10px;
  }
  .cabecera h2 { grid-column: 2; grid-row: 1 / 3; font-size: 19px; }
  .cabecera span { margin: 0; text-align: center; }
  .resumen { justify-content: space-between; font-size: 17px; }
  .resumen b { font-size: 1.12em; }
  .resumen label { margin-left: 0; font-size: 16px; }
  .resumen strong .aclaracion { display: none; }
  .estado-pedido { padding-inline: 7px; gap: 5px; }
  .lista-pendientes button { font-size: .94rem; padding: 10px 8px; gap: 6px; }
  thead th { font-size: 17px; padding-block: 6px; }
  .celda:has(.avance) { min-height: 52px; padding-block: 2px; }
}
@media (max-width: 375px) {
  .resumen label .aclaracion { display: none; }
}
@media (max-height: 440px) {
  .cabecera, .resumen { padding-block: 3px; gap: 4px 8px; }
  .resumen strong .aclaracion, .resumen label .aclaracion { display: none; }
  .resumen, .herramientas button { font-size: 16px; }
  .estado-pedido { padding-inline: 6px; }
  thead th { font-size: 17px; padding-block: 5px; }
  .hoja { padding-bottom: 3px; }
}
/* Con letra ampliada se apilan los datos antes de partir una talla o un nombre. */
@container faltantes (max-width: 17em) {
  .lista-pendientes button { grid-template-columns: 1fr auto auto; }
  .lista-pendientes .rp-cliente { grid-column: 1 / 3; }
  .lista-pendientes i { grid-column: 3; grid-row: 1 / 3; }
}
@container faltantes (max-width: 12em) {
  .lista-pendientes button { grid-template-columns: 1fr auto; }
  .lista-pendientes .rp-cliente { grid-column: 1; }
  .lista-pendientes button > span { text-align: center; }
  .lista-pendientes i { grid-column: 2; grid-row: 1 / 4; }
}
</style>
