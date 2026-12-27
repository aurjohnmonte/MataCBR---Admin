<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Search, Bell, ChevronDown, LogOut } from 'lucide-vue-next'
import { useUserStore } from '@/stores/user'
import { AppConfig } from '@/config/app'

const route = useRoute()
const router = useRouter()
const store = useUserStore()

// Breadcrumb reads `meta.title` from the current route
const pageTitle = computed(() => route.meta?.title ?? 'Dashboard')

// computed stays in sync when the store loads or changes
const user = computed(() => store.user)
const unread = ref(5)
const query = ref('')

const emit = defineEmits(['search'])
function onSearch() {
  emit('search', query.value)
}

// User dropdown
const menuOpen = ref(false)
const menu = ref(null)
const loggingOut = ref(false)
const logoutError = ref('')

function closeOnOutsideClick(event) {
  if (!menu.value?.contains(event.target)) menuOpen.value = false
}
function closeOnEscape(event) {
  if (event.key === 'Escape') menuOpen.value = false
}
onMounted(() => {
  document.addEventListener('click', closeOnOutsideClick)
  document.addEventListener('keydown', closeOnEscape)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', closeOnOutsideClick)
  document.removeEventListener('keydown', closeOnEscape)
})

async function logout() {
  loggingOut.value = true
  logoutError.value = ''
  try {

    console.log("user: ", user.value);
    const userData = {
        username: user.value.username,
        password: user.value.password,
        rememberMe: false
      };
    // Check that this matches your backend's logout route
    const res = await fetch(`${AppConfig.appUrl}/api/adminAuth/logout`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        "Content-type": "application/json"
      },
      body: JSON.stringify(userData)
    })
    if (!res.ok) throw new Error('Logout failed')
    
    store.$patch({ user: null })
    store.isAuth = false;

    await router.push('/login');
  } catch {
    logoutError.value = 'Could not log out. Please try again.'
  } finally {
    loggingOut.value = false
  }
}
</script>

<template>
  <header class="header">
    <!-- Breadcrumb -->
    <nav class="header__crumbs" aria-label="Breadcrumb">
      <router-link to="/admin/dashboard">Admin</router-link>
      <span aria-hidden="true">›</span>
      <strong aria-current="page">{{ pageTitle }}</strong>
    </nav>

    <div class="header__actions">
      <!-- Search -->
      <label class="header__search">
        <Search :size="16" />
        <input v-model="query" type="search" placeholder="Search anything…" @keydown.enter="onSearch" />
        <kbd>⌘ K</kbd>
      </label>

      <!-- Notifications -->
      <router-link to="/admin/notifications" class="header__bell" aria-label="Notifications">
        <Bell :size="18" />
        <span v-if="unread" class="header__dot">{{ unread }}</span>
      </router-link>

      <span class="header__divider" aria-hidden="true"></span>

      <!-- User -->
      <div ref="menu" class="header__menu">
        <button
          type="button"
          class="header__user"
          aria-label="Account menu"
          :aria-expanded="menuOpen"
          @click="menuOpen = !menuOpen"
        >
          <span class="header__avatar">AD</span>
          <span class="header__user-text">
            <strong>{{ user?.firstname }} {{ user?.minitial }} {{ user?.lastname }}</strong>
            <small>Admin</small>
          </span>
          <ChevronDown :size="16" class="header__chevron" :class="{ 'is-open': menuOpen }" />
        </button>

        <div v-if="menuOpen" class="header__dropdown">
          <button type="button" class="header__logout" :disabled="loggingOut" @click="logout">
            <LogOut :size="16" />
            {{ loggingOut ? 'Logging out…' : 'Log out' }}
          </button>
          <p v-if="logoutError" role="alert">{{ logoutError }}</p>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.header { display: flex; align-items: center; justify-content: space-between; gap: 16px; height: 76px; padding: 0 34px; background: #fff; border-bottom: 1px solid #e3e9ec; }

/* Breadcrumb */
.header__crumbs { display: flex; align-items: center; gap: 10px; font-size: 14px; color: #6b7c88; }
.header__crumbs a { color: inherit; text-decoration: none; }
.header__crumbs a:hover, .header__crumbs strong { color: #0f2a3a; }
.header__crumbs strong { font-weight: 600; }
.header__actions { display: flex; align-items: center; gap: 16px; }

/* Search */
.header__search { display: flex; align-items: center; gap: 10px; width: 280px; height: 40px; padding: 0 12px; border: 1px solid #dde4e8; border-radius: 10px; color: #8a99a4; background: #fff; }
.header__search:focus-within { border-color: #14b88a; box-shadow: 0 0 0 3px rgba(20, 184, 138, 0.15); }
.header__search input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font: inherit; font-size: 14px; color: #0f2a3a; }
.header__search kbd { padding: 2px 6px; border: 1px solid #dde4e8; border-radius: 6px; font: inherit; font-size: 11px; }

/* Bell */
.header__bell { position: relative; display: grid; place-items: center; width: 40px; height: 40px; border: 1px solid #dde4e8; border-radius: 10px; color: #3b4c59; text-decoration: none; }
.header__bell:hover { background: #f3f6f7; }
.header__dot { position: absolute; top: -6px; right: -6px; min-width: 18px; height: 18px; padding: 0 5px; display: grid; place-items: center; border-radius: 999px; background: #e5484d; color: #fff; font-size: 10px; font-weight: 600; }
.header__divider { width: 1px; height: 32px; background: #e3e9ec; }

/* User */
.header__menu { position: relative; }
.header__user { display: flex; align-items: center; gap: 12px; padding: 6px 8px; border: 0; border-radius: 10px; background: none; font: inherit; color: #6b7c88; cursor: pointer; }
.header__user:hover { background: #f3f6f7; }
.header__avatar { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px; background: #d7f2ea; color: #0b6b55; font-size: 12px; font-weight: 700; }
.header__user-text { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.25; }
.header__user-text strong { font-size: 13px; color: #0f2a3a; }
.header__user-text small { font-size: 11px; color: #14a37c; }
.header__chevron { transition: transform 0.15s; }
.header__chevron.is-open { transform: rotate(180deg); }

/* Dropdown */
.header__dropdown { position: absolute; top: calc(100% + 8px); right: 0; z-index: 50; min-width: 180px; padding: 6px; border: 1px solid #e3e9ec; border-radius: 12px; background: #fff; box-shadow: 0 12px 28px rgba(15, 42, 58, 0.12); }
.header__logout { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 12px; border: 0; border-radius: 8px; background: none; color: #c4363b; font: inherit; font-size: 14px; font-weight: 500; cursor: pointer; }
.header__logout:hover { background: #fdf0f0; }
.header__logout:disabled { opacity: 0.6; cursor: progress; }
.header__dropdown p { padding: 6px 12px; font-size: 12px; color: #c4363b; }

@media (max-width: 900px) {
  .header { padding: 0 16px; }
  .header__search, .header__user-text { display: none; }
}
</style>