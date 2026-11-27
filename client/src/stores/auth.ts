import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { apiClient } from '../services/api';

export type UserRole = 'seeker' | 'employer' | 'admin';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl: string | null;
  createdAt: string;
}

interface AuthSessionResponse {
  data: {
    user: AuthUser;
    accessToken: string;
    csrfToken: string;
  };
}

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null);
  // Held strictly in JS memory — never stored in localStorage/sessionStorage
  const accessToken = ref<string | null>(null);
  const csrfToken = ref<string | null>(null);
  const initialized = ref(false);
  const loading = ref(false);

  const isAuthenticated = computed(() => Boolean(user.value && accessToken.value));
  let pendingRefresh: Promise<boolean> | null = null;

  async function ensureCsrfToken(): Promise<string | null> {
    if (csrfToken.value) {
      return csrfToken.value;
    }
    try {
      const { data } = await apiClient.get<{ data: { csrfToken: string } }>('/auth/csrf');
      csrfToken.value = data.data.csrfToken;
      return csrfToken.value;
    } catch {
      return null;
    }
  }

  async function refreshSession(): Promise<boolean> {
    if (pendingRefresh) {
      return pendingRefresh;
    }

    pendingRefresh = (async () => {
      try {
        await ensureCsrfToken();
        const { data } = await apiClient.post<AuthSessionResponse>('/auth/refresh');
        user.value = data.data.user;
        accessToken.value = data.data.accessToken;
        csrfToken.value = data.data.csrfToken;
        return true;
      } catch {
        user.value = null;
        accessToken.value = null;
        return false;
      } finally {
        pendingRefresh = null;
      }
    })();

    return pendingRefresh;
  }

  async function initSession(): Promise<void> {
    if (initialized.value) {
      return;
    }
    initialized.value = true;
    await refreshSession();
  }

  async function register(payload: {
    email: string;
    fullName: string;
    password: string;
    role: 'seeker' | 'employer';
  }): Promise<void> {
    loading.value = true;
    try {
      const { data } = await apiClient.post<AuthSessionResponse>('/auth/register', payload);
      user.value = data.data.user;
      accessToken.value = data.data.accessToken;
      csrfToken.value = data.data.csrfToken;
    } finally {
      loading.value = false;
    }
  }

  async function login(payload: { email: string; password: string }): Promise<void> {
    loading.value = true;
    try {
      const { data } = await apiClient.post<AuthSessionResponse>('/auth/login', payload);
      user.value = data.data.user;
      accessToken.value = data.data.accessToken;
      csrfToken.value = data.data.csrfToken;
    } finally {
      loading.value = false;
    }
  }

  async function logout(): Promise<void> {
    loading.value = true;
    try {
      await ensureCsrfToken();
      await apiClient.post('/auth/logout');
    } catch {
      // Always clear in-memory session state even if server call fails
    } finally {
      user.value = null;
      accessToken.value = null;
      loading.value = false;
    }
  }

  async function loginWithLinkedIn(): Promise<void> {
    loading.value = true;
    try {
      const redirectUri = `${window.location.origin}/api/v1/auth/linkedin/callback`;
      const { data } = await apiClient.get<{ data: { url: string } }>(
        `/auth/linkedin/url?redirect_uri=${encodeURIComponent(redirectUri)}`,
      );

      const authWindow = window.open(data.data.url, 'linkedin_oauth', 'width=600,height=700');
      if (!authWindow) {
        throw new Error('Popup blocked. Please allow popups to sign in with LinkedIn.');
      }

      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => {
          window.removeEventListener('message', handleMessage);
          authWindow.close();
          reject(new Error('LinkedIn authentication timed out'));
        }, 120_000);

        const handleMessage = (event: MessageEvent) => {
          const origin = event.origin;
          if (
            !origin.endsWith('.run.app') &&
            !origin.includes('localhost') &&
            !origin.includes('127.0.0.1')
          ) {
            return;
          }
          if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
            clearTimeout(timeout);
            window.removeEventListener('message', handleMessage);
            resolve();
          }
        };

        window.addEventListener('message', handleMessage);
      });

      await refreshSession();
    } finally {
      loading.value = false;
    }
  }

  return {
    user,
    accessToken,
    csrfToken,
    initialized,
    loading,
    isAuthenticated,
    ensureCsrfToken,
    initSession,
    register,
    login,
    loginWithLinkedIn,
    refreshSession,
    logout,
  };
});
