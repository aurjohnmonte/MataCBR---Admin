<script setup>
import { X } from 'lucide-vue-next'
import Swal from 'sweetalert2'
import { AppConfig } from '@/config/app'

/*
 * props:  captureId – id of the captured photo these belong to
 *         photos    – [{ filePath, createdAt }] added by admin
 *         imageBase – storage URL that filePath is relative to
 *         loading   – true while the parent is fetching
 * events: removed(filePath)
 * API:    DELETE /api/admin/delete-support-photo   (change to match your backend)
 *         body: { captureId, filePath }
 */
const props = defineProps({
  captureId: { type: [Number, String], required: true },
  photos: { type: Array, default: () => [] },
  imageBase: { type: String, required: true },
  loading: { type: Boolean, default: false },
})
const emit = defineEmits(['removed'])

const API_URL = AppConfig.appUrl

const urlFor = (path) => (/^https?:\/\//i.test(path) ? path : props.imageBase + path)

function formatDateTime(value) {
  if (!value) return '—'
  const d = new Date(value)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

async function removePhoto(photo) {
  const result = await Swal.fire({
    title: 'Delete this support photo?',
    text: 'Residents will no longer see it. This cannot be undone.',
    imageUrl: urlFor(photo.filePath),
    imageHeight: 140,
    imageAlt: 'Photo to be deleted',
    showCancelButton: true,
    confirmButtonText: 'Yes, delete',
    confirmButtonColor: '#c9443f',
    reverseButtons: true,
    heightAuto: false,
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    preConfirm: async () => {
      try {
        const res = await fetch(`${API_URL}/api/admin/delete-support-photo`, {
          method: 'DELETE',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ captureId: props.captureId, filePath: photo.filePath }),
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return true
      } catch (err) {
        console.error(err)
        Swal.showValidationMessage('Could not delete the photo. Please try again.')
        return false
      }
    },
  })

  if (!result.isConfirmed) return
  emit('removed', photo.filePath)
  Swal.fire({ title: 'Deleted', icon: 'success', timer: 1500, showConfirmButton: false, heightAuto: false })
}
</script>

<template>
  <section class="support" aria-labelledby="support-title">
    <div class="support__head">
      <h4 id="support-title">Support photos</h4>
      <span v-if="photos.length" class="support__count">{{ photos.length }}</span>
    </div>

    <p v-if="loading && !photos.length" class="support__empty">Loading…</p>
    <p v-else-if="!photos.length" class="support__empty">No support photos added yet.</p>

    <ul v-else class="support__grid">
      <li v-for="(photo, i) in photos" :key="photo.filePath">
        <div class="support__thumb">
          <a :href="urlFor(photo.filePath)" target="_blank" rel="noopener" title="Open full size">
            <img :src="urlFor(photo.filePath)" :alt="`Support photo ${i + 1}`" loading="lazy" />
          </a>
          <button
            type="button"
            class="support__remove"
            :aria-label="`Delete support photo ${i + 1}`"
            title="Delete photo"
            @click="removePhoto(photo)"
          >
            <X :size="14" />
          </button>
        </div>
        <p class="support__date">
          Added At
          <time :datetime="photo.createdAt">{{ formatDateTime(photo.createdAt) }}</time>
        </p>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.support { margin-top: 22px; }
.support__head { display: flex; align-items: center; gap: 8px; }
h4 { margin: 0; font-size: 13px; font-weight: 600; }
.support__count { padding: 1px 6px; border-radius: 999px; background: #e6eef0; color: var(--muted, #6b8a99); font-size: 9px; font-weight: 600; }
.support__empty { margin: 10px 0 0; font-size: 12px; color: var(--muted, #6b8a99); }
.support__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 12px; margin: 10px 0 0; padding: 0; list-style: none; }
.support__thumb { position: relative; }
.support__thumb a { display: block; overflow: hidden; border: 1px solid var(--line, #e3e9ec); border-radius: 10px; background: #eef3f5; aspect-ratio: 4 / 3; }
.support__thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }
.support__remove { position: absolute; top: 6px; right: 6px; display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 50%; background: rgba(15, 42, 58, 0.7); color: #fff; cursor: pointer; }
.support__remove:hover { background: var(--red, #c9443f); }
.support__thumb a:focus-visible, .support__remove:focus-visible { outline: 2px solid var(--teal, #0f8f78); outline-offset: 2px; }
.support__date { margin: 6px 0 0; font-size: 9.5px; color: var(--muted, #6b8a99); }
.support__date time { display: block; font-size: 10.5px; color: var(--ink, #0f2a3a); }
</style>