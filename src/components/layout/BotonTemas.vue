<template>
  <button type="button" class="btn-configuracion" :aria-label="$slots.default ? null : 'Configuración de temas'"
    title="Configuración de temas" aria-haspopup="dialog" aria-controls="configuracion-tema"
    @click="$emit('abrir-temas')">
    <i class="fas fa-gear" aria-hidden="true"></i>
    <slot />
  </button>
</template>
