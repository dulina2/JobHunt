<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { extractApiErrorMessage } from '../services/api';
import { useAuthStore } from '../stores/auth';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const email = ref('');
const password = ref('');
const errorMessage = ref('');
const emailError = ref('');
const passwordError = ref('');

function validate(): boolean {
  emailError.value = '';
  passwordError.value = '';

  if (!email.value.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
    emailError.value = 'Enter a valid email address.';
  }
  if (!password.value) {
    passwordError.value = 'Password is required.';
  }
  return !emailError.value && !passwordError.value;
}

async function handleSubmit(): Promise<void> {
  errorMessage.value = '';
  if (!validate()) {
    return;
  }

  try {
    await authStore.login({
      email: email.value.trim().toLowerCase(),
      password: password.value,
    });
    const rawRedirect = route.query.redirect;
    const safeRedirect =
      typeof rawRedirect === 'string' &&
      rawRedirect.startsWith('/') &&
      !rawRedirect.startsWith('//')
        ? rawRedirect
        : '/';
    await router.push(safeRedirect);
  } catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'Unable to sign in. Please try again.');
  }
}

async function handleLinkedIn(): Promise<void> {
  errorMessage.value = '';
  try {
    await authStore.loginWithLinkedIn();
    const rawRedirect = route.query.redirect;
    const safeRedirect =
      typeof rawRedirect === 'string' &&
      rawRedirect.startsWith('/') &&
      !rawRedirect.startsWith('//')
        ? rawRedirect
        : '/';
    await router.push(safeRedirect);
  } catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'Unable to authenticate with LinkedIn.');
  }
}
</script>

<template>
  <section class="mx-auto max-w-md px-4 py-12 sm:px-6">
    <div
      class="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900"
    >
      <h1 class="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
        Sign in to JobHunt
      </h1>
      <p class="mt-2 text-sm text-slate-600 dark:text-slate-300">
        Access saved roles, applications, and employer tools.
      </p>

      <div
        v-if="errorMessage"
        role="alert"
        class="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-200"
      >
        {{ errorMessage }}
      </div>

      <button
        type="button"
        :disabled="authStore.loading"
        class="mt-6 flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        @click="handleLinkedIn"
      >
        <svg class="h-4 w-4 fill-current text-[#0A66C2]" viewBox="0 0 24 24">
          <path
            d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"
          />
        </svg>
        Continue with LinkedIn
      </button>

      <div class="relative my-6">
        <div class="absolute inset-0 flex items-center">
          <div class="w-full border-t border-slate-200 dark:border-slate-800"></div>
        </div>
        <div class="relative flex justify-center text-xs uppercase">
          <span class="bg-white px-2 text-slate-500 dark:bg-slate-900 dark:text-slate-400"
            >Or with email</span
          >
        </div>
      </div>

      <form class="space-y-5" novalidate @submit.prevent="handleSubmit">
        <div>
          <label
            for="login-email"
            class="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Email address
          </label>
          <input
            id="login-email"
            v-model="email"
            type="email"
            autocomplete="email"
            required
            class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            :aria-invalid="Boolean(emailError)"
          />
          <p v-if="emailError" class="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
            {{ emailError }}
          </p>
        </div>

        <div>
          <label
            for="login-password"
            class="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Password
          </label>
          <input
            id="login-password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
            class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            :aria-invalid="Boolean(passwordError)"
          />
          <p v-if="passwordError" class="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
            {{ passwordError }}
          </p>
        </div>

        <button
          type="submit"
          :disabled="authStore.loading"
          class="flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {{ authStore.loading ? 'Signing in...' : 'Sign in' }}
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-slate-600 dark:text-slate-300">
        New to JobHunt?
        <RouterLink to="/register" class="font-semibold text-indigo-600 hover:text-indigo-500">
          Create an account
        </RouterLink>
      </p>
    </div>
  </section>
</template>
