<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Search, SlidersHorizontal, MoreHorizontal, ChevronDown } from 'lucide-vue-next'
import { AppConfig } from '@/config/app'
import Swal from 'sweetalert2';

/* ------------------------------------------------------------------ *
 * OPTIONAL API
 * Set VITE_API_URL in .env (e.g. VITE_API_URL=http://localhost:3000/api)
 *
 *   GET   ${VITE_API_URL}/admin/users?search=&status=&location=&page=1&perPage=6
 *         -> { "users": [ ...user ], "total": 48 }
 *   PATCH ${VITE_API_URL}/admin/users/:id   body: { "status": "active" }
 *
 * user = { id, name, handle, email, location, status, photos, initials?, tone? }
 * status = "active" | "pending" | "suspended"
 *
 * No VITE_API_URL, or a failed request -> the fixed data below is used
 * and search / filter / pagination run in the browser.
 * ------------------------------------------------------------------ */
const API_URL = AppConfig.appUrl
const PER_PAGE = 6

// const fallbackUsers = [
//   { id: 1, name: 'Maya Thompson', handle: 'mayat', email: 'maya.t@gmail.com', location: 'Portland, OR', status: 'active', photos: 48 },
//   { id: 2, name: 'Liam Chen', handle: 'liamcaptures', email: 'liam.chen@gmail.com', location: 'Seattle, WA', status: 'active', photos: 32 },
//   { id: 3, name: 'Sofia Martinez', handle: 'sofiam', email: 'sofia.m@gmail.com', location: 'Austin, TX', status: 'pending', photos: 6 },
//   { id: 4, name: 'Noah Williams', handle: 'noahw', email: 'noah.w@gmail.com', location: 'Denver, CO', status: 'suspended', photos: 19 },
//   { id: 5, name: 'Ava Patel', handle: 'avap', email: 'ava.patel@gmail.com', location: 'Chicago, IL', status: 'active', photos: 27 },
//   { id: 6, name: 'Ethan Brooks', handle: 'ebrooks', email: 'ethan.b@gmail.com', location: 'Boston, MA', status: 'pending', photos: 3 },
//   { id: 7, name: 'Isabella Rossi', handle: 'bellarossi', email: 'isabella.r@gmail.com', location: 'Miami, FL', status: 'active', photos: 41 },
//   { id: 8, name: 'Lucas Nguyen', handle: 'lucasn', email: 'lucas.nguyen@gmail.com', location: 'San Jose, CA', status: 'active', photos: 15 },
//   { id: 9, name: 'Mia Johnson', handle: 'miaj', email: 'mia.j@gmail.com', location: 'Nashville, TN', status: 'pending', photos: 0 },
//   { id: 10, name: 'Oliver Kim', handle: 'oliverk', email: 'oliver.kim@gmail.com', location: 'Los Angeles, CA', status: 'active', photos: 22 },
//   { id: 11, name: 'Emma Davis', handle: 'emmad', email: 'emma.davis@gmail.com', location: 'Phoenix, AZ', status: 'suspended', photos: 8 },
//   { id: 12, name: 'Jacob Miller', handle: 'jmiller', email: 'jacob.m@gmail.com', location: 'Atlanta, GA', status: 'active', photos: 36 },
// ]
const fallbackUsers = []

/* -------------------------------- state ------------------------------- */
const users = ref(structuredClone(fallbackUsers)) // fixed data (editable locally)
const remote = ref(null) // { users, total } once the API has answered
const search = ref('')
const status = ref('')
const location = ref('')
const page = ref(1)
const showFilters = ref(false)
const openMenu = ref(null)
const searchInput = ref(null)

const statusLabels = { active: 'Active', pending: 'Pending', suspended: 'Suspended' }
const tones = ['green', 'blue', 'amber', 'red', 'purple']

/* ------------------------------- API calls ---------------------------- */
let timer
function scheduleLoad() {
  clearTimeout(timer)
  timer = setTimeout(loadUsers, 300)
}

async function loadUsers() {
  if (!API_URL) return
  try {
    const qs = new URLSearchParams({
      search: search.value,
      status: status.value,
      location: location.value,
      page: page.value,
      perPage: PER_PAGE,
    })
    const res = await fetch(`${API_URL}/api/admin/fetch-users-data?${qs}`, {
      method: "Get",
      credentials: "include",
      headers: {
        'Content-type': 'application/json'
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const responseData = await res.json()
    console.log(responseData);
    remote.value = responseData;
  } catch (err) {
    console.warn('Users API unavailable, using fixed data.', err)
    remote.value = null
  }
}

async function setStatus(user, next) {
  console.log("user id: ", user['id']);
  console.log("status: ", next);
  const prev = user.status
  user.status = next
  openMenu.value = null
  if (!API_URL) return
  try {
    const result = await Swal.fire({
        title: 'Are you sure?',
        text: `Update his/her status to ${next.toUpperCase()}?`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Yes',
        cancelButtonText: 'Cancel'
    });

    if(result.isConfirmed) {
      updateUserStatus(user, next);
    }
  } catch (err) {
    console.warn('Could not update user, reverting.', err)
    user.status = prev
  }
}

async function updateUserStatus(user, next) {
  const userid = user['id'];
  const userstatus = next;

  const res = await fetch(`${API_URL}/api/admin/update-user-status?id=${userid}&status=${userstatus}`, {
    method: "PUT",
    credentials: "include",
    headers: {
      "Content-type": "application/json"
    }
  });

  if(!res.ok) {
    throw new Error("Something went wrong.");
  }

  const resData = await res.json();
  console.log("Response data: ", resData);
}



/* ------------------------------ list logic ---------------------------- */
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  const loc = location.value.trim().toLowerCase()
  return users.value.filter(
    (u) =>
      (!q || [u.name, u.email, u.handle].some((f) => f.toLowerCase().includes(q))) &&
      (!status.value || u.status === status.value) &&
      (!loc || u.location.toLowerCase().includes(loc)),
  )
})

const total = computed(() => (remote.value ? remote.value.users.length : filtered.value.length))
const rows = computed(() =>
  remote.value
    ? remote.value.users.filter(user => (user['userFullname'].toLowerCase().includes(search.value) || 
                                             user['username'].toLowerCase().includes(search.value) || 
                                             user['gmailAddress'].toLowerCase().includes(search.value)) &&
                                         user['status'].toLowerCase().includes(status.value) &&
                                         user['address'].toLowerCase().includes(location.value))
    : filtered.value.slice((page.value - 1) * PER_PAGE, page.value * PER_PAGE),
)

console.log("status: ", status);
console.log("fullname: ", search);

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

const hasFilters = computed(() => search.value || status.value || location.value)

function clearFilters() {
  search.value = ''
  status.value = ''
  location.value = ''
}

watch([search, status, location], () => {
  page.value = 1
  scheduleLoad()
})
watch(page, scheduleLoad)

/* ------------------------------- helpers ------------------------------ */
const initials = (u) =>
  u.initials ?? u.userFullname.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
const tone = (u) => u.tone ?? tones[(u.id ?? 0) % tones.length]

function menuActions(u) {
  const list = []
  if (u.status === 'pending') list.push({ label: 'Approve', next: 'ready' })
  if (u.status === 'ready') list.push({ label: 'Suspend', next: 'suspended', danger: true })
  if (u.status === 'suspended') list.push({ label: 'Reactivate', next: 'ready' })
  return list
}

function onKey(e) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchInput.value?.focus()
  }
  if (e.key === 'Escape') openMenu.value = null
}
const closeMenu = () => (openMenu.value = null)

onMounted(() => {
  loadUsers()
  window.addEventListener('keydown', onKey)
  window.addEventListener('click', closeMenu)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('click', closeMenu)
})
</script>

<template>
  <div class="users">
    <!-- Title -->
    <section class="users__hero">
      <h1>Users</h1>
      <p>Manage members, account access, and platform status.</p>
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
            placeholder="Search users by name, email…"
            aria-label="Search users"
          />
          <kbd>⌘ K</kbd>
        </label>

        <div class="toolbar__right">
          <div class="select-wrap">
            <select v-model="status" aria-label="Filter by status">
              <option value="">All statuses</option>
              <option value="ready">Active</option>
              <option value="pending">Pending</option>
              <option value="suspended">Suspended</option>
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
          <span>Location</span>
          <input v-model="location" type="text" placeholder="e.g. Sabang Dike" />
        </label>
        <button v-if="hasFilters" type="button" class="link-btn" @click="clearFilters">Clear all filters</button>
      </div>

      <!-- Table -->
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">User</th>
              <th scope="col">Gmail address</th>
              <th scope="col">Location</th>
              <th scope="col">Status</th>
              <th scope="col">Shared photos</th>
              <th scope="col"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>

          <tbody>
            <tr v-for="u in rows" :key="u.id">
              <td>
                <div class="user">
                  <span class="avatar" :class="`tone-${tone(u)}`">{{ initials(u) }}</span>
                  <div>
                    <strong>{{ u.userFullname }}</strong>
                    <small>@{{ u.username }}</small>
                  </div>
                </div>
              </td>
              <td class="email">{{ u.gmailAddress }}</td>
              <td class="loc">{{ u.address }}</td>
              <td>
                <span class="badge" :class="`badge--${u.status}`">
                  <i></i>{{ statusLabels[u.status] ?? u.status }}
                </span>
              </td>
              <td>
                <router-link
                  :to="{ path: '/admin/shared-photos', query: { user: u.username } }"
                  class="photos"
                >
                  {{ u.numSharedPhotos }} {{ u.numSharedPhotos === 1 ? 'photo' : 'photos' }}
                </router-link>
              </td>
              <td class="actions">
                <button
                  type="button"
                  class="more"
                  :aria-label="`Actions for ${u.name}`"
                  aria-haspopup="menu"
                  :aria-expanded="openMenu === u.id"
                  @click.stop="openMenu = openMenu === u.id ? null : u.id"
                >
                  <MoreHorizontal :size="18" />
                </button>

                <ul v-if="openMenu === u.id" class="menu" role="menu" @click.stop>
                  <li role="none">
                    <router-link role="menuitem" :to="`/admin/users/${u.id}`">View profile</router-link>
                  </li>
                  <li v-for="a in menuActions(u)" :key="a.next" role="none">
                    <button
                      type="button"
                      role="menuitem"
                      :class="{ 'is-danger': a.danger }"
                      @click="setStatus(u, a.next)"
                    >
                      {{ a.label }}
                    </button>
                  </li>
                </ul>
              </td>
            </tr>
          </tbody>
        </table>

        <!-- Empty state -->
        <div v-if="!rows.length" class="empty">
          <strong>No users match your filters</strong>
          <p>Try a different name or email, or clear the filters to see everyone.</p>
          <button type="button" class="btn" @click="clearFilters">Clear filters</button>
        </div>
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
.users {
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
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

/* Title */
.users__hero h1 { font-size: 26px; font-weight: 500; letter-spacing: -0.01em; }
.users__hero p { margin-top: 8px; color: var(--muted); font-size: 13.5px; }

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
  cursor: pointer;
}
.btn:hover, .btn.is-on { background: #f3f6f7; }
.btn:focus-visible, .select-wrap select:focus-visible, .more:focus-visible,
.pager__nav button:focus-visible, .link-btn:focus-visible, .photos:focus-visible {
  outline: 2px solid var(--teal);
  outline-offset: 2px;
}

.filters { display: flex; align-items: flex-end; gap: 16px; padding: 0 18px 16px; }
.filters label { display: flex; flex-direction: column; gap: 6px; font-size: 11.5px; color: var(--muted); }
.filters input { width: 240px; height: 38px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; font: inherit; font-size: 13px; color: var(--ink); }
.link-btn { border: 0; background: none; color: var(--teal); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; padding: 8px 0; }

/* Table */
table { width: 100%; border-collapse: collapse; }
thead th {
  padding: 12px 18px;
  background: #f6f9fa;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  text-align: left;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #7c95a2;
}
tbody td { padding: 14px 18px; border-bottom: 1px solid var(--line); font-size: 13px; vertical-align: middle; }
tbody tr:hover { background: #fafcfc; }
th:last-child, td.actions { width: 60px; }

.user { display: flex; align-items: center; gap: 12px; }
.user strong { display: block; font-size: 12.5px; font-weight: 600; }
.user small { display: block; margin-top: 3px; font-size: 10.5px; color: var(--muted); }
.email, .loc { color: #3b5361; }

.avatar { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 10px; font-size: 12px; font-weight: 700; flex-shrink: 0; }
.tone-green { background: #d9f1e8; color: #0b6b55; }
.tone-blue { background: #dde9f7; color: #2f5f9c; }
.tone-amber { background: #fbe9cc; color: #a8640c; }
.tone-red { background: #f8dcda; color: #a63a35; }
.tone-purple { background: #e6defa; color: #6444ae; }

.badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 9px; border-radius: 999px; font-size: 10.5px; font-weight: 600; }
.badge i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.badge--active { background: var(--teal-soft); color: #0b6b55; }
.badge--pending { background: #fdefd8; color: #a8640c; }
.badge--suspended { background: #fbe4e2; color: #a63a35; }

.photos { color: var(--teal); font-size: 12.5px; font-weight: 600; text-decoration: none; }
.photos:hover { text-decoration: underline; }

.actions { position: relative; text-align: right; }
.more { display: inline-grid; place-items: center; width: 32px; height: 32px; border: 0; border-radius: 8px; background: none; color: #6b8a99; cursor: pointer; }
.more:hover { background: #eef3f5; color: var(--ink); }

.menu {
  position: absolute;
  top: 44px;
  right: 18px;
  z-index: 20;
  min-width: 160px;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 8px 24px rgba(15, 42, 58, 0.12);
  text-align: left;
}
.menu a, .menu button {
  display: block;
  width: 100%;
  padding: 9px 12px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--ink);
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}
.menu a:hover, .menu button:hover { background: #f1f5f6; }
.menu .is-danger { color: #a63a35; }

.empty { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 48px 16px; text-align: center; }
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
  .table-wrap { overflow-x: auto; }
  table { min-width: 880px; }
}
@media (max-width: 640px) {
  .toolbar { flex-direction: column; align-items: stretch; }
  .search { width: 100%; }
  .toolbar__right { justify-content: space-between; }
  .pager { flex-direction: column; align-items: flex-start; }
}
</style>