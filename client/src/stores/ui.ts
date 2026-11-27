import { defineStore } from 'pinia';
import { ref } from 'vue';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

export const useUiStore = defineStore('ui', () => {
  const isDark = ref(false);
  const toasts = ref<ToastItem[]>([]);
  let nextToastId = 1;

  function toggleDarkMode(): void {
    isDark.value = !isDark.value;
    document.documentElement.classList.toggle('dark', isDark.value);
  }

  function dismissToast(id: number): void {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function showToast(message: string, type: ToastType = 'info', durationMs = 4000): void {
    const id = nextToastId++;
    toasts.value.push({ id, message, type });
    if (durationMs > 0) {
      window.setTimeout(() => {
        dismissToast(id);
      }, durationMs);
    }
  }

  return {
    isDark,
    toasts,
    toggleDarkMode,
    showToast,
    dismissToast,
  };
});
