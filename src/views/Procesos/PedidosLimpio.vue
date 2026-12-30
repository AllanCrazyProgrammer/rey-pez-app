<template>
  <div>
    <div v-if="!mostrarImpresion" class="pedidos-limpio-container">
      <h2>Pedido de Camarón Limpio</h2>
      
      <div class="header-container">
        <div class="volver-container">
          <button @click="$router.push('/procesos/pedidos')" class="btn-volver">
            <i class="fas fa-arrow-left"></i> Volver
          </button>
        </div>
        <div class="fecha-container">
          <label for="fecha">Fecha:</label>
          <input 
            type="date" 
            id="fecha" 
            v-model="fecha" 
            required
            :max="fechaMaxima">
        </div>
        <div class="totales-generales">
          <div class="total-item">
            <span class="total-label">Total Taras:</span>
            <span class="total-value">{{ totalesGenerales.tarasTotal }} T</span>
          </div>
          <div class="total-item">
            <span class="total-label">Total Kilos:</span>
            <span class="total-value">{{ totalesGenerales.kilosTotal }} kg</span>
          </div>
        </div>
        <MedidasModal @medidas-actualizadas="actualizarMedidas" />
      </div>

      <!-- Sistema de Tabs para clientes -->
      <div class="tabs-container" role="group" aria-label="Clientes del pedido">
        <div v-for="cliente in clientes" :key="cliente.id" v-color-cliente="cliente.id" class="tab-wrapper">
          <button 
            @click="clienteActivo = cliente.id"
            :class="['tab-button rp-cliente', { 'active': clienteActivo === cliente.id }]"
            :data-cliente="cliente.id"
            :aria-pressed="clienteActivo === cliente.id ? 'true' : 'false'"
          >
            {{ cliente.nombre }}
          </button>
          <div class="tab-totales" v-if="cliente.id === 'otilio'">
            <div>Taras: {{ calculosOtilio.tarasTotal }} T</div>
            <div>Kilos: {{ calculosOtilio.kilosTotal }} kg</div>
          </div>
          <div class="tab-totales" v-if="cliente.id === 'catarro'">
            <div>Taras: {{ calculosCatarro.tarasTotal }} T</div>
            <div>Kilos: {{ calculosCatarro.kilosTotal }} kg</div>
          </div>
          <div class="tab-totales" v-if="cliente.id === 'joselito'">
            <div>Taras: {{ calculosJoselito.tarasTotal }} T</div>
            <div>Kilos: {{ calculosJoselito.kilosTotal }} kg</div>
          </div>
          <div class="tab-totales" v-if="cliente.id === 'lorena'">
            <div>Taras: {{ calculosLorena.tarasTotal }} T</div>
            <div>Kilos: {{ calculosLorena.kilosTotal }} kg</div>
          </div>
          <div class="tab-totales" v-if="cliente.id === 'ozuna'">
            <div>Taras: {{ calculosOzuna.tarasTotal }} T</div>
            <div>Kilos: {{ calculosOzuna.kilosTotal }} kg</div>
          </div>
        </div>

        <!-- Clientes Temporales -->
        <div v-for="(cliente, id) in clientesTemporales" :key="id" v-color-cliente="cliente" class="tab-wrapper">
          <div class="tab-cliente-container">
            <button 
              @click="seleccionarClienteTemporal(id)"
              :class="['tab-button rp-cliente temporal', { 'active': clienteActivo === id }]"
              :aria-pressed="clienteActivo === id ? 'true' : 'false'"
            >
              {{ cliente.nombre || 'Cliente sin nombre' }}
            </button>
            <button 
              @click="confirmarEliminarCliente(id, cliente.nombre)"
              class="btn-eliminar-cliente"
              title="Eliminar cliente"
              :aria-label="'Eliminar ' + (cliente.nombre || 'cliente temporal')"
            >
              <i class="fas fa-times"></i>
            </button>
          </div>
          <div class="tab-totales">
            <div>Taras: {{ calcularTotalesTemporales(cliente.id).tarasTotal }} T</div>
            <div>Kilos: {{ calcularTotalesTemporales(cliente.id).kilosTotal }} kg</div>
          </div>
        </div>
        
        <!-- Botón para agregar nuevo cliente -->
        <div class="tab-wrapper">
          <button 
            @click="mostrarModalNuevoCliente = true"
            class="tab-button nuevo-cliente"
          >
            + Nuevo Cliente
          </button>
        </div>
      </div>

      <!-- Contenido de cada cliente -->
      <div class="clientes-content" v-color-cliente="clientesTemporales[clienteActivo] || clienteActivo">
        <!-- Otilio -->
        <div v-show="clienteActivo === 'otilio'" class="cliente-seccion">
          <button 
            @click="agregarFilaOtilio" 
            class="btn-agregar rp-cliente"
          >
            + Agregar Fila
          </button>
          
          <div class="pedido-grid">
            <div v-for="(item, index) in pedidoOtilio" :key="index" class="pedido-item">
              <div class="input-row">
                <div class="input-group-compact kilos">
                  <div class="label-container">
                    <label>Kilos:</label>
                    <div class="tara-checkbox">
                      <input type="checkbox" v-model="item.esTara" :id="'tara' + index">
                      <label :for="'tara' + index">T</label>
                    </div>
                  </div>
                  <input type="number" v-model="item.kilos" class="input-field">
                </div>

                <div class="input-group-compact medida">
                  <div class="label-container">
                    <label>Medida:</label>
                    <input
                      type="text"
                      class="input-proveedor"
                      :class="{ 'tiene-proveedor': item.esProveedor }"
                      :value="item.proveedor"
                      :title="item.proveedor || 'Proveedor'"
                      placeholder="P"
                      maxlength="20"
                      @input="onProveedorInput(item, $event.target.value)"
                    >
                    <EtiquetasMedida
                      :item="item"
                      :etiquetas="etiquetasPedido"
                      :colores-por-etiqueta="etiquetasColoresPedido"
                      @toggle="toggleEtiqueta(item, $event)"
                      @crear="abrirModalEtiquetas"
                    />
                  </div>
                  <select v-model="item.medida" class="input-field" @change="manejarCambioMedida(item, 'otilio')">
                    <option value="">Seleccionar</option>
                    <option v-for="medida in medidasDisponibles" :key="medida.id" :value="medida.nombre">
                      {{ medida.nombre }}
                    </option>
                  </select>
                </div>

                <div class="input-group-compact tipo">
                  <div class="label-container">
                    <label>Tipo:</label>
                    <select v-model="item.nota" class="input-field-notas">
                      <option value="">Notas</option>
                      <option value="Sellado">Sellado</option>
                      <option value="Kileado">Kileado</option>
                    </select>
                  </div>
                  <input
                    v-if="esMedidaMacuil(item.medida)"
                    v-model="item.tipo"
                    type="text"
                    class="input-field"
                    placeholder="Escribir tipo"
                  >
                  <select v-else v-model="item.tipo" class="input-field" :class="{ 'text-blue': item.tipo === 'C/H20' || item.tipo === '1.4' || item.tipo === '1.5' }" @change="onTipoChange(item)">
                    <option value="">Seleccionar</option>
                    <option value="S/H20">S/H20</option>
                    <option value="C/H20" class="text-blue">C/H20</option>
                    <option value="1.4" class="text-blue">1.4</option>
                    <option value="1.5" class="text-blue">1.5</option>
                  </select>
                </div>

                <div v-if="item.tipo === 'C/H20'" class="input-group-compact agua">
                  <div class="label-container">
                    <label class="neto-label">Neto:</label>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    v-model.number="item.agua"
                    class="input-field"
                    placeholder="0.65"
                  >
                </div>

                <button @click="eliminarPedidoOtilio(index)" class="btn-eliminar">
                  <i class="fas fa-trash"></i>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Catarro -->
        <div v-show="clienteActivo === 'catarro'" class="cliente-seccion">
          <button 
            @click="agregarFilaCatarro" 
            class="btn-agregar rp-cliente"
          >
            + Agregar Fila
          </button>
          
          <div class="pedido-grid">
            <div v-for="(item, index) in pedidoCatarro" :key="index" class="pedido-item">
              <div class="input-row">
                <div class="input-group-compact kilos">
                  <div class="label-container">
                    <label>Kilos:</label>
                    <div class="tara-checkbox">
                      <input type="checkbox" v-model="item.esTara" :id="'tara' + index">
                      <label :for="'tara' + index">T</label>
                    </div>
                  </div>
                  <input type="number" v-model="item.kilos" class="input-field">
                </div>

                <div class="input-group-compact medida">
                  <div class="label-container">
                    <label>Medida:</label>
                    <input
                      type="text"
                      class="input-proveedor"
                      :class="{ 'tiene-proveedor': item.esProveedor }"
                      :value="item.proveedor"
                      :title="item.proveedor || 'Proveedor'"
                      placeholder="P"
                      maxlength="20"
                      @input="onProveedorInput(item, $event.target.value)"
                    >
                    <EtiquetasMedida
                      :item="item"
                      :etiquetas="etiquetasPedido"
                      :colores-por-etiqueta="etiquetasColoresPedido"
                      @toggle="toggleEtiqueta(item, $event)"
                      @crear="abrirModalEtiquetas"
                    />
                  </div>
                  <select v-model="item.medida" class="input-field" @change="manejarCambioMedida(item, 'catarro')">
                    <option value="">Seleccionar</option>
                    <option v-for="medida in medidasDisponibles" :key="medida.id" :value="medida.nombre">
                      {{ medida.nombre }}
                    </option>
                  </select>
                </div>

                <div class="input-group-compact tipo">
                  <div class="label-container">
                    <label>Tipo:</label>
                    <select v-model="item.nota" class="input-field-notas">
                      <option value="">Notas</option>
                      <option value="Sellado">Sellado</option>
                      <option value="Kileado">Kileado</option>
                    </select>
                  </div>
                  <input
                    v-if="esMedidaMacuil(item.medida)"
                    v-model="item.tipo"
                    type="text"
                    class="input-field"
                    placeholder="Escribir tipo"
                  >
                  <select v-else v-model="item.tipo" class="input-field" :class="{ 'text-blue': item.tipo === 'C/H20' }" @change="onTipoChange(item)">
                    <option value="">Seleccionar</option>
                    <option value="S/H20">S/H20</option>
                    <option value="C/H20" class="text-blue">C/H20</option>
                  </select>
                </div>

                <div v-if="item.tipo === 'C/H20'" class="input-group-compact agua">
                  <div class="label-container">
                    <label class="neto-label">Neto:</label>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    v-model.number="item.agua"
                    class="input-field"
                    placeholder="0.65"
                  >
                </div>

                <button @click="eliminarPedidoCatarro(index)" class="btn-eliminar">
                  <i class="fas fa-trash"></i>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Joselito -->
        <div v-show="clienteActivo === 'joselito'" class="cliente-seccion">
          <button 
            @click="agregarFilaJoselito" 
            class="btn-agregar rp-cliente"
          >
            + Agregar Fila
          </button>
          
          <div class="pedido-grid">
            <div v-for="(item, index) in pedidoJoselito" :key="index" class="pedido-item">
              <div class="input-row">
                <div class="input-group-compact kilos">
                  <div class="label-container">
                    <label>Kilos:</label>
                    <div class="tara-checkbox">
                      <input type="checkbox" v-model="item.esTara" :id="'tara' + index">
                      <label :for="'tara' + index">T</label>
                    </div>
                  </div>
                  <input type="number" v-model="item.kilos" class="input-field">
                </div>

                <div class="input-group-compact medida">
                  <div class="label-container">
                    <label>Medida:</label>
                    <input
                      type="text"
                      class="input-proveedor"
                      :class="{ 'tiene-proveedor': item.esProveedor }"
                      :value="item.proveedor"
                      :title="item.proveedor || 'Proveedor'"
                      placeholder="P"
                      maxlength="20"
                      @input="onProveedorInput(item, $event.target.value)"
                    >
                    <EtiquetasMedida
                      :item="item"
                      :etiquetas="etiquetasPedido"
                      :colores-por-etiqueta="etiquetasColoresPedido"
                      @toggle="toggleEtiqueta(item, $event)"
                      @crear="abrirModalEtiquetas"
                    />
                  </div>
                  <select v-model="item.medida" class="input-field" @change="manejarCambioMedida(item, 'joselito')">
                    <option value="">Seleccionar</option>
                    <option v-for="medida in medidasDisponibles" :key="medida.id" :value="medida.nombre">
                      {{ medida.nombre }}
                    </option>
                  </select>
                </div>

                <div class="input-group-compact tipo">
                  <div class="label-container">
                    <label>Tipo:</label>
                    <select v-model="item.nota" class="input-field-notas">
                      <option value="">Notas</option>
                      <option value="Sellado">Sellado</option>
                      <option value="Kileado">Kileado</option>
                    </select>
                  </div>
                  <input
                    v-if="esMedidaMacuil(item.medida)"
                    v-model="item.tipo"
                    type="text"
                    class="input-field"
                    placeholder="Escribir tipo"
                  >
                  <select v-else v-model="item.tipo" class="input-field" :class="{ 'text-blue': item.tipo === 'C/H20' || item.tipo === '1.3 y .2' || item.tipo === '1.5 y .3' }" @change="onTipoChange(item)">
                    <option value="">Seleccionar</option>
                    <option value="S/H20">S/H20</option>
                    <option value="C/H20" class="text-blue">C/H20</option>
                    <option value="1.3 y .2" class="text-blue">1.3 y .2</option>
                    <option value="1.5 y .3" class="text-blue">1.5 y .3</option>
                  </select>
                </div>

                <div v-if="item.tipo === 'C/H20'" class="input-group-compact agua">
                  <div class="label-container">
                    <label class="neto-label">Neto:</label>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    v-model.number="item.agua"
                    class="input-field"
                    placeholder="0.65"
                  >
                </div>

                <button @click="eliminarPedidoJoselito(index)" class="btn-eliminar">
                  <i class="fas fa-trash"></i>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Lorena -->
        <div v-show="clienteActivo === 'lorena'" class="cliente-seccion">
          <button 
            @click="agregarFilaLorena" 
            class="btn-agregar rp-cliente"
          >
            + Agregar Fila
          </button>
          
          <div class="pedido-grid">
            <div v-for="(item, index) in pedidoLorena" :key="index" class="pedido-item">
              <div class="input-row">
                <div class="input-group-compact kilos">
                  <div class="label-container">
                    <label>Kilos:</label>
                    <div class="tara-checkbox">
                      <input type="checkbox" v-model="item.esTara" :id="'tara' + index">
                      <label :for="'tara' + index">T</label>
                    </div>
                  </div>
                  <input type="number" v-model="item.kilos" class="input-field">
                </div>

                <div class="input-group-compact medida">
                  <div class="label-container">
                    <label>Medida:</label>
                    <input
                      type="text"
                      class="input-proveedor"
                      :class="{ 'tiene-proveedor': item.esProveedor }"
                      :value="item.proveedor"
                      :title="item.proveedor || 'Proveedor'"
                      placeholder="P"
                      maxlength="20"
                      @input="onProveedorInput(item, $event.target.value)"
                    >
                    <EtiquetasMedida
                      :item="item"
                      :etiquetas="etiquetasPedido"
                      :colores-por-etiqueta="etiquetasColoresPedido"
                      @toggle="toggleEtiqueta(item, $event)"
                      @crear="abrirModalEtiquetas"
                    />
                  </div>
                  <select v-model="item.medida" class="input-field" @change="manejarCambioMedida(item, 'lorena')">
                    <option value="">Seleccionar</option>
                    <option v-for="medida in medidasDisponibles" :key="medida.id" :value="medida.nombre">
                      {{ medida.nombre }}
                    </option>
                  </select>
                </div>

                <div class="input-group-compact tipo">
                  <div class="label-container">
                    <label>Tipo:</label>
                    <select v-model="item.nota" class="input-field-notas">
                      <option value="">Notas</option>
                      <option value="Sellado">Sellado</option>
                      <option value="Kileado">Kileado</option>
                    </select>
                  </div>
                  <input
                    v-if="esMedidaMacuil(item.medida)"
                    v-model="item.tipo"
                    type="text"
                    class="input-field"
                    placeholder="Escribir tipo"
                  >
                  <select
                    v-else
                    v-model="item.tipo"
                    class="input-field"
                    :class="{ 'text-blue': item.tipo === 'C/H20' || item.tipo === '1.35 y .15' || item.tipo === '1.5 y .3' }"
                    @change="onTipoChange(item)"
                  >
                    <option value="">Seleccionar</option>
                    <option value="S/H20">S/H20</option>
                    <option value="C/H20" class="text-blue">C/H20</option>
                    <option value="1.35 y .15" class="text-blue">1.35 y .15</option>
                    <option value="1.5 y .3" class="text-blue">1.5 y .3</option>
                  </select>
                </div>

                <div v-if="item.tipo === 'C/H20'" class="input-group-compact agua">
                  <div class="label-container">
                    <label class="neto-label">Neto:</label>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    v-model.number="item.agua"
                    class="input-field"
                    placeholder="0.65"
                  >
                </div>

                <button @click="eliminarPedidoLorena(index)" class="btn-eliminar">
                  <i class="fas fa-trash"></i>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Ozuna -->
        <div v-show="clienteActivo === 'ozuna'" class="cliente-seccion">
          <button 
            @click="agregarFilaOzuna" 
            class="btn-agregar rp-cliente"
          >
            + Agregar Fila
          </button>
          
          <div class="pedido-grid">
            <div v-for="(item, index) in pedidoOzuna" :key="index" class="pedido-item">
              <div class="input-row">
                <div class="input-group-compact kilos">
                  <div class="label-container">
                    <label>Kilos:</label>
                    <div class="tara-checkbox">
                      <input type="checkbox" v-model="item.esTara" :id="'tara' + index">
                      <label :for="'tara' + index">T</label>
                    </div>
                  </div>
                  <input type="number" v-model="item.kilos" class="input-field">
                </div>

                <div class="input-group-compact medida">
                  <div class="label-container">
                    <label>Medida:</label>
                    <input
                      type="text"
                      class="input-proveedor"
                      :class="{ 'tiene-proveedor': item.esProveedor }"
                      :value="item.proveedor"
                      :title="item.proveedor || 'Proveedor'"
                      placeholder="P"
                      maxlength="20"
                      @input="onProveedorInput(item, $event.target.value)"
                    >
                    <EtiquetasMedida
                      :item="item"
                      :etiquetas="etiquetasPedido"
                      :colores-por-etiqueta="etiquetasColoresPedido"
                      @toggle="toggleEtiqueta(item, $event)"
                      @crear="abrirModalEtiquetas"
                    />
                  </div>
                  <select v-model="item.medida" class="input-field" @change="manejarCambioMedida(item, 'ozuna')">
                    <option value="">Seleccionar</option>
                    <option v-for="medida in medidasDisponibles" :key="medida.id" :value="medida.nombre">
                      {{ medida.nombre }}
                    </option>
                  </select>
                </div>

                <div class="input-group-compact tipo">
                  <div class="label-container">
                    <label>Tipo:</label>
                    <select v-model="item.nota" class="input-field-notas">
                      <option value="">Notas</option>
                      <option value="Sellado">Sellado</option>
                      <option value="Kileado">Kileado</option>
                    </select>
                  </div>
                  <input
                    v-if="esMedidaMacuil(item.medida)"
                    v-model="item.tipo"
                    type="text"
                    class="input-field"
                    placeholder="Escribir tipo"
                  >
                  <select v-else v-model="item.tipo" class="input-field" :class="{ 'text-blue': item.tipo === 'C/H20' }" @change="onTipoChange(item)">
                    <option value="">Seleccionar</option>
                    <option value="S/H20">S/H20</option>
                    <option value="C/H20" class="text-blue">C/H20</option>
                    <option value=".7 y .3">.7 y .3</option>
                  </select>
                </div>

                <div v-if="item.tipo === 'C/H20'" class="input-group-compact agua">
                  <div class="label-container">
                    <label class="neto-label">Neto:</label>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    v-model.number="item.agua"
                    class="input-field"
                    placeholder="0.65"
                  >
                </div>

                <div v-if="clienteActivo === 'ozuna'" class="input-group-compact maquila">
                  <div class="label-container">
                    <label>Maquila:</label>
                    <div class="maquila-checkbox">
                      <input 
                        type="checkbox" 
                        v-model="item.esMaquila" 
                        :id="'maquila' + index"
                      >
                    </div>
                  </div>
                </div>

                <button @click="eliminarPedidoOzuna(index)" class="btn-eliminar">
                  <i class="fas fa-trash"></i>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Clientes Temporales -->
        <div v-for="(cliente, id) in clientesTemporales" 
             :key="id"
             v-show="clienteActivo === id" 
             class="cliente-seccion">
          <button 
            @click="agregarFilaTemporal(id)" 
            class="btn-agregar rp-cliente"
          >
            + Agregar Fila
          </button>
          
          <div class="pedido-grid">
            <div v-for="(item, index) in cliente.pedidos" :key="index" class="pedido-item">
              <div class="input-row">
                <div class="input-group-compact kilos">
                  <div class="label-container">
                    <label>Kilos:</label>
                    <div class="tara-checkbox">
                      <input type="checkbox" v-model="item.esTara" :id="'tara' + id + index">
                      <label :for="'tara' + id + index">T</label>
                    </div>
                  </div>
                  <input type="number" v-model="item.kilos" class="input-field">
                </div>

                <div class="input-group-compact medida">
                  <div class="label-container">
                    <label>Medida:</label>
                    <input
                      type="text"
                      class="input-proveedor"
                      :class="{ 'tiene-proveedor': item.esProveedor }"
                      :value="item.proveedor"
                      :title="item.proveedor || 'Proveedor'"
                      placeholder="P"
                      maxlength="20"
                      @input="onProveedorInput(item, $event.target.value)"
                    >
                    <EtiquetasMedida
                      :item="item"
                      :etiquetas="etiquetasPedido"
                      :colores-por-etiqueta="etiquetasColoresPedido"
                      @toggle="toggleEtiqueta(item, $event)"
                      @crear="abrirModalEtiquetas"
                    />
                  </div>
                  <select v-model="item.medida" class="input-field" @change="manejarCambioMedida(item, 'temporal')">
                    <option value="">Seleccionar</option>
                    <option v-for="medida in medidasDisponibles" :key="medida.id" :value="medida.nombre">
                      {{ medida.nombre }}
                    </option>
                  </select>
                </div>

                <div class="input-group-compact tipo">
                  <div class="label-container">
                    <label>Tipo:</label>
                    <select v-model="item.nota" class="input-field-notas">
                      <option value="">Notas</option>
                      <option value="Sellado">Sellado</option>
                      <option value="Kileado">Kileado</option>
                    </select>
                  </div>
                  <input
                    v-if="esMedidaMacuil(item.medida)"
                    v-model="item.tipo"
                    type="text"
                    class="input-field"
                    placeholder="Escribir tipo"
                  >
                  <select v-else v-model="item.tipo" class="input-field" :class="{ 'text-blue': item.tipo === 'C/H20' || item.tipo === '1.35 y .15' || item.tipo === '1.5 y .3' }" @change="onTipoChange(item)">
                    <option value="">Seleccionar</option>
                    <option value="S/H20">S/H20</option>
                    <option value="C/H20" class="text-blue">C/H20</option>
                    <option value="1.35 y .15" class="text-blue">1.35 y .15</option>
                    <option value="1.5 y .3" class="text-blue">1.5 y .3</option>
                    <option value=".9 y .1">.9 y .1</option>
                    <option value=".9">.9</option>
                  </select>
                </div>

                <div v-if="item.tipo === 'C/H20'" class="input-group-compact agua">
                  <div class="label-container">
                    <label class="neto-label">Neto:</label>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    v-model.number="item.agua"
                    class="input-field"
                    placeholder="0.65"
                  >
                </div>

                <div class="input-group-compact operacion">
                  <div class="label-container">
                    <label>Operación:</label>
                  </div>
                  <select v-model="item.tipoOperacion" class="input-field">
                    <option value="">Seleccionar</option>
                    <option value="Venta">Venta</option>
                    <option value="Maquila">Maquila</option>
                  </select>
                </div>

                <button @click="eliminarPedidoTemporal(id, index)" class="btn-eliminar">
                  <i class="fas fa-trash"></i>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="buttons-container">
        <button @click="guardarPedido" class="btn-guardar">Guardar Pedido</button>
        <button @click="mostrarVistaImpresion" class="btn-imprimir">
          <i class="fas fa-print"></i> Vista Previa
        </button>
        <button @click="$router.push('/procesos/pedidos')" class="btn-cancelar">Cancelar</button>
      </div>
    </div>

    <PedidoLimpioImpresion
      v-else
      :fecha="fecha"
      :id="pedidoId"
      :pedidoOtilio="pedidoOtilio"
      :pedidoCatarro="pedidoCatarro"
      :pedidoJoselito="pedidoJoselito"
      :pedidoLorena="pedidoLorena"
      :pedidoOzuna="pedidoOzuna"
      :clientesTemporales="clientesTemporales"
      :etiquetasPedido="etiquetasPedido"
      :etiquetasColoresPedido="etiquetasColoresPedido"
      :rendimientosGuardados="rendimientosGuardados"
      :divisoresGuardados="divisoresGuardados"
      :completadosGuardados="completadosGuardados"
      :kilosRefrigeradosGuardados="kilosRefrigeradosGuardados"
      :kilosRefrigeradosDesglose="kilosRefrigeradosDesglose"
      @actualizar-rendimientos="actualizarRendimientos"
      @actualizar-divisores="actualizarDivisores"
      @actualizar-completados="actualizarCompletados"
      @actualizar-kilos-refrigerados="actualizarKilosRefrigerados"
      @actualizar-desglose-refrigerados="kilosRefrigeradosDesglose = $event"
      @medida-renombrada="sincronizarMedidaRenombrada"
      @volver="mostrarImpresion = false"
    />

    <ProveedorModal
      :mostrar="mostrarModalProveedor"
      :proveedor="itemSeleccionado ? itemSeleccionado.proveedor : ''"
      @cerrar="mostrarModalProveedor = false"
      @guardar="guardarProveedor"
    />

    <NuevoClienteModal
      :mostrar="mostrarModalNuevoCliente"
      @cerrar="mostrarModalNuevoCliente = false"
      @guardar="agregarClienteTemporal"
    />

    <!-- Modal para crear/administrar botones de etiquetas -->
    <div v-if="mostrarModalEtiquetas" class="etiquetas-modal-overlay" @click.self="cerrarModalEtiquetas">
      <div class="etiquetas-modal">
        <h3>Botones de etiqueta</h3>
        <p class="etiquetas-modal-ayuda">
          Crea botones para marcar las filas (por ejemplo "Selecta" u "Honduras").
          En cada fila solo puede haber un botón activo a la vez.
        </p>

        <form class="etiquetas-modal-form" @submit.prevent="crearEtiqueta">
          <input
            ref="inputNuevaEtiqueta"
            v-model="nuevaEtiquetaNombre"
            type="text"
            class="etiquetas-modal-input"
            placeholder="Nombre del botón"
            maxlength="20"
          >

          <div class="etiquetas-modal-color-picker">
            <span class="etiquetas-modal-color-label">Color:</span>
            <button
              v-for="(color, idx) in coloresEtiquetasDisponibles"
              :key="idx"
              type="button"
              class="color-swatch"
              :class="{ activo: nuevaEtiquetaColorIdx === idx }"
              :style="{ backgroundColor: color.bg }"
              :title="'Color ' + (idx + 1)"
              @click="nuevaEtiquetaColorIdx = idx"
            ></button>
          </div>

          <div class="etiquetas-modal-form-acciones">
            <button type="submit" class="etiquetas-modal-agregar">Crear</button>
            <button
              type="button"
              class="etiquetas-modal-registrar"
              :disabled="!puedeRegistrarSugerencia"
              title="Guardar este nombre y color como sugerencia para futuros pedidos"
              @click="registrarSugerencia"
            >
              <i class="fas fa-bookmark"></i> Registrar sugerencia
            </button>
          </div>
        </form>

        <div v-if="sugerenciasDisponibles.length" class="etiquetas-modal-sugerencias">
          <div class="etiquetas-modal-sugerencias-titulo">Sugerencias</div>
          <div class="etiquetas-modal-sugerencias-chips">
            <button
              v-for="sugerencia in sugerenciasDisponibles"
              :key="sugerencia.nombre"
              type="button"
              class="sugerencia-chip"
              :style="estiloChipSugerencia(sugerencia)"
              :title="'Agregar ' + sugerencia.nombre"
              @click="usarSugerencia(sugerencia)"
            >
              {{ sugerencia.nombre }}
              <span
                class="sugerencia-chip-eliminar"
                title="Quitar sugerencia"
                @click.stop="eliminarSugerencia(sugerencia)"
              >×</span>
            </button>
          </div>
        </div>

        <ul v-if="etiquetasPedido.length" class="etiquetas-modal-lista">
          <li v-for="etiqueta in etiquetasPedido" :key="etiqueta">
            <span>{{ etiqueta }}</span>
            <button
              type="button"
              class="etiquetas-modal-eliminar"
              title="Eliminar botón"
              @click="eliminarEtiqueta(etiqueta)"
            >
              <i class="fas fa-trash"></i>
            </button>
          </li>
        </ul>
        <p v-else class="etiquetas-modal-vacio">Aún no has creado botones.</p>

        <div class="etiquetas-modal-acciones">
          <button type="button" class="etiquetas-modal-cerrar" @click="cerrarModalEtiquetas">Listo</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { db } from '@/firebase'
import { collection, addDoc, Timestamp, getDocs, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore'
import PedidoLimpioImpresion from './PedidoLimpioImpresion.vue'
import MedidasModal from '@/components/Medidas/MedidasModal.vue'
import ProveedorModal from '@/components/Proveedores/ProveedorModal.vue'
import NuevoClienteModal from '@/components/Clientes/NuevoClienteModal.vue'
import EtiquetasMedida from '@/components/Medidas/EtiquetasMedida.vue'
import { COLORES_ETIQUETAS, colorPorIndice } from '@/utils/coloresEtiquetas'
import { AGUA_DEFAULT } from '@/utils/factorAgua'
import { extraerFilasPedidoLimpio } from '@/utils/analisisPedidosLimpio'
import { ordenarPedidosPorMedida, pedidoDeVista } from '@/utils/medidasPedidoLimpio'
import {
  calcularTotalesClientePedidoLimpio,
  calcularTotalesPedidoLimpio
} from '@/utils/calculosPedidoLimpio'

const TIPOS_POR_CLIENTE = {
  otilio: ['S/H20', 'C/H20', '1.4', '1.5'],
  catarro: ['S/H20', 'C/H20'],
  joselito: ['S/H20', 'C/H20', '1.3 y .2', '1.5 y .3'],
  lorena: ['S/H20', 'C/H20', '1.35 y .15', '1.5 y .3'],
  ozuna: ['S/H20', 'C/H20', '.7 y .3'],
  temporal: ['S/H20', 'C/H20', '1.35 y .15', '1.5 y .3', '.9 y .1', '.9']
}

const TIPO_DEFAULT_POR_CLIENTE = {
  otilio: '',
  catarro: 'S/H20',
  joselito: '',
  lorena: '',
  ozuna: 'S/H20',
  temporal: ''
}

const CLIENTES_FIJOS = ['otilio', 'catarro', 'joselito', 'lorena', 'ozuna']

export default {
  name: 'PedidosLimpio',
  components: {
    PedidoLimpioImpresion,
    MedidasModal,
    ProveedorModal,
    NuevoClienteModal,
    EtiquetasMedida
  },
  data() {
    return {
      fecha: new Date().toISOString().split('T')[0],
      pedidoOtilio: [],
      pedidoCatarro: [],
      pedidoJoselito: [],
      pedidoOzuna: [],
      pedidoLorena: [],
      clientesTemporales: {},
      etiquetasPedido: [],
      etiquetasColoresPedido: {},
      mostrarModalEtiquetas: false,
      nuevaEtiquetaNombre: '',
      nuevaEtiquetaColorIdx: 0,
      sugerenciasEtiquetas: [],
      mostrarModalNuevoCliente: false,
      mostrarImpresion: false,
      mostrarModalProveedor: false,
      itemSeleccionado: null,
      medidas: [],
      editando: false,
      pedidoId: null,
      clienteActivo: 'otilio',
      clientes: [
        { id: 'otilio', nombre: 'Otilio' },
        { id: 'catarro', nombre: 'Catarro' },
        { id: 'joselito', nombre: 'Joselito' },
        { id: 'lorena', nombre: 'Lorena' },
        { id: 'ozuna', nombre: 'Ozuna' }
      ],
      itemSeleccionadoNotas: null,
      rendimientosGuardados: {},
      divisoresGuardados: {},
      completadosGuardados: {},
      kilosRefrigeradosGuardados: {},
      kilosRefrigeradosDesglose: {}
    }
  },
  async created() {
    await this.cargarMedidas();
    
    // Verificar si estamos editando un pedido existente
    const { edit, id, fecha, preview } = this.$route.query;
    if (edit === 'true' && id) {
      this.editando = true;
      this.pedidoId = id;
      await this.cargarPedido(id);
      if (preview === 'true') {
        this.mostrarImpresion = true;
      }
    } else if (fecha) {
      this.fecha = fecha;
    }
  },
  computed: {
    fechaMaxima() {
      const maxDate = new Date()
      maxDate.setMonth(maxDate.getMonth() + 3)
      return maxDate.toISOString().split('T')[0]
    },
    coloresEtiquetasDisponibles() {
      return COLORES_ETIQUETAS
    },
    puedeRegistrarSugerencia() {
      const nombre = (this.nuevaEtiquetaNombre || '').trim().toLowerCase()
      if (!nombre) return false
      return !this.sugerenciasEtiquetas.some(s => s.nombre.toLowerCase() === nombre)
    },
    sugerenciasDisponibles() {
      const usadas = new Set(this.etiquetasPedido.map(e => e.toLowerCase()))
      return this.sugerenciasEtiquetas.filter(s => !usadas.has(s.nombre.toLowerCase()))
    },
    medidasOrdenadas() {
      // Separar medidas especiales y de granja
      const medidasEspeciales = this.medidas.filter(m => m.tipo === 'especial')
      const medidasGranja = this.medidas.filter(m => m.tipo === 'granja')

      // Ordenar medidas especiales alfabéticamente
      medidasEspeciales.sort((a, b) => {
        // Convertir a números si es posible para ordenar numéricamente
        const numA = parseFloat(a.nombre)
        const numB = parseFloat(b.nombre)
        if (!isNaN(numA) && !isNaN(numB)) {
          return numA - numB
        }
        return a.nombre.localeCompare(b.nombre)
      })

      // Ordenar medidas de granja por número
      medidasGranja.sort((a, b) => {
        // Extraer los números de las medidas (ejemplo: "21/25" -> 21)
        const numA = parseFloat(a.nombre.split('/')[0])
        const numB = parseFloat(b.nombre.split('/')[0])
        
        if (!isNaN(numA) && !isNaN(numB)) {
          return numA - numB
        }
        return a.nombre.localeCompare(b.nombre)
      })

      // Combinar ambas listas con especiales primero
      return [...medidasEspeciales, ...medidasGranja]
    },
    medidasDisponibles() {
      const medidas = [...this.medidasOrdenadas]
      const yaExisteMacuil = medidas.some(medida => this.esMedidaMacuil(medida?.nombre))
      const yaExisteMaquila = medidas.some(medida => this.esMedidaMaquila(medida?.nombre))

      if (!yaExisteMacuil) {
        medidas.push({
          id: 'macuil-opcion',
          nombre: 'macuil'
        })
      }

      if (!yaExisteMaquila) {
        medidas.push({
          id: 'maquila-opcion',
          nombre: 'maquila'
        })
      }

      // Los nombres personalizados se pueden volver a seleccionar en este
      // pedido sin darlos de alta en el catálogo general.
      const nombres = new Set(medidas.map(m => m.nombre))
      for (const { item } of extraerFilasPedidoLimpio(pedidoDeVista(this))) {
        if (!item?.medida || nombres.has(item.medida)) continue
        nombres.add(item.medida)
        medidas.push({ id: 'pedido-' + item.medida, nombre: item.medida })
      }
      return medidas
    },
    // Cálculos para Otilio
    calculosOtilio() {
      const totales = calcularTotalesClientePedidoLimpio(this.pedidoOtilio, 'otilio')
      return {
        tarasTotal: totales.tarasTotal.toString(),
        kilosTotal: totales.kilosTotal.toString()
      }
    },
    // Cálculos para Catarro
    calculosCatarro() {
      const totales = calcularTotalesClientePedidoLimpio(this.pedidoCatarro, 'catarro')
      return {
        tarasTotal: totales.tarasTotal.toString(),
        kilosTotal: totales.kilosTotal.toString()
      }
    },
    // Cálculos para Joselito
    calculosJoselito() {
      const totales = calcularTotalesClientePedidoLimpio(this.pedidoJoselito, 'joselito')
      return {
        tarasTotal: totales.tarasTotal.toString(),
        kilosTotal: totales.kilosTotal.toString()
      }
    },
    // Cálculos para Lorena
    calculosLorena() {
      const totales = calcularTotalesClientePedidoLimpio(this.pedidoLorena, 'lorena')
      return {
        tarasTotal: totales.tarasTotal.toString(),
        kilosTotal: totales.kilosTotal.toString()
      }
    },
    // Cálculos para Ozuna
    calculosOzuna() {
      const totales = calcularTotalesClientePedidoLimpio(this.pedidoOzuna, 'ozuna')
      return {
        tarasTotal: totales.tarasTotal.toString(),
        kilosTotal: totales.kilosTotal.toString()
      }
    },
    totalesGenerales() {
      const totales = calcularTotalesPedidoLimpio({
        otilio: this.pedidoOtilio,
        catarro: this.pedidoCatarro,
        joselito: this.pedidoJoselito,
        lorena: this.pedidoLorena,
        ozuna: this.pedidoOzuna,
        clientesTemporales: this.clientesTemporales
      })
      return {
        tarasTotal: totales.tarasTotal.toString(),
        kilosTotal: totales.kilosTotal.toString()
      }
    }
  },
  methods: {
    esMedidaMacuil(medida) {
      return (medida || '').toString().trim().toLowerCase() === 'macuil'
    },
    esMedidaMaquila(medida) {
      return (medida || '').toString().trim().toLowerCase() === 'maquila'
    },
    obtenerOpcionesTipo(clienteId) {
      return TIPOS_POR_CLIENTE[clienteId] || TIPOS_POR_CLIENTE.temporal
    },
    manejarCambioMedida(item, clienteId) {
      if (!item) return

      if (this.esMedidaMacuil(item.medida) || this.esMedidaMaquila(item.medida)) {
        item.tipo = ''
        return
      }

      const opcionesDisponibles = this.obtenerOpcionesTipo(clienteId)
      if (opcionesDisponibles.includes(item.tipo)) {
        return
      }

      item.tipo = TIPO_DEFAULT_POR_CLIENTE[clienteId] ?? ''

      this.onTipoChange(item)
    },
    onTipoChange(item) {
      if (!item) return
      // Al pasar a C/H20 inicializamos el factor de agua (producto neto) con el
      // default si la fila aún no tiene uno asignado.
      if (item.tipo === 'C/H20') {
        if (item.agua === undefined || item.agua === null || item.agua === '') {
          this.$set(item, 'agua', AGUA_DEFAULT)
        }
      }
    },
    inicializarAguaPedidos() {
      // Asegura que las filas C/H20 cargadas tengan el factor de agua visible
      // (los pedidos antiguos no guardaban este campo).
      const listas = [
        this.pedidoOtilio,
        this.pedidoCatarro,
        this.pedidoJoselito,
        this.pedidoOzuna,
        this.pedidoLorena
      ]
      Object.values(this.clientesTemporales || {}).forEach(cliente => {
        if (cliente && Array.isArray(cliente.pedidos)) {
          listas.push(cliente.pedidos)
        }
      })
      listas.forEach(lista => {
        if (!Array.isArray(lista)) return
        lista.forEach(item => this.onTipoChange(item))
      })
    },
    async cargarMedidas() {
      try {
        const querySnapshot = await getDocs(collection(db, 'medidas'));
        this.medidas = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
      } catch (error) {
        console.error('Error al cargar las medidas:', error);
      }
    },
    async cargarPedido(id) {
      try {
        const docRef = doc(db, 'pedidos', id);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) {
          const data = docSnap.data();
          this.fecha = data.fecha;
          this.pedidoOtilio = data.otilio || [];
          this.pedidoCatarro = data.catarro || [];
          this.pedidoJoselito = data.joselito || [];
          this.pedidoOzuna = data.ozuna || [];
          this.pedidoLorena = data.lorena || [];
          this.clientesTemporales = this.normalizarClientesTemporales(data.clientesTemporales || {});
          this.etiquetasPedido = Array.isArray(data.etiquetas) ? [...data.etiquetas] : [];
          this.etiquetasColoresPedido = data.etiquetasColores && typeof data.etiquetasColores === 'object'
            ? { ...data.etiquetasColores }
            : {};
          this.migrarEtiquetasLegado();
          this.inicializarAguaPedidos();
          this.rendimientosGuardados = data.rendimientos || {};
          this.divisoresGuardados = data.divisores || {};
          this.completadosGuardados = data.completados || {};
          this.kilosRefrigeradosGuardados = data.kilosRefrigerados || {};
          this.kilosRefrigeradosDesglose = data.kilosRefrigeradosDesglose || {};
        }
      } catch (error) {
        console.error('Error al cargar el pedido:', error);
        alert('Error al cargar el pedido');
      }
    },
    agregarFilaOtilio() {
      this.pedidoOtilio.unshift({ kilos: null, medida: '', tipo: '', esTara: true, esProveedor: false, proveedor: '', etiqueta: '' })
    },
    agregarFilaCatarro() {
      this.pedidoCatarro.unshift({ kilos: null, medida: '', tipo: 'S/H20', esTara: false, esProveedor: false, proveedor: '', etiqueta: '' })
    },
    agregarFilaJoselito() {
      this.pedidoJoselito.unshift({ kilos: null, medida: '', tipo: '', esTara: false, esProveedor: false, proveedor: '', etiqueta: '' })
    },
    agregarFilaOzuna() {
      this.pedidoOzuna.unshift({ kilos: null, medida: '', tipo: 'S/H20', esTara: false, esProveedor: false, proveedor: '', etiqueta: '', esMaquila: true })
    },
    agregarFilaLorena() {
      this.pedidoLorena.unshift({ kilos: null, medida: '', tipo: '', esTara: false, esProveedor: false, proveedor: '', etiqueta: '' })
    },
    async guardarPedido() {
      try {
        const pedidoData = {
          fecha: this.fecha,
          tipo: 'limpio',
          otilio: this.pedidoOtilio,
          catarro: this.pedidoCatarro,
          joselito: this.pedidoJoselito,
          ozuna: this.pedidoOzuna,
          lorena: this.pedidoLorena,
          clientesTemporales: this.clientesTemporales,
          etiquetas: this.etiquetasPedido,
          etiquetasColores: this.etiquetasColoresPedido,
          rendimientos: this.rendimientosGuardados,
          divisores: this.divisoresGuardados,
          completados: this.completadosGuardados,
          kilosRefrigerados: this.kilosRefrigeradosGuardados,
          createdAt: Timestamp.now()
        };

        if (this.editando && this.pedidoId) {
          // Actualizar pedido existente
          await updateDoc(doc(db, 'pedidos', this.pedidoId), pedidoData);
        } else {
          // Crear nuevo pedido
          await addDoc(collection(db, 'pedidos'), pedidoData);
        }

        this.$router.push('/procesos/pedidos');
      } catch (error) {
        console.error('Error al guardar el pedido:', error);
        alert('Error al guardar el pedido');
      }
    },
    async mostrarVistaImpresion() {
      try {
        const pedidoData = {
          fecha: this.fecha,
          otilio: this.pedidoOtilio,
          catarro: this.pedidoCatarro,
          joselito: this.pedidoJoselito,
          ozuna: this.pedidoOzuna,
          lorena: this.pedidoLorena,
          clientesTemporales: this.clientesTemporales,
          etiquetas: this.etiquetasPedido,
          etiquetasColores: this.etiquetasColoresPedido,
          rendimientos: this.rendimientosGuardados,
          divisores: this.divisoresGuardados,
          kilosRefrigerados: this.kilosRefrigeradosGuardados,
          tipo: 'limpio',
          createdAt: this.editando ? Timestamp.fromDate(new Date(this.fecha)) : Timestamp.now()
        }
        
        if (this.editando && this.pedidoId) {
          await updateDoc(doc(db, 'pedidos', this.pedidoId), pedidoData);
        } else {
          const docRef = await addDoc(collection(db, 'pedidos'), pedidoData);
          this.pedidoId = docRef.id;
          this.editando = true;
        }
        this.mostrarImpresion = true;
      } catch (error) {
        console.error('Error al guardar el pedido:', error);
      }
    },
    actualizarMedidas(nuevasMedidas) {
      this.medidas = nuevasMedidas
    },
    eliminarPedidoOtilio(index) {
      this.pedidoOtilio.splice(index, 1)
    },
    eliminarPedidoCatarro(index) {
      this.pedidoCatarro.splice(index, 1)
    },
    eliminarPedidoJoselito(index) {
      this.pedidoJoselito.splice(index, 1)
    },
    eliminarPedidoOzuna(index) {
      this.pedidoOzuna.splice(index, 1)
    },
    eliminarPedidoLorena(index) {
      this.pedidoLorena.splice(index, 1)
    },
    abrirModalProveedor(item) {
      this.itemSeleccionado = item
      this.mostrarModalProveedor = true
    },
    guardarProveedor(proveedor) {
      if (this.itemSeleccionado) {
        this.itemSeleccionado.proveedor = proveedor.trim()
        this.itemSeleccionado.esProveedor = proveedor.trim() !== ''
      }
      this.mostrarModalProveedor = false
      this.itemSeleccionado = null
    },
    toggleEtiqueta(item, nombre) {
      // Solo puede haber una etiqueta activa por fila: si ya estaba marcada se quita.
      // El input "P" (proveedor) y la etiqueta pueden coexistir.
      const yaActiva = item.etiqueta === nombre
      this.$set(item, 'etiqueta', yaActiva ? '' : nombre)
    },
    onProveedorInput(item, valor) {
      const texto = (valor || '').toString()
      this.$set(item, 'proveedor', texto)
      this.$set(item, 'esProveedor', texto.trim() !== '')
    },
    abrirModalEtiquetas() {
      this.mostrarModalEtiquetas = true
      this.nuevaEtiquetaColorIdx = 0
      this.cargarSugerenciasEtiquetas()
      this.$nextTick(() => {
        if (this.$refs.inputNuevaEtiqueta) {
          this.$refs.inputNuevaEtiqueta.focus()
        }
      })
    },
    cerrarModalEtiquetas() {
      this.mostrarModalEtiquetas = false
      this.nuevaEtiquetaNombre = ''
      this.nuevaEtiquetaColorIdx = 0
    },
    estiloChipSugerencia(sugerencia) {
      const color = colorPorIndice(sugerencia.colorIdx)
      return {
        backgroundColor: color.bgInactive,
        color: color.textInactive,
        borderColor: color.bg
      }
    },
    agregarEtiquetaAlPedido(nombre, colorIdx) {
      this.etiquetasPedido.push(nombre)
      if (typeof colorIdx === 'number') {
        this.$set(this.etiquetasColoresPedido, nombre, colorIdx)
      }
    },
    crearEtiqueta() {
      const nombre = (this.nuevaEtiquetaNombre || '').trim()
      if (!nombre) return
      const yaExiste = this.etiquetasPedido.some(
        e => e.toLowerCase() === nombre.toLowerCase()
      )
      if (yaExiste) {
        alert('Ya existe un botón con ese nombre')
        return
      }
      this.agregarEtiquetaAlPedido(nombre, this.nuevaEtiquetaColorIdx)
      this.nuevaEtiquetaNombre = ''
    },
    usarSugerencia(sugerencia) {
      const nombre = (sugerencia.nombre || '').trim()
      if (!nombre) return
      const yaExiste = this.etiquetasPedido.some(
        e => e.toLowerCase() === nombre.toLowerCase()
      )
      if (yaExiste) return
      this.agregarEtiquetaAlPedido(nombre, sugerencia.colorIdx)
    },
    async registrarSugerencia() {
      const nombre = (this.nuevaEtiquetaNombre || '').trim()
      if (!nombre) return
      const yaExiste = this.sugerenciasEtiquetas.some(
        s => s.nombre.toLowerCase() === nombre.toLowerCase()
      )
      if (yaExiste) {
        alert('Esa sugerencia ya está registrada')
        return
      }
      this.sugerenciasEtiquetas.push({
        nombre,
        colorIdx: this.nuevaEtiquetaColorIdx
      })
      await this.guardarSugerenciasEnFirestore()
    },
    async eliminarSugerencia(sugerencia) {
      if (!confirm(`¿Quitar la sugerencia "${sugerencia.nombre}"?`)) return
      const idx = this.sugerenciasEtiquetas.findIndex(
        s => s.nombre === sugerencia.nombre
      )
      if (idx === -1) return
      this.sugerenciasEtiquetas.splice(idx, 1)
      await this.guardarSugerenciasEnFirestore()
    },
    async guardarSugerenciasEnFirestore() {
      try {
        await setDoc(
          doc(db, 'config', 'etiquetasPedidosLimpio'),
          { sugerencias: this.sugerenciasEtiquetas },
          { merge: true }
        )
      } catch (error) {
        console.error('Error al guardar sugerencias:', error)
        alert('No se pudieron guardar las sugerencias')
      }
    },
    async cargarSugerenciasEtiquetas() {
      try {
        const snap = await getDoc(doc(db, 'config', 'etiquetasPedidosLimpio'))
        if (!snap.exists()) {
          this.sugerenciasEtiquetas = []
          return
        }
        const data = snap.data() || {}
        const raw = Array.isArray(data.sugerencias) ? data.sugerencias : []
        // Migración: las sugerencias antiguas eran strings; se les asigna color por posición.
        this.sugerenciasEtiquetas = raw
          .map((s, idx) => {
            if (typeof s === 'string' && s.trim() !== '') {
              return { nombre: s.trim(), colorIdx: idx % COLORES_ETIQUETAS.length }
            }
            if (s && typeof s.nombre === 'string' && s.nombre.trim() !== '') {
              const colorIdx = typeof s.colorIdx === 'number'
                ? s.colorIdx
                : idx % COLORES_ETIQUETAS.length
              return { nombre: s.nombre.trim(), colorIdx }
            }
            return null
          })
          .filter(Boolean)
      } catch (error) {
        console.error('Error al cargar sugerencias de etiquetas:', error)
      }
    },
    eliminarEtiqueta(nombre) {
      const indice = this.etiquetasPedido.indexOf(nombre)
      if (indice !== -1) {
        this.etiquetasPedido.splice(indice, 1)
      }
      if (Object.prototype.hasOwnProperty.call(this.etiquetasColoresPedido, nombre)) {
        this.$delete(this.etiquetasColoresPedido, nombre)
      }
      // Limpiar la etiqueta de cualquier fila que la tuviera seleccionada
      this.limpiarEtiquetaDeItems(nombre)
    },
    limpiarEtiquetaDeItems(nombre) {
      const listas = [
        this.pedidoOtilio,
        this.pedidoCatarro,
        this.pedidoJoselito,
        this.pedidoOzuna,
        this.pedidoLorena
      ]
      Object.values(this.clientesTemporales || {}).forEach(cliente => {
        if (cliente && Array.isArray(cliente.pedidos)) {
          listas.push(cliente.pedidos)
        }
      })
      listas.forEach(lista => {
        if (!Array.isArray(lista)) return
        lista.forEach(item => {
          if (item && item.etiqueta === nombre) {
            this.$set(item, 'etiqueta', '')
          }
        })
      })
    },
    migrarEtiquetasLegado() {
      // Pedidos guardados antes de esta función usaban esSelecta (S) y esHonduras (H).
      // Los convertimos a la nueva propiedad "etiqueta" y registramos los botones.
      const asegurarEtiqueta = nombre => {
        const existe = this.etiquetasPedido.some(
          e => e.toLowerCase() === nombre.toLowerCase()
        )
        if (!existe) this.etiquetasPedido.push(nombre)
      }
      const listas = [
        this.pedidoOtilio,
        this.pedidoCatarro,
        this.pedidoJoselito,
        this.pedidoOzuna,
        this.pedidoLorena
      ]
      Object.values(this.clientesTemporales || {}).forEach(cliente => {
        if (cliente && Array.isArray(cliente.pedidos)) {
          listas.push(cliente.pedidos)
        }
      })
      listas.forEach(lista => {
        if (!Array.isArray(lista)) return
        lista.forEach(item => {
          if (!item || item.etiqueta) return
          if (item.esSelecta) {
            this.$set(item, 'etiqueta', 'Selecta')
            asegurarEtiqueta('Selecta')
          } else if (item.esHonduras) {
            this.$set(item, 'etiqueta', 'Honduras')
            asegurarEtiqueta('Honduras')
          }
        })
      })
    },
    manejarCheckboxProveedor(item) {
      if (item.esProveedor) {
        this.abrirModalProveedor(item)
      } else {
        item.proveedor = ''
      }
    },
    abrirMenuNotas(item) {
      if (this.itemSeleccionadoNotas === item) {
        this.itemSeleccionadoNotas = null;
      } else {
        this.itemSeleccionadoNotas = item;
      }
    },
    seleccionarNota(item, nota) {
      item.nota = nota;
      this.itemSeleccionadoNotas = null;
    },
    ordenarPedidosPorMedida,
    isClienteTemporal(clienteId) {
      return !CLIENTES_FIJOS.includes(clienteId);
    },
    crearPedidoTemporalVacio() {
      return {
        kilos: null,
        medida: '',
        tipo: '',
        tipoOperacion: '',
        esTara: false,
        esProveedor: false,
        proveedor: '',
        etiqueta: ''
      };
    },
    normalizarTextoId(texto) {
      return (texto || '')
        .toString()
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    },
    generarClienteTemporalId(nombre, existentes = this.clientesTemporales) {
      const base = this.normalizarTextoId(nombre) || `cliente-${Date.now()}`;
      let id = `temporal-${base}`;
      let contador = 2;

      while (existentes[id]) {
        id = `temporal-${base}-${contador}`;
        contador += 1;
      }

      return id;
    },
    normalizarClientesTemporales(clientes) {
      if (!clientes || typeof clientes !== 'object' || Array.isArray(clientes)) {
        return {};
      }

      return Object.entries(clientes).reduce((normalizados, [id, cliente]) => {
        if (!cliente) return normalizados;

        const nombre = Array.isArray(cliente) ? id : (cliente.nombre || id);
        const clienteId = this.isClienteTemporal(id) && !normalizados[id]
          ? id
          : this.generarClienteTemporalId(nombre, normalizados);

        const clienteNormalizado = Array.isArray(cliente)
          ? { id: clienteId, nombre, pedidos: cliente }
          : {
              id: clienteId,
              nombre,
              pedidos: Array.isArray(cliente.pedidos) ? cliente.pedidos : []
            };

        normalizados[clienteId] = clienteNormalizado;
        return normalizados;
      }, {});
    },
    seleccionarClienteTemporal(clienteId) {
      if (this.clientesTemporales[clienteId]) {
        this.clienteActivo = clienteId;
      }
    },
    calcularTotalesTemporales(clienteId) {
      if (!this.clientesTemporales[clienteId]?.pedidos) return { tarasTotal: '0', kilosTotal: '0' };
      const totales = calcularTotalesClientePedidoLimpio(
        this.clientesTemporales[clienteId].pedidos,
        'temporal'
      )
      return {
        tarasTotal: totales.tarasTotal.toString(),
        kilosTotal: totales.kilosTotal.toString()
      }
    },
    agregarClienteTemporal(nuevoCliente) {
      const nombre = (nuevoCliente?.nombre || '').trim();
      if (!nombre) return;

      const id = this.generarClienteTemporalId(nombre);
      const clienteData = {
        id,
        nombre,
        pedidos: [this.crearPedidoTemporalVacio()]
      };
      this.$set(this.clientesTemporales, id, clienteData);
      this.clienteActivo = id;
      this.mostrarModalNuevoCliente = false;
    },
    agregarFilaTemporal(clienteId) {
      if (!this.clientesTemporales[clienteId]) return;
      
      this.clientesTemporales[clienteId].pedidos.unshift(this.crearPedidoTemporalVacio());
    },
    eliminarPedidoTemporal(clienteId, index) {
      if (!this.clientesTemporales[clienteId]) return;
      
      this.clientesTemporales[clienteId].pedidos.splice(index, 1);
      if (this.clientesTemporales[clienteId].pedidos.length === 0) {
        this.$delete(this.clientesTemporales, clienteId);
        if (this.clienteActivo === clienteId) {
          this.clienteActivo = 'otilio';
        }
      }
    },
    confirmarEliminarCliente(clienteId, nombreCliente) {
      if (confirm(`¿Estás seguro de que deseas eliminar el cliente "${nombreCliente}" y todos sus pedidos?`)) {
        this.eliminarClienteTemporal(clienteId);
      }
    },
    eliminarClienteTemporal(clienteId) {
      if (!this.clientesTemporales[clienteId]) return;
      
      // Eliminar el cliente temporal completamente
      this.$delete(this.clientesTemporales, clienteId);
      
      // Si el cliente eliminado era el activo, cambiar a Otilio
      if (this.clienteActivo === clienteId) {
        this.clienteActivo = 'otilio';
      }
    },
    sincronizarMedidaRenombrada(cambios) {
      // El resumen ya guardó el cambio completo en una sola transacción.
      if (cambios.rendimientos) this.rendimientosGuardados = cambios.rendimientos
      if (cambios.divisores) this.divisoresGuardados = cambios.divisores
      if (cambios.completados) this.completadosGuardados = cambios.completados
      if (cambios.kilosRefrigerados) this.kilosRefrigeradosGuardados = cambios.kilosRefrigerados
      if (cambios.kilosRefrigeradosDesglose) this.kilosRefrigeradosDesglose = cambios.kilosRefrigeradosDesglose
    },
    actualizarRendimientos(nuevosRendimientos) {
      this.rendimientosGuardados = { ...nuevosRendimientos };
      // Guardar en Firebase inmediatamente
      if (this.editando && this.pedidoId) {
        // Si estamos editando, actualizar el documento existente
        updateDoc(doc(db, 'pedidos', this.pedidoId), {
          rendimientos: this.rendimientosGuardados
        }).catch(error => {
          console.error('Error al actualizar rendimientos:', error);
        });
      } else {
        // Si es un pedido nuevo, crear un nuevo documento
        const pedidoData = {
          fecha: this.fecha,
          tipo: 'limpio',
          otilio: this.pedidoOtilio,
          catarro: this.pedidoCatarro,
          joselito: this.pedidoJoselito,
          ozuna: this.pedidoOzuna,
          lorena: this.pedidoLorena,
          clientesTemporales: this.clientesTemporales,
          etiquetas: this.etiquetasPedido,
          etiquetasColores: this.etiquetasColoresPedido,
          rendimientos: this.rendimientosGuardados,
          divisores: this.divisoresGuardados,
          completados: this.completadosGuardados,
          kilosRefrigerados: this.kilosRefrigeradosGuardados,
          createdAt: Timestamp.now()
        };
        
        addDoc(collection(db, 'pedidos'), pedidoData)
          .then(docRef => {
            // Actualizar el estado local para reflejar que ahora estamos editando
            this.editando = true;
            this.pedidoId = docRef.id;
          })
          .catch(error => {
            console.error('Error al crear nuevo pedido con rendimientos:', error);
          });
      }
    },
    actualizarDivisores(nuevosDivisores) {
      this.divisoresGuardados = { ...nuevosDivisores };
      // Guardar en Firebase inmediatamente
      if (this.editando && this.pedidoId) {
        // Si estamos editando, actualizar el documento existente
        updateDoc(doc(db, 'pedidos', this.pedidoId), {
          divisores: this.divisoresGuardados
        }).catch(error => {
          console.error('Error al actualizar divisores:', error);
        });
      } else {
        // Si es un pedido nuevo, crear un nuevo documento
        const pedidoData = {
          fecha: this.fecha,
          tipo: 'limpio',
          otilio: this.pedidoOtilio,
          catarro: this.pedidoCatarro,
          joselito: this.pedidoJoselito,
          ozuna: this.pedidoOzuna,
          lorena: this.pedidoLorena,
          clientesTemporales: this.clientesTemporales,
          etiquetas: this.etiquetasPedido,
          etiquetasColores: this.etiquetasColoresPedido,
          rendimientos: this.rendimientosGuardados,
          divisores: this.divisoresGuardados,
          completados: this.completadosGuardados,
          kilosRefrigerados: this.kilosRefrigeradosGuardados,
          createdAt: Timestamp.now()
        };
        
        addDoc(collection(db, 'pedidos'), pedidoData)
          .then(docRef => {
            // Actualizar el estado local para reflejar que ahora estamos editando
            this.editando = true;
            this.pedidoId = docRef.id;
          })
          .catch(error => {
            console.error('Error al crear nuevo pedido con divisores:', error);
          });
      }
    },
    actualizarCompletados(completados) {
      this.completadosGuardados = completados;
      // Guardar en Firebase inmediatamente
      if (this.editando && this.pedidoId) {
        // Si estamos editando, actualizar el documento existente
        updateDoc(doc(db, 'pedidos', this.pedidoId), {
          completados: completados
        }).catch(error => {
          console.error('Error al actualizar estados completados:', error);
        });
      } else {
        // Si es un pedido nuevo, crear un nuevo documento
        const pedidoData = {
          fecha: this.fecha,
          tipo: 'limpio',
          otilio: this.pedidoOtilio,
          catarro: this.pedidoCatarro,
          joselito: this.pedidoJoselito,
          ozuna: this.pedidoOzuna,
          lorena: this.pedidoLorena,
          clientesTemporales: this.clientesTemporales,
          etiquetas: this.etiquetasPedido,
          etiquetasColores: this.etiquetasColoresPedido,
          rendimientos: this.rendimientosGuardados,
          divisores: this.divisoresGuardados,
          completados: completados,
          kilosRefrigerados: this.kilosRefrigeradosGuardados,
          createdAt: Timestamp.now()
        };
        
        addDoc(collection(db, 'pedidos'), pedidoData)
          .then(docRef => {
            // Actualizar el estado local para reflejar que ahora estamos editando
            this.editando = true;
            this.pedidoId = docRef.id;
          })
          .catch(error => {
            console.error('Error al crear nuevo pedido:', error);
          });
      }
    },
    actualizarKilosRefrigerados(nuevosKilosRefrigerados) {
      this.kilosRefrigeradosGuardados = { ...nuevosKilosRefrigerados };
      // Guardar en Firebase inmediatamente
      if (this.editando && this.pedidoId) {
        // Si estamos editando, actualizar el documento existente
        updateDoc(doc(db, 'pedidos', this.pedidoId), {
          kilosRefrigerados: this.kilosRefrigeradosGuardados
        }).catch(error => {
          console.error('Error al actualizar kilos refrigerados:', error);
        });
      } else {
        // Si es un pedido nuevo, crear un nuevo documento
        const pedidoData = {
          fecha: this.fecha,
          tipo: 'limpio',
          otilio: this.pedidoOtilio,
          catarro: this.pedidoCatarro,
          joselito: this.pedidoJoselito,
          ozuna: this.pedidoOzuna,
          clientesTemporales: this.clientesTemporales,
          etiquetas: this.etiquetasPedido,
          etiquetasColores: this.etiquetasColoresPedido,
          rendimientos: this.rendimientosGuardados,
          divisores: this.divisoresGuardados,
          completados: this.completadosGuardados,
          kilosRefrigerados: this.kilosRefrigeradosGuardados,
          createdAt: Timestamp.now()
        };
        
        addDoc(collection(db, 'pedidos'), pedidoData)
          .then(docRef => {
            // Actualizar el estado local para reflejar que ahora estamos editando
            this.editando = true;
            this.pedidoId = docRef.id;
          })
          .catch(error => {
            console.error('Error al crear nuevo pedido con kilos refrigerados:', error);
          });
      }
    }
  },
  watch: {
    'pedidoOtilio': {
      deep: true,
      handler(newVal) {
        // Verificamos si realmente necesitamos ordenar
        const needsSort = newVal.some(item => item.medida && item.tipo);
        if (needsSort) {
          const ordenados = this.ordenarPedidosPorMedida(newVal);
          // Solo actualizamos si el orden es diferente
          if (JSON.stringify(ordenados) !== JSON.stringify(newVal)) {
            this.$nextTick(() => {
              this.pedidoOtilio = ordenados;
            });
          }
        }
      }
    },
    'pedidoCatarro': {
      deep: true,
      handler(newVal) {
        const needsSort = newVal.some(item => item.medida && item.tipo);
        if (needsSort) {
          const ordenados = this.ordenarPedidosPorMedida(newVal);
          if (JSON.stringify(ordenados) !== JSON.stringify(newVal)) {
            this.$nextTick(() => {
              this.pedidoCatarro = ordenados;
            });
          }
        }
      }
    },
    'pedidoJoselito': {
      deep: true,
      handler(newVal) {
        const needsSort = newVal.some(item => item.medida && item.tipo);
        if (needsSort) {
          const ordenados = this.ordenarPedidosPorMedida(newVal);
          if (JSON.stringify(ordenados) !== JSON.stringify(newVal)) {
            this.$nextTick(() => {
              this.pedidoJoselito = ordenados;
            });
          }
        }
      }
    },
    'pedidoLorena': {
      deep: true,
      handler(newVal) {
        const needsSort = newVal.some(item => item.medida && item.tipo);
        if (needsSort) {
          const ordenados = this.ordenarPedidosPorMedida(newVal);
          if (JSON.stringify(ordenados) !== JSON.stringify(newVal)) {
            this.$nextTick(() => {
              this.pedidoLorena = ordenados;
            });
          }
        }
      }
    },
    'pedidoOzuna': {
      deep: true,
      handler(newVal) {
        const needsSort = newVal.some(item => item.medida && item.tipo);
        if (needsSort) {
          const ordenados = this.ordenarPedidosPorMedida(newVal);
          if (JSON.stringify(ordenados) !== JSON.stringify(newVal)) {
            this.$nextTick(() => {
              this.pedidoOzuna = ordenados;
            });
          }
        }
      }
    }
  }
}
</script>

<style scoped>
.pedidos-limpio-container {
  max-width: 1000px;
  width: 95%;
  margin: 0 auto;
  padding: 20px;
  min-height: calc(100vh - 160px);
}

.header-container {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  gap: 20px;
}

.volver-container {
  display: flex;
  align-items: center;
}

.btn-volver {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  font-size: 16px;
  background-color: #6c757d;
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.3s ease;
}

.btn-volver:hover {
  background-color: #5a6268;
}

.btn-volver i {
  font-size: 14px;
}

.fecha-container {
  display: flex;
  align-items: center;
  gap: 10px;
}

.totales-generales {
  display: flex;
  gap: 20px;
  background-color: #f8f9fa;
  padding: 10px 20px;
  border-radius: 8px;
  border: 1px solid #dee2e6;
}

.total-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.total-label {
  font-size: 14px;
  color: #6c757d;
}

.total-value {
  font-size: 18px;
  font-weight: bold;
  color: #2c3e50;
}

.tabs-container {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 18px;
}

.tab-wrapper {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.tab-totales {
  font-size: .9rem;
  text-align: center;
  padding: 6px;
  border-radius: 6px;
}

.tab-button {
  width: 100%;
  min-width: 0;
  min-height: 50px;
  padding: 9px 8px;
  font-size: 1.08rem;
  overflow-wrap: anywhere;
  cursor: pointer;
}

#app .tab-wrapper .tab-button.rp-cliente {
  border-color: transparent;
  box-shadow: inset 0 2px #ffffff50, inset 0 -3px #080e2333, var(--rp-sombra);
}

#app .tab-wrapper .tab-button.rp-cliente:hover {
  border-color: #fff;
}

#app .tab-wrapper .tab-button.rp-cliente.active {
  box-shadow: 0 0 0 2px var(--rp-fondo), 0 0 0 4px white, inset 0 -4px #080e2344;
}

.tab-button.active::before {
  content: '';
  display: inline-block;
  width: .45em;
  height: .8em;
  margin-right: .55em;
  border: solid currentColor;
  border-width: 0 .18em .18em 0;
  transform: translateY(-.05em) rotate(45deg);
}

#app .tab-wrapper .nuevo-cliente {
  border: 1px dashed var(--rp-linea);
  font-size: .94rem;
}

@media (max-width: 950px) {
  .tabs-container { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

.clientes-content {
  border: 1px solid #ddd;
  border-radius: 0 8px 8px 8px;
  padding: 20px;
  background: white;
  min-height: 400px;
}

.cliente-seccion {
  background-color: transparent;
  border: none;
  box-shadow: none;
  padding: 0;
}

.cliente-titulo {
  display: none;
}

.pedido-grid {
  margin-bottom: 15px;
}

.btn-agregar {
  margin-bottom: 15px;
  width: 100%;
  padding: 18px;
  font-size: 23px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  transition: all 0.3s ease;
}

.btn-agregar:hover {
  opacity: 0.9;
  transform: translateY(-2px);
}

.buttons-container {
  display: flex;
  gap: 15px;
  justify-content: flex-end;
  margin-top: 30px;
}

.btn-guardar,
.btn-imprimir,
.btn-cancelar {
  padding: 12px 24px;
  font-size: 16px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

.btn-guardar {
  background-color: #3498db;
  color: white;
}

.btn-imprimir {
  background-color: #27ae60;
  color: white;
}

.btn-cancelar {
  background-color: #95a5a6;
  color: white;
}

.input-row {
  display: flex;
  gap: 12px;
  align-items: flex-end;
  position: relative;
  background-color: #f8f9fa;
  padding: 12px;
  border-radius: 8px;
  width: 100%;
}

/* El color identifica al cliente sin competir con las etiquetas de medidas. */
.clientes-content .cliente-seccion .input-row {
  background: var(--rp-alto);
  color: var(--rp-texto);
  border-inline-start: 4px solid var(--cliente-color);
}

.cliente-seccion .input-row :is(.label-container, .label-container label, .input-group-compact > label) {
  color: var(--rp-texto);
}

.input-group-compact {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kilos {
  width: 150px;
  flex-shrink: 0;
}

.medida {
  flex: 2;
  min-width: 200px;
}

.tipo {
  width: 180px;
  flex-shrink: 0;
}

.agua {
  width: 100px;
  flex-shrink: 0;
}

.neto-label {
  background-color: #e74c3c;
  color: #fff;
  font-weight: bold;
  padding: 2px 8px;
  border-radius: 4px;
}

.operacion {
  width: 180px;
  flex-shrink: 0;
}

.input-field {
  height: 45px;
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 23px;
  width: 100%;
}

.input-field:focus {
  border-color: #3498db;
  outline: none;
  box-shadow: 0 0 0 2px rgba(52, 152, 219, 0.2);
}

.input-field-notas {
  height: 30px;
  padding: 4px 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 16px;
  width: 120px;
  margin-left: 8px;
}

.input-field-notas:focus {
  border-color: #3498db;
  outline: none;
  box-shadow: 0 0 0 2px rgba(52, 152, 219, 0.2);
}

.label-container {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 23px;
  color: #666;
}

.tara-checkbox {
  display: flex;
  align-items: center;
  gap: 3px;
}

.tara-checkbox input[type="checkbox"] {
  width: 16px;
  height: 16px;
  margin: 0;
}

.tara-checkbox label {
  font-size: 21px;
}

.input-proveedor {
  width: 28px;
  height: 24px;
  font-size: 12px;
  font-weight: bold;
  padding: 0 4px;
  margin-left: 4px;
  border: 2px solid #cbd2d9;
  border-radius: 4px;
  background-color: #f5f7fa;
  color: #7f8c8d;
  text-align: center;
  transition: all 0.2s ease;
  outline: none;
  box-sizing: border-box;
}

.input-proveedor:focus {
  width: 110px;
  text-align: left;
  border-color: #27ae60;
  background-color: #ffffff;
}

.input-proveedor.tiene-proveedor {
  width: 110px;
  text-align: left;
  border-color: #27ae60;
  background-color: rgba(39, 174, 96, 0.08);
  color: #27ae60;
}

.input-proveedor::placeholder {
  color: #95a5a6;
  font-weight: bold;
  text-align: center;
}

/* Modal de gestión de botones de etiqueta */
.etiquetas-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.etiquetas-modal {
  background-color: #fff;
  border-radius: 8px;
  padding: 20px;
  width: 90%;
  max-width: 420px;
  max-height: 80vh;
  overflow-y: auto;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
}

.etiquetas-modal h3 {
  margin: 0 0 8px;
  color: #2c3e50;
}

.etiquetas-modal-ayuda {
  margin: 0 0 16px;
  font-size: 14px;
  color: #777;
}

.etiquetas-modal-form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.etiquetas-modal-input {
  flex: 1 1 100%;
  padding: 10px;
  font-size: 16px;
  border: 1px solid #ccc;
  border-radius: 4px;
}

.etiquetas-modal-agregar {
  flex: 0 0 auto;
  padding: 10px 16px;
  background-color: #2980b9;
  color: #fff;
  border: none;
  border-radius: 4px;
  font-weight: bold;
  cursor: pointer;
}

.etiquetas-modal-agregar:hover {
  background-color: #2471a3;
}

.etiquetas-modal-form-acciones {
  display: flex;
  flex: 1 1 100%;
  flex-wrap: wrap;
  gap: 8px;
}

.etiquetas-modal-color-picker {
  display: flex;
  flex: 1 1 100%;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 10px;
  background-color: #f8f9fa;
  border-radius: 6px;
}

.etiquetas-modal-color-label {
  font-size: 13px;
  font-weight: bold;
  color: #555;
}

.color-swatch {
  width: 26px;
  height: 26px;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 50%;
  cursor: pointer;
  transition: all 0.15s ease;
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.08);
}

.color-swatch:hover {
  transform: scale(1.08);
}

.color-swatch.activo {
  border-color: #2c3e50;
  transform: scale(1.12);
  box-shadow: inset 0 0 0 2px #ffffff;
}

.etiquetas-modal-registrar {
  padding: 10px 16px;
  background-color: #f39c12;
  color: #fff;
  border: none;
  border-radius: 4px;
  font-weight: bold;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.etiquetas-modal-registrar:hover:not(:disabled) {
  background-color: #d68910;
}

.etiquetas-modal-registrar:disabled {
  background-color: #f5d6a3;
  cursor: not-allowed;
}

.etiquetas-modal-sugerencias {
  margin-bottom: 16px;
  padding: 10px 12px;
  border: 1px dashed #f5d6a3;
  border-radius: 6px;
  background-color: #fffaf0;
}

.etiquetas-modal-sugerencias-titulo {
  font-size: 13px;
  font-weight: bold;
  color: #b9770e;
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.etiquetas-modal-sugerencias-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.sugerencia-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  background-color: #fdebd0;
  color: #b9770e;
  border: 1px solid #f5cba7;
  border-radius: 14px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.sugerencia-chip:hover {
  background-color: #fad7a0;
}

.sugerencia-chip-eliminar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background-color: rgba(0, 0, 0, 0.08);
  color: inherit;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}

.sugerencia-chip-eliminar:hover {
  background-color: rgba(0, 0, 0, 0.18);
}

.etiquetas-modal-lista {
  list-style: none;
  margin: 0 0 16px;
  padding: 0;
}

.etiquetas-modal-lista li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border: 1px solid #eee;
  border-radius: 4px;
  margin-bottom: 6px;
  font-size: 16px;
  color: #2c3e50;
}

.etiquetas-modal-eliminar {
  background-color: #e74c3c;
  color: #fff;
  border: none;
  border-radius: 4px;
  width: 32px;
  height: 32px;
  cursor: pointer;
}

.etiquetas-modal-eliminar:hover {
  background-color: #c0392b;
}

.etiquetas-modal-vacio {
  margin: 0 0 16px;
  font-size: 14px;
  color: #999;
  font-style: italic;
}

.etiquetas-modal-acciones {
  display: flex;
  justify-content: flex-end;
}

.etiquetas-modal-cerrar {
  padding: 10px 20px;
  background-color: #27ae60;
  color: #fff;
  border: none;
  border-radius: 4px;
  font-weight: bold;
  cursor: pointer;
}

.etiquetas-modal-cerrar:hover {
  background-color: #219150;
}

.btn-eliminar {
  position: static;
  transform: none;
  height: 40px;
  width: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-left: auto;
  background-color: #e74c3c;
  color: white;
  border: none;
  border-radius: 4px;
  transition: background-color 0.3s ease;
}

.btn-eliminar:hover {
  background-color: #c0392b;
}

@media (max-width: 1400px) {
  .pedido-item {
    grid-template-columns: 0.8fr 1.8fr 1fr;
  }
}

@media (max-width: 1200px) {
  .input-row {
    display: flex;
    gap: 12px;
    padding: 15px;
    background: white;
    box-shadow: 0 2px 4px rgba(0,0,0,0.05);
    border-radius: 8px;
    margin-bottom: 10px;
  }

  /* Estilos base para todos los clientes */
  .input-group-compact {
    margin: 0;
  }

  /* Estilos específicos para Ozuna */
  [data-cliente="ozuna"] .input-row {
    flex-wrap: wrap;
  }

  [data-cliente="ozuna"] .kilos {
    width: calc(40% - 6px);
    flex: none;
  }

  [data-cliente="ozuna"] .medida {
    width: calc(60% - 6px);
    flex: none;
  }

  [data-cliente="ozuna"] .tipo,
  [data-cliente="ozuna"] .operacion {
    width: calc(50% - 6px);
    flex: none;
    margin-top: 12px;
  }

  /* Estilos para Otilio, Catarro y Joselito */
  [data-cliente="otilio"] .input-row,
  [data-cliente="catarro"] .input-row,
  [data-cliente="joselito"] .input-row {
    flex-wrap: nowrap;
    align-items: flex-start;
  }

  [data-cliente="otilio"] .kilos,
  [data-cliente="catarro"] .kilos,
  [data-cliente="joselito"] .kilos {
    width: 25%;
    min-width: 120px;
    max-width: 150px;
  }

  [data-cliente="otilio"] .medida,
  [data-cliente="catarro"] .medida,
  [data-cliente="joselito"] .medida {
    width: 45%;
    min-width: 180px;
  }

  [data-cliente="otilio"] .tipo,
  [data-cliente="catarro"] .tipo,
  [data-cliente="joselito"] .tipo {
    width: 30%;
    min-width: 150px;
  }

  .label-container {
    margin-bottom: 4px;
  }
}

@media (max-width: 768px) {
  .pedidos-limpio-container {
    padding: 10px;
  }

  .tabs-container {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-bottom: 15px;
    width: 100%;
  }

  .tab-wrapper {
    width: 100%;
  }

  .input-row {
    display: flex;
    flex-wrap: wrap !important;
    gap: 8px;
    padding: 12px;
    background: white;
    box-shadow: 0 2px 4px rgba(0,0,0,0.05);
    border-radius: 8px;
    margin-bottom: 10px;
  }

  /* Estilos base para todos los clientes */
  .input-group-compact {
    margin: 0;
  }

  /* Estilos específicos para Ozuna */
  [data-cliente="ozuna"] .input-row {
    flex-wrap: wrap !important;
  }

  [data-cliente="ozuna"] .kilos {
    width: calc(40% - 6px);
    flex: none;
  }

  [data-cliente="ozuna"] .medida {
    width: calc(60% - 6px);
    flex: none;
  }

  [data-cliente="ozuna"] .tipo,
  [data-cliente="ozuna"] .operacion {
    width: calc(50% - 6px);
    flex: none;
    margin-top: 12px;
  }

  /* Estilos para Otilio, Catarro y Joselito */
  [data-cliente="otilio"] .input-row,
  [data-cliente="catarro"] .input-row,
  [data-cliente="joselito"] .input-row {
    display: flex;
    flex-direction: row;
    flex-wrap: wrap !important;
    gap: 8px;
  }

  [data-cliente="otilio"] .kilos,
  [data-cliente="catarro"] .kilos,
  [data-cliente="joselito"] .kilos {
    width: calc(40% - 6px);
    flex: none;
  }

  [data-cliente="otilio"] .medida,
  [data-cliente="catarro"] .medida,
  [data-cliente="joselito"] .medida {
    width: calc(60% - 6px);
    flex: none;
  }

  [data-cliente="otilio"] .tipo,
  [data-cliente="catarro"] .tipo,
  [data-cliente="joselito"] .tipo {
    width: calc(100% - 40px);
    flex: none;
    margin-top: 8px;
  }

  .input-field {
    font-size: 14px;
    height: 38px;
    padding: 4px 6px;
    width: 100%;
  }

  .label-container {
    font-size: 13px;
    margin-bottom: 2px;
    white-space: nowrap;
  }

  .tara-checkbox {
    display: inline-flex;
    align-items: center;
  }

  .tara-checkbox label {
    font-size: 13px;
  }

  .btn-eliminar {
    width: 32px;
    height: 32px;
    margin-left: 4px;
    flex: 0 0 32px;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-top: 8px;
  }

  .input-group-compact {
    min-width: 0;
  }

  .input-field-notas {
    height: 25px;
    font-size: 12px;
    padding: 2px 4px;
    width: 80px;
  }
}

@media (max-width: 576px) {
  .input-row {
    padding: 8px;
  }

  [data-cliente="otilio"] .kilos,
  [data-cliente="catarro"] .kilos,
  [data-cliente="joselito"] .kilos {
    width: calc(40% - 4px);
  }

  [data-cliente="otilio"] .medida,
  [data-cliente="catarro"] .medida,
  [data-cliente="joselito"] .medida {
    width: calc(60% - 4px);
  }

  [data-cliente="otilio"] .tipo,
  [data-cliente="catarro"] .tipo,
  [data-cliente="joselito"] .tipo {
    width: calc(100% - 36px);
  }

  .input-field {
    font-size: 13px;
    padding: 4px;
  }

  .label-container {
    font-size: 12px;
  }

  .btn-eliminar {
    width: 28px;
    height: 28px;
    flex: 0 0 28px;
  }
}

@media (max-width: 375px) {  /*Pixel fold cerrado*/
  .pedidos-limpio-container {
    padding: 5px;
    width: 100%;
  }

  .header-container {
    flex-direction: column;
    gap: 10px;
    align-items: stretch;
    margin-bottom: 15px;
  }

  .fecha-container {
    width: 100%;
    justify-content: space-between;
  }

  .fecha-container input {
    width: 65%;
    font-size: 14px;
    height: 36px;
  }

  .totales-generales {
    width: 100%;
    padding: 8px;
    flex-direction: row;
    justify-content: space-around;
    gap: 5px;
  }

  .total-item {
    flex: 1;
  }

  .total-label {
    font-size: 12px;
  }

  .total-value {
    font-size: 14px;
  }

  /* Ajustes para el botón de medidas */
  :deep(.btn-medidas) {
    width: 100%;
    height: 36px;
    font-size: 14px;
    padding: 8px;
  }

  .tab-button { font-size: .98rem; }

  .input-row {
    flex-direction: column;
    padding: 8px;
    gap: 6px;
  }

  .input-group-compact {
    width: 100%;
  }

  .kilos, .medida, .tipo, .operacion {
    width: 100%;
    min-width: unset;
  }

  .input-field {
    height: 36px;
    font-size: 14px;
    padding: 4px 6px;
  }

  .label-container {
    font-size: 14px;
  }

  .tara-checkbox label {
    font-size: 14px;
  }

  .btn-eliminar {
    width: 24px;
    height: 24px;
    font-size: 12px;
  }

  .buttons-container {
    gap: 6px;
    flex-direction: column;
  }

  .btn-guardar,
  .btn-imprimir,
  .btn-cancelar {
    width: 100%;
    padding: 8px 12px;
    font-size: 14px;
  }

  .input-proveedor {
    width: 24px;
    height: 22px;
    font-size: 11px;
    border-width: 1.5px;
    padding: 0 3px;
  }

  .input-proveedor:focus,
  .input-proveedor.tiene-proveedor {
    width: 80px;
  }

  .input-field-notas {
    width: 80px;
    font-size: 12px;
    height: 25px;
    padding: 2px 4px;
  }

  .operacion {
    width: 100%;
  }

  .operacion .input-field {
    height: 36px;
    font-size: 14px;
    padding: 4px 6px;
  }
}

.btn-notas {
  width: 24px;
  height: 24px;
  font-size: 12px;
  padding: 0;
  margin-left: 4px;
  border: 2px solid transparent;
  transition: all 0.3s ease;
  background-color: #95a5a6;
  color: white;
  border-radius: 4px;
  cursor: pointer;
}

.btn-notas.active {
  border: 2px solid #7f8c8d;
  background-color: #7f8c8d;
}

.menu-notas {
  position: absolute;
  top: 100%;
  left: 0;
  background: white;
  border: 1px solid #ddd;
  border-radius: 4px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  z-index: 1000;
  min-width: 120px;
}

.menu-item {
  padding: 8px 12px;
  cursor: pointer;
  transition: background-color 0.3s ease;
}

.menu-item:hover {
  background-color: #f5f5f5;
}

@media (max-width: 768px) {
  .btn-notas {
    width: 28px;
    height: 28px;
    font-size: 14px;
  }
}

@media (max-width: 375px) {
  .btn-notas {
    width: 20px;
    height: 20px;
    font-size: 12px;
    border-width: 1.5px;
  }
}

.text-blue {
  color: #3498db !important;
}

select.text-blue {
  color: #3498db !important;
}

select option.text-blue {
  color: #3498db;
}

/* Estilos para el resumen de cálculos */
.resumen-calculos {
  background-color: #f8f9fa;
  border-radius: 8px;
  padding: 20px;
  margin: 20px 0;
  box-shadow: 0 2px 4px rgba(0,0,0,0.05);
}

.resumen-calculos h3 {
  margin: 0 0 15px 0;
  color: #2c3e50;
  font-size: 1.2em;
}

.calculos-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 15px;
}

.calculo-item {
  background-color: white;
  padding: 12px;
  border-radius: 6px;
  border: 1px solid #eee;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.calculo-item.total {
  background-color: #f1f8ff;
  border-color: #3498db;
}

.calculo-label {
  font-size: 0.9em;
  color: #666;
}

.calculo-valor {
  font-size: 1.2em;
  font-weight: 600;
  color: #2c3e50;
}

.calculo-item.total .calculo-valor {
  color: #3498db;
}

@media (max-width: 768px) {
  .calculos-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  
  .resumen-calculos {
    padding: 15px;
    margin: 15px 0;
  }
  
  .calculo-item {
    padding: 10px;
  }
  
  .calculo-label {
    font-size: 0.85em;
  }
  
  .calculo-valor {
    font-size: 1.1em;
  }
}

@media (max-width: 480px) {
  .calculos-grid {
    grid-template-columns: 1fr;
  }
  
  .resumen-calculos {
    padding: 12px;
    margin: 12px 0;
  }
  
  .calculo-item {
    padding: 8px;
  }
}

.maquila-checkbox {
  display: flex;
  align-items: center;
  gap: 3px;
}

.maquila-checkbox input[type="checkbox"] {
  width: 20px;
  height: 20px;
  margin: 0;
  cursor: pointer;
}

@media (max-width: 768px) {
  [data-cliente="ozuna"] .maquila {
    width: calc(50% - 6px);
    flex: none;
    margin-top: 12px;
  }

  .maquila-checkbox input[type="checkbox"] {
    width: 18px;
    height: 18px;
  }
}

@media (max-width: 375px) {
  .maquila-checkbox input[type="checkbox"] {
    width: 16px;
    height: 16px;
  }
}

/* Estilos para el contenedor de cliente temporal */
.tab-cliente-container {
  display: flex;
  align-items: stretch;
  gap: 6px;
}

.btn-eliminar-cliente {
  flex: 0 0 34px;
  color: var(--rp-rojo);
  border: 1px solid #944f69;
  background: #391f36;
  border-radius: 6px;
  cursor: pointer;
}

.btn-eliminar-cliente:hover {
  border-color: white;
}
</style>
