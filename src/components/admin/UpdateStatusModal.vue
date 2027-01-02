<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { X } from 'lucide-vue-next'
import Swal from 'sweetalert2'
import { AppConfig } from '@/config/app'

/*
 * props:  photo – needs id, tagname, generalStatus, specificStatus
 * events: close, saved({ generalStatus, specificStatus })
 * API:    PATCH /api/admin/update-photo-status   (change to match your backend)
 *         body: { captureId, generalStatus, specificStatus }
 */

const props = defineProps({
  photo: { type: Object, required: true },
})
const emit = defineEmits(['close', 'saved'])

const API_URL = AppConfig.appUrl

// Array position = enum value
const GENERAL = [
  'Newly Reported',
  'Acknowledged',
  'Currently Addressed',
  'Resolved',
  'Issue Persists / Returned',
  'Closed',
]

// `start` is the enum value of the first label in each group.
// `match` is tested against the photo's tagname to preselect a category.
const CATEGORIES = [
  {
    key: 'roads', label: 'Roads and Infrastructure', start: 0, match: /road|infra|pothole|bridge/i,
    labels: ['Awaiting Assessment', 'Repair Scheduled', 'Under Repair', 'Repair Completed', 'Road Damage Persists'],
  },
  {
    key: 'garbage', label: 'Garbage and Cleanliness', start: 5, match: /garbage|trash|waste|clean|litter/i,
    labels: ['Awaiting Cleanup', 'Cleanup Scheduled', 'Cleanup Ongoing', 'Area Cleaned', 'Garbage Accumulation Returned'],
  },
  {
    key: 'flooding', label: 'Flooding and Drainage', start: 10, match: /flood|drain/i,
    labels: ['Flooding Reported', 'Water Level Decreasing', 'Drainage Maintenance Ongoing', 'Water Has Subsided', 'Flooding Persists'],
  },
  {
    key: 'electrical', label: 'Electrical and Street Lighting', start: 15, match: /electric|light|power/i,
    labels: ['Awaiting Inspection', 'Maintenance Scheduled', 'Under Maintenance', 'Lighting Restored', 'Still Not Functioning'],
  },
  {
    key: 'environment', label: 'Environmental Concerns', start: 20, match: /environment|pollution|tree/i,
    labels: ['Environmental Cleanup Ongoing', 'Rehabilitation Ongoing', 'Area Rehabilitated', 'Environmental Problem Persists'],
  },
  {
    key: 'other', label: 'Other Concerns', start: 24, match: /other/i,
    labels: ['Other Concern Reported', 'Awaiting Assessment', 'Action Scheduled', 'Action Ongoing', 'Concern Resolved', 'Concern Persists'],
  },
]

const toNumber = (v) => (v === null || v === undefined || v === '' ? null : Number(v))
const categoryOf = (value) =>
  CATEGORIES.find((c) => value >= c.start && value < c.start + c.labels.length)

const tagMatch = CATEGORIES.find((c) => c.match.test(props.photo.tagname ?? ''))

const savedGeneral = toNumber(props.photo.generalStatus) ?? 0
let savedSpecific = toNumber(props.photo.specificStatus)
// 0 is often a database default, so ignore it on a photo that isn't about roads
if (savedSpecific === 0 && tagMatch && tagMatch.key !== 'roads') savedSpecific = null

const general = ref(savedGeneral)
const specific = ref(savedSpecific)
const categoryKey = ref((categoryOf(savedSpecific) ?? tagMatch ?? CATEGORIES.at(-1)).key)
const saving = ref(false)
const error = ref('')
const closeBtn = ref(null)

const options = computed(() => {
  const c = CATEGORIES.find((item) => item.key === categoryKey.value)
  return c.labels.map((label, i) => ({ value: c.start + i, label }))
})

const categoryLabel = computed(() => CATEGORIES.find((c) => c.key === categoryKey.value).label)

const canSave = computed(
  () =>
    !saving.value &&
    specific.value !== null &&
    (general.value !== savedGeneral || specific.value !== savedSpecific),
)

function onCategoryChange() {
  // Keep the saved status if they switch back to its category, otherwise make them pick
  specific.value = options.value.some((o) => o.value === savedSpecific) ? savedSpecific : null
}

function close() {
  if (!saving.value) emit('close')
}

async function save() {
  if (!canSave.value) return
  saving.value = true
  error.value = ''

  const changes = { generalStatus: general.value, specificStatus: specific.value }

  try {
    const res = await fetch(`${API_URL}/api/admin/update-photo-current-status`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ captureId: props.photo.id, ...changes }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)

    emit('saved', {
        ...changes,
        generalStatusName: GENERAL[changes.generalStatus],
        specificStatusName: options.value.find((o) => o.value === changes.specificStatus)?.label,
    })
    Swal.fire({ title: 'Status updated', icon: 'success', timer: 1500, showConfirmButton: false, heightAuto: false })
  } catch (err) {
    console.error(err)
    error.value = 'Could not update the status. Please try again.'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
    console.log("Props: ", props.photo);
  await nextTick()
  closeBtn.value?.focus()
})
</script>

<template>
  <div class="backdrop" @click.self="close">
    <section class="modal" role="dialog" aria-modal="false" aria-labelledby="status-title">
      <header class="modal__head">
        <h2 id="status-title">Update status</h2>
        <button ref="closeBtn" type="button" class="icon-btn" aria-label="Close" :disabled="saving" @click="close">
          <X :size="24" />
        </button>
      </header>

      <div class="modal__body">
        <fieldset :disabled="saving">
          <legend>General status</legend>
          <div class="chips">
            <label v-for="(label, value) in GENERAL" :key="value" class="option">
              <input v-model="general" type="radio" name="general-status" :value="value" />
              <span>{{ label }}</span>
            </label>
          </div>
        </fieldset>

        <fieldset :disabled="saving">
          <legend>Specific status</legend>
          <label class="field-label" for="status-category">Category</label>
          <select id="status-category" v-model="categoryKey" @change="onCategoryChange">
            <option v-for="c in CATEGORIES" :key="c.key" :value="c.key">{{ c.label }}</option>
          </select>
          <p id="status-choices" class="field-label">Choices under {{ categoryLabel }}</p>
          <div class="list" role="radiogroup" aria-labelledby="status-choices">
            <label v-for="o in options" :key="o.value" class="option">
              <input v-model="specific" type="radio" name="specific-status" :value="o.value" />
              <span>{{ o.label }}</span>
            </label>
          </div>
        </fieldset>

        <p v-if="error" class="error" role="alert">{{ error }}</p>
      </div>

      <footer class="modal__foot">
        <button type="button" class="btn" :disabled="saving" @click="close">Cancel</button>
        <button type="button" class="btn btn--primary" :disabled="!canSave" @click="save">
          {{ saving ? 'Updating…' : 'Update status' }}
        </button>
      </footer>
    </section>
  </div>
</template>

<style scoped>
/* Fills only the space left of the details panel, so the panel stays clickable */
.backdrop { flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; justify-content: center; padding: 24px; color: #0f2a3a; }
.modal { display: flex; flex-direction: column; width: min(720px, 100%); max-height: 100%; border-radius: 16px; background: #fff; box-shadow: 0 16px 48px rgba(15, 42, 58, 0.25); }
.modal__head { display: flex; justify-content: space-between; align-items: center; padding: 20px 28px; border-bottom: 1px solid #e3e9ec; }
.modal__head h2 { margin: 0; font-size: 23px; font-weight: 500; }
.modal__body { overflow-y: auto; padding: 24px 28px; }
.modal__foot { display: flex; justify-content: flex-end; gap: 12px; padding: 18px 28px; border-top: 1px solid #e3e9ec; }

fieldset { margin: 0; padding: 0; border: 0; min-width: 0; }
fieldset + fieldset { margin-top: 30px; }
legend { margin-bottom: 14px; padding: 0; font-size: 16px; font-weight: 600; }

select { width: 100%; height: 50px; margin-bottom: 14px; padding: 0 14px; border: 1px solid #e3e9ec; border-radius: 10px; background: #fff; color: inherit; font: inherit; font-size: 15px; }

.field-label { display: block; margin: 0 0 8px; font-size: 14px; font-weight: 600; color: #55707f; }

.chips, .list { display: grid; gap: 10px; }
.chips { grid-template-columns: repeat(3, 1fr); }
.list { grid-template-columns: repeat(2, 1fr); }

.option { position: relative; display: grid; cursor: pointer; }
.option input { position: absolute; opacity: 0; pointer-events: none; }
.option span { display: flex; align-items: center; min-height: 52px; padding: 10px 16px; border: 1px solid #e3e9ec; border-radius: 10px; font-size: 14.5px; line-height: 1.35; }
.option:hover span { background: #f3f6f7; }
.option input:checked + span { border-color: #0f8f78; background: #e0f3ee; color: #0b6b55; font-weight: 600; }
.option input:focus-visible + span, select:focus-visible, .btn:focus-visible, .icon-btn:focus-visible { outline: 2px solid #0f8f78; outline-offset: 2px; }

.error { margin: 18px 0 0; font-size: 14px; color: #c9443f; }

.icon-btn { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 10px; background: none; color: #3b5361; cursor: pointer; }
.icon-btn:hover { background: #eef3f5; }
.btn { height: 48px; padding: 0 24px; border: 1px solid #e3e9ec; border-radius: 10px; background: #fff; color: inherit; font: inherit; font-size: 15px; font-weight: 600; cursor: pointer; }
.btn--primary { border-color: #0f8f78; background: #0f8f78; color: #fff; }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }

/* Not enough room beside the panel: cover it instead */
@media (max-width: 1000px) {
  .backdrop { position: fixed; inset: 0; z-index: 110; padding: 16px; background: rgba(15, 42, 58, 0.45); }
}

@media (max-width: 600px) {
  .chips { grid-template-columns: repeat(2, 1fr); }
  .list { grid-template-columns: 1fr; }
  .modal__head, .modal__body, .modal__foot { padding-left: 18px; padding-right: 18px; }
}
</style>