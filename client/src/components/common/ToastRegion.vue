<script setup lang="ts">
import { useUiStore } from '../../stores/ui';

const uiStore = useUiStore();
</script>

<template>
  <div
    aria-live="polite"
    aria-atomic="false"
    class="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2"
  >
    <div
      v-for="toast in uiStore.toasts"
      :key="toast.id"
      role="status"
      class="pointer-events-auto flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm shadow-md transition"
      :class="
        toast.type === 'success'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/90 dark:text-emerald-100'
          : toast.type === 'error'
            ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/90 dark:text-rose-100'
            : 'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
      "
    >
      <p class="leading-snug font-medium">{{ toast.message }}</p>
      <button
        type="button"
        class="shrink-0 rounded-md px-1.5 py-0.5 text-xs font-semibold opacity-75 hover:opacity-100"
        aria-label="Dismiss notification"
        @click="uiStore.dismissToast(toast.id)"
      >
        &times;
      </button>
    </div>
  </div>
</template>
