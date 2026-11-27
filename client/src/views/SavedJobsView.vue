<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import ApplyModal from '../components/applications/ApplyModal.vue';
import { useApplicationsStore } from '../stores/applications';
import { useAuthStore } from '../stores/auth';
import { useUiStore } from '../stores/ui';
import type { Job } from '../types/job';
import {
  formatJobType,
  formatRelativeDate,
  formatSalaryRange,
  formatWorkMode,
  getCompanyInitials,
} from '../utils/formatters';

const applicationsStore = useApplicationsStore();
const authStore = useAuthStore();
const uiStore = useUiStore();

const applyTarget = ref<{
  id: number;
  title: string;
  companyName: string;
  city: string;
  country: string;
} | null>(null);

const failedLogos = ref<Set<number>>(new Set());

function markLogoFailed(companyId: number): void {
  const next = new Set(failedLogos.value);
  next.add(companyId);
  failedLogos.value = next;
}

function openApplyModal(job: Job): void {
  if (authStore.user?.role === 'employer') {
    uiStore.showToast('Employer accounts cannot submit job applications.', 'info');
    return;
  }
  applyTarget.value = {
    id: job.id,
    title: job.title,
    companyName: job.company.name,
    city: job.city,
    country: job.country,
  };
}

async function trackInSavedColumn(jobId: number): Promise<void> {
  try {
    await applicationsStore.applyToJob({ jobId, status: 'saved' });
  } catch {
    // Error toast/message handled cleanly if duplicate
    uiStore.showToast('This job is already in your Application Tracker.', 'info');
  }
}

onMounted(async () => {
  await Promise.all([
    applicationsStore.loadSavedJobs(),
    authStore.user?.role !== 'employer' ? applicationsStore.loadApplications() : Promise.resolve(),
  ]);
});
</script>

<template>
  <div class="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
    <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Saved Jobs
        </h1>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Bookmarked vacancies synced to your account.
        </p>
      </div>

      <RouterLink
        to="/jobs"
        class="inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold whitespace-nowrap text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        Browse Jobs
      </RouterLink>
    </div>

    <!-- Error State -->
    <div
      v-if="applicationsStore.savedError"
      role="alert"
      class="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
    >
      <span>{{ applicationsStore.savedError }}</span>
      <button
        type="button"
        class="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
        @click="applicationsStore.loadSavedJobs()"
      >
        Retry
      </button>
    </div>

    <!-- Loading Skeletons -->
    <div v-if="applicationsStore.savedLoading" class="space-y-4">
      <div
        v-for="n in 3"
        :key="n"
        class="h-32 animate-pulse rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      />
    </div>

    <!-- Empty State -->
    <div
      v-else-if="applicationsStore.savedJobs.length === 0 && !applicationsStore.savedError"
      class="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900"
    >
      <h2 class="text-base font-semibold text-slate-900 dark:text-white">No saved jobs yet</h2>
      <p class="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
        Bookmark interesting roles while browsing to compare compensation and apply later.
      </p>
      <RouterLink
        to="/jobs"
        class="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
      >
        Explore Open Vacancies
      </RouterLink>
    </div>

    <!-- Saved List -->
    <div v-else class="space-y-4">
      <article
        v-for="entry in applicationsStore.savedJobs"
        :key="entry.jobId"
        class="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div class="flex min-w-0 items-start gap-3.5">
            <div
              class="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <img
                v-if="entry.job.company.logoUrl && !failedLogos.has(entry.job.companyId)"
                :src="entry.job.company.logoUrl"
                :alt="`${entry.job.company.name} logo`"
                referrerpolicy="no-referrer"
                class="h-full w-full object-cover"
                @error="markLogoFailed(entry.job.companyId)"
              />
              <span v-else aria-hidden="true">{{
                getCompanyInitials(entry.job.company.name)
              }}</span>
            </div>

            <div class="min-w-0">
              <h2 class="text-base font-semibold text-slate-900 sm:text-lg dark:text-white">
                <RouterLink
                  :to="`/jobs/${entry.job.id}`"
                  class="hover:text-indigo-600 dark:hover:text-indigo-400"
                >
                  {{ entry.job.title }}
                </RouterLink>
              </h2>
              <p class="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                {{ entry.job.company.name }} · {{ entry.job.city }}, {{ entry.job.country }} ·
                {{ formatWorkMode(entry.job.workMode) }} · {{ formatJobType(entry.job.jobType) }}
              </p>
              <div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span class="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                  {{
                    formatSalaryRange(
                      entry.job.salaryMin,
                      entry.job.salaryMax,
                      entry.job.salaryCurrency,
                    )
                  }}
                </span>
                <span aria-hidden="true" class="text-slate-400">·</span>
                <span class="font-mono text-slate-500 tabular-nums dark:text-slate-400">
                  Saved {{ formatRelativeDate(entry.savedAt) }}
                </span>
              </div>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2 sm:shrink-0">
            <template v-if="applicationsStore.applicationByJobId.has(entry.job.id)">
              <RouterLink
                to="/tracker"
                class="inline-flex min-h-9 items-center rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-200"
              >
                Tracked ({{ applicationsStore.applicationByJobId.get(entry.job.id)?.status }})
              </RouterLink>
            </template>
            <template v-else-if="authStore.user?.role !== 'employer'">
              <button
                type="button"
                class="min-h-9 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white hover:bg-indigo-700"
                @click="openApplyModal(entry.job)"
              >
                Apply now
              </button>
              <button
                type="button"
                class="min-h-9 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                @click="trackInSavedColumn(entry.job.id)"
              >
                Track in Kanban
              </button>
            </template>

            <button
              type="button"
              class="min-h-9 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              @click="applicationsStore.removeSavedJob(entry.job.id)"
            >
              Remove
            </button>
          </div>
        </div>
      </article>
    </div>

    <ApplyModal :open="Boolean(applyTarget)" :job="applyTarget" @close="applyTarget = null" />
  </div>
</template>
