<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Search,
  SlidersHorizontal,
  Clock,
  ChevronDown,
  ChevronRight,
  Image as PhotoIcon,
  CheckCircle2,
  UserPlus,
  Flag,
  MessageSquare,
} from 'lucide-vue-next'

/* ------------------------------------------------------------------ *
 * OPTIONAL API
 * Set VITE_API_URL in .env (e.g. VITE_API_URL=http://localhost:3000/api)
 *
 *   GET ${VITE_API_URL}/admin/activity-logs
 *       ?search=&type=&user=&from=2025-03-01&to=2025-03-28&page=1&perPage=5
 *   -> { "logs": [ ...log ], "total": 48 }
 *
 * log = { id, type, title, description, user, createdAt, ago?, ip?, device? }
 * type = "photo" | "confirm" | "account" | "report" | "comment"
 * `ago` is optional; if missing it is worked out from `createdAt`.
 *
 * No VITE_API_URL, or a failed request -> the fixed data below is used
 * and search / filters / pagination run in the browser.
 * ------------------------------------------------------------------ */
const API_URL = import.meta.env.VITE_API_URL
const PER_PAGE = 5

const fallbackLogs = [
  { id: 10482, type: 'photo', title: 'Shared a photo', description: 'Reported flooding on SE Division Street', user: 'Maya Thompson', createdAt: '2025-03-28T09:56:00', ago: '4 min ago', ip: '203.0.113.24', device: 'iPhone · iOS 18' },
  { id: 10481, type: 'confirm', title: 'Confirmed a report', description: 'Road obstruction near Pine Street', user: 'Liam Chen', createdAt: '2025-03-27T16:42:00', ago: '18 min ago', ip: '198.51.100.7', device: 'Chrome · Windows' },
  { id: 10480, type: 'account', title: 'Created an account', description: 'New account awaiting approval', user: 'Sofia Martinez', createdAt: '2025-03-26T11:20:00', ago: '34 min ago', ip: '192.0.2.88', device: 'Safari · macOS' },
  { id: 10479, type: 'report', title: 'Post was reported', description: 'Inappropriate content reported by 4 users', user: 'Noah Williams', createdAt: '2025-03-25T08:05:00', ago: '1 hr ago', ip: '203.0.113.51', device: 'Android 15' },
  { id: 10478, type: 'comment', title: 'Added a comment', description: 'Commented on Central Park trail closure', user: 'Ava Patel', createdAt: '2025-03-24T19:31:00', ago: '2 hrs ago', ip: '198.51.100.62', device: 'Firefox · Linux' },
  { id: 10477, type: 'photo', title: 'Shared a photo', description: 'Fallen tree blocking Oak Avenue', user: 'Ethan Brooks', createdAt: '2025-03-22T07:48:00', ago: '5 hrs ago', ip: '192.0.2.14', device: 'iPhone · iOS 17' },
  { id: 10476, type: 'confirm', title: 'Confirmed a report', description: 'Flash flooding on Division Street', user: 'Isabella Rossi', createdAt: '2025-03-21T13:10:00', ago: 'Yesterday', ip: '203.0.113.9', device: 'Chrome · macOS' },
  { id: 10475, type: 'comment', title: 'Added a comment', description: 'Commented on Community garden opening', user: 'Lucas Nguyen', createdAt: '2025-03-19T17:25:00', ago: '2 days ago', ip: '198.51.100.140', device: 'Android 14' },
  { id: 10474, type: 'account', title: 'Created an account', description: 'New account awaiting approval', user: 'Mia Johnson', createdAt: '2025-03-15T10:02:00', ago: '3 days ago', ip: '192.0.2.201', device: 'Safari · iOS 18' },
  { id: 10473, type: 'report', title: 'Post was reported', description: 'Misleading information reported by 2 users', user: 'Oliver Kim', createdAt: '2025-03-12T21:14:00', ago: '5 days ago', ip: '203.0.113.77', device: 'Edge · Windows' },
  { id: 10472, type: 'photo', title: 'Shared a photo', description: 'Sunrise over Cascade Locks', user: 'Emma Davis', createdAt: '2025-03-08T06:33:00', ago: '6 days ago', ip: '198.51.100.25', device: 'iPhone · iOS 18' },
  { id: 10471, type: 'confirm', title: 'Confirmed a report', description: 'Water main break on 5th Avenue', user: 'Jacob Miller', createdAt: '2025-03-03T15:47:00', ago: '1 week ago', ip: '192.0.2.120', device: 'Chrome · Windows' },
]

/* Visual config per activity type */
const types = {
  photo: { label: 'Photo', icon: PhotoIcon, tone: 'blue' },
  confirm: { label: 'Confirm', icon: CheckCircle2, tone: 'green' },
  account: { label: 'Account', icon: UserPlus, tone: 'amber' },
  report: { label: 'Report', icon: Flag, tone: 'red' },
  comment: { label: 'Comment', icon: MessageSquare, tone: 'purple' },
}

/* ------------------------------- helpers ------------------------------ */
const iso = (d) => d.toISOString().slice(0, 10)
function defaultRange() {
  if (!API_URL) return { from: '2025-03-01', to: '2025-03-28' } // matches fixed data
  const to = new Date()
  const from = new Date(Date.now() - 27 * 86400000)
  return { from: iso(from), to: iso(to) }
}

const fmtDate = (s) =>
  new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const fmtShort = (s, withYear) =>
  new Date(`${s}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  })
const fmtFull = (s) =>
  new Date(s).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })

function timeAgo(s) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(s)) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs} ${hrs === 1 ? 'hr' : 'hrs'} ago`
  const days = Math.round(hrs / 24)
  return days === 1 ? 'Yesterday' : `${days} days ago`
}

const initials = (name) => name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()

/* -------------------------------- state ------------------------------- */
const remote = ref(null) // { logs, total } once the API has answered
const search = ref('')
const type = ref('')
const userFilter = ref('')
const range = ref(defaultRange())
const page = ref(1)
const showFilters = ref(false)
const showDates = ref(false)
const expanded = ref(null)
const searchInput = ref(null)

/* ------------------------------- API call ----------------------------- */
let timer
function scheduleLoad() {
  clearTimeout(timer)
  timer = setTimeout(loadLogs, 300)
}

async function loadLogs() {
  if (!API_URL) return
  try {
    const qs = new URLSearchParams({
      search: search.value,
      type: type.value,
      user: userFilter.value,
      from: range.value.from,
      to: range.value.to,
      page: page.value,
      perPage: PER_PAGE,
    })
    const res = await fetch(`${API_URL}/admin/activity-logs?${qs}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    remote.value = await res.json()
  } catch (err) {
    console.warn('Activity logs API unavailable, using fixed data.', err)
    remote.value = null
  }
}

/* ------------------------------ list logic ---------------------------- */
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  const u = userFilter.value.trim().toLowerCase()
  const { from, to } = range.value
  return fallbackLogs.filter((l) => {
    const day = l.createdAt.slice(0, 10)
    return (
      (!q || [l.title, l.description, l.user].some((f) => f.toLowerCase().includes(q))) &&
      (!type.value || l.type === type.value) &&
      (!u || l.user.toLowerCase().includes(u)) &&
      (!from || day >= from) &&
      (!to || day <= to)
    )
  })
})

const total = computed(() => (remote.value ? remote.value.total : filtered.value.length))
const rows = computed(() =>
  remote.value
    ? remote.value.logs
    : filtered.value.slice((page.value - 1) * PER_PAGE, page.value * PER_PAGE),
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

const rangeLabel = computed(() => {
  const { from: f, to: t } = range.value
  if (!f && !t) return 'All dates'
  const sameYear = f && t && f.slice(0, 4) === t.slice(0, 4)
  const a = f ? fmtShort(f, !sameYear) : 'Start'
  const b = t ? fmtShort(t, !sameYear) : 'Today'
  return `${a} – ${b}`
})

const hasFilters = computed(() => search.value || type.value || userFilter.value)

function clearFilters() {
  search.value = ''
  type.value = ''
  userFilter.value = ''
  range.value = defaultRange()
}

watch([search, type, userFilter, range], () => {
  page.value = 1
  expanded.value = null
  scheduleLoad()
}, { deep: true })
watch(page, () => {
  expanded.value = null
  scheduleLoad()
})

/* ------------------------------ shortcuts ----------------------------- */
function onKey(e) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchInput.value?.focus()
  }
  if (e.key === 'Escape') showDates.value = false
}
const closePopover = () => (showDates.value = false)

onMounted(() => {
  loadLogs()
  window.addEventListener('keydown', onKey)
  window.addEventListener('click', closePopover)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('click', closePopover)
})
</script>

<template>
  <div class="logs">
    <!-- Title -->
    <section class="logs__hero">
      <h1>Activity Logs</h1>
      <p>Monitor actions and investigate activity across the platform.</p>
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
            placeholder="Search activity logs…"
            aria-label="Search activity logs"
          />
          <kbd>⌘ K</kbd>
        </label>

        <div class="toolbar__right">
          <div class="select-wrap">
            <select v-model="type" aria-label="Filter by activity type">
              <option value="">All activity types</option>
              <option v-for="(t, key) in types" :key="key" :value="key">{{ t.label }}</option>
            </select>
            <ChevronDown :size="14" />
          </div>

          <!-- Date range -->
          <div class="dates">
            <button
              type="button"
              class="btn"
              :class="{ 'is-on': showDates }"
              :aria-expanded="showDates"
              @click.stop="showDates = !showDates"
            >
              <Clock :size="16" />
              {{ rangeLabel }}
            </button>

            <div v-if="showDates" class="popover" @click.stop>
              <label>
                <span>From</span>
                <input v-model="range.from" type="date" :max="range.to || undefined" />
              </label>
              <label>
                <span>To</span>
                <input v-model="range.to" type="date" :min="range.from || undefined" />
              </label>
              <button type="button" class="link-btn" @click="range = { from: '', to: '' }">
                Show all dates
              </button>
            </div>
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
          <span>User</span>
          <input v-model="userFilter" type="text" placeholder="e.g. Maya Thompson" />
        </label>
        <button v-if="hasFilters" type="button" class="link-btn" @click="clearFilters">Clear all filters</button>
      </div>

      <!-- Log list -->
      <ul class="list">
        <li v-for="l in rows" :key="l.id" class="log" :class="{ 'is-open': expanded === l.id }">
          <button
            type="button"
            class="log__row"
            :aria-expanded="expanded === l.id"
            @click="expanded = expanded === l.id ? null : l.id"
          >
            <span class="log__icon" :class="`tone-${types[l.type]?.tone ?? 'blue'}`">
              <component :is="types[l.type]?.icon ?? PhotoIcon" :size="20" />
            </span>

            <span class="log__main">
              <span class="log__title">
                <strong>{{ l.title }}</strong>
                <span class="tag" :class="`tone-${types[l.type]?.tone ?? 'blue'}`">
                  <i></i>{{ types[l.type]?.label ?? l.type }}
                </span>
              </span>
              <span class="log__desc">{{ l.description }}</span>
              <span class="log__user">
                <span class="mini-avatar">{{ initials(l.user) }}</span>
                {{ l.user }}
              </span>
            </span>

            <span class="log__time">
              <b>{{ fmtDate(l.createdAt) }}</b>
              <small>{{ l.ago ?? timeAgo(l.createdAt) }}</small>
            </span>

            <ChevronRight :size="18" class="log__chevron" />
          </button>

          <!-- Details -->
          <dl v-if="expanded === l.id" class="details">
            <div><dt>Log ID</dt><dd>LOG-{{ l.id }}</dd></div>
            <div><dt>Date and time</dt><dd>{{ fmtFull(l.createdAt) }}</dd></div>
            <div v-if="l.ip"><dt>IP address</dt><dd>{{ l.ip }}</dd></div>
            <div v-if="l.device"><dt>Device</dt><dd>{{ l.device }}</dd></div>
          </dl>
        </li>
      </ul>

      <!-- Empty state -->
      <div v-if="!rows.length" class="empty">
        <strong>No activity matches your filters</strong>
        <p>Try a different search or date range, or clear the filters to see everything.</p>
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
.logs {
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
h1, p, ul, dl, dd { margin: 0; padding: 0; }
ul { list-style: none; }

/* Title */
.logs__hero h1 { font-size: 26px; font-weight: 500; letter-spacing: -0.01em; }
.logs__hero p { margin-top: 8px; color: var(--muted); font-size: 13.5px; }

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
.btn:hover, .btn.is-on { background: #f3f6f7; }
.btn:focus-visible, .select-wrap select:focus-visible, .log__row:focus-visible,
.pager__nav button:focus-visible, .link-btn:focus-visible {
  outline: 2px solid var(--teal);
  outline-offset: 2px;
}

/* Date popover */
.dates { position: relative; }
.popover {
  position: absolute;
  top: 48px;
  right: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 240px;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 8px 24px rgba(15, 42, 58, 0.12);
}
.popover label, .filters label { display: flex; flex-direction: column; gap: 6px; font-size: 11.5px; color: var(--muted); }
.popover input, .filters input {
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 8px;
  font: inherit;
  font-size: 13px;
  color: var(--ink);
}
.filters { display: flex; align-items: flex-end; gap: 16px; padding: 0 18px 16px; }
.filters input { width: 240px; }
.link-btn { border: 0; background: none; color: var(--teal); font: inherit; font-size: 12.5px; font-weight: 600; text-align: left; cursor: pointer; padding: 8px 0; }

/* List */
.list { border-top: 1px solid var(--line); margin: 0 18px; }
.log { border-bottom: 1px solid var(--line); }
.log:last-child { border-bottom: 0; }

.log__row {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  padding: 20px 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.log__icon { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0; align-self: flex-start; }
.log__main { display: flex; flex-direction: column; gap: 6px; flex: 1; min-width: 0; }
.log__title { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.log__title strong { font-size: 13px; font-weight: 600; }
.log__desc { font-size: 11.5px; color: var(--muted); }
.log__user { display: flex; align-items: center; gap: 8px; font-size: 11px; color: #4f6a78; }
.mini-avatar { display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: #dcefe9; color: #0b6b55; font-size: 7.5px; font-weight: 700; }

.log__time { display: flex; flex-direction: column; align-items: flex-end; gap: 8px; white-space: nowrap; }
.log__time b { font-size: 11px; font-weight: 600; }
.log__time small { font-size: 10.5px; color: var(--muted); }
.log__chevron { color: #6b8a99; flex-shrink: 0; margin-left: 12px; transition: transform 0.15s ease; }
.log.is-open .log__chevron { transform: rotate(90deg); }

.tag { display: inline-flex; align-items: center; gap: 6px; padding: 3px 8px; border-radius: 999px; font-size: 10px; font-weight: 600; }
.tag i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }

.tone-blue { background: #e4edf7; color: #3f6fa8; }
.tone-green { background: #dcf3ec; color: #0b6b55; }
.tone-amber { background: #fdefd8; color: #a8640c; }
.tone-red { background: #fbe4e2; color: #b4443f; }
.tone-purple { background: #ece6f8; color: #6444ae; }

/* Expanded details */
.details {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 16px;
  margin: 0 0 20px 52px;
  padding: 14px 16px;
  border-radius: 10px;
  background: #f6f9fa;
}
.details dt { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #7c95a2; }
.details dd { margin-top: 4px; font-size: 12px; }

.empty { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 48px 16px; text-align: center; border-top: 1px solid var(--line); }
.empty p { color: var(--muted); font-size: 13px; margin-bottom: 8px; }

/* Pagination */
.pager { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 18px; }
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
@media (max-width: 1000px) {
  .toolbar { flex-direction: column; align-items: stretch; }
  .search { width: 100%; }
  .toolbar__right { flex-wrap: wrap; }
  .popover { right: auto; left: 0; }
}
@media (max-width: 640px) {
  .log__row { flex-wrap: wrap; }
  .log__time { align-items: flex-start; width: 100%; padding-left: 52px; }
  .log__chevron { display: none; }
  .details { margin-left: 0; }
  .pager { flex-direction: column; align-items: flex-start; }
}
</style>