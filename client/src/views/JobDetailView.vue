<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import ApplyModal from '../components/applications/ApplyModal.vue';
import JobLocationMap from '../components/jobs/JobLocationMap.vue';
import { useApplicationsStore } from '../stores/applications';
import { useAuthStore } from '../stores/auth';
import { useJobsStore } from '../stores/jobs';
import { useUiStore } from '../stores/ui';
import {
  formatExperienceLevel,
  formatJobType,
  formatRelativeDate,
  formatSalaryRange,
  formatWorkMode,
  getCompanyInitials,
} from '../utils/formatters';
import { parseSafeDescriptionBlocks } from '../utils/safeHtmlBlocks';

const route = useRoute();
const router = useRouter();
const jobsStore = useJobsStore();
const authStore = useAuthStore();
const applicationsStore = useApplicationsStore();
const uiStore = useUiStore();

const logoFailed = ref(false);
const applyModalOpen = ref(false);
const employerNoticeVisible = ref(false);

const job = computed(() => jobsStore.currentJob);
const existingApplication = computed(() =>
  job.value ? (applicationsStore.applicationByJobId.get(job.value.id) ?? null) : null,
);
const descriptionBlocks = computed(() =>
  job.value ? parseSafeDescriptionBlocks(job.value.description) : [],
);

const parsedJobId = computed(() => {
  const id = Number(route.params.id);
  return Number.isInteger(id) && id > 0 ? id : null;
});

watch(
  parsedJobId,
  async (id) => {
    logoFailed.value = false;
    applyModalOpen.value = false;
    employerNoticeVisible.value = false;
    if (id !== null) {
      await Promise.all([
        jobsStore.loadJobDetail(id),
        jobsStore.loadSavedIds(),
        authStore.isAuthenticated && authStore.user?.role !== 'employer'
          ? applicationsStore.loadApplications()
          : Promise.resolve(),
      ]);
    } else {
      jobsStore.detailError = 'Invalid job identifier.';
    }
  },
  { immediate: true },
);

function handleApplyClick(): void {
  if (!authStore.isAuthenticated) {
    uiStore.showToast('Sign in to apply and track your application.', 'info');
    void router.push({ name: 'login', query: { redirect: route.fullPath } });
    return;
  }
  if (authStore.user?.role === 'employer') {
    employerNoticeVisible.value = true;
    return;
  }
  applyModalOpen.value = true;
}

function searchBySkill(slug: string): void {
  void router.push({ path: '/jobs', query: { skills: slug } });
}

function formatDateLong(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
    <div class="mb-5">
      <RouterLink
        to="/jobs"
        class="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
      >
        <span aria-hidden="true">&larr;</span>
        <span>Back to jobs</span>
      </RouterLink>
    </div>

    <!-- Loading Skeleton -->
    <div v-if="jobsStore.detailLoading" class="grid gap-6 lg:grid-cols-3">
      <div
        class="animate-pulse space-y-4 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900"
      >
        <div class="h-7 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
        <div class="h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
        <div class="h-40 w-full rounded bg-slate-200 dark:bg-slate-800" />
      </div>
      <div
        class="h-60 animate-pulse rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      />
    </div>

    <!-- Error State -->
    <div
      v-else-if="jobsStore.detailError || !job"
      role="alert"
      class="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
    >
      <p class="font-semibold">{{ jobsStore.detailError || 'Job not found.' }}</p>
      <div class="mt-4 flex flex-wrap gap-3">
        <RouterLink
          to="/jobs"
          class="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Browse all jobs
        </RouterLink>
        <button
          v-if="parsedJobId !== null"
          type="button"
          class="rounded-lg border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
          @click="jobsStore.loadJobDetail(parsedJobId)"
        >
          Retry
        </button>
      </div>
    </div>

    <!-- Job Detail Content -->
    <template v-else>
      <div class="grid gap-6 lg:grid-cols-3 lg:items-start">
        <!-- Main Column -->
        <article
          class="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900"
        >
          <header class="border-b border-slate-200 pb-6 dark:border-slate-800">
            <div class="flex items-start gap-4">
              <div
                class="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-base font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <img
                  v-if="job.company.logoUrl && !logoFailed"
                  :src="job.company.logoUrl"
                  :alt="`${job.company.name} logo`"
                  referrerpolicy="no-referrer"
                  class="h-full w-full object-cover"
                  @error="logoFailed = true"
                />
                <span v-else aria-hidden="true">{{ getCompanyInitials(job.company.name) }}</span>
              </div>

              <div class="min-w-0">
                <h1
                  class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white"
                >
                  {{ job.title }}
                </h1>
                <p class="mt-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                  {{ job.company.name }}
                  <span
                    v-if="job.company.isVerified"
                    class="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400"
                  >
                    · Verified employer
                  </span>
                </p>
              </div>
            </div>

            <div
              class="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-600 dark:text-slate-400"
            >
              <span>{{ job.city }}, {{ job.country }}</span>
              <span aria-hidden="true">·</span>
              <span>{{ formatWorkMode(job.workMode) }}</span>
              <span aria-hidden="true">·</span>
              <span>{{ formatJobType(job.jobType) }}</span>
              <span aria-hidden="true">·</span>
              <span>{{ formatExperienceLevel(job.experienceLevel) }}</span>
            </div>

            <div class="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span class="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                {{ formatSalaryRange(job.salaryMin, job.salaryMax, job.salaryCurrency) }}
              </span>
              <div class="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                <span>Posted {{ formatRelativeDate(job.postedAt) }}</span>
                <span v-if="job.expiresAt"> · Closes {{ formatDateLong(job.expiresAt) }}</span>
              </div>
            </div>
          </header>

          <!-- Safe Description Blocks (Zero v-html) -->
          <section
            aria-label="Role description"
            class="mt-6 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300"
          >
            <template v-for="(block, index) in descriptionBlocks" :key="index">
              <h2
                v-if="block.kind === 'heading'"
                class="pt-2 text-base font-semibold text-slate-900 dark:text-white"
              >
                {{ block.text }}
              </h2>
              <ul v-else-if="block.kind === 'list'" class="list-disc space-y-1.5 pl-5">
                <li v-for="(item, itemIdx) in block.items" :key="itemIdx">
                  {{ item }}
                </li>
              </ul>
              <p v-else>{{ block.text }}</p>
            </template>
          </section>

          <!-- Required Skills -->
          <section
            v-if="job.skills.length > 0"
            class="mt-8 border-t border-slate-200 pt-6 dark:border-slate-800"
          >
            <h2 class="text-sm font-semibold text-slate-900 dark:text-white">Required Skills</h2>
            <div class="mt-3 flex flex-wrap gap-2">
              <button
                v-for="skill in job.skills"
                :key="skill.id"
                type="button"
                class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:text-indigo-300"
                @click="searchBySkill(skill.slug)"
              >
                {{ skill.name }}
              </button>
            </div>
          </section>
        </article>

        <!-- Sticky Action Sidebar -->
        <aside class="space-y-4 lg:sticky lg:top-24">
          <div
            class="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div class="space-y-3">
              <template v-if="existingApplication">
                <div
                  class="rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-200"
                >
                  <p class="font-semibold">In your tracker ({{ existingApplication.status }})</p>
                  <RouterLink to="/tracker" class="mt-1 inline-block font-semibold underline">
                    Open Application Tracker &rarr;
                  </RouterLink>
                </div>
              </template>
              <button
                v-else
                type="button"
                class="flex min-h-11 w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                @click="handleApplyClick"
              >
                Apply now
              </button>

              <button
                type="button"
                class="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors"
                :class="
                  jobsStore.isSaved(job.id)
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                "
                :aria-pressed="jobsStore.isSaved(job.id)"
                @click="jobsStore.toggleSavedLocal(job.id)"
              >
                {{ jobsStore.isSaved(job.id) ? 'Saved to list' : 'Save job' }}
              </button>
            </div>

            <div
              v-if="employerNoticeVisible"
              role="status"
              class="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Employer accounts post and manage vacancies rather than submitting job applications.
            </div>
          </div>

          <!-- Company Summary -->
          <div
            class="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 class="text-sm font-semibold text-slate-900 dark:text-white">
              About {{ job.company.name }}
            </h2>
            <p class="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              {{
                job.company.isVerified
                  ? 'Verified employer on JobHunt.'
                  : 'Employer profile on JobHunt.'
              }}
            </p>
            <RouterLink
              :to="{ path: '/jobs', query: { companyId: String(job.companyId) } }"
              class="mt-3 inline-flex text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              View open roles at {{ job.company.name }} &rarr;
            </RouterLink>
          </div>

          <!-- Location Summary -->
          <div
            class="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 class="text-sm font-semibold text-slate-900 dark:text-white">Location</h2>
            <p class="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
              {{ job.locationAddress }}
            </p>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              {{ job.city }}, {{ job.country }}
            </p>
            <p
              v-if="job.latitude !== null && job.longitude !== null"
              class="mt-2 font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400"
            >
              Coordinates: {{ job.latitude.toFixed(4) }}, {{ job.longitude.toFixed(4) }}
            </p>
            <JobLocationMap
              v-if="job.latitude !== null && job.longitude !== null"
              :latitude="job.latitude"
              :longitude="job.longitude"
              :title="job.title"
              :city="job.city"
            />
            <p v-else class="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Remote role — no fixed office pin on map.
            </p>
          </div>
        </aside>
      </div>

      <!-- Similar Roles -->
      <section v-if="jobsStore.similarJobs.length > 0" class="mt-10">
        <h2 class="text-lg font-bold text-slate-900 dark:text-white">Similar Roles</h2>
        <div class="mt-4 grid gap-4 md:grid-cols-2">
          <RouterLink
            v-for="sim in jobsStore.similarJobs"
            :key="sim.id"
            :to="`/jobs/${sim.id}`"
            class="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
          >
            <h3 class="text-sm font-semibold text-slate-900 dark:text-white">{{ sim.title }}</h3>
            <p class="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {{ sim.company.name }} · {{ sim.city }} · {{ formatWorkMode(sim.workMode) }}
            </p>
            <p
              class="mt-2 font-mono text-xs font-medium text-slate-800 tabular-nums dark:text-slate-200"
            >
              {{ formatSalaryRange(sim.salaryMin, sim.salaryMax, sim.salaryCurrency) }}
            </p>
          </RouterLink>
        </div>
      </section>
    </template>

    <ApplyModal
      :open="applyModalOpen"
      :job="
        job
          ? {
              id: job.id,
              title: job.title,
              companyName: job.company.name,
              city: job.city,
              country: job.country,
            }
          : null
      "
      @close="applyModalOpen = false"
    />
  </div>
</template>
