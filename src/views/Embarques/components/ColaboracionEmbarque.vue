<template>
  <section class="colaboracion-embarque" aria-label="Colaboración del embarque">
    <div class="colaboracion-estado" :class="{ 'colaboracion-atencion': pendientes || subiendo || !online || error }" role="status">
      <template v-if="mostrarGuardado">
        <span class="colaboracion-punto" :class="{ pendiente: pendientes, offline: !online }" aria-hidden="true"></span>
        <span>{{ estadoGuardado }}</span>
      </template>
      <span v-if="online && presencia !== 'conectado'" class="colaboracion-aviso">{{ estadoPresencia }}</span>
    </div>
    <div v-if="editores.length" class="colaboracion-personas" aria-label="Personas en este embarque">
      <div v-for="editor in editores" :key="editor.sesionId" class="colaborador" :style="{ '--persona-color': editor.color }">
        <span class="colaborador-avatar" aria-hidden="true">{{ editor.username.slice(0, 1).toUpperCase() }}</span>
        <span><strong>{{ editor.username }}{{ editor.userId === userId ? ' (otra ventana)' : '' }}</strong>
          <small>{{ editor.escribiendo ? 'Escribiendo · ' : '' }}{{ editor.descripcion }}</small>
        </span>
      </div>
    </div>
  </section>
</template>
<script>
export default {
  props: {
    mostrarGuardado: { type: Boolean, default: true },
    editores: { type: Array, default: () => [] }, userId: { type: String, default: '' },
    pendientes: Boolean, subiendo: Boolean, online: Boolean,
    error: { type: String, default: '' }, presencia: { type: String, default: 'conectando' },
  },
  computed: {
    estadoGuardado() {
      if (!this.online) return this.pendientes ? 'Sin conexión · cambios pendientes en este equipo' : 'Sin conexión';
      if (this.error) return 'Cambios pendientes · reintentando sincronización';
      if (this.subiendo) return 'Sincronizando cambios…';
      return this.pendientes ? 'Cambios pendientes de sincronizar' : 'Sin cambios pendientes';
    },
    estadoPresencia() {
      return this.presencia === 'error' ? 'No se pudo cargar la presencia' : 'Conectando colaboradores…';
    },
  },
};
</script>
<style scoped>
.colaboracion-embarque {
  flex: 1 1 18rem;
  min-width: 0;
  color: var(--texto);
  font-size: .86rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
}
.colaboracion-estado,
.colaboracion-personas,
.colaborador {
  display: flex;
  align-items: center;
  gap: 6px;
}
.colaboracion-estado,
.colaboracion-personas { flex-wrap: wrap; }
.colaboracion-estado > span:nth-child(2) { flex: 0 1 auto; max-width: calc(100% - 24px); }
.colaboracion-estado,
.colaborador small { color: var(--texto-suave); }
.colaboracion-atencion,
.colaboracion-aviso { color: var(--oro); }
.colaboracion-punto {
  flex: 0 0 8px;
  height: 8px;
  margin: 0 4px;
  background: #43edce;
  box-shadow: 0 0 0 3px #43edce22;
}
.colaboracion-atencion .colaboracion-punto {
  background: var(--oro);
  box-shadow: 0 0 0 3px #ffcf4922;
}
.colaboracion-personas { gap: 8px 14px; margin-top: 5px; }
.colaborador { min-width: 0; }
.colaborador-avatar {
  display: grid;
  place-items: center;
  flex: 0 0 32px;
  height: 32px;
  background: var(--panel);
  border: 3px solid var(--persona-color);
  border-radius: 5px;
  font-weight: 800;
}
.colaborador small { display: block; font-size: .82rem; }
@media print { .colaboracion-embarque { display: none; } }
</style>

<style>
/* La directiva marca también los campos de los diálogos montados en body. */
.campo-con-colaboradores { outline: 2px solid var(--color-colaborador) !important; outline-offset: 2px; }
@media print { .campo-con-colaboradores { outline: none !important; } }
</style>
