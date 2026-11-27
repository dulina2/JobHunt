import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import JobDetailView from '../views/JobDetailView.vue';
import JobsSearchView from '../views/JobsSearchView.vue';
import LoginView from '../views/LoginView.vue';
import RegisterView from '../views/RegisterView.vue';
import SavedJobsView from '../views/SavedJobsView.vue';
import TrackerView from '../views/TrackerView.vue';
import EmployerDashboardView from '../views/EmployerDashboardView.vue';
import AdminModerationView from '../views/AdminModerationView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: JobsSearchView,
      meta: {
        title: 'JobHunt — Search Vacancies',
      },
    },
    {
      path: '/jobs',
      name: 'jobs',
      component: JobsSearchView,
      meta: {
        title: 'JobHunt — Search Vacancies',
      },
    },
    {
      path: '/jobs/:id',
      name: 'job-detail',
      component: JobDetailView,
      meta: {
        title: 'Job Details — JobHunt',
      },
    },
    {
      path: '/saved',
      name: 'saved-jobs',
      component: SavedJobsView,
      meta: {
        title: 'Saved Jobs — JobHunt',
        requiresAuth: true,
      },
    },
    {
      path: '/tracker',
      name: 'tracker',
      component: TrackerView,
      meta: {
        title: 'Application Tracker — JobHunt',
        requiresAuth: true,
      },
    },
    {
      path: '/employer/dashboard',
      name: 'employer-dashboard',
      component: EmployerDashboardView,
      meta: {
        title: 'Employer Dashboard — JobHunt',
        requiresAuth: true,
        allowedRoles: ['employer', 'admin'],
      },
    },
    {
      path: '/admin/moderation',
      name: 'admin-moderation',
      component: AdminModerationView,
      meta: {
        title: 'Admin Moderation — JobHunt',
        requiresAuth: true,
        allowedRoles: ['admin'],
      },
    },
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: {
        title: 'Sign in — JobHunt',
        guestOnly: true,
      },
    },
    {
      path: '/register',
      name: 'register',
      component: RegisterView,
      meta: {
        title: 'Create Account — JobHunt',
        guestOnly: true,
      },
    },
  ],
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0 };
  },
});

router.beforeEach(async (to) => {
  const authStore = useAuthStore();
  if (!authStore.initialized) {
    await authStore.initSession();
  }

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }

  if (to.meta.allowedRoles && authStore.user) {
    const roles = to.meta.allowedRoles as string[];
    if (!roles.includes(authStore.user.role)) {
      return { name: 'home' };
    }
  }

  if (to.meta.guestOnly && authStore.isAuthenticated) {
    return { name: 'home' };
  }

  return true;
});

router.afterEach((to) => {
  if (typeof to.meta.title === 'string') {
    document.title = to.meta.title;
  }
});

export default router;
