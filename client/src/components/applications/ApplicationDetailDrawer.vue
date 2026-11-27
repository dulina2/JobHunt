<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { applicationsService } from '../../services/applications.service';
import { PIPELINE_STAGES, useApplicationsStore } from '../../stores/applications';
import { useUiStore } from '../../stores/ui';
import type { ApplicationItem, ApplicationStatus } from '../../types/application';
import { formatRelativeDate, formatSalaryRange, formatWorkMode } from '../../utils/formatters';

const props = defineProps<{
  application: ApplicationItem | null;
}>();

const emit = defineEmits<{
  close: [];
}>();

const applicationsStore = useApplicationsStore();
const uiStore = useUiStore();

const notesDraft = ref('');
const selectedStage = ref<ApplicationStatus>('applied');
const transitionNote = ref('');
const confirmDelete = ref(false);
const downloadingResume = ref(false);

watch(
  () => props.application,
  (app) => {
    confirmDelete.value = false;
    transitionNote.value = '';
    if (app) {
      notesDraft.value = app.seekerNotes ?? '';
      selectedStage.value = app.status;
    }
  },
  { immediate: true },
);

async function handleStageUpdate(): Promise<void> {
  if (!props.application) return;
  await applicationsStore.moveStage(
    props.application.id,
    selectedStage.value,
    transitionNote.value,
  );
  transitionNote.value = '';
}

async function handleSaveNotes(): Promise<void> {
  if (!props.application) return;
  await applicationsStore.saveNotes(props.application.id, notesDraft.value);
}

async function handleDownloadResume(): Promise<void> {
  if (!props.application) return;
  downloadingResume.value = true;
  try {
    await applicationsService.downloadResume(
      props.application.id,
      props.application.resumeOriginalName ?? 'resume.pdf',
    );
  } catch {
    uiStore.showToast('Unable to download resume file.', 'error');
  } finally {
    downloadingResume.value = false;
  }
}

async function handleRemove(): Promise<void> {
  if (!props.application) return;
  const ok = await applicationsStore.removeApplication(props.application.id);
  if (ok) {
    emit('close');
  }
}

function formatEventDate(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.application) {
    emit('close');
  }
}

watch(
  () => props.application,
  (app) => {
    if (app) {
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
    v-if="props.application"
    role="dialog"
    aria-modal="true"
    aria-labelledby="drawer-app-title"
    class="fixed inset-0 z-50 flex justify-end"
  >
    <div
      class="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
      aria-hidden="true"
      @click="emit('close')"
    />

    <aside
      class="relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
    >
      <!-- Header -->
      <div
        class="flex items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800"
      >
        <div class="min-w-0">
          <h2 id="drawer-app-title" class="text-lg font-bold text-slate-900 dark:text-white">
            <RouterLink
              :to="`/jobs/${props.application.jobId}`"
              class="hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              {{ props.application.job.title }}
            </RouterLink>
          </h2>
          <p class="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {{ props.application.job.company.name }} · {{ props.application.job.city }} ·
            {{ formatWorkMode(props.application.job.workMode) }}
          </p>
          <p class="mt-1 font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
            {{
              formatSalaryRange(
                props.application.job.salaryMin,
                props.application.job.salaryMax,
                props.application.job.salaryCurrency,
              )
            }}
          </p>
        </div>

        <button
          type="button"
          class="min-h-9 min-w-9 shrink-0 rounded-lg border border-slate-200 px-2.5 py-1 text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label="Close application details"
          @click="emit('close')"
        >
          &times;
        </button>
      </div>

      <div class="mt-5 flex-1 space-y-6">
        <!-- Pipeline Stage Control -->
        <section class="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
          <h3 class="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300">
            Pipeline Stage
          </h3>
          <div class="mt-3 flex flex-col gap-2.5 sm:flex-row">
            <label for="drawer-stage" class="sr-only">Application stage</label>
            <select
              id="drawer-stage"
              v-model="selectedStage"
              class="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option v-for="stage in PIPELINE_STAGES" :key="stage.status" :value="stage.status">
                {{ stage.label }}
              </option>
            </select>

            <input
              v-model="transitionNote"
              type="text"
              maxlength="500"
              placeholder="Optional stage change note (e.g. Interview scheduled)"
              class="min-h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />

            <button
              type="button"
              :disabled="applicationsStore.updatingId === props.application.id"
              class="min-h-10 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold whitespace-nowrap text-white hover:bg-indigo-700 disabled:opacity-60"
              @click="handleStageUpdate"
            >
              Update stage
            </button>
          </div>
        </section>

        <!-- Resume Attachment -->
        <section
          v-if="props.application.hasResume"
          class="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
        >
          <div class="min-w-0">
            <h3 class="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Attached Resume
            </h3>
            <p class="mt-0.5 truncate text-sm font-medium text-slate-900 dark:text-white">
              {{ props.application.resumeOriginalName }}
            </p>
          </div>
          <button
            type="button"
            :disabled="downloadingResume"
            class="min-h-9 shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            @click="handleDownloadResume"
          >
            {{ downloadingResume ? 'Downloading...' : 'Download resume' }}
          </button>
        </section>

        <!-- Cover Letter -->
        <section v-if="props.application.coverLetter">
          <h3 class="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300">
            Submitted Cover Letter
          </h3>
          <p
            class="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm whitespace-pre-line text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
          >
            {{ props.application.coverLetter }}
          </p>
        </section>

        <!-- Editable Seeker Notes -->
        <section>
          <div class="flex items-center justify-between">
            <label
              for="drawer-notes"
              class="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300"
            >
              Personal Notes
            </label>
            <span class="font-mono text-xs text-slate-400 tabular-nums">
              Updated {{ formatRelativeDate(props.application.updatedAt) }}
            </span>
          </div>
          <textarea
            id="drawer-notes"
            v-model="notesDraft"
            rows="4"
            maxlength="5000"
            placeholder="Record interview prep questions, salary expectations, or recruiter contact info..."
            class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <div class="mt-2 flex justify-end">
            <button
              type="button"
              :disabled="applicationsStore.updatingId === props.application.id"
              class="min-h-9 rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800"
              @click="handleSaveNotes"
            >
              Save notes
            </button>
          </div>
        </section>

        <!-- Event Timeline -->
        <section>
          <h3 class="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300">
            Activity Timeline
          </h3>
          <ol class="mt-3 space-y-3 border-l border-slate-200 pl-4 dark:border-slate-800">
            <li v-for="ev in props.application.events" :key="ev.id" class="text-xs">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-semibold text-slate-900 dark:text-white">
                  <template v-if="ev.fromStatus">
                    {{ ev.fromStatus }} &rarr; {{ ev.toStatus }}
                  </template>
                  <template v-else> Started in {{ ev.toStatus }} </template>
                </span>
                <time
                  :datetime="ev.createdAt"
                  class="font-mono text-slate-500 tabular-nums dark:text-slate-400"
                >
                  {{ formatEventDate(ev.createdAt) }}
                </time>
              </div>
              <p v-if="ev.note" class="mt-1 text-slate-600 dark:text-slate-300">
                {{ ev.note }}
              </p>
            </li>
          </ol>
        </section>
      </div>

      <!-- Footer Remove Action -->
      <div
        class="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800"
      >
        <template v-if="!confirmDelete">
          <button
            type="button"
            class="min-h-9 rounded-lg border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900/60 dark:text-rose-300 dark:hover:bg-rose-950/50"
            @click="confirmDelete = true"
          >
            Withdraw / Remove
          </button>
        </template>
        <template v-else>
          <div class="flex items-center gap-2">
            <span class="text-xs font-medium text-rose-700 dark:text-rose-300">
              Remove from tracker?
            </span>
            <button
              type="button"
              :disabled="applicationsStore.updatingId === props.application.id"
              class="min-h-9 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              @click="handleRemove"
            >
              Confirm remove
            </button>
            <button
              type="button"
              class="min-h-9 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              @click="confirmDelete = false"
            >
              Cancel
            </button>
          </div>
        </template>

        <button
          type="button"
          class="min-h-9 rounded-lg border border-slate-200 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          @click="emit('close')"
        >
          Close
        </button>
      </div>
    </aside>
  </div>
</template>
