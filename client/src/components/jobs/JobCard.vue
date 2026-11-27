<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink } from 'vue-router';
import type { JobSearchItem } from '../../types/job';
import {
  formatExperienceLevel,
  formatJobType,
  formatRelativeDate,
  formatSalaryRange,
  formatWorkMode,
  getCompanyInitials,
} from '../../utils/formatters';

const props = defineProps<{
  job: JobSearchItem;
  saved: boolean;
}>();

const emit = defineEmits<{
  toggleSave: [jobId: number];
}>();

const logoFailed = ref(false);
</script>

<template>
  <article
    class="group rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
  >
    <div class="flex items-start justify-between gap-4">
      <div class="flex min-w-0 items-start gap-3.5">
        <div
          class="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <img
            v-if="props.job.company.logoUrl && !logoFailed"
            :src="props.job.company.logoUrl"
            :alt="`${props.job.company.name} logo`"
            referrerpolicy="no-referrer"
            class="h-full w-full object-cover"
            @error="logoFailed = true"
          />
          <span v-else aria-hidden="true">{{ getCompanyInitials(props.job.company.name) }}</span>
        </div>

        <div class="min-w-0">
          <h2 class="text-base font-semibold text-slate-900 sm:text-lg dark:text-white">
            <RouterLink
              :to="`/jobs/${props.job.id}`"
              class="hover:text-indigo-600 focus-visible:outline-none dark:hover:text-indigo-400"
            >
              {{ props.job.title }}
            </RouterLink>
          </h2>
          <p class="mt-0.5 text-sm font-medium text-slate-700 dark:text-slate-300">
            {{ props.job.company.name }}
            <span
              v-if="props.job.company.isVerified"
              class="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400"
            >
              · Verified employer
            </span>
          </p>
        </div>
      </div>

      <button
        type="button"
        class="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors"
        :class="
          props.saved
            ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
        "
        :aria-pressed="props.saved"
        :aria-label="
          props.saved ? `Remove ${props.job.title} from saved jobs` : `Save ${props.job.title}`
        "
        @click="emit('toggleSave', props.job.id)"
      >
        <svg
          class="h-4 w-4"
          viewBox="0 0 24 24"
          :fill="props.saved ? 'currentColor' : 'none'"
          stroke="currentColor"
          stroke-width="1.75"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-3.5L5 21V5z"
          />
        </svg>
        <span>{{ props.saved ? 'Saved' : 'Save' }}</span>
      </button>
    </div>

    <div
      class="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400"
    >
      <span>{{ props.job.city }}, {{ props.job.country }}</span>
      <span v-if="props.job.distanceKm !== null" class="font-mono tabular-nums">
        ({{ props.job.distanceKm }} km)
      </span>
      <span aria-hidden="true">·</span>
      <span>{{ formatWorkMode(props.job.workMode) }}</span>
      <span aria-hidden="true">·</span>
      <span>{{ formatJobType(props.job.jobType) }}</span>
      <span aria-hidden="true">·</span>
      <span>{{ formatExperienceLevel(props.job.experienceLevel) }}</span>
    </div>

    <div
      class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800"
    >
      <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span class="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
          {{
            formatSalaryRange(props.job.salaryMin, props.job.salaryMax, props.job.salaryCurrency)
          }}
        </span>
        <span v-if="props.job.skills.length > 0" aria-hidden="true" class="text-slate-400">·</span>
        <span v-if="props.job.skills.length > 0" class="text-slate-500 dark:text-slate-400">
          {{
            props.job.skills
              .slice(0, 4)
              .map((s) => s.name)
              .join(' · ')
          }}
        </span>
      </div>

      <time
        :datetime="props.job.postedAt"
        class="font-mono text-slate-500 tabular-nums dark:text-slate-400"
      >
        {{ formatRelativeDate(props.job.postedAt) }}
      </time>
    </div>
  </article>
</template>
