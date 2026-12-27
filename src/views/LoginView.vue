<template>
  <div class="page">
    <section class="hero">
      <div class="scene" :style="{ backgroundImage: `url(${banner})` }" aria-hidden="true"></div>
      <img :src="logo" alt="MataCBR" class="logo" />

      <div class="intro">
        <h1><span>See.</span> <span>Capture.</span> <span>Share.</span></h1>
        <p class="lead">A community lens for Cabadbaran. Notice what matters, photograph it and share it with your city.</p>
        <ul class="steps">
          <li v-for="(step, i) in steps" :key="step.title">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icons[i]" /></svg>
            <h2>{{ step.title }}</h2>
            <p>{{ step.text }}</p>
          </li>
        </ul>
        <p class="offline"><i></i>Supported offline: works without internet</p>
      </div>
    </section>

    <main class="panel">
      <div class="box">
        <p class="badge">Authorized personnel only</p>
        <h2 class="title">Welcome back</h2>
        <p class="sub">Sign in to the MataCBR Administration Portal.</p>
            <p v-if="serverError" class="alert" role="alert">{{ serverError }}</p>

            <form novalidate @submit.prevent="handleSubmit">
              <div class="field">
                <label for="username">Username</label>
                <input
                  id="username"
                  v-model.trim="form.username"
                  type="text"
                  autocomplete="username"
                  :class="{ invalid: errors.username }"
                  :aria-invalid="!!errors.username"
                  :aria-describedby="errors.username ? 'username-error' : null"
                  :disabled="loading"
                  @input="clearError('username')"
                />
                <p v-if="errors.username" id="username-error" class="error">{{ errors.username }}</p>
              </div>

              <div class="field">
                <label for="password">Password</label>
                <div class="password">
                  <input
                    id="password"
                    v-model="form.password"
                    :type="showPassword ? 'text' : 'password'"
                    autocomplete="current-password"
                    :class="{ invalid: errors.password }"
                    :aria-invalid="!!errors.password"
                    :aria-describedby="errors.password ? 'password-error' : null"
                    :disabled="loading"
                    @input="clearError('password')"
                  />
                  <button
                    type="button"
                    class="toggle"
                    :aria-label="showPassword ? 'Hide password' : 'Show password'"
                    @click="showPassword = !showPassword"
                  >
                    {{ showPassword ? 'Hide' : 'Show' }}
                  </button>
                </div>
                <p v-if="errors.password" id="password-error" class="error">{{ errors.password }}</p>
              </div>

              <div class="row">
                <label class="check">
                  <input v-model="form.remember" type="checkbox" :disabled="loading" />
                  Remember me
                </label>
                <button type="button" class="link" @click="forgotPassword">Forgot password?</button>
              </div>
              <p v-if="showHelp" class="help" role="status">
                Contact your system administrator to reset your password.
              </p>

              <button type="submit" class="submit" :disabled="loading">
                {{ loading ? 'Signing in…' : 'Sign in' }}
              </button>
            </form>
      </div>
      <footer>© 2026 MataCBR. All rights reserved.</footer>
    </main>
  </div>
</template>

<script>
import { AppConfig } from '@/config/app'
import { useUserStore } from '@/stores/user'
import logo from '@/assets/images/logo.png'
import banner from '@/assets/images/matacbr-img.png'

export default {
  name: 'AdminLogin',
  emits: ['forgot-password', 'login-success'],
  data() {
    return {
      logo,
      banner,
      icons: [
        'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 100 6 3 3 0 000-6z',
        'M4 7h3l2-3h6l2 3h3v13H4zM12 10a3.5 3.5 0 100 7 3.5 3.5 0 000-7z',
        'M18 3v6M15 6h6M6 9a3 3 0 100 6 3 3 0 000-6zM17 15a3 3 0 100 6 3 3 0 000-6zM9 11l5-3M9 13l5 4',
      ],
      steps: [
        { title: 'See', text: 'Notice what’s happening around you.' },
        { title: 'Capture', text: 'Snap it on your phone, even offline.' },
        { title: 'Share', text: 'Show Cabadbaran what you saw.' },
      ],
      form: { username: '', password: '', remember: false },
      errors: { username: '', password: '' },
      showPassword: false,
      showHelp: false,
      loading: false,
      serverError: '',
    }
  },
  methods: {
    forgotPassword() {
      this.showHelp = true
      this.$emit('forgot-password')
    },
    clearError(field) {
      this.errors[field] = ''
      this.serverError = ''
    },
    validate() {
      const { username, password } = this.form
      this.errors.username = !username
        ? 'Enter your username.'
        : username.length < 3 ? 'Username must be at least 3 characters.' : ''
      this.errors.password = !password
        ? 'Enter your password.'
        : password.length < 6 ? 'Password must be at least 6 characters.' : ''
      return !this.errors.username && !this.errors.password
    },
    async handleSubmit() {
      if (this.loading) return
      if (!this.validate()) {
        document.getElementById(this.errors.username ? 'username' : 'password').focus()
        return
      }

      this.loading = true
      this.serverError = ''

      try {
        const res = await fetch(`${AppConfig.appUrl}/api/adminAuth/login`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: this.form.username,
            password: this.form.password,
            rememberMe: this.form.remember,
          }),
        })

        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          this.serverError = data.message || 'Sign in failed. Check your username and password.'
          return
        }

        await useUserStore().getPersonalInfo()
        this.$emit('login-success', {
          username: this.form.username,
          remember: this.form.remember,
        })
        this.$router.push({ name: 'Dashboard' })
      } catch {
        this.serverError = 'Could not complete sign in. Check your connection and try again.'
      } finally {
        this.loading = false
      }
    },
  },
}
</script>

<style scoped>
.page {
  --navy: #0b2e4f;
  --green: #128248;
  --text: #425a6e;
  display: grid;
  grid-template-columns: 1.4fr minmax(420px, 1fr);
  min-height: 100vh;
  background: #fff;
  color: var(--text);
  font-family: 'Inter', 'Segoe UI', system-ui, sans-serif;
  line-height: 1.55;
}
.page * { box-sizing: border-box; }
h1, h2 { margin: 0; color: var(--navy); line-height: 1.1; }
p, ul { margin: 0; padding: 0; }
button { font: inherit; cursor: pointer; }
button:focus-visible, input:focus-visible { outline: 3px solid var(--green); outline-offset: 2px; }

/* Left side */
.hero { position: relative; overflow: hidden; isolation: isolate; display: flex; flex-direction: column; padding: 40px clamp(24px, 5vw, 72px) 260px; background: linear-gradient(#cfeafd, #eef8fe 70%, #e3f4e8); }
.scene { position: absolute; z-index: -1; inset: auto 0 0; height: 330px; background: center bottom / auto 270% no-repeat; opacity: 0.7; -webkit-mask-image: linear-gradient(transparent, #000 45%); mask-image: linear-gradient(transparent, #000 45%); }
.logo { align-self: flex-start; height: 52px; max-width: 220px; object-fit: contain; }
.intro { margin: auto 0; padding-top: 40px; max-width: 620px; }
h1 { font-size: clamp(44px, 5.5vw, 76px); font-weight: 800; letter-spacing: -0.035em; }
h1 span { display: block; }
.lead { max-width: 480px; margin-top: 20px; font-size: 18px; }
.steps { display: grid; grid-template-columns: repeat(3, 1fr); margin-top: 40px; list-style: none; }
.steps li { position: relative; padding-right: 24px; }
.steps li:not(:last-child)::after { content: ''; position: absolute; top: 26px; left: 64px; right: 12px; height: 2px; background: linear-gradient(90deg, var(--green), rgba(18, 130, 72, 0.15)); }
.steps svg { display: block; width: 52px; height: 52px; padding: 14px; border-radius: 50%; background: #fff; box-shadow: 0 8px 20px rgba(11, 46, 79, 0.12); fill: none; stroke: var(--green); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.steps h2 { margin: 16px 0 6px; font-size: 19px; letter-spacing: -0.01em; }
.steps p { max-width: 170px; font-size: 14px; }
.offline { display: inline-flex; align-items: center; gap: 10px; margin-top: 20px; padding: 8px 16px; border-radius: 99px; background: #fff; color: var(--navy); font-size: 13.5px; font-weight: 600; }
.offline i { width: 9px; height: 9px; border-radius: 50%; background: var(--green); }

/* Right side */
.panel { display: flex; flex-direction: column; align-items: center; padding: 32px 24px; box-shadow: -20px 0 60px rgba(11, 46, 79, 0.12); z-index: 1; }
.box { width: 100%; max-width: 380px; margin: auto 0; }
.badge { display: inline-block; padding: 5px 12px; border-radius: 99px; background: #e8f5ee; color: var(--green); font-size: 12.5px; font-weight: 600; }
.title { margin: 18px 0 8px; font-size: 32px; letter-spacing: -0.02em; }
.sub { margin-bottom: 28px; }
footer { padding-top: 24px; font-size: 12.5px; }
.alert { margin-bottom: 16px; padding: 10px 14px; border-radius: 8px; background: #fef3f2; color: #b42318; font-size: 14px; }
.field { margin-bottom: 18px; }
.field label { display: block; margin-bottom: 6px; color: var(--navy); font-size: 14px; font-weight: 600; }
.field input { width: 100%; height: 52px; padding: 0 16px; border: 1px solid #d3dee7; border-radius: 10px; background: #f6f9fb; font: inherit; font-size: 16px; }
.field input:focus { background: #fff; border-color: var(--navy); }
.field input.invalid { border-color: #b42318; }
.password { position: relative; }
.password input { padding-right: 70px; }
.toggle { position: absolute; right: 6px; top: 8px; height: 36px; padding: 0 10px; border: 0; background: none; color: var(--navy); font-size: 13px; font-weight: 600; }
.error { margin-top: 4px; color: #b42318; font-size: 13px; }
.row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 22px; font-size: 14px; }
.check { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.check input { width: 16px; height: 16px; accent-color: var(--green); }
.link { border: 0; padding: 0; background: none; color: var(--navy); font-weight: 600; }
.help { margin: -10px 0 16px; font-size: 13px; }
.submit { width: 100%; height: 52px; border: 0; border-radius: 10px; background: var(--navy); color: #fff; font-weight: 600; }
.submit:hover:not(:disabled) { background: var(--green); }
.submit:disabled { opacity: 0.7; cursor: progress; }

@media (max-width: 900px) {
  .page { grid-template-columns: 1fr; }
  .hero { padding: 24px 20px 200px; }
  .scene { height: 240px; }
  .panel { padding-block: 40px; box-shadow: none; }
}
@media (max-width: 520px) {
  .steps { grid-template-columns: 1fr; gap: 24px; }
  .steps li { display: grid; grid-template-columns: 52px 1fr; column-gap: 16px; padding: 0; }
  .steps svg { grid-row: span 2; }
  .steps h2 { margin: 0 0 2px; }
  .steps p { max-width: none; }
  .steps li:not(:last-child)::after { top: 56px; bottom: -20px; left: 25px; right: auto; width: 2px; height: auto; }
}
</style>