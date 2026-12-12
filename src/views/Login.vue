<template>
  <div class="login-container">
    <div class="login-box">
      <div class="escudo"><img src="@/assets/embarques/rey-pez.svg" width="58" height="44" alt="">Rey <b>Pez</b></div>
      <h1>Iniciar sesión</h1>
      <form @submit.prevent="handleLogin">
        <div class="form-group">
          <label for="username">Usuario:</label>
          <input 
            type="text" 
            id="username" autocomplete="username"
            v-model="username" 
            required
            class="form-input"
          >
        </div>
        <div class="form-group">
          <label for="password">Contraseña:</label>
          <input 
            type="password" 
            id="password" autocomplete="current-password"
            v-model="password" 
            required
            class="form-input"
          >
        </div>
        <div v-if="error" class="error-message" role="alert">
          {{ error }}
        </div>
        <button type="submit" class="login-button rp-boton rp-principal">
          Iniciar Sesión
        </button>
      </form>
    </div>
  </div>
</template>

<script>
import { useAuthStore } from '../stores/auth'

export default {
  name: 'Login',
  data() {
    return {
      username: '',
      password: '',
      error: ''
    }
  },
  methods: {
    async handleLogin() {
      try {
        const authStore = useAuthStore()
        const success = await authStore.login(this.username, this.password)
        if (success) {
          this.$router.push(window.desktop ? '/embarques' : '/')
        } else {
          this.error = authStore.errorLogin || 'Usuario o contraseña incorrectos'
        }
      } catch (err) {
        console.error('Error en login:', err)
        this.error = 'Error al iniciar sesión'
      }
    }
  }
}
</script>

<style scoped>
.login-container { flex: 1; display: grid; place-items: center; padding: 28px 16px; background: linear-gradient(0deg,#080e2bcc,#080e2b77),url('~@/assets/embarques/puerto.webp') 72% center/cover; }
.login-box { width: min(100%, 400px); background: #101832fa; border: 1px solid var(--rp-linea); box-shadow: var(--rp-sombra); border-radius: 12px; padding: clamp(18px, 4vw, 32px); }
.escudo { font: italic 900 1.6rem 'Orbitron', sans-serif; text-transform: uppercase; display: flex; align-items: center; gap: 8px; }
.escudo b { color: var(--rp-oro); font-weight: inherit; }
h1 { font: 800 1.35rem var(--rp-fuente); margin: 24px 0 18px; color: white; text-align: left; }
label { margin-bottom: 7px; color: var(--rp-suave); }
.form-input { display: block; width: 100%; min-height: 48px; padding: 8px 12px; background: var(--rp-tinta); border: 1px solid var(--rp-linea); border-radius: 6px; color: white; margin-bottom: 17px; }
.login-button { width: 100%; margin: 10px 0; }
.error-message { color: var(--rp-rojo); margin: 10px 0; }
</style>
