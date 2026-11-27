<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import FilterSidebar from '../components/jobs/FilterSidebar.vue';
import JobCard from '../components/jobs/JobCard.vue';
import JobCardSkeleton from '../components/jobs/JobCardSkeleton.vue';
import JobsMapPanel from '../components/jobs/JobsMapPanel.vue';
import { jobsService } from '../services/jobs.service';
import { useJobsStore } from '../stores/jobs';
import type {
  ExperienceLevel,
  JobSuggestion,
  JobType,
  PostedWithin,
  SortOption,
  WorkMode,
} from '../types/job';
import { SRI_LANKA_CITY_COORDS } from '../utils/formatters';

const route = useRoute();
const router = useRouter();
const jobsStore = useJobsStore();

const mobileDrawerOpen = ref(false);
const desktopSidebarOpen = ref(true);
const viewMode = ref<'list' | 'map'>('list');

const suggestions = ref<JobSuggestion[]>([]);
const suggestionsOpen = ref(false);
const activeSuggestionIndex = ref(-1);
let suggestTimer: ReturnType<typeof setTimeout> | null = null;
let suggestRequestSeq = 0;

const SUGGESTION_KIND_LABELS: Record<JobSuggestion['kind'], string> = {
  title: 'Role',
  skill: 'Skill',
  company: 'Company',
};

const citySuggestions = Object.keys(SRI_LANKA_CITY_COORDS).map(
  (slug) => slug.charAt(0).toUpperCase() + slug.slice(1),
);

const totalLabel = computed(() => {
  const total = jobsStore.pagination.total;
  return total === 1 ? '1 open job' : `${total.toLocaleString()} open jobs`;
});

function parseCsvParam(val: unknown): string[] {
  if (!val) return [];
  const list = Array.isArray(val) ? val : [val];
  return list
    .flatMap((v) => String(v).split(','))
    .map((v) => v.trim())
    .filter(Boolean);
}

function hydrateFiltersFromRoute(): void {
  const q = route.query;
  jobsStore.filters.q = typeof q.q === 'string' ? q.q : '';
  jobsStore.filters.city = typeof q.city === 'string' ? q.city : '';
  jobsStore.filters.lat =
    typeof q.lat === 'string' && Number.isFinite(Number(q.lat)) ? Number(q.lat) : null;
  jobsStore.filters.lng =
    typeof q.lng === 'string' && Number.isFinite(Number(q.lng)) ? Number(q.lng) : null;
  jobsStore.filters.radiusKm =
    typeof q.radiusKm === 'string' && Number(q.radiusKm) > 0 ? Number(q.radiusKm) : 25;
  viewMode.value = q.view === 'map' ? 'map' : 'list';

  const allowedJobTypes: JobType[] = [
    'full_time',
    'part_time',
    'contract',
    'internship',
    'freelance',
  ];
  jobsStore.filters.jobType = parseCsvParam(q.jobType).filter((v): v is JobType =>
    allowedJobTypes.includes(v as JobType),
  );

  const allowedWorkModes: WorkMode[] = ['onsite', 'hybrid', 'remote'];
  jobsStore.filters.workMode = parseCsvParam(q.workMode).filter((v): v is WorkMode =>
    allowedWorkModes.includes(v as WorkMode),
  );

  const allowedExperience: ExperienceLevel[] = ['entry', 'mid', 'senior', 'lead'];
  jobsStore.filters.experienceLevel = parseCsvParam(q.experienceLevel).filter(
    (v): v is ExperienceLevel => allowedExperience.includes(v as ExperienceLevel),
  );

  jobsStore.filters.skills = parseCsvParam(q.skills).map((s) => s.toLowerCase());
  jobsStore.filters.salaryMin =
    typeof q.salaryMin === 'string' && Number(q.salaryMin) > 0 ? Number(q.salaryMin) : null;

  const pw = typeof q.postedWithin === 'string' ? q.postedWithin : '';
  jobsStore.filters.postedWithin =
    pw === '24h' || pw === '7d' || pw === '30d' ? (pw as PostedWithin) : '';

  jobsStore.filters.companyId =
    typeof q.companyId === 'string' && Number(q.companyId) > 0 ? Number(q.companyId) : null;

  const sort = typeof q.sort === 'string' ? q.sort : 'newest';
  jobsStore.filters.sort =
    sort === 'relevance' || sort === 'salary_desc' || sort === 'newest'
      ? (sort as SortOption)
      : 'newest';

  jobsStore.filters.page = typeof q.page === 'string' && Number(q.page) >= 1 ? Number(q.page) : 1;
}

function buildQueryFromFilters(): Record<string, string> {
  const f = jobsStore.filters;
  const query: Record<string, string> = {};
  if (f.q.trim()) query.q = f.q.trim();
  if (f.city.trim()) {
    query.city = f.city.trim();
    if (f.radiusKm !== 25) query.radiusKm = String(f.radiusKm);
  } else if (f.lat !== null && f.lng !== null) {
    query.lat = String(f.lat);
    query.lng = String(f.lng);
    query.radiusKm = String(f.radiusKm);
  }
  if (f.jobType.length > 0) query.jobType = f.jobType.join(',');
  if (f.workMode.length > 0) query.workMode = f.workMode.join(',');
  if (f.experienceLevel.length > 0) query.experienceLevel = f.experienceLevel.join(',');
  if (f.skills.length > 0) query.skills = f.skills.join(',');
  if (f.salaryMin !== null && f.salaryMin > 0) query.salaryMin = String(f.salaryMin);
  if (f.postedWithin) query.postedWithin = f.postedWithin;
  if (f.companyId !== null) query.companyId = String(f.companyId);
  if (f.sort !== 'newest') query.sort = f.sort;
  if (f.page > 1) query.page = String(f.page);
  if (viewMode.value === 'map') query.view = 'map';
  return query;
}

const isInternalNav = ref(false);

async function applySearch(resetPage = true): Promise<void> {
  if (resetPage) {
    jobsStore.filters.page = 1;
  }
  const nextQuery = buildQueryFromFilters();
  isInternalNav.value = true;
  await router.replace({ path: route.path === '/' ? '/' : '/jobs', query: nextQuery });
  isInternalNav.value = false;
  await Promise.all([
    jobsStore.searchJobs(),
    viewMode.value === 'map' ? jobsStore.fetchMapPins() : Promise.resolve(),
  ]);
}

function handleClearAll(): void {
  jobsStore.clearAllFilters();
  const nextQuery = viewMode.value === 'map' ? { view: 'map' } : {};
  isInternalNav.value = true;
  void router
    .replace({ path: route.path === '/' ? '/' : '/jobs', query: nextQuery })
    .finally(() => {
      isInternalNav.value = false;
    });
  if (viewMode.value === 'map') {
    void jobsStore.fetchMapPins();
  }
}

function handleRemoveChip(chip: (typeof jobsStore.activeFilterChips)[number]): void {
  jobsStore.removeFilterChip(chip);
  isInternalNav.value = true;
  void router
    .replace({ path: route.path === '/' ? '/' : '/jobs', query: buildQueryFromFilters() })
    .finally(() => {
      isInternalNav.value = false;
    });
  if (viewMode.value === 'map') {
    void jobsStore.fetchMapPins();
  }
}

function setViewMode(mode: 'list' | 'map'): void {
  if (viewMode.value === mode) return;
  viewMode.value = mode;
  isInternalNav.value = true;
  void router
    .replace({ path: route.path === '/' ? '/' : '/jobs', query: buildQueryFromFilters() })
    .finally(() => {
      isInternalNav.value = false;
    });
  if (mode === 'map') {
    void jobsStore.fetchMapPins();
  }
}

function handleMapSearchArea(payload: { lat: number; lng: number; radiusKm: number }): void {
  jobsStore.filters.city = '';
  jobsStore.filters.lat = payload.lat;
  jobsStore.filters.lng = payload.lng;
  jobsStore.filters.radiusKm = payload.radiusKm;
  void applySearch(true);
}

function handleCityInput(): void {
  jobsStore.filters.lat = null;
  jobsStore.filters.lng = null;
}

function handleFilterPatch(patch: Partial<typeof jobsStore.filters>): void {
  const isSalaryTypingOnly =
    Object.keys(patch).length === 1 && Object.prototype.hasOwnProperty.call(patch, 'salaryMin');
  Object.assign(jobsStore.filters, patch);
  if (!isSalaryTypingOnly) {
    void applySearch(true);
  }
}

function goToPage(page: number): void {
  if (page < 1 || page > jobsStore.pagination.totalPages) return;
  jobsStore.filters.page = page;
  void applySearch(false);
}

function closeSuggestions(): void {
  suggestionsOpen.value = false;
  activeSuggestionIndex.value = -1;
}

function handleKeywordInput(): void {
  const term = jobsStore.filters.q.trim();
  if (suggestTimer) {
    clearTimeout(suggestTimer);
    suggestTimer = null;
  }
  if (term.length < 2) {
    suggestions.value = [];
    closeSuggestions();
    return;
  }

  const seq = ++suggestRequestSeq;
  suggestTimer = setTimeout(async () => {
    try {
      const items = await jobsService.suggestJobs(term, 6);
      if (seq !== suggestRequestSeq) return;
      suggestions.value = items;
      suggestionsOpen.value = items.length > 0;
      activeSuggestionIndex.value = -1;
    } catch {
      if (seq !== suggestRequestSeq) return;
      suggestions.value = [];
      closeSuggestions();
    }
  }, 180);
}

function selectSuggestion(item: JobSuggestion): void {
  jobsStore.filters.q = item.text;
  closeSuggestions();
  void applySearch(true);
}

function handleKeywordKeydown(event: KeyboardEvent): void {
  if (!suggestionsOpen.value || suggestions.value.length === 0) {
    return;
  }
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    activeSuggestionIndex.value = (activeSuggestionIndex.value + 1) % suggestions.value.length;
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    activeSuggestionIndex.value =
      activeSuggestionIndex.value <= 0
        ? suggestions.value.length - 1
        : activeSuggestionIndex.value - 1;
  } else if (event.key === 'Enter' && activeSuggestionIndex.value >= 0) {
    event.preventDefault();
    const chosen = suggestions.value[activeSuggestionIndex.value];
    if (chosen) {
      selectSuggestion(chosen);
    }
  } else if (event.key === 'Escape') {
    closeSuggestions();
  }
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    if (suggestionsOpen.value) {
      closeSuggestions();
    }
    if (mobileDrawerOpen.value) {
      mobileDrawerOpen.value = false;
    }
  }
}

watch(
  () => route.query,
  () => {
    if (isInternalNav.value) return;
    hydrateFiltersFromRoute();
    void Promise.all([
      jobsStore.searchJobs(),
      viewMode.value === 'map' ? jobsStore.fetchMapPins() : Promise.resolve(),
    ]);
  },
);

onMounted(async () => {
  window.addEventListener('keydown', handleKeydown);
  hydrateFiltersFromRoute();
  await Promise.all([
    jobsStore.loadSkills(),
    jobsStore.loadSavedIds(),
    jobsStore.searchJobs(),
    viewMode.value === 'map' ? jobsStore.fetchMapPins() : Promise.resolve(),
  ]);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
  if (suggestTimer) {
    clearTimeout(suggestTimer);
  }
});
</script>

<template>
  <div>
    <!-- Compact Sticky Search Bar -->
    <section
      aria-label="Job search"
      class="sticky top-16 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
    >
      <div class="mx-auto max-w-6xl px-4 py-3 sm:px-6 lg:px-8">
        <form
          class="flex flex-col gap-2 sm:flex-row sm:items-center"
          @submit.prevent="applySearch(true)"
        >
          <div class="relative flex-1">
            <label for="search-keyword" class="sr-only">Job title, skill, or company</label>
            <svg
              class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              id="search-keyword"
              v-model="jobsStore.filters.q"
              type="search"
              role="combobox"
              aria-autocomplete="list"
              :aria-expanded="suggestionsOpen"
              aria-controls="keyword-suggestions-listbox"
              :aria-activedescendant="
                activeSuggestionIndex >= 0
                  ? `keyword-suggestion-${activeSuggestionIndex}`
                  : undefined
              "
              autocomplete="off"
              placeholder="Title, skill, or company (e.g. TypeScript, Vue)"
              class="min-h-10 w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              @input="handleKeywordInput"
              @focus="suggestions.length > 0 && (suggestionsOpen = true)"
              @blur="closeSuggestions"
              @keydown="handleKeywordKeydown"
            />
            <ul
              v-if="suggestionsOpen && suggestions.length > 0"
              id="keyword-suggestions-listbox"
              role="listbox"
              aria-label="Search suggestions"
              class="absolute top-full right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
            >
              <li
                v-for="(item, idx) in suggestions"
                :id="`keyword-suggestion-${idx}`"
                :key="`${item.kind}-${item.text}`"
                role="option"
                :aria-selected="idx === activeSuggestionIndex"
                class="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-sm transition-colors"
                :class="
                  idx === activeSuggestionIndex
                    ? 'bg-indigo-50 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-100'
                    : 'text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70'
                "
                @mousedown.prevent="selectSuggestion(item)"
              >
                <span class="truncate font-medium">{{ item.text }}</span>
                <span class="shrink-0 text-xs text-slate-400 dark:text-slate-500">
                  {{ SUGGESTION_KIND_LABELS[item.kind] }}
                </span>
              </li>
            </ul>
          </div>

          <div class="flex flex-1 items-center gap-2 sm:max-w-sm">
            <div class="relative flex-1">
              <label for="search-city" class="sr-only">City or location</label>
              <svg
                class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <input
                id="search-city"
                v-model="jobsStore.filters.city"
                type="text"
                list="sl-cities"
                placeholder="City (e.g. Colombo, Kandy)"
                class="min-h-10 w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                @input="handleCityInput"
              />
              <datalist id="sl-cities">
                <option v-for="city in citySuggestions" :key="city" :value="city" />
              </datalist>
            </div>

            <div>
              <label for="search-radius" class="sr-only">Distance radius</label>
              <select
                id="search-radius"
                v-model.number="jobsStore.filters.radiusKm"
                class="min-h-10 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option :value="10">10 km</option>
                <option :value="25">25 km</option>
                <option :value="50">50 km</option>
                <option :value="100">100 km</option>
                <option
                  v-if="![10, 25, 50, 100].includes(jobsStore.filters.radiusKm)"
                  :value="jobsStore.filters.radiusKm"
                >
                  {{ jobsStore.filters.radiusKm }} km
                </option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            class="min-h-10 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold whitespace-nowrap text-white transition hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Search
          </button>
        </form>
      </div>
    </section>

    <!-- Main Workspace -->
    <div class="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <!-- Page Intro -->
      <div class="mb-5">
        <h1 class="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
          Open Vacancies
        </h1>
        <p class="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Search verified tech, engineering, product, and remote roles across Sri Lanka.
        </p>
      </div>

      <!-- Active Filter Chips -->
      <div
        v-if="jobsStore.activeFilterChips.length > 0"
        class="mb-5 flex flex-wrap items-center gap-2"
        aria-label="Active filters"
      >
        <button
          v-for="chip in jobsStore.activeFilterChips"
          :key="chip.id"
          type="button"
          class="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-800 transition hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/60 dark:text-indigo-200 dark:hover:bg-indigo-900/60"
          @click="handleRemoveChip(chip)"
        >
          <span>{{ chip.label }}</span>
          <span aria-hidden="true" class="text-sm leading-none">&times;</span>
          <span class="sr-only">Remove filter {{ chip.label }}</span>
        </button>

        <button
          type="button"
          class="min-h-8 px-2 text-xs font-semibold text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline dark:text-slate-400 dark:hover:text-white"
          @click="handleClearAll"
        >
          Clear all
        </button>
      </div>

      <div class="flex flex-col gap-6 lg:flex-row lg:items-start">
        <!-- Desktop Collapsible Filter Sidebar -->
        <aside
          v-show="desktopSidebarOpen"
          aria-label="Job filters"
          class="hidden w-72 shrink-0 rounded-xl border border-slate-200 bg-white p-5 lg:block dark:border-slate-800 dark:bg-slate-900"
        >
          <FilterSidebar
            :filters="jobsStore.filters"
            :facets="jobsStore.facets"
            :all-skills="jobsStore.allSkills"
            @update-filters="handleFilterPatch"
            @apply-change="applySearch(true)"
            @reset="handleClearAll"
          />
        </aside>

        <!-- Results Column -->
        <div class="min-w-0 flex-1">
          <!-- Results Toolbar -->
          <div
            class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <div class="flex items-center gap-3">
              <!-- Mobile Filter Drawer Trigger -->
              <button
                type="button"
                class="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 hover:bg-slate-50 lg:hidden dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                @click="mobileDrawerOpen = true"
              >
                <span>Filters</span>
                <span
                  v-if="jobsStore.activeFilterChips.length > 0"
                  class="font-mono text-indigo-600 tabular-nums dark:text-indigo-400"
                >
                  ({{ jobsStore.activeFilterChips.length }})
                </span>
              </button>

              <!-- Desktop Collapse Toggle -->
              <button
                type="button"
                class="hidden min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-slate-700 hover:bg-slate-50 lg:inline-flex dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                :aria-expanded="desktopSidebarOpen"
                @click="desktopSidebarOpen = !desktopSidebarOpen"
              >
                {{ desktopSidebarOpen ? 'Hide filters' : 'Show filters' }}
              </button>

              <p
                class="font-mono text-xs font-medium text-slate-600 tabular-nums dark:text-slate-300"
              >
                {{ totalLabel }}
              </p>
            </div>

            <div class="flex items-center gap-2.5">
              <div class="flex items-center gap-1.5">
                <label for="sort-jobs" class="text-xs text-slate-500 dark:text-slate-400">
                  Sort
                </label>
                <select
                  id="sort-jobs"
                  v-model="jobsStore.filters.sort"
                  class="min-h-9 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  @change="applySearch(true)"
                >
                  <option value="newest">Newest</option>
                  <option value="relevance">Relevance</option>
                  <option value="salary_desc">Highest salary</option>
                </select>
              </div>

              <!-- List / Map Toggle -->
              <div
                role="group"
                aria-label="Result view mode"
                class="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700"
              >
                <button
                  type="button"
                  class="rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors"
                  :class="
                    viewMode === 'list'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  "
                  :aria-pressed="viewMode === 'list'"
                  @click="setViewMode('list')"
                >
                  List
                </button>
                <button
                  type="button"
                  class="rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors"
                  :class="
                    viewMode === 'map'
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  "
                  :aria-pressed="viewMode === 'map'"
                  @click="setViewMode('map')"
                >
                  Map
                </button>
              </div>
            </div>
          </div>

          <!-- Error Banner -->
          <div
            v-if="jobsStore.error && viewMode === 'list'"
            role="alert"
            class="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
          >
            <span>{{ jobsStore.error }}</span>
            <button
              type="button"
              class="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200"
              @click="jobsStore.searchJobs()"
            >
              Retry
            </button>
          </div>

          <!-- Interactive Leaflet Map View -->
          <JobsMapPanel
            v-if="viewMode === 'map'"
            :pins="jobsStore.mapPins"
            :loading="jobsStore.mapLoading"
            :error="jobsStore.mapError"
            :city="jobsStore.filters.city"
            :lat="jobsStore.filters.lat"
            :lng="jobsStore.filters.lng"
            :radius-km="jobsStore.filters.radiusKm"
            @search-area="handleMapSearchArea"
            @retry="jobsStore.fetchMapPins()"
            @return-to-list="setViewMode('list')"
          />

          <!-- Loading Skeletons -->
          <div v-else-if="jobsStore.loading" class="space-y-4">
            <JobCardSkeleton v-for="n in 6" :key="n" />
          </div>

          <!-- Empty State -->
          <div
            v-else-if="jobsStore.jobs.length === 0"
            class="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 class="text-base font-semibold text-slate-900 dark:text-white">
              No matching vacancies found
            </h2>
            <p class="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Try broadening your location radius, removing a skill filter, or clearing your
              keyword.
            </p>
            <button
              type="button"
              class="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              @click="handleClearAll"
            >
              Reset all filters
            </button>
          </div>

          <!-- Job Cards List -->
          <div v-else class="space-y-4">
            <JobCard
              v-for="job in jobsStore.jobs"
              :key="job.id"
              :job="job"
              :saved="jobsStore.isSaved(job.id)"
              @toggle-save="jobsStore.toggleSavedLocal"
            />
          </div>

          <!-- Pagination -->
          <nav
            v-if="viewMode === 'list' && jobsStore.pagination.totalPages > 1"
            aria-label="Job results pagination"
            class="mt-6 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"
          >
            <button
              type="button"
              :disabled="jobsStore.pagination.page <= 1 || jobsStore.loading"
              class="min-h-10 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              @click="goToPage(jobsStore.pagination.page - 1)"
            >
              Previous
            </button>

            <span class="font-mono text-xs text-slate-600 tabular-nums dark:text-slate-300">
              Page {{ jobsStore.pagination.page }} of {{ jobsStore.pagination.totalPages }}
            </span>

            <button
              type="button"
              :disabled="
                jobsStore.pagination.page >= jobsStore.pagination.totalPages || jobsStore.loading
              "
              class="min-h-10 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              @click="goToPage(jobsStore.pagination.page + 1)"
            >
              Next
            </button>
          </nav>
        </div>
      </div>
    </div>

    <!-- Mobile Filter Drawer -->
    <div
      v-if="mobileDrawerOpen"
      role="dialog"
      aria-modal="true"
      aria-label="Job filters"
      class="fixed inset-0 z-40 flex lg:hidden"
    >
      <div
        class="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        aria-hidden="true"
        @click="mobileDrawerOpen = false"
      />
      <div
        class="relative ml-auto flex h-full w-full max-w-xs flex-col overflow-y-auto bg-white p-5 shadow-xl dark:bg-slate-900"
      >
        <div
          class="mb-4 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800"
        >
          <span class="text-sm font-semibold text-slate-900 dark:text-white">Filter Vacancies</span>
          <button
            type="button"
            class="min-h-9 rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            @click="mobileDrawerOpen = false"
          >
            Done
          </button>
        </div>

        <FilterSidebar
          :filters="jobsStore.filters"
          :facets="jobsStore.facets"
          :all-skills="jobsStore.allSkills"
          @update-filters="handleFilterPatch"
          @apply-change="applySearch(true)"
          @reset="handleClearAll"
        />
      </div>
    </div>
  </div>
</template>
