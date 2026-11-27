<script setup lang="ts">
import { onMounted, ref } from 'vue';
import {
  adminService,
  type AdminCompany,
  type AdminJob,
  type AuditLog,
} from '../services/admin.service';
import { extractApiErrorMessage } from '../services/api';
import { formatRelativeDate } from '../utils/formatters';

const activeTab = ref<'jobs' | 'companies' | 'audit'>('jobs');
const jobs = ref<AdminJob[]>([]);
const companies = ref<AdminCompany[]>([]);
const auditLogs = ref<AuditLog[]>([]);
const loading = ref(false);
const errorMessage = ref('');
const successMessage = ref('');

async function loadData() {
  loading.value = true;
  errorMessage.value = '';
  try {
    if (activeTab.value === 'jobs') {
      const res = await adminService.listJobs(1, 30);
      jobs.value = res.items;
    } else if (activeTab.value === 'companies') {
      companies.value = await adminService.listCompanies();
    } else if (activeTab.value === 'audit') {
      auditLogs.value = await adminService.listAuditLogs();
    }
  } catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'Failed to load moderation data.');
  } finally {
    loading.value = false;
  }
}

async function handleJobStatusChange(jobId: number, status: string) {
  errorMessage.value = '';
  successMessage.value = '';
  try {
    await adminService.updateJobStatus(jobId, status);
    successMessage.value = `Job #${jobId} status updated to ${status}.`;
    await loadData();
  } catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'Failed to update job status.');
  }
}

async function handleCompanyVerification(companyId: number, isVerified: boolean) {
  errorMessage.value = '';
  successMessage.value = '';
  try {
    await adminService.updateCompanyVerification(companyId, isVerified);
    successMessage.value = `Company #${companyId} verification updated.`;
    await loadData();
  } catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'Failed to update company verification.');
  }
}

function switchTab(tab: 'jobs' | 'companies' | 'audit') {
  activeTab.value = tab;
  void loadData();
}

onMounted(() => {
  void loadData();
});
</script>

<template>
  <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
    <div>
      <h1 class="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
        Admin Moderation Panel
      </h1>
      <p class="mt-1 text-sm text-slate-600 dark:text-slate-300">
        Review job postings, manage company verification badges, and inspect system audit logs.
      </p>
    </div>

    <div
      v-if="errorMessage"
      role="alert"
      class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-200"
    >
      {{ errorMessage }}
    </div>

    <div
      v-if="successMessage"
      role="status"
      class="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-200"
    >
      {{ successMessage }}
    </div>

    <!-- Tabs -->
    <div class="border-b border-slate-200 dark:border-slate-800">
      <nav class="-mb-px flex space-x-6">
        <button
          type="button"
          class="border-b-2 pb-3 text-sm font-semibold transition"
          :class="
            activeTab === 'jobs'
              ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
          "
          @click="switchTab('jobs')"
        >
          Job Moderation Queue
        </button>
        <button
          type="button"
          class="border-b-2 pb-3 text-sm font-semibold transition"
          :class="
            activeTab === 'companies'
              ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
          "
          @click="switchTab('companies')"
        >
          Company Verification
        </button>
        <button
          type="button"
          class="border-b-2 pb-3 text-sm font-semibold transition"
          :class="
            activeTab === 'audit'
              ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
          "
          @click="switchTab('audit')"
        >
          Security Audit Logs
        </button>
      </nav>
    </div>

    <!-- Tab 1: Jobs Queue -->
    <div
      v-if="activeTab === 'jobs'"
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div v-if="loading" class="px-6 py-12 text-center text-sm text-slate-500">
        Loading jobs...
      </div>
      <div v-else-if="jobs.length === 0" class="px-6 py-12 text-center text-sm text-slate-500">
        No jobs found in moderation queue.
      </div>
      <div v-else class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
          <thead
            class="bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:bg-slate-800/50 dark:text-slate-400"
          >
            <tr>
              <th class="px-6 py-3">Role & Company</th>
              <th class="px-6 py-3">Posted By</th>
              <th class="px-6 py-3">Status</th>
              <th class="px-6 py-3">Created</th>
              <th class="px-6 py-3 text-right">Moderation Action</th>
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
              <td class="px-6 py-4 text-xs font-mono text-slate-600 dark:text-slate-300">
                {{ job.postedBy }}
              </td>
              <td class="px-6 py-4">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize"
                  :class="
                    job.status === 'open'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : job.status === 'removed'
                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  "
                >
                  {{ job.status }}
                </span>
              </td>
              <td class="px-6 py-4 text-xs text-slate-500 dark:text-slate-400">
                {{ formatRelativeDate(job.createdAt) }}
              </td>
              <td class="px-6 py-4 text-right">
                <select
                  :value="job.status"
                  class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  @change="
                    (e) => handleJobStatusChange(job.id, (e.target as HTMLSelectElement).value)
                  "
                >
                  <option value="open">Open</option>
                  <option value="paused">Paused</option>
                  <option value="closed">Closed</option>
                  <option value="removed">Remove (Flag)</option>
                </select>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Tab 2: Companies Verification -->
    <div
      v-if="activeTab === 'companies'"
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div v-if="loading" class="px-6 py-12 text-center text-sm text-slate-500">
        Loading companies...
      </div>
      <div v-else-if="companies.length === 0" class="px-6 py-12 text-center text-sm text-slate-500">
        No companies registered.
      </div>
      <div v-else class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-800">
          <thead
            class="bg-slate-50 text-xs font-semibold text-slate-500 uppercase dark:bg-slate-800/50 dark:text-slate-400"
          >
            <tr>
              <th class="px-6 py-3">Company Name</th>
              <th class="px-6 py-3">Owner Email</th>
              <th class="px-6 py-3">Verified Status</th>
              <th class="px-6 py-3 text-right">Toggle Verification</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 dark:divide-slate-800">
            <tr
              v-for="comp in companies"
              :key="comp.id"
              class="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
            >
              <td class="px-6 py-4">
                <p class="font-semibold text-slate-900 dark:text-white">{{ comp.name }}</p>
                <p class="text-xs text-slate-500 dark:text-slate-400">slug: {{ comp.slug }}</p>
              </td>
              <td class="px-6 py-4 text-xs font-mono text-slate-600 dark:text-slate-300">
                {{ comp.ownerEmail }}
              </td>
              <td class="px-6 py-4">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
                  :class="
                    comp.isVerified
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                  "
                >
                  {{ comp.isVerified ? 'Verified' : 'Unverified' }}
                </span>
              </td>
              <td class="px-6 py-4 text-right">
                <button
                  type="button"
                  class="rounded-lg px-3 py-1.5 text-xs font-semibold shadow-xs transition"
                  :class="
                    comp.isVerified
                      ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  "
                  @click="handleCompanyVerification(comp.id, !comp.isVerified)"
                >
                  {{ comp.isVerified ? 'Revoke Verification' : 'Verify Company' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Tab 3: Audit Logs -->
    <div
      v-if="activeTab === 'audit'"
      class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div v-if="loading" class="px-6 py-12 text-center text-sm text-slate-500">
        Loading audit logs...
      </div>
      <div v-else-if="auditLogs.length === 0" class="px-6 py-12 text-center text-sm text-slate-500">
        No audit log entries recorded.
      </div>
      <div v-else class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-left text-xs dark:divide-slate-800">
          <thead
            class="bg-slate-50 font-semibold text-slate-500 uppercase dark:bg-slate-800/50 dark:text-slate-400"
          >
            <tr>
              <th class="px-4 py-3">Timestamp</th>
              <th class="px-4 py-3">User</th>
              <th class="px-4 py-3">Action</th>
              <th class="px-4 py-3">Entity</th>
              <th class="px-4 py-3">Details</th>
              <th class="px-4 py-3">IP Address</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 font-mono dark:divide-slate-800">
            <tr
              v-for="log in auditLogs"
              :key="log.id"
              class="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
            >
              <td class="px-4 py-3 text-slate-500 whitespace-nowrap">
                {{ formatRelativeDate(log.createdAt) }}
              </td>
              <td class="px-4 py-3 text-slate-800 dark:text-slate-200">{{ log.userEmail }}</td>
              <td class="px-4 py-3 font-semibold text-indigo-600 dark:text-indigo-400">
                {{ log.action }}
              </td>
              <td class="px-4 py-3 text-slate-600 dark:text-slate-300">
                {{ log.entityType }} #{{ log.entityId ?? '-' }}
              </td>
              <td class="px-4 py-3 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                {{ log.details ?? '-' }}
              </td>
              <td class="px-4 py-3 text-slate-500">{{ log.ipAddress ?? 'N/A' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
