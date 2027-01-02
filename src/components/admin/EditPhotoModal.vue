<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { X } from 'lucide-vue-next'
import { AppConfig } from '@/config/app'

const props = defineProps({
  photo: { type: Object, required: true },
})
const emit = defineEmits(['close', 'saved'])

const TAGS = [
  'Roads and Infrastructure',
  'Garbage and Cleanliness',
  'Flooding and Drainage',
  'Electrical and Street Lighting',
  'Environmental Concerns',
  'Other Concerns',
]

// A copy of the values, so typing doesn't change the panel until saved
const original = {
  tagname: props.photo.tagname ?? '',
  description: props.photo.description ?? '',
  adminNote: props.photo.noteFromAdmin ?? '',
}
const draft = reactive({ ...original })
const saving = ref(false)
const error = ref('')
const firstField = ref(null)
const attachments = ref([]) // [{ file, url }]

// Keeps an older tag that isn't in the list, so it isn't silently lost
const tagOptions =
  original.tagname && !TAGS.includes(original.tagname) ? [original.tagname, ...TAGS] : TAGS

function addFiles(e) {
  for (const file of e.target.files) {
    if (!file.type.startsWith('image/')) continue
    attachments.value.push({ file, url: URL.createObjectURL(file) })
  }
  e.target.value = '' // lets the same file be picked again
}

function removeFile(index) {
  const [removed] = attachments.value.splice(index, 1)
  URL.revokeObjectURL(removed.url)
}

onBeforeUnmount(() => attachments.value.forEach((a) => URL.revokeObjectURL(a.url)))

const canSave = computed(
  () =>
    !saving.value &&
    draft.tagname !== '' &&
    (attachments.value.length > 0 ||
      draft.tagname !== original.tagname ||
      draft.description !== original.description ||
      draft.adminNote !== original.adminNote),
)

async function save() {
  if (!canSave.value) return
  saving.value = true
  error.value = ''
  const changes = {
    tagname: draft.tagname,
    description: draft.description.trim(),
    noteFromAdmin: draft.adminNote.trim(),
  }

  const body = new FormData()
  body.append('captureId', props.photo.id)
  body.append('tagname', changes.tagname)
  body.append('description', changes.description)
  body.append('noteFromAdmin', changes.noteFromAdmin)
  attachments.value.forEach((a) => body.append('photos', a.file))

  try {
    // Change this to match your backend
    const res = await fetch(`${AppConfig.appUrl}/api/admin/update-photo`, {
      method: 'PATCH',
      credentials: 'include',
      body, // the browser sets the multipart Content-Type itself
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    emit('saved', changes)
  } catch (err) {
    console.error(err)
    error.value = 'Could not save your changes. Please try again.'
  } finally {
    saving.value = false
  }
}

onMounted(() => firstField.value?.focus())
</script>

<template>
  <section class="editor" role="dialog" aria-modal="false" aria-labelledby="edit-title">
    <header>
      <div>
        <h2 id="edit-title">Edit photo</h2>
        <p>Changes apply after you save.</p>
      </div>
      <button type="button" class="close" aria-label="Close editor" @click="emit('close')">
        <X :size="22" />
      </button>
    </header>

    <form @submit.prevent="save">
      <div class="fields">
        <label class="field">
          Tag
          <select ref="firstField" v-model="draft.tagname" required>
            <option value="" disabled>Select a tag</option>
            <option v-for="tag in tagOptions" :key="tag" :value="tag">{{ tag }}</option>
          </select>
        </label>
        <label class="field">
          Description
          <textarea v-model="draft.description" rows="8"></textarea>
        </label>
        <label class="field">
          Note (Optional)
          <textarea v-model="draft.adminNote" rows="4" placeholder="Type any additional information"></textarea>
        </label>

        <label class="drop">
          <input type="file" accept="image/*" multiple :disabled="saving" @change="addFiles" />
          <strong>Attach pictures (optional)</strong>
          <span>Drop images here or click to browse</span>
        </label>
        <ul v-if="attachments.length" class="previews">
          <li v-for="(a, i) in attachments" :key="a.url">
            <img :src="a.url" :alt="a.file.name" />
            <button type="button" :aria-label="`Remove ${a.file.name}`" :disabled="saving" @click="removeFile(i)">
              <X :size="14" />
            </button>
          </li>
        </ul>
      </div>

      <footer>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button type="button" class="btn" @click="emit('close')">Cancel</button>
        <button type="submit" class="btn btn--primary" :disabled="!canSave">
          {{ saving ? 'Saving…' : 'Save changes' }}
        </button>
      </footer>
    </form>
  </section>
</template>

<style scoped>
.editor {
  position: absolute;
  top: 24px;
  bottom: 24px;
  /* centred in the space left of the 564px panel */
  left: max(24px, calc((100% - 564px - 680px) / 2));
  width: min(680px, calc(100% - 612px));
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 16px;
  background: #fff;
  color: #0f2a3a;
  box-shadow: 0 20px 48px rgba(15, 42, 58, 0.28);
}
header { display: flex; justify-content: space-between; align-items: center; padding: 22px 28px; border-bottom: 1px solid #e3e9ec; }
h2 { margin: 0; font-size: 24px; font-weight: 600; }
header p { margin: 4px 0 0; font-size: 14px; color: #55707f; }
.close { display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 10px; background: none; color: inherit; cursor: pointer; }
.close:hover { background: #eef3f5; }
form { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.fields { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 22px; padding: 24px 28px; }
.field { display: flex; flex-direction: column; gap: 8px; font-size: 15px; font-weight: 600; }
.field select, .field textarea { padding: 14px 16px; border: 1px solid #cfd9de; border-radius: 10px; background: #fff; font: inherit; font-size: 16px; font-weight: 400; line-height: 1.6; color: inherit; }
.field textarea { flex-shrink: 0; resize: vertical; }
.drop { position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; flex-shrink: 0; padding: 28px 16px; border: 2px dashed #b7cdd3; border-radius: 12px; background: #f5f9f9; text-align: center; font-size: 14px; color: #55707f; }
.drop strong { font-size: 16px; color: #0b6b55; }
.drop input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.drop:hover, .drop:focus-within { border-color: #0f8f78; background: #e0f3ee; }
.previews { display: grid; grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 12px; flex-shrink: 0; margin: 0; padding: 0; list-style: none; }
.previews li { position: relative; aspect-ratio: 4 / 3; }
.previews img { width: 100%; height: 100%; border-radius: 10px; object-fit: cover; }
.previews button { position: absolute; top: 6px; right: 6px; display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 50%; background: rgba(15, 42, 58, 0.8); color: #fff; cursor: pointer; }
footer { display: flex; justify-content: flex-end; align-items: center; gap: 12px; padding: 18px 28px; border-top: 1px solid #e3e9ec; }
.error { margin: 0 auto 0 0; font-size: 14px; color: #b4443f; }
.btn { height: 46px; padding: 0 22px; border: 1px solid #cfd9de; border-radius: 10px; background: #fff; color: inherit; font: inherit; font-size: 15px; font-weight: 600; cursor: pointer; }
.btn--primary { border-color: #0b7d69; background: #0b7d69; color: #fff; }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.field select:focus-visible, .field textarea:focus-visible, button:focus-visible { outline: 2px solid #0f8f78; outline-offset: 2px; }

/* Not enough room beside the panel: cover the screen */
@media (max-width: 1100px) {
  .editor { inset: 0; width: 100%; border-radius: 0; z-index: 10; }
}
</style>