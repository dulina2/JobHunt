import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { extractApiErrorMessage } from '../services/api';
import { applicationsService } from '../services/applications.service';
import { savedJobsService } from '../services/savedJobs.service';
import type { ApplicationItem, ApplicationStatus, SavedJobItem } from '../types/application';
import { useUiStore } from './ui';

export const PIPELINE_STAGES: Array<{
  status: ApplicationStatus;
  label: string;
  accentClass: string;
}> = [
  {
    status: 'saved',
    label: 'Saved',
    accentClass: 'text-slate-700 dark:text-slate-300',
  },
  {
    status: 'applied',
    label: 'Applied',
    accentClass: 'text-indigo-700 dark:text-indigo-300',
  },
  {
    status: 'interview',
    label: 'Interview',
    accentClass: 'text-amber-700 dark:text-amber-300',
  },
  {
    status: 'offer',
    label: 'Offer',
    accentClass: 'text-emerald-700 dark:text-emerald-300',
  },
  {
    status: 'rejected',
    label: 'Rejected',
    accentClass: 'text-rose-700 dark:text-rose-300',
  },
];

export const useApplicationsStore = defineStore('applications', () => {
  const applications = ref<ApplicationItem[]>([]);
  const savedJobs = ref<SavedJobItem[]>([]);

  const loading = ref(false);
  const error = ref('');
  const savedLoading = ref(false);
  const savedError = ref('');
  const submitting = ref(false);
  const updatingId = ref<number | null>(null);

  const byStatus = computed<Record<ApplicationStatus, ApplicationItem[]>>(() => {
    const grouped: Record<ApplicationStatus, ApplicationItem[]> = {
      saved: [],
      applied: [],
      interview: [],
      offer: [],
      rejected: [],
    };
    for (const app of applications.value) {
      grouped[app.status].push(app);
    }
    return grouped;
  });

  const applicationByJobId = computed(() => {
    const map = new Map<number, ApplicationItem>();
    for (const app of applications.value) {
      map.set(app.jobId, app);
    }
    return map;
  });

  async function loadApplications(): Promise<void> {
    loading.value = true;
    error.value = '';
    try {
      applications.value = await applicationsService.listMine();
    } catch (err) {
      error.value = extractApiErrorMessage(err, 'Unable to load your applications.');
    } finally {
      loading.value = false;
    }
  }

  async function loadSavedJobs(): Promise<void> {
    savedLoading.value = true;
    savedError.value = '';
    try {
      savedJobs.value = await savedJobsService.listMine();
    } catch (err) {
      savedError.value = extractApiErrorMessage(err, 'Unable to load your saved jobs.');
    } finally {
      savedLoading.value = false;
    }
  }

  async function applyToJob(payload: {
    jobId: number;
    status?: 'saved' | 'applied';
    coverLetter?: string;
    seekerNotes?: string;
    resumeFile?: File | null;
  }): Promise<ApplicationItem> {
    const uiStore = useUiStore();
    submitting.value = true;
    try {
      const created = await applicationsService.create(payload);
      const idx = applications.value.findIndex((a) => a.id === created.id);
      if (idx >= 0) {
        applications.value[idx] = created;
      } else {
        applications.value.unshift(created);
      }
      uiStore.showToast(
        payload.status === 'saved'
          ? 'Added job to your Saved column.'
          : 'Application submitted and added to your tracker.',
        'success',
      );
      return created;
    } finally {
      submitting.value = false;
    }
  }

  async function moveStage(
    applicationId: number,
    nextStatus: ApplicationStatus,
    note?: string,
  ): Promise<void> {
    const uiStore = useUiStore();
    const index = applications.value.findIndex((a) => a.id === applicationId);
    if (index < 0) return;

    const existing = applications.value[index];
    if (existing.status === nextStatus && !note) return;

    const previousSnapshot = { ...existing };
    applications.value[index] = { ...existing, status: nextStatus };
    updatingId.value = applicationId;

    try {
      const updated = await applicationsService.update(applicationId, {
        status: nextStatus,
        ...(note?.trim() ? { note: note.trim() } : {}),
      });
      applications.value[index] = updated;
      uiStore.showToast(
        `Moved to ${nextStatus.charAt(0).toUpperCase() + nextStatus.slice(1)}.`,
        'success',
      );
    } catch (err) {
      applications.value[index] = previousSnapshot;
      uiStore.showToast(
        extractApiErrorMessage(err, 'Unable to update application stage.'),
        'error',
      );
    } finally {
      updatingId.value = null;
    }
  }

  async function saveNotes(
    applicationId: number,
    seekerNotes: string,
  ): Promise<ApplicationItem | null> {
    const uiStore = useUiStore();
    updatingId.value = applicationId;
    try {
      const updated = await applicationsService.update(applicationId, {
        seekerNotes: seekerNotes.trim() || null,
      });
      const index = applications.value.findIndex((a) => a.id === applicationId);
      if (index >= 0) {
        applications.value[index] = updated;
      }
      uiStore.showToast('Notes saved.', 'success');
      return updated;
    } catch (err) {
      uiStore.showToast(extractApiErrorMessage(err, 'Unable to save notes.'), 'error');
      return null;
    } finally {
      updatingId.value = null;
    }
  }

  async function removeApplication(applicationId: number): Promise<boolean> {
    const uiStore = useUiStore();
    updatingId.value = applicationId;
    try {
      await applicationsService.remove(applicationId);
      applications.value = applications.value.filter((a) => a.id !== applicationId);
      uiStore.showToast('Application removed from tracker.', 'info');
      return true;
    } catch (err) {
      uiStore.showToast(extractApiErrorMessage(err, 'Unable to remove application.'), 'error');
      return false;
    } finally {
      updatingId.value = null;
    }
  }

  async function removeSavedJob(jobId: number): Promise<void> {
    const uiStore = useUiStore();
    const prev = [...savedJobs.value];
    savedJobs.value = savedJobs.value.filter((item) => item.jobId !== jobId);
    try {
      await savedJobsService.unsave(jobId);
      uiStore.showToast('Removed from saved jobs.', 'info');
    } catch (err) {
      savedJobs.value = prev;
      uiStore.showToast(extractApiErrorMessage(err, 'Unable to remove saved job.'), 'error');
    }
  }

  return {
    applications,
    savedJobs,
    loading,
    error,
    savedLoading,
    savedError,
    submitting,
    updatingId,
    byStatus,
    applicationByJobId,
    loadApplications,
    loadSavedJobs,
    applyToJob,
    moveStage,
    saveNotes,
    removeApplication,
    removeSavedJob,
  };
});
