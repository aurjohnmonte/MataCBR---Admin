<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Search,
  SlidersHorizontal,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Flag,
  UserPlus,
  LineChart,
} from 'lucide-vue-next'

/* ------------------------------------------------------------------ *
 * OPTIONAL API
 * Set VITE_API_URL in .env (e.g. VITE_API_URL=http://localhost:3000/api)
 *
 *   GET   ${VITE_API_URL}/admin/notifications
 *         ?search=&filter=&category=&recipient=&page=1&perPage=4
 *         -> { "notifications": [ ...notification ], "total": 48 }
 *   PATCH ${VITE_API_URL}/admin/notifications/:id          body: { "read": true }
 *   POST  ${VITE_API_URL}/admin/notifications/mark-all-read
 *
 * notification = { id, title, message, category, recipient, read,
 *                  createdAt, ago?, link? }
 * category = "Moderation" | "Account" | "Report" | "Activity"
 * filter   = "unread" | "read" | ""
 * `link` is where the row takes you when clicked (e.g. "/admin/users").
 * `ago` is optional; if missing it is worked out from `createdAt`.
 *
 * No VITE_API_URL, or a failed request -> the fixed data below is used
 * and search / filters / pagination run in the browser.
 * ------------------------------------------------------------------ */
const API_URL = import.meta.env.VITE_API_URL
const PER_PAGE = 4

const fallbackNotifications = [
  { id: 1, title: 'New content report', message: 'A community photo received 14 reports and requires review.', category: 'Moderation', recipient: 'All administrators', read: false, ago: '5 min ago', link: '/admin/shared-photos?photo=1' },
  { id: 2, title: 'New user awaiting approval', message: 'Sofia Martinez completed registration and is ready for review.', category: 'Account', recipient: 'Account team', read: false, ago: '34 min ago', link: '/admin/users' },
  { id: 3, title: 'Weekly activity report', message: 'Your weekly platform performance report is now available.', category: 'Report', recipient: 'Alex Morgan', read: true, ago: '2 hrs ago', link: '/admin/dashboard' },
  { id: 4, title: 'High engagement detected', message: 'A weather report reached more than 200 community confirms.', category: 'Activity', recipient: 'All administrators', read: true, ago: '4 hrs ago', link: '/admin/shared-photos?photo=1' },
  { id: 5, title: 'Photo reported again', message: 'Fallen tree blocking Oak Avenue received 2 new reports.', category: 'Moderation', recipient: 'All administrators', read: true, ago: '6 hrs ago', link: '/admin/shared-photos?photo=2' },
  { id: 6, title: 'Account suspended', message: 'Noah Williams was suspended after repeated reports.', category: 'Account', recipient: 'Account team', read: true, ago: 'Yesterday', link: '/admin/users' },
  { id: 7, title: 'New user awaiting approval', message: 'Ethan Brooks completed registration and is ready for review.', category: 'Account', recipient: 'Account team', read: true, ago: 'Yesterday', link: '/admin/users' },
  { id: 8, title: 'Spike in new photos', message: 'Shared photos are up 18% compared with last Tuesday.', category: 'Activity', recipient: 'All administrators', read: true, ago: '2 days ago', link: '/admin/dashboard' },
  { id: 9, title: 'Monthly activity report', message: 'Your monthly report for February is ready to download.', category: 'Report', recipient: 'Alex Morgan', read: true, ago: '3 days ago', link: '/admin/activity-logs' },
  { id: 10, title: 'Review queue is growing', message: '8 reported posts are waiting for moderation.', category: 'Moderation', recipient: 'All administrators', read: true, ago: '4 days ago', link: '/admin/shared-photos' },
  { id: 11, title: 'New user awaiting approval', message: 'Mia Johnson completed registration and is ready for review.', category: 'Account', recipient: 'Account team', read: true, ago: '5 days ago', link: '/admin/users' },
  { id: 12, title: 'Popular category this week', message: 'Road & Traffic led all categories in community confirms.', category: 'Activity', recipient: 'All administrators', read: true, ago: '1 week ago', link: '/admin/dashboard' },
]

/* Visual config per category */
const categories = {
  Moderation: { icon: Flag, tone: 'red' },
  Account: { icon: UserPlus, tone: 'amber' },
  Report: { icon: LineChart, tone: 'blue' },
  Activity: { icon: CheckCircle2, tone: 'green' },
}

function timeAgo(s) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(s)) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs} ${hrs === 1 ? 'hr' : 'hrs'} ago`
  const days = Math.round(hrs / 24)
  return days === 1 ? 'Yesterday' : `${days} days ago`
}

/* -------------------------------- state ------------------------------- */
const router = useRouter()

const items = ref(structuredClone(fallbackNotifications)) // fixed data (editable locally)
const remote = ref(null) // { notifications, total } once the API has answered
const search = ref('')
const filter = ref('')
const category = ref('')
const recipient = ref('')
const page = ref(1)
const showFilters = ref(false)
const searchInput = ref(null)

/* ------------------------------- API calls ---------------------------- */
let timer
function scheduleLoad() {
  clearTimeout(timer)
  timer = setTimeout(loadNotifications, 300)
}

async function loadNotifications() {
  if (!API_URL) return
  try {
    const qs = new URLSearchParams({
      search: search.value,
      filter: filter.value,
      category: category.value,
      recipient: recipient.value,
      page: page.value,
      perPage: PER_PAGE,
    })
    const res = await fetch(`${API_URL}/admin/notifications?${qs}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    remote.value = await res.json()
  } catch (err) {
    console.warn('Notifications API unavailable, using fixed data.', err)
    remote.value = null
  }
}

async function callApi(path, method, body) {
  if (!API_URL) return true
  try {
    const res = await fetch(`${API_URL}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return true
  } catch (err) {
    console.warn('Request failed.', err)
    return false
  }
}

/* ------------------------------ list logic ---------------------------- */
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  const r = recipient.value.trim().toLowerCase()
  return items.value.filter(
    (n) =>
      (!q || [n.title, n.message, n.category, n.recipient].some((f) => f.toLowerCase().includes(q))) &&
      (!filter.value || (filter.value === 'unread' ? !n.read : n.read)) &&
      (!category.value || n.category === category.value) &&
      (!r || n.recipient.toLowerCase().includes(r)),
  )
})

const total = computed(() => (remote.value ? remote.value.total : filtered.value.length))
const rows = computed(() =>
  remote.value
    ? remote.value.notifications
    : filtered.value.slice((page.value - 1) * PER_PAGE, page.value * PER_PAGE),
)
const unreadCount = computed(() =>
  remote.value ? (remote.value.unread ?? rows.value.filter((n) => !n.read).length) : items.value.filter((n) => !n.read).length,
)

const lastPage = computed(() => Math.max(1, Math.ceil(total.value / PER_PAGE)))
const from = computed(() => (total.value ? (page.value - 1) * PER_PAGE + 1 : 0))
const to = computed(() => Math.min(page.value * PER_PAGE, total.value))

const pages = computed(() => {
  const size = 5
  let start = Math.max(1, page.value - 2)
  const end = Math.min(lastPage.value, start + size - 1)
  start = Math.max(1, end - size + 1)
  return Array.from({ length: end - start + 1 }, (_, i) => start + i)
})

const hasFilters = computed(() => search.value || filter.value || category.value || recipient.value)

function clearFilters() {
  search.value = ''
  filter.value = ''
  category.value = ''
  recipient.value = ''
}

watch([search, filter, category, recipient], () => {
  page.value = 1
  scheduleLoad()
})
watch(page, scheduleLoad)

/* ------------------------------- actions ------------------------------ */
async function markRead(n) {
  if (n.read) return
  n.read = true
  if (remote.value?.unread) remote.value.unread -= 1
  if (!(await callApi(`/admin/notifications/${n.id}`, 'PATCH', { read: true }))) {
    n.read = false // revert
    if (remote.value?.unread != null) remote.value.unread += 1
  }
}

async function open(n) {
  markRead(n)
  if (n.link) router.push(n.link)
}

async function markAllRead() {
  if (!unreadCount.value) return
  if (!(await callApi('/admin/notifications/mark-all-read', 'POST'))) return
  items.value.forEach((n) => (n.read = true))
  if (remote.value) await loadNotifications()
}

/* ------------------------------ shortcuts ----------------------------- */
function onKey(e) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchInput.value?.focus()
  }
}

onMounted(() => {
  loadNotifications()
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div class="notes">
    <!-- Title -->
    <section class="notes__hero">
      <div>
        <h1>Notifications</h1>
        <p>Review system alerts and messages sent across the platform.</p>
      </div>
      <button type="button" class="btn" :disabled="!unreadCount" @click="markAllRead">
        <CheckCircle2 :size="16" />
        Mark all as read
      </button>
    </section>

    <section class="card">
      <!-- Toolbar -->
      <div class="toolbar">
        <label class="search">
          <Search :size="16" />
          <input
            ref="searchInput"
            v-model="search"
            type="search"
            placeholder="Search notifications…"
            aria-label="Search notifications"
          />
          <kbd>⌘ K</kbd>
        </label>

        <div class="toolbar__right">
          <div class="select-wrap">
            <select v-model="filter" aria-label="Filter notifications">
              <option value="">All notifications</option>
              <option value="unread">Unread</option>
              <option value="read">Read</option>
            </select>
            <ChevronDown :size="14" />
          </div>

          <button
            type="button"
            class="btn"
            :class="{ 'is-on': showFilters }"
            :aria-expanded="showFilters"
            @click="showFilters = !showFilters"
          >
            <SlidersHorizontal :size="16" />
            More filters
          </button>
        </div>
      </div>

      <div v-if="showFilters" class="filters">
        <label>
          <span>Category</span>
          <select v-model="category">
            <option value="">All categories</option>
            <option v-for="(_, name) in categories" :key="name" :value="name">{{ name }}</option>
          </select>
        </label>
        <label>
          <span>Sent to</span>
          <input v-model="recipient" type="text" placeholder="e.g. Account team" />
        </label>
        <button v-if="hasFilters" type="button" class="link-btn" @click="clearFilters">Clear all filters</button>
      </div>

      <!-- List -->
      <ul class="list">
        <li v-for="n in rows" :key="n.id" :class="{ 'is-unread': !n.read }">
          <button type="button" class="row" @click="open(n)">
            <span class="icon" :class="`tone-${categories[n.category]?.tone ?? 'blue'}`">
              <component :is="categories[n.category]?.icon ?? LineChart" :size="20" />
            </span>

            <span class="row__main">
              <span class="row__title">
                <strong>{{ n.title }}</strong>
                <i v-if="!n.read" class="dot" aria-label="Unread"></i>
              </span>
              <span class="row__msg">{{ n.message }}</span>
              <span class="row__meta">{{ n.category }} · To: {{ n.recipient }}</span>
            </span>

            <time class="row__time">{{ n.ago ?? timeAgo(n.createdAt) }}</time>
            <ChevronRight :size="18" class="row__chev" />
          </button>
        </li>
      </ul>

      <!-- Empty state -->
      <div v-if="!rows.length" class="empty">
        <strong>No notifications match your filters</strong>
        <p>Try a different search, or clear the filters to see everything.</p>
        <button type="button" class="btn" @click="clearFilters">Clear filters</button>
      </div>

      <!-- Pagination -->
      <footer class="pager">
        <p>
          Showing <b>{{ from }}</b> to <b>{{ to }}</b> of <b>{{ total }}</b> results
        </p>

        <nav class="pager__nav" aria-label="Pagination">
          <button type="button" :disabled="page === 1" @click="page--">Previous</button>
          <button
            v-for="p in pages"
            :key="p"
            type="button"
            :class="{ 'is-current': p === page }"
            :aria-current="p === page ? 'page' : undefined"
            @click="page = p"
          >
            {{ p }}
          </button>
          <button type="button" :disabled="page === lastPage" @click="page++">Next</button>
        </nav>
      </footer>
    </section>
  </div>
</template>

<style scoped>
.notes {
  --ink: #0f2a3a;
  --muted: #6b8a99;
  --line: #e3e9ec;
  --teal: #0f8f78;
  --teal-soft: #e0f3ee;

  display: flex;
  flex-direction: column;
  gap: 24px;
  color: var(--ink);
}
h1, p, ul { margin: 0; padding: 0; }
ul { list-style: none; }

/* Title */
.notes__hero { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.notes__hero h1 { font-size: 26px; font-weight: 500; letter-spacing: -0.01em; }
.notes__hero p { margin-top: 8px; color: var(--muted); font-size: 13.5px; }

/* Card */
.card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: 0 1px 2px rgba(15, 42, 58, 0.04);
}

/* Toolbar */
.toolbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 16px 18px; }
.toolbar__right { display: flex; gap: 10px; }

.search {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 310px;
  max-width: 100%;
  height: 40px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  color: #8a99a4;
}
.search:focus-within { border-color: var(--teal); box-shadow: 0 0 0 3px rgba(15, 143, 120, 0.15); }
.search input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font: inherit; font-size: 13.5px; color: var(--ink); }
.search kbd { padding: 2px 6px; border: 1px solid var(--line); border-radius: 6px; font: inherit; font-size: 11px; }

.select-wrap { position: relative; display: flex; align-items: center; }
.select-wrap select {
  appearance: none;
  height: 40px;
  padding: 0 32px 0 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  color: var(--muted);
  font: inherit;
  font-size: 12.5px;
  cursor: pointer;
}
.select-wrap svg { position: absolute; right: 12px; pointer-events: none; color: var(--ink); }

.btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 16px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  color: var(--ink);
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
}
.btn:hover:not(:disabled), .btn.is-on { background: #f3f6f7; }
.btn:disabled { color: #a9bac3; cursor: not-allowed; }
.btn:focus-visible, .select-wrap select:focus-visible, .row:focus-visible,
.pager__nav button:focus-visible, .link-btn:focus-visible, .filters select:focus-visible {
  outline: 2px solid var(--teal);
  outline-offset: 2px;
}

.filters { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 16px; padding: 0 18px 16px; }
.filters label { display: flex; flex-direction: column; gap: 6px; font-size: 11.5px; color: var(--muted); }
.filters input, .filters select { width: 220px; height: 38px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: #fff; font: inherit; font-size: 13px; color: var(--ink); }
.link-btn { border: 0; background: none; color: var(--teal); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; padding: 8px 0; }

/* List */
.list { border-top: 1px solid var(--line); }
.list li { border-bottom: 1px solid var(--line); }
.list li:last-child { border-bottom: 0; }
.list li.is-unread { background: linear-gradient(90deg, #eef7f5 0%, rgba(238, 247, 245, 0) 65%); }

.row {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  padding: 22px 18px;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.row:hover { background: rgba(15, 42, 58, 0.025); }

.icon { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 10px; flex-shrink: 0; align-self: flex-start; }
.tone-red { background: #f8dcda; color: #b4443f; }
.tone-amber { background: #fdefd8; color: #c07a12; }
.tone-blue { background: #e4edf7; color: #3f6fa8; }
.tone-green { background: #dcf3ec; color: #0b8a70; }

.row__main { display: flex; flex-direction: column; gap: 6px; flex: 1; min-width: 0; }
.row__title { display: flex; align-items: center; gap: 8px; }
.row__title strong { font-size: 12.5px; font-weight: 600; }
.dot { width: 6px; height: 6px; border-radius: 50%; background: var(--teal); }
.row__msg { font-size: 11.5px; color: #4f6a78; }
.row__meta { font-size: 9.5px; color: var(--muted); }
.row__time { font-size: 10.5px; color: var(--muted); white-space: nowrap; }
.row__chev { color: #6b8a99; flex-shrink: 0; margin-left: 12px; }

.empty { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 48px 16px; text-align: center; border-top: 1px solid var(--line); }
.empty p { color: var(--muted); font-size: 13px; margin-bottom: 8px; }

/* Pagination */
.pager { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 18px; border-top: 1px solid var(--line); }
.pager p { font-size: 11px; color: var(--muted); }
.pager p b { color: var(--ink); font-weight: 600; }
.pager__nav { display: flex; }
.pager__nav button {
  min-width: 34px;
  height: 32px;
  padding: 0 10px;
  margin-left: -1px;
  border: 1px solid var(--line);
  background: #fff;
  color: var(--ink);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.pager__nav button:first-child { margin-left: 0; border-radius: 8px 0 0 8px; }
.pager__nav button:last-child { border-radius: 0 8px 8px 0; }
.pager__nav button:disabled { color: #a9bac3; cursor: not-allowed; }
.pager__nav button:hover:not(:disabled):not(.is-current) { background: #f3f6f7; }
.pager__nav .is-current { background: var(--teal-soft); border-color: #bfe3d9; color: #0b6b55; font-weight: 700; }

/* Responsive */
@media (max-width: 900px) {
  .toolbar { flex-direction: column; align-items: stretch; }
  .search { width: 100%; }
  .toolbar__right { flex-wrap: wrap; }
}
@media (max-width: 640px) {
  .notes__hero { flex-direction: column; }
  .row { flex-wrap: wrap; }
  .row__time { width: 100%; padding-left: 56px; }
  .row__chev { display: none; }
  .pager { flex-direction: column; align-items: flex-start; }
}
</style>