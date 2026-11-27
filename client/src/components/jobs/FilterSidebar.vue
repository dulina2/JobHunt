<script setup lang="ts">
import type {
  ExperienceLevel,
  JobSearchFilters,
  JobType,
  PostedWithin,
  SearchFacets,
  Skill,
  WorkMode,
} from '../../types/job';
import { EXPERIENCE_LABELS, JOB_TYPE_LABELS, WORK_MODE_LABELS } from '../../utils/formatters';

const props = defineProps<{
  filters: JobSearchFilters;
  facets: SearchFacets;
  allSkills: Skill[];
}>();

const emit = defineEmits<{
  updateFilters: [patch: Partial<JobSearchFilters>];
  applyChange: [];
  reset: [];
}>();

const jobTypeOptions: JobType[] = ['full_time', 'part_time', 'contract', 'internship', 'freelance'];
const workModeOptions: WorkMode[] = ['onsite', 'hybrid', 'remote'];
const experienceOptions: ExperienceLevel[] = ['entry', 'mid', 'senior', 'lead'];
const postedWithinOptions: Array<{ value: PostedWithin | ''; label: string }> = [
  { value: '', label: 'Any time' },
  { value: '24h', label: 'Past 24 hours' },
  { value: '7d', label: 'Past 7 days' },
  { value: '30d', label: 'Past 30 days' },
];

function getFacetCount(buckets: Array<{ value: string; count: number }>, value: string): number {
  return buckets.find((b) => b.value === value)?.count ?? 0;
}

function toggleArrayItem<T extends string>(items: T[], value: T): T[] {
  return items.includes(value) ? items.filter((item) => item !== value) : [...items, value];
}

function toggleJobType(value: JobType): void {
  emit('updateFilters', { jobType: toggleArrayItem(props.filters.jobType, value) });
}

function toggleWorkMode(value: WorkMode): void {
  emit('updateFilters', { workMode: toggleArrayItem(props.filters.workMode, value) });
}

function toggleExperience(value: ExperienceLevel): void {
  emit('updateFilters', {
    experienceLevel: toggleArrayItem(props.filters.experienceLevel, value),
  });
}

function toggleSkill(slug: string): void {
  emit('updateFilters', { skills: toggleArrayItem(props.filters.skills, slug) });
}

function handleSalaryInput(event: Event): void {
  const raw = (event.target as HTMLInputElement).value;
  emit('updateFilters', { salaryMin: raw ? Math.max(0, Number(raw)) : null });
}

function selectPostedWithin(value: PostedWithin | ''): void {
  emit('updateFilters', { postedWithin: value });
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h2 class="text-sm font-semibold text-slate-900 dark:text-white">Filters</h2>
      <button
        type="button"
        class="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
        @click="emit('reset')"
      >
        Reset all
      </button>
    </div>

    <!-- Job Type -->
    <fieldset class="border-t border-slate-200 pt-4 dark:border-slate-800">
      <legend class="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300">
        Job Type
      </legend>
      <div class="mt-3 space-y-2.5">
        <label
          v-for="option in jobTypeOptions"
          :key="option"
          class="flex cursor-pointer items-center justify-between text-sm text-slate-700 dark:text-slate-300"
        >
          <span class="flex items-center gap-2.5">
            <input
              type="checkbox"
              :checked="props.filters.jobType.includes(option)"
              class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900"
              @change="toggleJobType(option)"
            />
            <span>{{ JOB_TYPE_LABELS[option] }}</span>
          </span>
          <span class="font-mono text-xs text-slate-400 tabular-nums">
            {{ getFacetCount(props.facets.jobTypes, option) }}
          </span>
        </label>
      </div>
    </fieldset>

    <!-- Work Mode -->
    <fieldset class="border-t border-slate-200 pt-4 dark:border-slate-800">
      <legend class="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300">
        Work Arrangement
      </legend>
      <div class="mt-3 space-y-2.5">
        <label
          v-for="option in workModeOptions"
          :key="option"
          class="flex cursor-pointer items-center justify-between text-sm text-slate-700 dark:text-slate-300"
        >
          <span class="flex items-center gap-2.5">
            <input
              type="checkbox"
              :checked="props.filters.workMode.includes(option)"
              class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900"
              @change="toggleWorkMode(option)"
            />
            <span>{{ WORK_MODE_LABELS[option] }}</span>
          </span>
          <span class="font-mono text-xs text-slate-400 tabular-nums">
            {{ getFacetCount(props.facets.workModes, option) }}
          </span>
        </label>
      </div>
    </fieldset>

    <!-- Experience Level -->
    <fieldset class="border-t border-slate-200 pt-4 dark:border-slate-800">
      <legend class="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300">
        Experience Level
      </legend>
      <div class="mt-3 space-y-2.5">
        <label
          v-for="option in experienceOptions"
          :key="option"
          class="flex cursor-pointer items-center justify-between text-sm text-slate-700 dark:text-slate-300"
        >
          <span class="flex items-center gap-2.5">
            <input
              type="checkbox"
              :checked="props.filters.experienceLevel.includes(option)"
              class="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900"
              @change="toggleExperience(option)"
            />
            <span>{{ EXPERIENCE_LABELS[option] }}</span>
          </span>
          <span class="font-mono text-xs text-slate-400 tabular-nums">
            {{ getFacetCount(props.facets.experienceLevels, option) }}
          </span>
        </label>
      </div>
    </fieldset>

    <!-- Minimum Salary -->
    <div class="border-t border-slate-200 pt-4 dark:border-slate-800">
      <label
        for="filter-salary-min"
        class="block text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300"
      >
        Minimum Monthly Salary
      </label>
      <div class="mt-2.5 flex gap-2">
        <input
          id="filter-salary-min"
          type="number"
          min="0"
          step="25000"
          :value="props.filters.salaryMin ?? ''"
          placeholder="e.g. 250000"
          class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          @input="handleSalaryInput"
          @keyup.enter="emit('applyChange')"
        />
        <button
          type="button"
          class="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          @click="emit('applyChange')"
        >
          Apply
        </button>
      </div>
    </div>

    <!-- Date Posted -->
    <fieldset class="border-t border-slate-200 pt-4 dark:border-slate-800">
      <legend class="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300">
        Date Posted
      </legend>
      <div class="mt-3 space-y-2">
        <label
          v-for="opt in postedWithinOptions"
          :key="opt.label"
          class="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300"
        >
          <input
            type="radio"
            name="posted-within"
            :value="opt.value"
            :checked="props.filters.postedWithin === opt.value"
            class="h-4 w-4 border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900"
            @change="selectPostedWithin(opt.value)"
          />
          <span>{{ opt.label }}</span>
        </label>
      </div>
    </fieldset>

    <!-- Skills -->
    <div class="border-t border-slate-200 pt-4 dark:border-slate-800">
      <h3 class="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300">Skills</h3>
      <div class="mt-3 flex flex-wrap gap-2">
        <button
          v-for="bucket in props.facets.skills.length > 0
            ? props.facets.skills
            : props.allSkills.slice(0, 12).map((s) => ({ value: s.slug, label: s.name, count: 0 }))"
          :key="bucket.value"
          type="button"
          class="rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors"
          :class="
            props.filters.skills.includes(bucket.value)
              ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
          "
          :aria-pressed="props.filters.skills.includes(bucket.value)"
          @click="toggleSkill(bucket.value)"
        >
          {{ bucket.label ?? bucket.value }}
          <span v-if="bucket.count > 0" class="ml-1 font-mono text-[11px] opacity-70 tabular-nums">
            {{ bucket.count }}
          </span>
        </button>
      </div>
    </div>
  </div>
</template>
