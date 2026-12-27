<script setup>
import { onMounted, ref } from 'vue'
import {
  LayoutGrid,
  Users,
  LineChart,
  ImageIcon,
  Bell,
  ShieldCheck,
  ArrowRight,
  ChevronLeft,
} from 'lucide-vue-next'
import LogoPhoto from '@/assets/images/logo.png'

const collapsed = defineModel('collapsed', { type: Boolean, default: false })

/* ------------------------------------------------------------------ *
 * OPTIONAL API
 * Set VITE_API_URL in .env (e.g. VITE_API_URL=http://localhost:3000/api)
 * and the navbar will GET `${VITE_API_URL}/admin/navigation`.
 *
 * Expected response (every key is optional):
 * {
 *   "brand": { "name": "GeoShare", "subtitle": "Admin console", "logo": "https://.../logo.png" },
 *   "links": [
 *     { "label": "Dashboard", "to": "/admin/dashboard", "icon": "dashboard" },
 *     { "label": "Notifications", "to": "/admin/notifications", "icon": "notifications", "badge": 5 }
 *   ]
 * }
 *
 * No VITE_API_URL, or a failed request -> the fixed data below is used.
 * ------------------------------------------------------------------ */
const API_URL = import.meta.env.VITE_API_URL

// API sends icon names as strings; this maps them to components
const icons = {
  dashboard: LayoutGrid,
  users: Users,
  logs: LineChart,
  photos: ImageIcon,
  notifications: Bell,
}

const fallback = {
  brand: { name: 'MataCBR', subtitle: 'Admin console', logo: LogoPhoto },
  links: [
    { label: 'Dashboard', to: '/admin/dashboard', icon: 'dashboard' },
    { label: 'Users', to: '/admin/users', icon: 'users' },
    { label: 'Activity Logs', to: '/admin/activity-logs', icon: 'logs' },
    { label: 'Shared Photos', to: '/admin/shared-photos', icon: 'photos' },
    { label: 'Notifications', to: '/admin/notifications', icon: 'notifications', badge: 5 },
  ],
  help: { title: 'Need help?', text: 'Visit the admin guide', href: '/admin/guide' },
}

const nav = ref(structuredClone(fallback))

async function loadNavigation() {
  if (!API_URL) return // no API configured -> keep fixed data
  try {
    const res = await fetch(`${API_URL}/admin/navigation`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const json = await res.json()
    nav.value = {
      ...nav.value,
      ...json,
      brand: { ...nav.value.brand, ...json.brand }, // keep local logo if API sends none
    }
  } catch (err) {
    console.warn('Navigation API unavailable, using fixed data.', err)
  }
}

onMounted(loadNavigation)
</script>

<template>
  <aside class="nav" :class="{ 'nav--collapsed': collapsed }">
    <!-- Brand -->
    <div class="nav__brand">
      <span class="nav__logo">
        <img :src="nav.brand.logo" :alt="`${nav.brand.name} logo`" />
      </span>
      <div v-if="!collapsed" class="nav__brand-text">
        <strong>{{ nav.brand.name }}</strong>
        <small>{{ nav.brand.subtitle }}</small>
      </div>
    </div>

    <!-- Links -->
    <nav class="nav__links" aria-label="Admin navigation">
      <router-link
        v-for="link in nav.links"
        :key="link.to"
        :to="link.to"
        class="nav__link"
        :title="collapsed ? link.label : undefined"
      >
        <component :is="icons[link.icon] ?? LayoutGrid" :size="20" class="nav__icon" />
        <span v-if="!collapsed" class="nav__label">{{ link.label }}</span>
        <span v-if="link.badge && !collapsed" class="nav__badge">{{ link.badge }}</span>
      </router-link>
    </nav>

    <!-- Footer -->
    <div class="nav__footer">
      <a v-if="!collapsed" :href="nav.help.href" class="nav__help">
        <ShieldCheck :size="20" />
        <span>
          <strong>{{ nav.help.title }}</strong>
          <small>{{ nav.help.text }}</small>
        </span>
        <ArrowRight :size="16" class="nav__help-arrow" />
      </a>

      <button type="button" class="nav__collapse" @click="collapsed = !collapsed">
        <ChevronLeft :size="16" :class="{ 'is-flipped': collapsed }" />
        <span v-if="!collapsed">Collapse sidebar</span>
      </button>
    </div>
  </aside>
</template>

<style scoped>
.nav {
  --bg: #0b2a4a;
  --active-bg: #0f3d57;
  --accent: #14b88a;
  --text: #c9d6e2;

  display: flex;
  flex-direction: column;
  background: var(--bg);
  color: var(--text);
  overflow: hidden;
}

/* Brand */
.nav__brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 18px 24px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  min-height: 76px;
}
.nav--collapsed .nav__brand {
  justify-content: center;
  padding: 18px 0;
}
.nav__logo {
  display: block;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  overflow: hidden;
  flex-shrink: 0;
}
/* Logo fills the 38px tile without stretching */
.nav__logo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.nav__brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}
.nav__brand-text strong {
  color: #fff;
  font-size: 18px;
}
.nav__brand-text small {
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #7f95ab;
}

/* Links */
.nav__links {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 24px 14px;
  flex: 1;
}
.nav__link {
  position: relative;
  display: flex;
  align-items: center;
  gap: 14px;
  height: 48px;
  padding: 0 16px;
  border-radius: 10px;
  color: var(--text);
  text-decoration: none;
  font-size: 16px;
  transition: background 0.15s ease, color 0.15s ease;
}
.nav--collapsed .nav__link {
  justify-content: center;
  padding: 0;
}
.nav__link:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #fff;
}
.nav__link:focus-visible,
.nav__collapse:focus-visible,
.nav__help:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

/* Active route (router-link adds this class automatically) */
.nav__link.router-link-active {
  background: var(--active-bg);
  color: #fff;
  font-weight: 600;
}
.nav__link.router-link-active::before {
  content: '';
  position: absolute;
  left: -14px;
  top: 50%;
  width: 4px;
  height: 22px;
  transform: translateY(-50%);
  border-radius: 0 4px 4px 0;
  background: var(--accent);
}

.nav__label {
  flex: 1;
}
.nav__badge {
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  display: grid;
  place-items: center;
  border-radius: 999px;
  background: #e5484d;
  color: #fff;
  font-size: 11px;
  font-weight: 600;
}

/* Footer */
.nav__footer {
  padding: 0 14px 0;
}
.nav__help {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  padding: 14px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
  color: #8fa6bb;
  text-decoration: none;
}
.nav__help span {
  display: flex;
  flex-direction: column;
  flex: 1;
}
.nav__help strong {
  color: #fff;
  font-size: 13px;
}
.nav__help small {
  font-size: 11px;
}
.nav__help-arrow {
  color: #7f95ab;
}

.nav__collapse {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 18px 16px;
  border: 0;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  background: none;
  color: #8fa6bb;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.nav--collapsed .nav__collapse {
  justify-content: center;
  padding-inline: 0;
}
.nav__collapse:hover {
  color: #fff;
}
.is-flipped {
  transform: rotate(180deg);
}
</style>