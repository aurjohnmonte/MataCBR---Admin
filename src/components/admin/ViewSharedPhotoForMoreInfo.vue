<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { X, MoreHorizontal, MapPin, Eye, CheckCircle2, Flag } from 'lucide-vue-next'
import Swal from 'sweetalert2'
import { AppConfig } from '@/config/app'
import EditPhotoModal from './EditPhotoModal.vue'

import SupportPhotos from './SupportPhotos.vue'
import UpdateStatusModal from './UpdateStatusModal.vue'
const updatingStatus = ref(false)

/*
 * props:  photo – the row clicked in the list
 * events: close, dismiss(photo), remove(photo), verify(photo), updated(photo)
 * API:    GET   /api/admin/fetch-photo-moreInfo?captureId=:id
 *         PATCH /api/admin/verify-photo   (change to match your backend)
 */

const API_URL = AppConfig.appUrl
const IMAGE_BASE = 'https://dtuvnqkjrrpqchzltoip.supabase.co/storage/v1/object/public/matacbr-captures/'

const props = defineProps({
  photo: { type: Object, required: true },
})
const emit = defineEmits(['close', 'dismiss', 'remove', 'verify', 'updated'])

const remote = ref({})
const loading = ref(false)
const loadError = ref('')
const tab = ref('reports')
const menuOpen = ref(false)
const confirmingRemove = ref(false)
const copied = ref(false)
const closeBtn = ref(null)
const editing = ref(false)
const edits = ref({})
const verified = ref(false)

const data = computed(() => ({ ...props.photo, ...edits.value, ...remote.value }))
const imageUrl = computed(() => (data.value.photoPath ? IMAGE_BASE + data.value.photoPath : ''))
const isVerified = computed(() => verified.value || Number(data.value.isVerified) === 1)

/* ------------------------------ edit + verify ------------------------- */
function onSaved(changes) {
  edits.value = { ...edits.value, ...changes }
  editing.value = false
  updatingStatus.value = false
  emit('updated', { ...props.photo, ...edits.value })
}

async function verifyPhoto() {
  const photo = props.photo

  const result = await Swal.fire({
    title: 'Verify this photo?',
    text: 'It will be marked as verified.',
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: 'Yes, verify',
    confirmButtonColor: '#0f8f78',
    reverseButtons: true,
    heightAuto: false,
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const captureId = photo.id;
        const res = await fetch(`${API_URL}/api/admin/verify-photo`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(captureId),
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return true
      } catch (err) {
        console.error(err)
        Swal.showValidationMessage('Could not verify the photo. Please try again.')
        return false
      }
    },
  })

  if (!result.isConfirmed) return
  verified.value = true
  emit('verify', photo)
  Swal.fire({ title: 'Verified', icon: 'success', timer: 1500, showConfirmButton: false, heightAuto: false })
}

/* -------------------------------- details ----------------------------- */
function formatDateTime(value) {
  if (!value) return ''
  const d = new Date(value)
  const pad = (n) => String(n).padStart(2, '0')

  const date = `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`

  return `${date} ${time}`
}

// Turns the API payload into the shape the template uses
function toDetails({ comments = [], reacts = [], supportPhotos }) {
  const toReact = (r) => ({
    id: r.id,
    user: r.reactorUsername ?? `User #${r.reactBy}`,
    ago: formatDateTime(r.reactAt),
    reason: r.category,
    message: r.details,
    supportPhotos: supportPhotos ?? props.photo.supportPhotos ?? [],
  })

  const reportList = reacts.filter((r) => r.type === 'report').map(toReact)
  const confirmList = reacts.filter((r) => r.type === 'confirm').map(toReact)

  return {
    comments: comments.map((c) => ({
      id: c.id,
      user: c.commenter?.username ?? `User #${c.commentBy}`,
      message: c.commentText,
      ago: formatDateTime(c.commentedAt),
    })),
    commentsCount: comments.length,
    reportList,
    confirmList,
    numReports: reportList.length,
    confirms: confirmList.length,
  }
}

async function fetchPhotoMoreInfo(id, signal) {
  remote.value = {}
  loadError.value = ''
  loading.value = true

  try {
    const res = await fetch(
      `${API_URL}/api/admin/fetch-photo-moreInfo?captureId=${encodeURIComponent(id)}`,
      { credentials: 'include', signal },
    )
    if (!res.ok) throw new Error(`HTTP ${res.status}`)

    const { photoInfo } = await res.json()
    if (!signal.aborted) remote.value = toDetails(photoInfo)
  } catch (err) {
    if (signal.aborted) return
    console.error(err)
    loadError.value = 'Could not load details. Close the panel and try again.'
  } finally {
    if (!signal.aborted) loading.value = false
  }
}

watch(
  () => props.photo.id,
  (id, _oldId, onCleanup) => {
    tab.value = 'reports'
    confirmingRemove.value = false
    menuOpen.value = false
    editing.value = false
    updatingStatus.value = false
    edits.value = {}
    verified.value = false

    const controller = new AbortController()
    onCleanup(() => controller.abort())
    fetchPhotoMoreInfo(id, controller.signal)
  },
  { immediate: true },
)

/* --------------------------------- tabs ------------------------------- */
const tabs = computed(() => [
  { key: 'reports', label: 'Reports', count: data.value.numReports },
  { key: 'comments', label: 'Comments', count: data.value.commentsCount },
  { key: 'confirms', label: 'Confirms', count: data.value.confirms },
])

const items = computed(() => {
  if (tab.value === 'reports') return data.value.reportList ?? []
  if (tab.value === 'comments') return data.value.comments ?? []
  return data.value.confirmList ?? []
})

const emptyText = {
  reports: 'No reports on this photo.',
  comments: 'No comments yet.',
  confirms: 'No confirms to show yet.',
}

const fallbackText = {
  reports: 'Reported this photo',
  confirms: 'Confirmed this report',
}

const initials = (name) => name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
const fmt = (n) => Number(n ?? 0).toLocaleString('en-US')

async function copyLink() {
  const url = `${window.location.origin}/admin/shared-photos?photo=${data.value.id}`
  try {
    await navigator.clipboard.writeText(url)
    copied.value = true
    setTimeout(() => (copied.value = false), 1800)
  } catch {
    window.prompt('Copy this link', url)
  }
  menuOpen.value = false
}

/* -------------------------- keyboard + scroll lock -------------------- */
function onKey(e) {
  if (e.key !== 'Escape' || Swal.isVisible()) return
  if (menuOpen.value) menuOpen.value = false
  else if (updatingStatus.value) updatingStatus.value = false
  else if (editing.value) editing.value = false
  else emit('close')
}

onMounted(async () => {
  document.body.style.overflow = 'hidden'
  window.addEventListener('keydown', onKey)
  await nextTick()
  closeBtn.value?.focus()
})
onBeforeUnmount(() => {
  document.body.style.overflow = ''
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <Teleport to="body">
    <div class="overlay" @click.self="!editing && !updatingStatus && emit('close')">

      <EditPhotoModal
        v-if="editing"
        :key="photo.id"
        :photo="data"
        @close="editing = false"
        @saved="onSaved"
      />

      <UpdateStatusModal
        v-if="updatingStatus"
        :key="photo.id"
        :photo="data"
        @close="updatingStatus = false"
        @saved="onSaved"
      />

      <aside class="panel" role="dialog" :aria-modal="!editing && !updatingStatus" aria-labelledby="panel-title" @click="menuOpen = false">
        <header class="panel__head">
          <div>
            <span class="eyebrow">Photo details</span>
            <h2 id="panel-title">Review submission</h2>
          </div>
          <button ref="closeBtn" type="button" class="icon-btn" aria-label="Close panel" @click.stop="emit('close')">
            <X :size="20" />
          </button>
        </header>

        <div class="panel__body">
          <div class="hero" :class="`tone-${data.tone ?? 'water'}`">
            <img v-if="imageUrl" :src="imageUrl" :alt="data.title" />
          </div>

          <div class="content">
            <div class="title-row">
              <div class="badges">
                <span class="tag">{{ data.tagname }}</span>
                <span class="ver-pill" :class="{ 'ver-pill--no': !isVerified }">
                  <CheckCircle2 v-if="isVerified" :size="12" />
                  {{ isVerified ? 'Verified' : 'Not verified' }}
                </span>
              </div>

              <div class="menu-wrap">
                <button
                  type="button"
                  class="icon-btn icon-btn--sm"
                  aria-label="More actions"
                  aria-haspopup="menu"
                  :aria-expanded="menuOpen"
                  @click.stop="menuOpen = !menuOpen"
                >
                  <MoreHorizontal :size="18" />
                </button>
                <ul v-if="menuOpen" class="menu" role="menu" @click.stop>
                  <li role="none">
                    <button type="button" role="menuitem" @click="copyLink">Copy link</button>
                  </li>
                  <li v-if="imageUrl" role="none">
                    <a role="menuitem" :href="imageUrl" download target="_blank" rel="noopener" @click="menuOpen = false">
                      Download photo
                    </a>
                  </li>
                </ul>
                <span v-if="copied" class="toast" role="status">Link copied</span>
              </div>
            </div>

            <h3>{{ data.userFullname }}</h3>
            <p class="where">
              <MapPin :size="14" />
              Cabadbaran City, ADN 8605<template v-if="data.capturedAt"> · {{ formatDateTime(data.capturedAt) }}</template>
            </p>
            <dl class="status">
              <div>
                <dt>General status</dt>
                <dd>{{ data.generalStatusName || 'Not set' }}</dd>
              </div>
              <div>
                <dt>Specific status</dt>
                <dd>{{ data.specificStatusName || 'Not set' }}</dd>
              </div>
            </dl>
            <p v-if="data.description" class="desc">{{ data.description }}</p>

            <dl class="stats">
              <div>
                <Eye :size="20" class="stats__icon" />
                <span><dt>{{ fmt(data.views) }}</dt><dd>Views</dd></span>
              </div>
              <div>
                <CheckCircle2 :size="20" class="stats__icon is-green" />
                <span><dt class="is-green">{{ fmt(data.confirms) }}</dt><dd>Confirms</dd></span>
              </div>
              <div>
                <Flag :size="20" class="stats__icon is-red" />
                <span><dt class="is-red">{{ fmt(data.numReports) }}</dt><dd>Reports</dd></span>
              </div>
            </dl>

            <SupportPhotos
              :photos="data.supportPhotos ?? []"
              :image-base="IMAGE_BASE"
              :loading="loading"
            />
            
            <div class="tabs" role="tablist">
              <button
                v-for="t in tabs"
                :key="t.key"
                type="button"
                role="tab"
                :aria-selected="tab === t.key"
                :class="{ 'is-active': tab === t.key }"
                @click="tab = t.key"
              >
                {{ t.label }}
                <span v-if="t.count" class="count">{{ t.count }}</span>
              </button>
            </div>

            <ul class="feed" role="tabpanel">
              <li v-if="loading" class="feed__empty">Loading…</li>
              <li v-else-if="loadError" class="feed__empty">{{ loadError }}</li>
              <li v-else-if="!items.length" class="feed__empty">{{ emptyText[tab] }}</li>
              <template v-else>
                <li v-for="item in items" :key="item.id">
                  <span class="avatar">{{ initials(item.user) }}</span>
                  <div class="feed__text">
                    <div class="feed__top">
                      <strong>{{ item.user }}</strong>
                      <time>{{ item.ago }}</time>
                    </div>
                    <span v-if="item.reason" class="reason">{{ item.reason }}</span>
                    <p>{{ item.message || fallbackText[tab] }}</p>
                  </div>
                </li>
              </template>
            </ul>
          </div>
        </div>

        <footer class="panel__foot">
          <template v-if="!confirmingRemove">
            <button type="button" class="btn btn--edit"
              @click="updatingStatus = false; editing = true">Edit</button>

            <button type="button" class="btn" :disabled="loading"
              @click="editing = false; updatingStatus = true">Update status</button>
            <button type="button" class="btn btn--verify" :disabled="isVerified" @click="verifyPhoto">
              {{ isVerified ? 'Verified' : 'Verify' }}
            </button>
            <button type="button" class="btn" :disabled="!data.numReports" @click="emit('dismiss', photo)">
              Dismiss reports
            </button>
            <button type="button" class="btn btn--danger" @click="confirmingRemove = true">Remove photo</button>
          </template>
          <template v-else>
            <p class="confirm-text">Remove this photo for everyone?</p>
            <button type="button" class="btn" @click="confirmingRemove = false">Cancel</button>
            <button type="button" class="btn btn--danger" @click="emit('remove', photo)">Yes, remove</button>
          </template>
        </footer>
      </aside>
    </div>
  </Teleport>
</template>

<style scoped>
.status { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px; }
.status > div { padding: 10px 14px; border-radius: 10px; background: #f3f7f8; }
.status dt { font-size: 10.5px; color: var(--muted); }
.status dd { margin-top: 4px; font-size: 13px; font-weight: 600; }
.badges { display: flex; align-items: center; gap: 8px; }
.ver-pill { display: inline-flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 999px; background: #e0f3ee; color: #0b6b55; font-size: 10.5px; font-weight: 600; }
.ver-pill--no { background: #eef3f5; color: #55707f; }
.overlay {
  --ink: #0f2a3a;
  --muted: #6b8a99;
  --line: #e3e9ec;
  --teal: #0f8f78;
  --red: #c9443f;

  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  justify-content: flex-end;
  background: rgba(15, 42, 58, 0.5);
  color: var(--ink);
  animation: fade 0.18s ease;
}
.panel {
  display: flex;
  flex-direction: column;
  width: min(564px, 100%);
  height: 100%;
  background: #fff;
  box-shadow: -8px 0 32px rgba(15, 42, 58, 0.18);
  animation: slide 0.22s ease;
}
@keyframes fade { from { opacity: 0; } }
@keyframes slide { from { transform: translateX(32px); opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .overlay, .panel { animation: none; }
}

h2, h3, p, ul, dl, dd { margin: 0; padding: 0; }
ul { list-style: none; }

/* Header */
.panel__head { display: flex; justify-content: space-between; align-items: flex-start; padding: 14px 20px 12px; border-bottom: 1px solid var(--line); }
.eyebrow { display: block; font-size: 9px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--teal); }
.panel__head h2 { margin-top: 8px; font-size: 18px; font-weight: 500; }
.icon-btn { display: grid; place-items: center; width: 36px; height: 36px; border: 0; border-radius: 8px; background: none; color: #3b5361; cursor: pointer; }
.icon-btn:hover { background: #eef3f5; }
.icon-btn--sm { width: 30px; height: 30px; color: var(--muted); }
.icon-btn:focus-visible, .btn:focus-visible, .tabs button:focus-visible, .menu button:focus-visible, .menu a:focus-visible {
  outline: 2px solid var(--teal);
  outline-offset: 2px;
}

/* Body */
.panel__body { flex: 1; overflow-y: auto; }
.hero { position: relative; height: 245px; background: linear-gradient(160deg, #6f8c99, #2f4a52 70%); }
.hero.tone-moss { background: linear-gradient(160deg, #8d9b87, #7a6f60); }
.hero.tone-sun { background: linear-gradient(160deg, #6ea083, #d3b76a); }
.hero img { display: block; width: 100%; height: 100%; object-fit: cover; }

.content { padding: 20px 24px 24px; }
.title-row { display: flex; justify-content: space-between; align-items: center; }
.tag { padding: 4px 8px; border-radius: 6px; background: #e0f3ee; color: var(--teal); font-size: 9.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; }
.content h3 { margin-top: 12px; font-size: 19px; font-weight: 500; }
.where { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 11.5px; color: var(--muted); }
.desc { margin-top: 14px; font-size: 12px; line-height: 1.55; color: #3b5361; }

.menu-wrap { position: relative; }
.menu { position: absolute; top: 34px; right: 0; z-index: 5; min-width: 160px; padding: 6px; border: 1px solid var(--line); border-radius: 10px; background: #fff; box-shadow: 0 8px 24px rgba(15, 42, 58, 0.12); }
.menu button, .menu a { display: block; width: 100%; padding: 9px 12px; border: 0; border-radius: 6px; background: none; color: var(--ink); font: inherit; font-size: 12.5px; text-align: left; text-decoration: none; cursor: pointer; }
.menu button:hover, .menu a:hover { background: #f1f5f6; }
.toast { position: absolute; top: 34px; right: 0; padding: 6px 10px; border-radius: 6px; background: var(--ink); color: #fff; font-size: 11px; white-space: nowrap; }

/* Stats */
.stats { display: grid; grid-template-columns: repeat(3, 1fr); margin-top: 18px; border: 1px solid var(--line); border-radius: 10px; }
.stats > div { display: flex; align-items: center; gap: 14px; padding: 18px 20px; border-left: 1px solid var(--line); }
.stats > div:first-child { border-left: 0; }
.stats__icon { color: var(--teal); flex-shrink: 0; }
.stats__icon.is-red { color: var(--red); }
.stats dt { font-size: 17px; font-weight: 600; }
.stats dd { margin-top: 3px; font-size: 9.5px; color: var(--muted); }
.is-green { color: var(--teal); }
.is-red { color: var(--red); }

/* Tabs */
.tabs { display: flex; gap: 6px; margin-top: 26px; border-bottom: 1px solid var(--line); }
.tabs button { display: inline-flex; align-items: center; gap: 8px; padding: 10px 12px; margin-bottom: -1px; border: 0; border-bottom: 2px solid transparent; background: none; color: var(--muted); font: inherit; font-size: 11.5px; cursor: pointer; }
.tabs button:hover { color: var(--ink); }
.tabs .is-active { border-bottom-color: var(--teal); color: var(--teal); font-weight: 600; }
.count { padding: 1px 6px; border-radius: 999px; background: #e6eef0; color: var(--muted); font-size: 9px; font-weight: 600; }
.is-active .count { background: #d8f0e9; color: var(--teal); }

/* Feed */
.feed li { display: flex; gap: 14px; padding: 18px 0; border-bottom: 1px solid var(--line); }
.avatar { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: #e6eef0; color: var(--muted); font-size: 9px; font-weight: 700; flex-shrink: 0; }
.feed__text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.feed__top { display: flex; justify-content: space-between; gap: 12px; }
.feed__top strong { font-size: 11.5px; font-weight: 600; }
.feed__top time { font-size: 9.5px; color: var(--muted); white-space: nowrap; }
.reason { font-size: 10.5px; font-weight: 600; color: #b4443f; }
.feed p { font-size: 10.5px; color: var(--muted); }
.feed .feed__empty { display: block; padding: 28px 0; border-bottom: 0; text-align: center; font-size: 12px; color: var(--muted); }

/* Footer */
.panel__foot { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 10px; padding: 14px 18px; border-top: 1px solid var(--line); }
.confirm-text { margin-right: auto; font-size: 12.5px; font-weight: 600; }
.btn { height: 40px; padding: 0 16px; border: 1px solid var(--line); border-radius: 8px; background: #fff; color: var(--ink); font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.btn:hover:not(:disabled) { background: #f3f6f7; }
.btn:disabled { color: #a9bac3; cursor: not-allowed; }
.btn--edit { margin-right: auto; }
.btn--verify:not(:disabled) { border-color: var(--teal); color: var(--teal); }
.btn--danger { border-color: var(--red); background: var(--red); color: #fff; }
.btn--danger:hover:not(:disabled) { background: #b53a35; }

@media (max-width: 520px) {
  .stats { grid-template-columns: 1fr; }
  .stats > div { border-left: 0; border-top: 1px solid var(--line); }
  .stats > div:first-child { border-top: 0; }
}
</style>