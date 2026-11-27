<script setup lang="ts">
import { ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import { extractApiErrorMessage } from '../services/api';
import { useAuthStore } from '../stores/auth';

const router = useRouter();
const authStore = useAuthStore();

const fullName = ref('');
const email = ref('');
const password = ref('');
const role = ref<'seeker' | 'employer'>('seeker');
const errorMessage = ref('');

const fieldErrors = ref<{ fullName?: string; email?: string; password?: string }>({});

function validate(): boolean {
  const errors: { fullName?: string; email?: string; password?: string } = {};

  if (fullName.value.trim().length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  const pwd = password.value;
  if (
    pwd.length < 10 ||
    !/[a-z]/.test(pwd) ||
    !/[A-Z]/.test(pwd) ||
    !/[0-9]/.test(pwd) ||
    !/[^A-Za-z0-9]/.test(pwd)
  ) {
    errors.password =
      'Use at least 10 characters with uppercase, lowercase, number, and special symbol.';
  }

  fieldErrors.value = errors;
  return Object.keys(errors).length === 0;
}

async function handleSubmit(): Promise<void> {
  errorMessage.value = '';
  if (!validate()) {
    return;
  }

  try {
    await authStore.register({
      fullName: fullName.value.trim(),
      email: email.value.trim().toLowerCase(),
      password: password.value,
      role: role.value,
    });
    await router.push('/');
  } catch (err) {
    errorMessage.value = extractApiErrorMessage(err, 'Unable to create account.');
  }
}

async function handleLinkedIn(): Promise<void> {
  errorMessage.value = '';
  try {
    await authStore.loginWithLinkedIn();
    await router.push('/');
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
        Create your JobHunt account
      </h1>
      <p class="mt-2 text-sm text-slate-600 dark:text-slate-300">
        Join as a job seeker or an employer posting vacancies.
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
        <fieldset>
          <legend class="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Account type
          </legend>
          <div class="mt-2 grid grid-cols-2 gap-3">
            <label
              class="flex cursor-pointer items-center justify-center rounded-xl border px-3 py-2.5 text-sm font-medium transition"
              :class="
                role === 'seeker'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              "
            >
              <input v-model="role" type="radio" value="seeker" class="sr-only" />
              Job Seeker
            </label>
            <label
              class="flex cursor-pointer items-center justify-center rounded-xl border px-3 py-2.5 text-sm font-medium transition"
              :class="
                role === 'employer'
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-200'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              "
            >
              <input v-model="role" type="radio" value="employer" class="sr-only" />
              Employer
            </label>
          </div>
        </fieldset>

        <div>
          <label
            for="register-name"
            class="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Full name
          </label>
          <input
            id="register-name"
            v-model="fullName"
            type="text"
            autocomplete="name"
            required
            class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            :aria-invalid="Boolean(fieldErrors.fullName)"
          />
          <p v-if="fieldErrors.fullName" class="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
            {{ fieldErrors.fullName }}
          </p>
        </div>

        <div>
          <label
            for="register-email"
            class="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Email address
          </label>
          <input
            id="register-email"
            v-model="email"
            type="email"
            autocomplete="email"
            required
            class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            :aria-invalid="Boolean(fieldErrors.email)"
          />
          <p v-if="fieldErrors.email" class="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
            {{ fieldErrors.email }}
          </p>
        </div>

        <div>
          <label
            for="register-password"
            class="block text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Password
          </label>
          <input
            id="register-password"
            v-model="password"
            type="password"
            autocomplete="new-password"
            required
            class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            :aria-invalid="Boolean(fieldErrors.password)"
          />
          <p class="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Minimum 10 characters including uppercase, lowercase, number, and symbol.
          </p>
          <p v-if="fieldErrors.password" class="mt-1 text-xs text-rose-600 dark:text-rose-400">
            {{ fieldErrors.password }}
          </p>
        </div>

        <button
          type="submit"
          :disabled="authStore.loading"
          class="flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {{ authStore.loading ? 'Creating account...' : 'Create account' }}
        </button>
      </form>

      <p class="mt-6 text-center text-sm text-slate-600 dark:text-slate-300">
        Already have an account?
        <RouterLink to="/login" class="font-semibold text-indigo-600 hover:text-indigo-500">
          Sign in
        </RouterLink>
      </p>
    </div>
  </section>
</template>
