<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import { extractApiErrorMessage } from '../../services/api';
import { useApplicationsStore } from '../../stores/applications';
import type { ApplicationItem } from '../../types/application';

const MAX_RESUME_BYTES = 5 * 1024 * 1024;

const props = defineProps<{
  open: boolean;
  job: {
    id: number;
    title: string;
    companyName: string;
    city: string;
    country: string;
  } | null;
}>();

const emit = defineEmits<{
  close: [];
  submitted: [application: ApplicationItem];
}>();

const applicationsStore = useApplicationsStore();

const coverLetter = ref('');
const seekerNotes = ref('');
const resumeFile = ref<File | null>(null);
const fileError = ref('');
const coverLetterError = ref('');
const submitError = ref('');
const fileInputRef = ref<HTMLInputElement | null>(null);

const coverLetterLength = computed(() => coverLetter.value.length);

function resetForm(): void {
  coverLetter.value = '';
  seekerNotes.value = '';
  resumeFile.value = null;
  fileError.value = '';
  coverLetterError.value = '';
  submitError.value = '';
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
  }
}

function handleFileChange(event: Event): void {
  fileError.value = '';
  const input = event.target as HTMLInputElement;
  const selected = input.files?.[0] ?? null;

  if (!selected) {
    resumeFile.value = null;
    return;
  }

  const lower = selected.name.toLowerCase();
  if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
    fileError.value = 'Only PDF or DOCX resume files are accepted.';
    resumeFile.value = null;
    input.value = '';
    return;
  }

  if (selected.size > MAX_RESUME_BYTES) {
    fileError.value = 'Resume file must be 5 MB or smaller.';
    resumeFile.value = null;
    input.value = '';
    return;
  }

  resumeFile.value = selected;
}

function clearFile(): void {
  resumeFile.value = null;
  fileError.value = '';
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function validate(): boolean {
  coverLetterError.value = '';
  submitError.value = '';

  if (coverLetter.value.trim().length > 10000) {
    coverLetterError.value = 'Cover letter must not exceed 10,000 characters.';
  }
  return !coverLetterError.value && !fileError.value;
}

async function handleSubmit(): Promise<void> {
  if (!props.job || !validate()) return;

  try {
    const created = await applicationsStore.applyToJob({
      jobId: props.job.id,
      status: 'applied',
      coverLetter: coverLetter.value,
      seekerNotes: seekerNotes.value,
      resumeFile: resumeFile.value,
    });
    resetForm();
    emit('submitted', created);
    emit('close');
  } catch (err) {
    submitError.value = extractApiErrorMessage(err, 'Unable to submit your application.');
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.open && !applicationsStore.submitting) {
    emit('close');
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      resetForm();
      window.addEventListener('keydown', handleKeydown);
    } else {
      window.removeEventListener('keydown', handleKeydown);
    }
  },
);

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <div
    v-if="props.open && props.job"
    role="dialog"
    aria-modal="true"
    aria-labelledby="apply-modal-title"
    class="fixed inset-0 z-50 flex items-center justify-center p-4"
  >
    <div
      class="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
      aria-hidden="true"
      @click="!applicationsStore.submitting && emit('close')"
    />

    <div
      class="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
    >
      <div
        class="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800"
      >
        <div>
          <h2 id="apply-modal-title" class="text-lg font-bold text-slate-900 dark:text-white">
            Apply to {{ props.job.title }}
          </h2>
          <p class="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {{ props.job.companyName }} · {{ props.job.city }}, {{ props.job.country }}
          </p>
        </div>

        <button
          type="button"
          :disabled="applicationsStore.submitting"
          class="min-h-9 min-w-9 rounded-lg border border-slate-200 px-2.5 py-1 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Close application modal"
          @click="emit('close')"
        >
          &times;
        </button>
      </div>

      <div
        v-if="submitError"
        role="alert"
        class="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-200"
      >
        {{ submitError }}
      </div>

      <form class="mt-5 space-y-5" novalidate @submit.prevent="handleSubmit">
        <!-- Resume Upload -->
        <div>
          <label
            for="apply-resume"
            class="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Resume (PDF or DOCX, max 5 MB) — Optional
          </label>
          <input
            id="apply-resume"
            ref="fileInputRef"
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            class="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:file:bg-indigo-950 dark:file:text-indigo-300"
            @change="handleFileChange"
          />
          <div
            v-if="resumeFile"
            class="mt-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
          >
            <span class="truncate font-medium text-slate-800 dark:text-slate-200">
              {{ resumeFile.name }}
              <span class="ml-1.5 font-mono text-slate-500 tabular-nums">
                ({{ formatBytes(resumeFile.size) }})
              </span>
            </span>
            <button
              type="button"
              class="ml-3 shrink-0 font-semibold text-rose-600 hover:underline dark:text-rose-400"
              @click="clearFile"
            >
              Remove
            </button>
          </div>
          <p v-if="fileError" class="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
            {{ fileError }}
          </p>
        </div>

        <!-- Cover Letter -->
        <div>
          <div class="flex items-center justify-between">
            <label
              for="apply-cover-letter"
              class="block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Cover Letter
            </label>
            <span class="font-mono text-xs text-slate-400 tabular-nums">
              {{ coverLetterLength.toLocaleString() }} / 10,000
            </span>
          </div>
          <textarea
            id="apply-cover-letter"
            v-model="coverLetter"
            rows="5"
            placeholder="Share why your skills and recent projects fit this role..."
            class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            :aria-invalid="Boolean(coverLetterError)"
          />
          <p v-if="coverLetterError" class="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
            {{ coverLetterError }}
          </p>
        </div>

        <!-- Personal Note -->
        <div>
          <label
            for="apply-notes"
            class="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Personal Note (private to your Tracker)
          </label>
          <input
            id="apply-notes"
            v-model="seekerNotes"
            type="text"
            maxlength="5000"
            placeholder="e.g. Follow up with hiring lead on Friday"
            class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div
          class="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800"
        >
          <button
            type="button"
            :disabled="applicationsStore.submitting"
            class="min-h-10 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium whitespace-nowrap text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            @click="emit('close')"
          >
            Cancel
          </button>
          <button
            type="submit"
            :disabled="applicationsStore.submitting"
            class="min-h-10 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold whitespace-nowrap text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {{ applicationsStore.submitting ? 'Submitting...' : 'Submit Application' }}
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
