<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Search,
  SlidersHorizontal,
  Download,
  ChevronDown,
  ChevronRight,
  MapPin,
  Eye,
  CheckCircle2,
  X,
} from 'lucide-vue-next'
import ViewSharedPhotoForMoreInfo from '@/components/admin/ViewSharedPhotoForMoreInfo.vue'
import { AppConfig } from '@/config/app'

/* ------------------------------------------------------------------ *
 * OPTIONAL API
 * Set VITE_API_URL in .env (e.g. VITE_API_URL=http://localhost:3000/api)
 *
 *   GET    ${VITE_API_URL}/admin/photos
 *          ?search=&category=&reports=&owner=&location=&user=&page=1&perPage=3
 *          -> { "photos": [ ...photo ], "total": 48 }
 *   GET    ${VITE_API_URL}/admin/photos/:id            (see PhotoDetailsPanel)
 *   POST   ${VITE_API_URL}/admin/photos/:id/dismiss-reports
 *   DELETE ${VITE_API_URL}/admin/photos/:id
 *
 * photo = { id, ownerId, owner, title, category, location,
 *           views, confirms, reports, image? , ...detail fields }
 * reports filter = "reported" | "clean" | ""
 *
 * No VITE_API_URL, or a failed request -> the fixed data below is used
 * and search / filters / pagination run in the browser.
 * ------------------------------------------------------------------ */
const API_URL = AppConfig.appUrl
const PER_PAGE = 6

const categories = ['Weather', 'Public Safety', 'Community', 'Road & Traffic', 'Nature']

// `image` is optional. Leave '' to show a gradient placeholder.
const fallbackPhotos = [
  {
    id: 1, ownerId: 1, owner: 'Maya Thompson', title: 'Flash flooding on Division Street', category: 'Weather',
    location: 'Portland, OR', views: 3248, confirms: 248, reports: 14, image: '', tone: 'water',
    address: 'SE Division St, Portland, OR', date: 'Mar 28, 2025', commentsCount: 8,
    description: 'Heavy flooding across both lanes after this morning’s storm. Drivers should avoid the area and use alternate routes.',
    reportList: [
      { id: 1, user: 'Amelia Ross', reason: 'Misleading information', message: 'The water has already subsided. This is an older photo.', ago: '24 min ago' },
      { id: 2, user: 'James Davis', reason: 'Incorrect location', message: 'This appears to be two blocks north of the listed location.', ago: '24 min ago' },
    ],
    comments: [
      { id: 1, user: 'Priya Nair', message: 'Confirmed, I had to turn around at 39th.', ago: '1 hr ago' },
      { id: 2, user: 'Tom Becker', message: 'City crews are on the way.', ago: '2 hrs ago' },
    ],
    confirmList: [
      { id: 1, user: 'Liam Chen', ago: '3 hrs ago' },
      { id: 2, user: 'Ava Patel', ago: '4 hrs ago' },
    ],
  },
  {
    id: 2, ownerId: 2, owner: 'Liam Chen', title: 'Fallen tree blocking Oak Avenue', category: 'Public Safety',
    location: 'Seattle, WA', views: 2106, confirms: 186, reports: 2, image: '', tone: 'moss',
    address: 'Oak Ave, Seattle, WA', date: 'Mar 28, 2025', commentsCount: 3,
    description: 'Large tree down across Oak Avenue. Road is fully blocked in both directions.',
    reportList: [
      { id: 1, user: 'Chloe Park', reason: 'Potential spam', message: 'Posted twice from the same account.', ago: '2 hrs ago' },
      { id: 2, user: 'Marcus Hill', reason: 'Incorrect location', message: 'It is on Oak Street, not Oak Avenue.', ago: '3 hrs ago' },
    ],
    comments: [{ id: 1, user: 'Sofia Martinez', message: 'Still blocked as of 9am.', ago: '3 hrs ago' }],
  },
  { id: 3, ownerId: 5, owner: 'Ava Patel', title: 'Community garden opening', category: 'Community', location: 'Chicago, IL', views: 1842, confirms: 142, reports: 0, image: '', tone: 'sun', address: 'W Fulton St, Chicago, IL', date: 'Mar 27, 2025', description: 'Opening day for the new neighborhood garden, with free seedlings for residents.' },
  { id: 4, ownerId: 6, owner: 'Ethan Brooks', title: 'Road obstruction near Pine Street', category: 'Road & Traffic', location: 'Seattle, WA', views: 1560, confirms: 121, reports: 0, image: '', tone: 'moss', address: 'Pine St, Seattle, WA', date: 'Mar 27, 2025', description: 'Construction barrier left across the right lane. Expect delays.' },
  { id: 5, ownerId: 11, owner: 'Emma Davis', title: 'Sunrise over Cascade Locks', category: 'Nature', location: 'Cascade Locks, OR', views: 1320, confirms: 98, reports: 0, image: '', tone: 'sun', address: 'Cascade Locks, OR', date: 'Mar 26, 2025', description: 'Clear skies and a calm river this morning.' },
  {
    id: 6, ownerId: 12, owner: 'Jacob Miller', title: 'Water main break on 5th Avenue', category: 'Road & Traffic', location: 'Atlanta, GA',
    views: 1104, confirms: 87, reports: 3, image: '', tone: 'water', address: '5th Ave, Atlanta, GA', date: 'Mar 25, 2025',
    description: 'Water flowing across the intersection. City has been notified.',
    reportList: [{ id: 1, user: 'Nina Alvarez', reason: 'Misleading information', message: 'This was fixed yesterday.', ago: '5 hrs ago' }],
  },
  { id: 7, ownerId: 5, owner: 'Ava Patel', title: 'Central Park trail closure', category: 'Public Safety', location: 'New York, NY', views: 980, confirms: 64, reports: 0, image: '', tone: 'moss', address: 'Central Park, New York, NY', date: 'Mar 24, 2025', description: 'North loop trail closed for tree removal until Friday.' },
  {
    id: 8, ownerId: 7, owner: 'Isabella Rossi', title: 'Food truck rally downtown', category: 'Community', location: 'Miami, FL',
    views: 870, confirms: 59, reports: 1, image: '', tone: 'sun', address: 'NE 2nd Ave, Miami, FL', date: 'Mar 23, 2025',
    description: 'Twenty food trucks lined up along the avenue this weekend.',
    reportList: [{ id: 1, user: 'Ryan Cole', reason: 'Potential spam', message: 'Looks like a promotional post.', ago: '1 day ago' }],
  },
  { id: 9, ownerId: 10, owner: 'Oliver Kim', title: 'Heavy fog on Highway 26', category: 'Weather', location: 'Portland, OR', views: 760, confirms: 41, reports: 0, image: '', tone: 'water', address: 'Highway 26, Portland, OR', date: 'Mar 22, 2025', description: 'Visibility is under 100 feet in places. Slow down and use low beams.' },
]

/* -------------------------------- state ------------------------------- */
const route = useRoute()
const router = useRouter()

const photos = ref(structuredClone(fallbackPhotos)) // fixed data (editable locally)
const remote = ref({sharedPhotos: null, total: 0}) // { photos, total } once the API has answered
const search = ref('')
const category = ref('')
const reports = ref('')
const owner = ref('')
const location = ref('')
const page = ref(1)
const showFilters = ref(false)
const searchInput = ref(null)

/* ------------------------------- API calls ---------------------------- */
const userId = computed(() => route.query.user ?? '')

let timer
function scheduleLoad() {
  clearTimeout(timer)
  timer = setTimeout(loadPhotos, 300)
}

async function loadPhotos() {
  if (!API_URL) return
  try {
    const qs = new URLSearchParams();

    //check if there is a query called user
    if(route.query['user']) owner.value = userName.value;
    console.log("userName: ", owner.value);

    if (search.value.trim()) qs.append('search', search.value);
    if (category.value) qs.append('category', category.value);
    if (reports.value) qs.append('reports', reports.value);
    if (owner.value) qs.append('owner', owner.value);
    if (location.value) qs.append('location', location.value);

    qs.append('page', String(page.value));
    qs.append('perPage', String(PER_PAGE));
    const res = await fetch(`${API_URL}/api/admin/fetch-shared-photos?${qs}`, {
      method: "GET",
      credentials: "include",
      headers: {
        "Content-type": "application/json"
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const resData = await res.json();
    console.log("Responsess: ", resData);
    remote.value = resData.data;
  } catch (err) {
    console.warn('Photos API unavailable, using fixed data.', err)
    remote.value = null
  }
}

async function callApi(path, method) {
  if (!API_URL) return true
  try {
    const res = await fetch(`${API_URL}${path}`, { method })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return true
  } catch (err) {
    console.warn('Request failed.', err)
    return false
  }
}

/* ------------------------------ list logic ---------------------------- */
const source = computed(() => (remote.value))

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  const o = owner.value.trim().toLowerCase()
  const loc = location.value.trim().toLowerCase()
  return photos.value.filter(
    (p) =>
      (!q || [p.title, p.owner, p.location, p.category].some((f) => f.toLowerCase().includes(q))) &&
      (!category.value || p.category === category.value) &&
      (!reports.value || (reports.value === 'reported' ? p.reports > 0 : p.reports === 0)) &&
      (!o || p.owner.toLowerCase().includes(o)) &&
      (!loc || p.location.toLowerCase().includes(loc)) &&
      (!userId.value || String(p.ownerId) === String(userId.value)),
  )
})

const total = computed(() => (remote.value ? remote.value.total : filtered.value.length))
const rows = computed(() =>
  remote.value
    ? remote.value.sharedPhotos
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

const hasFilters = computed(
  () => search.value || category.value || reports.value || owner.value || location.value || userId.value,
)
const userName = computed(
  () => route.query['user']
)

function clearFilters() {
  search.value = ''
  category.value = ''
  reports.value = ''
  owner.value = ''
  location.value = ''
  if (userId.value) setQuery({ user: undefined })
}

watch([search, category, reports, owner, location], () => {
  page.value = 1
  scheduleLoad()
})
watch(userId, () => {
  page.value = 1
  scheduleLoad()
})
watch(page, scheduleLoad)

/* ---------------------- details panel (?photo=<id>) ------------------- */
function setQuery(patch) {
  const query = { ...route.query, ...patch }
  Object.keys(query).forEach((k) => query[k] === undefined && delete query[k])
  router.replace({ query })
}

const selected = computed(() => {
  console.log('source:', source.value)

  if (source.value.sharedPhotos == null) return null

  return source.value.sharedPhotos?.find(
    (p) => String(p.id) === String(route.query.photo)
  ) ?? null
})

const openPanel = (p) => setQuery({ photo: p.id })
const closePanel = () => setQuery({ photo: undefined })

async function dismissReports(p) {
  if (!(await callApi(`/admin/photos/${p.id}/dismiss-reports`, 'POST'))) return
  p.reports = 0
  p.reportList = []
}

async function removePhoto(p) {
  if (!(await callApi(`/admin/photos/${p.id}`, 'DELETE'))) return
  if (remote.value) {
    remote.value.photos = remote.value.photos.filter((x) => x.id !== p.id)
    remote.value.total -= 1
  } else {
    photos.value = photos.value.filter((x) => x.id !== p.id)
  }
  closePanel()
  if (!rows.value.length && page.value > 1) page.value -= 1
}

/* -------------------------------- export ------------------------------ */
function exportCsv() {
  const head = ['ID', 'Title', 'Owner', 'Category', 'Location', 'Views', 'Confirms', 'Reports']
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`
  const list = remote.value ? remote.value.photos : filtered.value
  const lines = [head, ...list.map((p) => [p.id, p.title, p.owner, p.category, p.location, p.views, p.confirms, p.reports])]
  const blob = new Blob([lines.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'shared-photos.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

/* ------------------------------- helpers ------------------------------ */
const fmt = (n) => Number(n).toLocaleString('en-US')

function onKey(e) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchInput.value?.focus()
  }
}

onMounted(() => {
  loadPhotos()
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <div class="photos">
    <!-- Title -->
    <section class="photos__hero">
      <div>
        <h1>Shared Photos</h1>
        <p>Review, monitor, and moderate community photo submissions.</p>
      </div>
      <button type="button" class="btn" @click="exportCsv" v-if="false">
        <Download :size="16" />
        Export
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
            placeholder="Search by description, owner, location…"
            aria-label="Search photos"
          />
          <kbd>⌘ K</kbd>
        </label>

        <div class="toolbar__right">
          <div class="select-wrap">
            <select v-model="category" aria-label="Filter by category">
              <option value="">All categories</option>
              <option v-for="c in categories" :key="c" :value="c">{{ c }}</option>
            </select>
            <ChevronDown :size="14" />
          </div>

          <div class="select-wrap">
            <select v-model="reports" aria-label="Filter by reports">
              <option value="">All reports</option>
              <option value="reported">Has reports</option>
              <option value="clean">No reports</option>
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
          <span>Owner</span>
          <input v-model="owner" type="text" placeholder="e.g. Maya Thompson" />
        </label>
        <label>
          <span>Location</span>
          <input v-model="location" type="text" placeholder="e.g. Portland" />
        </label>
      </div>

      <!-- Filtering by a user (coming from the Users page) -->
      <div v-if="userId" class="chip-row">
        <span class="chip">
          Photos from {{ userName }}
          <button type="button" aria-label="Show photos from everyone" @click="setQuery({ user: undefined })">
            <X :size="12" />
          </button>
        </span>
      </div>

      <!-- Rows -->
      <ul class="list">
        <li v-for="p in rows" :key="p.id">
          <button
            type="button"
            class="row"
            :class="{ 'is-selected': selected?.id === p.id }"
            :aria-label="`Review ${p.title}`"
            @click="openPanel(p)"
          >
            <span class="thumb" :class="`tone-${p.tone ?? 'water'}`">
              <img v-if="p.photoPath" :src="'https://dtuvnqkjrrpqchzltoip.supabase.co/storage/v1/object/public/matacbr-captures/' + p.photoPath" :alt="p.description" />
            </span>

            <span class="row__title">
              <strong>{{ p.description }}</strong>
              <small>by {{ p.userFullname }}</small>
            </span>

            <span class="cell cell--cat">
              <small>Category</small>
              <b>{{ p.tagname }}</b>
            </span>

            <span class="cell cell--loc">
              <small>Location</small>
              <span class="inline"><MapPin :size="14" /> {{ p.location }}</span>
            </span>

            <span class="cell cell--eng">
              <small>Engagement</small>
              <span class="inline">
                <span class="inline"><Eye :size="15" /> {{ fmt(p.views) }}</span>
                <span class="inline"><CheckCircle2 :size="15" /> {{ fmt(p.confirms) }}</span>
              </span>
            </span>

            <span class="cell cell--rep">
              <small>Reports</small>
              <b v-if="p.numReports > 0 && p.numReports >= 5" class="rep-pill">{{ p.numReports }}</b>
              <b v-else>{{ p.numReports }}</b>
            </span>

            <span class="cell cell--ver">
              <small>Verified</small>
              <b v-if="Number(p.isVerified) === 1" class="ver-pill">
                <CheckCircle2 :size="12" /> Verified
              </b>
              <b v-else class="ver-pill ver-pill--no">Not verified</b>
            </span>

            <span class="chev"><ChevronRight :size="18" /></span>
          </button>
        </li>
      </ul>

      <!-- Empty state -->
      <div v-if="!rows" class="empty">
        <strong>No photos match your filters</strong>
        <p>Try a different search, or clear the filters to see every submission.</p>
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

    <!-- Details slide-over -->
    <ViewSharedPhotoForMoreInfo
      v-if="selected"
      :photo="selected"
      @close="closePanel"
      @dismiss="dismissReports"
      @remove="removePhoto"
    />
  </div>
</template>

<style scoped>
.photos {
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
.photos__hero { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
.photos__hero h1 { font-size: 26px; font-weight: 500; letter-spacing: -0.01em; }
.photos__hero p { margin-top: 8px; color: var(--muted); font-size: 13.5px; }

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
.btn:focus-visible, .select-wrap select:focus-visible, .row:focus-visible,
.pager__nav button:focus-visible, .chip button:focus-visible {
  outline: 2px solid var(--teal);
  outline-offset: 2px;
}

.filters { display: flex; flex-wrap: wrap; gap: 16px; padding: 0 18px 16px; }
.filters label { display: flex; flex-direction: column; gap: 6px; font-size: 11.5px; color: var(--muted); }
.filters input { width: 240px; height: 38px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; font: inherit; font-size: 13px; color: var(--ink); }

.chip-row { padding: 0 18px 14px; }
.chip { display: inline-flex; align-items: center; gap: 8px; padding: 5px 6px 5px 12px; border-radius: 999px; background: var(--teal-soft); color: #0b6b55; font-size: 12px; font-weight: 600; }
.chip button { display: grid; place-items: center; width: 20px; height: 20px; border: 0; border-radius: 50%; background: rgba(11, 107, 85, 0.12); color: inherit; cursor: pointer; }

/* Rows */
.list { border-top: 1px solid var(--line); margin: 0 18px; }
.list li { border-bottom: 1px solid var(--line); }
.list li:last-child { border-bottom: 0; }

.row {
  display: grid;
  grid-template-columns: 75px minmax(180px, 1.8fr) 1.1fr 1.2fr 1.4fr 0.7fr 1fr 44px;
  align-items: center;
  gap: 16px;
  width: 100%;
  padding: 14px 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.row:hover .chev, .row.is-selected .chev { background: #eef3f5; color: var(--ink); }

.thumb { display: block; width: 75px; height: 52px; border-radius: 6px; overflow: hidden; background: linear-gradient(160deg, #6f8c99, #2f4a52 70%); }
.thumb.tone-moss { background: linear-gradient(160deg, #8d9b87, #7a6f60); }
.thumb.tone-sun { background: linear-gradient(160deg, #6ea083, #d3b76a); }
.thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }

.row__title { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.row__title strong { font-size: 12.5px; font-weight: 600; }
.row__title small { font-size: 10px; color: var(--muted); }

.cell { display: flex; flex-direction: column; gap: 7px; font-size: 11.5px; }
.cell small { font-size: 8.5px; letter-spacing: 0.06em; text-transform: uppercase; color: #8aa2ae; }
.cell b { font-size: 11px; font-weight: 600; }
.inline { display: inline-flex; align-items: center; gap: 6px; }
.cell--eng .inline { gap: 14px; }
.cell--eng .inline .inline { gap: 5px; }
.rep-pill { align-self: flex-start; padding: 2px 8px; border-radius: 999px; background: #fbe4e2; color: #b4443f; }

.ver-pill { display: inline-flex; align-items: center; gap: 4px; align-self: flex-start; padding: 2px 8px; border-radius: 999px; background: var(--teal-soft); color: #0b6b55; white-space: nowrap; }
.ver-pill--no { background: #eef3f5; color: #55707f; }

.chev { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 8px; color: #6b8a99; justify-self: end; }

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
@media (max-width: 1100px) {
  .row { grid-template-columns: 75px 1fr 44px; row-gap: 12px; }
  .cell { display: none; }
  .toolbar { flex-direction: column; align-items: stretch; }
  .search { width: 100%; }
  .toolbar__right { flex-wrap: wrap; }
}
@media (max-width: 640px) {
  .photos__hero { flex-direction: column; }
  .pager { flex-direction: column; align-items: flex-start; }
}
</style>