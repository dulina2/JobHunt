<script setup lang="ts">
import { RouterLink, RouterView, useRouter } from 'vue-router';
import ToastRegion from './components/common/ToastRegion.vue';
import { useAuthStore } from './stores/auth';
import { useUiStore } from './stores/ui';

const router = useRouter();
const uiStore = useUiStore();
const authStore = useAuthStore();

async function handleLogout(): Promise<void> {
  await authStore.logout();
  await router.push('/');
}
</script>

<template>
  <div
    class="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
  >
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-indigo-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
    >
      Skip to main content
    </a>

    <header
      class="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90"
    >
      <div
        class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8"
      >
        <RouterLink
          to="/"
          class="flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight whitespace-nowrap text-slate-900 dark:text-white"
        >
          <span>JobHunt</span>
        </RouterLink>

        <nav aria-label="Primary navigation" class="flex items-center gap-3 sm:gap-5">
          <RouterLink
            to="/jobs"
            class="text-sm font-medium whitespace-nowrap text-slate-600 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            Find Jobs
          </RouterLink>

          <RouterLink
            v-if="authStore.isAuthenticated"
            to="/saved"
            class="text-sm font-medium whitespace-nowrap text-slate-600 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            Saved
          </RouterLink>

          <RouterLink
            v-if="authStore.isAuthenticated && authStore.user?.role !== 'employer'"
            to="/tracker"
            class="text-sm font-medium whitespace-nowrap text-slate-600 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            Tracker
          </RouterLink>

          <RouterLink
            v-if="
              authStore.isAuthenticated &&
              (authStore.user?.role === 'employer' || authStore.user?.role === 'admin')
            "
            to="/employer/dashboard"
            class="text-sm font-medium whitespace-nowrap text-slate-600 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            Employer
          </RouterLink>

          <RouterLink
            v-if="authStore.isAuthenticated && authStore.user?.role === 'admin'"
            to="/admin/moderation"
            class="text-sm font-medium whitespace-nowrap text-slate-600 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            Moderation
          </RouterLink>

          <template v-if="authStore.isAuthenticated && authStore.user">
            <span
              class="hidden text-sm font-medium whitespace-nowrap text-slate-700 sm:inline dark:text-slate-200"
            >
              {{ authStore.user.fullName }}
            </span>
            <button
              type="button"
              class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              @click="handleLogout"
            >
              Sign out
            </button>
          </template>
          <template v-else>
            <RouterLink
              to="/login"
              class="text-sm font-medium whitespace-nowrap text-slate-600 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            >
              Sign in
            </RouterLink>
            <RouterLink
              to="/register"
              class="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap text-white transition hover:bg-indigo-700"
            >
              Get started
            </RouterLink>
          </template>

          <button
            type="button"
            class="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            :aria-pressed="uiStore.isDark"
            @click="uiStore.toggleDarkMode"
          >
            {{ uiStore.isDark ? 'Light' : 'Dark' }}
          </button>
        </nav>
      </div>
    </header>

    <main id="main-content" class="flex-1">
      <RouterView />
    </main>

    <ToastRegion />

    <footer class="border-t border-slate-200 bg-white py-6 dark:border-slate-800 dark:bg-slate-900">
      <div
        class="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8 dark:text-slate-400"
      >
        <p>JobHunt — Job Search & Application Tracking Platform</p>
        <p>Built with Vue 3, Express, MySQL 8, and Elasticsearch 8</p>
      </div>
    </footer>
  </div>
</template>
