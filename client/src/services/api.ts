import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '../stores/auth';

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const authStore = useAuthStore();

  if (authStore.accessToken) {
    config.headers.Authorization = `Bearer ${authStore.accessToken}`;
  }

  const method = config.method?.toUpperCase();
  if (method && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && authStore.csrfToken) {
    config.headers['X-CSRF-Token'] = authStore.csrfToken;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalConfig = error.config as RetryableConfig | undefined;
    const status = error.response?.status;
    const url = originalConfig?.url ?? '';

    const isAuthLifecycleRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout');

    if (status === 401 && originalConfig && !originalConfig._retry && !isAuthLifecycleRoute) {
      originalConfig._retry = true;
      const authStore = useAuthStore();
      const refreshed = await authStore.refreshSession();
      if (refreshed && authStore.accessToken) {
        originalConfig.headers.Authorization = `Bearer ${authStore.accessToken}`;
        return apiClient(originalConfig);
      }
    }

    return Promise.reject(error);
  },
);

export function extractApiErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      { error?: { message?: string; details?: Array<{ message?: string }> } } | undefined;
    const detail = data?.error?.details?.[0]?.message;
    if (detail) {
      return detail;
    }
    if (data?.error?.message) {
      return data.error.message;
    }
  }
  return fallback;
}
