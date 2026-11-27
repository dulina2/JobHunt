<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import ApplicationDetailDrawer from '../components/applications/ApplicationDetailDrawer.vue';
import { PIPELINE_STAGES, useApplicationsStore } from '../stores/applications';
import type { ApplicationItem, ApplicationStatus } from '../types/application';
import { formatRelativeDate, formatSalaryRange, formatWorkMode } from '../utils/formatters';

const applicationsStore = useApplicationsStore();

const searchQuery = ref('');
const mobileStage = ref<ApplicationStatus>('applied');
const draggingAppId = ref<number | null>(null);
const dragOverStage = ref<ApplicationStatus | null>(null);
const selectedAppId = ref<number | null>(null);

const selectedApplication = computed<ApplicationItem | null>(() => {
  if (selectedAppId.value === null) return null;
  return applicationsStore.applications.find((a) => a.id === selectedAppId.value) ?? null;
});

const filteredByStage = computed<Record<ApplicationStatus, ApplicationItem[]>>(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const result: Record<ApplicationStatus, ApplicationItem[]> = {
    saved: [],
    applied: [],
    interview: [],
    offer: [],
    rejected: [],
  };

  for (const stage of PIPELINE_STAGES) {
    const items = applicationsStore.byStatus[stage.status];
    result[stage.status] = q
      ? items.filter(
          (app) =>
            app.job.title.toLowerCase().includes(q) ||
            app.job.company.name.toLowerCase().includes(q) ||
            app.job.city.toLowerCase().includes(q),
        )
      : items;
  }

  return result;
});

function onDragStart(appId: number, event: DragEvent): void {
  draggingAppId.value = appId;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(appId));
  }
}

function onDragEnd(): void {
  draggingAppId.value = null;
  dragOverStage.value = null;
}

function onDrop(targetStage: ApplicationStatus, event: DragEvent): void {
  event.preventDefault();
  dragOverStage.value = null;
  const raw = event.dataTransfer?.getData('text/plain');
  const appId = raw ? Number(raw) : draggingAppId.value;
  draggingAppId.value = null;

  if (appId && Number.isInteger(appId)) {
    void applicationsStore.moveStage(appId, targetStage);
  }
}

function handleStageSelect(appId: number, event: Event): void {
  const nextStage = (event.target as HTMLSelectElement).value as ApplicationStatus;
  void applicationsStore.moveStage(appId, nextStage);
}

onMounted(() => {
  void applicationsStore.loadApplications();
});
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
    <!-- Top Workspace Bar -->
    <div class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Application Tracker
        </h1>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Drag cards across pipeline stages or select a card to view timeline events and notes.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-3">
        <span class="font-mono text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300">
          {{ applicationsStore.applications.length }} tracked
        </span>

        <div class="relative">
          <label for="tracker-filter" class="sr-only">Filter applications</label>
          <input
            id="tracker-filter"
            v-model="searchQuery"
            type="search"
            placeholder="Filter role or company..."
            class="min-h-10 w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <RouterLink
          to="/jobs"
          class="inline-flex min-h-10 items-center rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold whitespace-nowrap text-white hover:bg-indigo-700"
        >
          Find Jobs
        </RouterLink>
      </div>
    </div>

    <!-- Error State -->
    <div
      v-if="applicationsStore.error"
      role="alert"
      class="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
    >
      <span>{{ applicationsStore.error }}</span>
      <button
        type="button"
        class="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
        @click="applicationsStore.loadApplications()"
      >
        Retry
      </button>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="applicationsStore.loading" class="grid gap-4 lg:grid-cols-5">
      <div
        v-for="stage in PIPELINE_STAGES"
        :key="stage.status"
        class="h-72 animate-pulse rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
      />
    </div>

    <!-- Empty State -->
    <div
      v-else-if="applicationsStore.applications.length === 0 && !applicationsStore.error"
      class="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900"
    >
      <h2 class="text-base font-semibold text-slate-900 dark:text-white">
        Your application pipeline is empty
      </h2>
      <p class="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
        Apply to any open vacancy to track interview rounds, notes, and status updates here.
      </p>
      <RouterLink
        to="/jobs"
        class="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
      >
        Browse Open Jobs
      </RouterLink>
    </div>

    <template v-else>
      <!-- Mobile Stage Tabs (< lg) -->
      <div class="mb-4 flex gap-1.5 overflow-x-auto pb-1 lg:hidden" role="tablist">
        <button
          v-for="stage in PIPELINE_STAGES"
          :key="stage.status"
          type="button"
          role="tab"
          :aria-selected="mobileStage === stage.status"
          class="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors"
          :class="
            mobileStage === stage.status
              ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
              : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
          "
          @click="mobileStage = stage.status"
        >
          <span>{{ stage.label }}</span>
          <span class="font-mono text-[11px] opacity-75 tabular-nums">
            {{ filteredByStage[stage.status].length }}
          </span>
        </button>
      </div>

      <!-- Kanban Board -->
      <div class="grid gap-4 lg:grid-cols-5 lg:items-start">
        <section
          v-for="stage in PIPELINE_STAGES"
          :key="stage.status"
          :aria-label="`${stage.label} applications`"
          class="rounded-xl border bg-slate-100/70 p-3 transition-colors dark:bg-slate-900/60"
          :class="[
            mobileStage === stage.status ? 'block' : 'hidden lg:block',
            dragOverStage === stage.status
              ? 'border-indigo-500 bg-indigo-50/70 dark:border-indigo-400 dark:bg-indigo-950/30'
              : 'border-slate-200 dark:border-slate-800',
          ]"
          @dragover.prevent="dragOverStage = stage.status"
          @dragleave="dragOverStage = null"
          @drop="onDrop(stage.status, $event)"
        >
          <div class="mb-3 flex items-center justify-between px-1">
            <h2 class="text-xs font-bold tracking-wide" :class="stage.accentClass">
              {{ stage.label }}
            </h2>
            <span class="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {{ filteredByStage[stage.status].length }}
            </span>
          </div>

          <div class="space-y-3">
            <p
              v-if="filteredByStage[stage.status].length === 0"
              class="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400"
            >
              No applications in {{ stage.label }}
            </p>

            <article
              v-for="app in filteredByStage[stage.status]"
              :key="app.id"
              draggable="true"
              class="cursor-grab rounded-xl border border-slate-200 bg-white p-3.5 transition-colors hover:border-slate-300 active:cursor-grabbing dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              @dragstart="onDragStart(app.id, $event)"
              @dragend="onDragEnd"
            >
              <h3 class="text-sm font-semibold text-slate-900 dark:text-white">
                <button
                  type="button"
                  class="text-left hover:text-indigo-600 dark:hover:text-indigo-400"
                  @click="selectedAppId = app.id"
                >
                  {{ app.job.title }}
                </button>
              </h3>
              <p class="mt-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                {{ app.job.company.name }}
              </p>
              <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {{ app.job.city }} · {{ formatWorkMode(app.job.workMode) }}
              </p>
              <p
                class="mt-1.5 font-mono text-xs font-medium text-slate-800 tabular-nums dark:text-slate-200"
              >
                {{
                  formatSalaryRange(app.job.salaryMin, app.job.salaryMax, app.job.salaryCurrency)
                }}
              </p>

              <div
                class="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800"
              >
                <label :for="`move-${app.id}`" class="sr-only"
                  >Move stage for {{ app.job.title }}</label
                >
                <select
                  :id="`move-${app.id}`"
                  :value="app.status"
                  :disabled="applicationsStore.updatingId === app.id"
                  class="min-h-8 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  @change="handleStageSelect(app.id, $event)"
                >
                  <option v-for="opt in PIPELINE_STAGES" :key="opt.status" :value="opt.status">
                    {{ opt.label }}
                  </option>
                </select>

                <button
                  type="button"
                  class="min-h-8 rounded-md px-2 py-1 text-xs font-semibold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/60"
                  @click="selectedAppId = app.id"
                >
                  Details
                </button>
              </div>

              <div class="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                <span>{{ app.hasResume ? 'Resume attached' : 'No file' }}</span>
                <time :datetime="app.updatedAt" class="font-mono tabular-nums">
                  {{ formatRelativeDate(app.updatedAt) }}
                </time>
              </div>
            </article>
          </div>
        </section>
      </div>
    </template>

    <!-- Slide-over Drawer -->
    <ApplicationDetailDrawer :application="selectedApplication" @close="selectedAppId = null" />
  </div>
</template>
