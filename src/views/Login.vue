<template>
  <div class="login-container">
    <div class="login-box">
      <div class="escudo"><img src="@/assets/embarques/rey-pez.svg" width="58" height="44" alt="">Rey <b>Pez</b></div>
      <h1>Iniciar sesión</h1>
      <form @submit.prevent="handleLogin">
        <div class="form-group">
          <label for="username">Usuario</label>
          <input 
            type="text" 
            id="username" name="username" autocomplete="username" autocapitalize="none"
            autocorrect="off" spellcheck="false" enterkeyhint="next"
            v-model="username" 
            required
            class="form-input"
          >
        </div>
        <div class="form-group clave">
          <label for="password">Contraseña</label>
          <input
            :type="mostrarClave ? 'text' : 'password'"
            id="password" name="password" autocomplete="current-password"
            autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go"
            v-model="password"
            required
            class="form-input"
          >
          <button type="button" class="ver-clave" :aria-label="mostrarClave ? 'Ocultar contraseña' : 'Mostrar contraseña'"
            aria-controls="password" @click="mostrarClave = !mostrarClave">
            <i class="fas" :class="mostrarClave ? 'fa-eye-slash' : 'fa-eye'" aria-hidden="true"></i>
          </button>
        </div>
        <div v-if="error" class="error-message" role="alert">
          {{ error }}
        </div>
        <button type="submit" class="login-button rp-boton rp-principal" :disabled="enviando">
          {{ enviando ? 'Entrando…' : 'Iniciar sesión' }}
        </button>
      </form>
      <p v-if="appIphone" class="nota-iphone">Usa tu cuenta de Rey Pez. La primera vez necesitas internet.</p>
      <router-link v-else-if="esIphone" class="instalar" to="/iphone">
        <i class="fas fa-mobile-screen" aria-hidden="true"></i> Instalar en iPhone
      </router-link>
    </div>
  </div>
</template>

<script>
import { useAuthStore } from '../stores/auth'
import { appIphone, esIphone } from '@/utils/appIphone'

export default {
  name: 'Login',
  data() {
    return {
      appIphone,
      esIphone,
      enviando: false,
      mostrarClave: false,
      username: '',
      password: '',
      error: ''
    }
  },
  methods: {
    async handleLogin() {
      if (this.enviando) return
      this.enviando = true
      this.error = ''
      this.mostrarClave = false
      try {
        const authStore = useAuthStore()
        const success = await authStore.login(this.username, this.password)
        if (success) {
          if (appIphone) await this.$router.replace('/')
          else this.$router.push(window.desktop ? '/embarques' : '/')
        } else {
          this.error = authStore.errorLogin || 'Usuario o contraseña incorrectos'
        }
      } catch (err) {
        console.error('Error en login:', err)
        this.error = 'Error al iniciar sesión'
      } finally {
        this.enviando = false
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
.login-button:disabled { opacity: .72; }
.clave { position: relative; }
.clave .form-input { padding-right: 52px; }
.ver-clave { position: absolute; right: 2px; bottom: 2px; width: 46px; height: 44px; border: 0; background: transparent; color: var(--rp-suave); }
.nota-iphone { margin: 14px 0 0; font-size: .91rem; line-height: 1.42; color: var(--rp-suave); }
.instalar { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; margin-top: 8px; text-decoration: none; font-weight: 650; color: var(--rp-menta); }
.error-message { color: var(--rp-rojo); margin: 10px 0; }
</style>
