<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import {
  employerService,
  type EmployerJob,
  type EmployerStats,
} from '../services/employer.service';
import { extractApiErrorMessage } from '../services/api';
import { formatRelativeDate } from '../utils/formatters';

const stats = ref<EmployerStats>({
  activeJobs: 0,
  totalApplications: 0,
  hiredApplications: 0,
  conversionRate: 0,
});
const jobs = ref<EmployerJob[]>([]);
const loading = ref(true);
const errorMessage = ref('');

async function loadData() {
  loading.value = true;
  errorMessage.value = '';
  try {
    const [statsData, jobsData] = await Promise.all([
      employerService.getStats(),
      employerService.listJobs(1, 20),
    ]);
    stats.value = statsData;
    jobs.value = jobsData.items;
  } catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'Failed to load employer dashboard data.');
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void loadData();
});
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 class="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Employer Dashboard
        </h1>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Manage your active job postings and monitor applicant pipeline conversion.
        </p>
      </div>
      <div class="flex items-center gap-3">
        <RouterLink
          to="/companies"
          class="inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
        >
          Post a New Job
        </RouterLink>
      </div>
    </div>

    <div
      v-if="errorMessage"
      role="alert"
      class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-200"
    >
      {{ errorMessage }}
    </div>

    <!-- Stat Cards -->
    <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      <div
        class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <p
          class="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400"
        >
          Active Postings
        </p>
        <p
          class="mt-2 text-3xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white"
        >
          {{ stats.activeJobs }}
        </p>
      </div>
      <div
        class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <p
          class="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400"
        >
          Total Applicants
        </p>
        <p
          class="mt-2 text-3xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-white"
        >
          {{ stats.totalApplications }}
        </p>
      </div>
      <div
        class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <p
          class="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400"
        >
          Hired Candidates
        </p>
        <p
          class="mt-2 text-3xl font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400"
        >
          {{ stats.hiredApplications }}
        </p>
      </div>
      <div
        class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <p
          class="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400"
        >
          Conversion Rate
        </p>
        <p
          class="mt-2 text-3xl font-extrabold font-mono tabular-nums text-indigo-600 dark:text-indigo-400"
        >
          {{ stats.conversionRate }}%
        </p>
      </div>
    </div>

    <!-- Jobs Table -->
    <div
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div class="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
        <h2 class="text-lg font-semibold text-slate-900 dark:text-white">Your Job Postings</h2>
      </div>

      <div v-if="loading" class="px-6 py-12 text-center text-sm text-slate-500">
        Loading dashboard postings...
      </div>
      <div v-else-if="jobs.length === 0" class="px-6 py-12 text-center text-sm text-slate-500">
        No job postings found. Create a company and post your first job to see metrics.
      </div>
      <div v-else class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
          <thead
            class="bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:bg-slate-800/50 dark:text-slate-400"
          >
            <tr>
              <th class="px-6 py-3">Role & Company</th>
              <th class="px-6 py-3">Status</th>
              <th class="px-6 py-3">Applicants</th>
              <th class="px-6 py-3">Hired</th>
              <th class="px-6 py-3">Posted</th>
              <th class="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
            <tr
              v-for="job in jobs"
              :key="job.id"
              class="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
            >
              <td class="px-6 py-4">
                <p class="font-semibold text-slate-900 dark:text-white">{{ job.title }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">
                  {{ job.companyName }} &middot; {{ job.city }}
                </p>
              </td>
              <td class="px-6 py-4">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize"
                  :class="
                    job.status === 'open'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : job.status === 'paused'
                        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                  "
                >
                  {{ job.status }}
                </span>
              </td>
              <td class="px-6 py-4 font-mono tabular-nums text-slate-900 dark:text-white">
                {{ job.applicantCount }}
              </td>
              <td
                class="px-6 py-4 font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold"
              >
                {{ job.hiredCount }}
              </td>
              <td class="px-6 py-4 text-xs text-slate-500 dark:text-slate-400">
                {{ formatRelativeDate(job.createdAt) }}
              </td>
              <td class="px-6 py-4 text-right">
                <div class="flex items-center justify-end gap-2">
                  <RouterLink
                    :to="`/jobs/${job.id}`"
                    class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    View
                  </RouterLink>
                  <RouterLink
                    to="/tracker"
                    class="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                  >
                    Tracker
                  </RouterLink>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
