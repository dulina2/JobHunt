import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { extractApiErrorMessage } from '../services/api';
import { jobsService } from '../services/jobs.service';
import { savedJobsService } from '../services/savedJobs.service';
import { useAuthStore } from './auth';
import { useUiStore } from './ui';
import type {
  ActiveFilterChip,
  ExperienceLevel,
  Job,
  JobMapPin,
  JobSearchFilters,
  JobSearchItem,
  JobType,
  PaginationMeta,
  SearchFacets,
  Skill,
  WorkMode,
} from '../types/job';
import { formatExperienceLevel, formatJobType, formatWorkMode } from '../utils/formatters';

function createDefaultFilters(): JobSearchFilters {
  return {
    q: '',
    city: '',
    lat: null,
    lng: null,
    radiusKm: 25,
    jobType: [],
    workMode: [],
    experienceLevel: [],
    skills: [],
    salaryMin: null,
    postedWithin: '',
    companyId: null,
    sort: 'newest',
    page: 1,
    limit: 12,
  };
}

export const useJobsStore = defineStore('jobs', () => {
  const filters = ref<JobSearchFilters>(createDefaultFilters());
  const jobs = ref<JobSearchItem[]>([]);
  const pagination = ref<PaginationMeta>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const facets = ref<SearchFacets>({
    jobTypes: [],
    workModes: [],
    experienceLevels: [],
    skills: [],
  });
  const allSkills = ref<Skill[]>([]);

  const loading = ref(false);
  const error = ref('');

  const mapPins = ref<JobMapPin[]>([]);
  const mapLoading = ref(false);
  const mapError = ref('');

  const currentJob = ref<Job | null>(null);
  const similarJobs = ref<Job[]>([]);
  const detailLoading = ref(false);
  const detailError = ref('');

  const savedJobIds = ref<Set<number>>(new Set());

  const activeFilterChips = computed<ActiveFilterChip[]>(() => {
    const chips: ActiveFilterChip[] = [];

    if (filters.value.q.trim()) {
      chips.push({ id: 'q', kind: 'q', label: `Keyword: ${filters.value.q.trim()}` });
    }
    if (filters.value.city.trim()) {
      chips.push({
        id: 'city',
        kind: 'city',
        label: `${filters.value.city.trim()} (${filters.value.radiusKm} km)`,
      });
    } else if (filters.value.lat !== null && filters.value.lng !== null) {
      chips.push({
        id: 'area',
        kind: 'area',
        label: `Map area (${filters.value.radiusKm} km)`,
      });
    }
    for (const jt of filters.value.jobType) {
      chips.push({
        id: `jt-${jt}`,
        kind: 'jobType',
        value: jt,
        label: formatJobType(jt),
      });
    }
    for (const wm of filters.value.workMode) {
      chips.push({
        id: `wm-${wm}`,
        kind: 'workMode',
        value: wm,
        label: formatWorkMode(wm),
      });
    }
    for (const exp of filters.value.experienceLevel) {
      chips.push({
        id: `exp-${exp}`,
        kind: 'experienceLevel',
        value: exp,
        label: formatExperienceLevel(exp),
      });
    }
    for (const skill of filters.value.skills) {
      const matched = allSkills.value.find((s) => s.slug === skill);
      chips.push({
        id: `skill-${skill}`,
        kind: 'skill',
        value: skill,
        label: matched?.name ?? skill,
      });
    }
    if (filters.value.salaryMin !== null && filters.value.salaryMin > 0) {
      chips.push({
        id: 'salaryMin',
        kind: 'salaryMin',
        label: `Min salary: ${filters.value.salaryMin.toLocaleString()}`,
      });
    }
    if (filters.value.postedWithin) {
      const labels = { '24h': 'Last 24 hours', '7d': 'Last 7 days', '30d': 'Last 30 days' };
      chips.push({
        id: 'postedWithin',
        kind: 'postedWithin',
        label: labels[filters.value.postedWithin],
      });
    }
    if (filters.value.companyId !== null) {
      chips.push({
        id: 'companyId',
        kind: 'companyId',
        label: `Company #${filters.value.companyId}`,
      });
    }

    return chips;
  });

  async function loadSkills(): Promise<void> {
    if (allSkills.value.length > 0) return;
    try {
      allSkills.value = await jobsService.listSkills();
    } catch {
      // Non-blocking: facets still populate skill filters
    }
  }

  async function searchJobs(): Promise<void> {
    loading.value = true;
    error.value = '';
    try {
      const result = await jobsService.searchJobs(filters.value);
      jobs.value = result.items;
      pagination.value = result.pagination;
      facets.value = result.facets;
    } catch (err) {
      error.value = extractApiErrorMessage(err, 'Unable to load jobs right now.');
    } finally {
      loading.value = false;
    }
  }

  async function fetchMapPins(): Promise<void> {
    mapLoading.value = true;
    mapError.value = '';
    try {
      mapPins.value = await jobsService.getMapPins(filters.value);
    } catch (err) {
      mapError.value = extractApiErrorMessage(err, 'Unable to load map pins right now.');
    } finally {
      mapLoading.value = false;
    }
  }

  async function loadJobDetail(id: number): Promise<void> {
    detailLoading.value = true;
    detailError.value = '';
    currentJob.value = null;
    similarJobs.value = [];

    try {
      const [job, similar] = await Promise.all([
        jobsService.getJobById(id),
        jobsService.getSimilarJobs(id),
      ]);
      currentJob.value = job;
      similarJobs.value = similar;
    } catch (err) {
      detailError.value = extractApiErrorMessage(err, 'Unable to load job details.');
    } finally {
      detailLoading.value = false;
    }
  }

  async function loadSavedIds(): Promise<void> {
    const authStore = useAuthStore();
    if (!authStore.isAuthenticated) {
      savedJobIds.value = new Set();
      return;
    }
    try {
      const ids = await savedJobsService.listMyIds();
      savedJobIds.value = new Set(ids);
    } catch {
      // Non-blocking on initial search load
    }
  }

  async function toggleSavedLocal(jobId: number): Promise<void> {
    const authStore = useAuthStore();
    const uiStore = useUiStore();

    const wasSaved = savedJobIds.value.has(jobId);
    const next = new Set(savedJobIds.value);
    if (wasSaved) {
      next.delete(jobId);
    } else {
      next.add(jobId);
    }
    savedJobIds.value = next;

    if (!authStore.isAuthenticated) {
      uiStore.showToast(
        wasSaved
          ? 'Removed bookmark locally. Sign in to sync saved jobs.'
          : 'Saved locally. Sign in to sync across devices.',
        'info',
      );
      return;
    }

    try {
      if (wasSaved) {
        await savedJobsService.unsave(jobId);
        uiStore.showToast('Removed from saved jobs.', 'info');
      } else {
        await savedJobsService.save(jobId);
        uiStore.showToast('Job saved to your account.', 'success');
      }
    } catch (err) {
      // Roll back optimistic state on server failure
      const rollback = new Set(savedJobIds.value);
      if (wasSaved) {
        rollback.add(jobId);
      } else {
        rollback.delete(jobId);
      }
      savedJobIds.value = rollback;
      uiStore.showToast(extractApiErrorMessage(err, 'Unable to update saved job.'), 'error');
    }
  }

  function isSaved(jobId: number): boolean {
    return savedJobIds.value.has(jobId);
  }

  function removeFilterChip(chip: ActiveFilterChip): void {
    switch (chip.kind) {
      case 'q':
        filters.value.q = '';
        break;
      case 'city':
        filters.value.city = '';
        filters.value.lat = null;
        filters.value.lng = null;
        break;
      case 'area':
        filters.value.lat = null;
        filters.value.lng = null;
        break;
      case 'jobType':
        filters.value.jobType = filters.value.jobType.filter((v) => v !== (chip.value as JobType));
        break;
      case 'workMode':
        filters.value.workMode = filters.value.workMode.filter(
          (v) => v !== (chip.value as WorkMode),
        );
        break;
      case 'experienceLevel':
        filters.value.experienceLevel = filters.value.experienceLevel.filter(
          (v) => v !== (chip.value as ExperienceLevel),
        );
        break;
      case 'skill':
        filters.value.skills = filters.value.skills.filter((v) => v !== chip.value);
        break;
      case 'salaryMin':
        filters.value.salaryMin = null;
        break;
      case 'postedWithin':
        filters.value.postedWithin = '';
        break;
      case 'companyId':
        filters.value.companyId = null;
        break;
    }
    filters.value.page = 1;
    void searchJobs();
  }

  function clearAllFilters(): void {
    filters.value = createDefaultFilters();
    void searchJobs();
  }

  return {
    filters,
    jobs,
    pagination,
    facets,
    allSkills,
    loading,
    error,
    mapPins,
    mapLoading,
    mapError,
    currentJob,
    similarJobs,
    detailLoading,
    detailError,
    activeFilterChips,
    loadSkills,
    loadSavedIds,
    searchJobs,
    fetchMapPins,
    loadJobDetail,
    toggleSavedLocal,
    isSaved,
    removeFilterChip,
    clearAllFilters,
  };
});
