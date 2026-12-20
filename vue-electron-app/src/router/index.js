import Vue from 'vue'
import Router from 'vue-router'
import store from '../store'

Vue.use(Router)

const routes = [
  {
    path: '/user-center',
    name: 'user-center',
    component: () => import('../views/UserCenterView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/contact-us',
    name: 'contact-us',
    component: () => import('../views/ContactUsView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/system-settings',
    name: 'system-settings',
    component: () => import('../views/SystemSettingsView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    meta: { guest: true }
  },
  {
    path: '/',
    name: 'home',
    redirect: { name: 'quick-video-translate' },
    meta: { requiresAuth: true }
  },
  {
    path: '/quick-video-translate',
    name: 'quick-video-translate',
    component: () => import('../views/QuickVideoTranslateView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/quick-video-translate/new',
    name: 'quick-video-translate-new',
    component: () => import('../views/QuickVideoTranslateCreateView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/professional-refinement',
    name: 'professional-refinement',
    component: () => import('../views/ProfessionalRefinementView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/quick-video-translate/:id/tasks',
    name: 'quick-video-translate-tasks',
    component: () => import('../views/QuickVideoTranslateTasksView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/subtitle-translate',
    name: 'subtitle-translate',
    component: () => import('../views/QuickSubtitleTranslateView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/subtitle-translate/create',
    name: 'subtitle-translate-create',
    component: () => import('../views/QuickSubtitleTranslateCreateView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/video-audio-remove',
    name: 'video-audio-remove',
    component: () => import('../views/VideoAudioRemoveView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/video-audio-remove/create',
    name: 'video-audio-remove-create',
    component: () => import('../views/VideoAudioRemoveCreateView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/subtitle-erase',
    name: 'subtitle-erase',
    component: () => import('../views/SubtitleEraseView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/subtitle-erase/create',
    name: 'subtitle-erase-create',
    component: () => import('../views/SubtitleEraseCreateView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/video-translate',
    name: 'video-translate',
    component: () => import('../views/HomeView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/project/new',
    name: 'new-project',
    component: () => import('../views/NewProjectView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/project/:id',
    name: 'project-detail',
    component: () => import('../views/ProjectDetailView.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/project/:projectId/video/:videoId/edit',
    name: 'video-edit',
    component: () => import('../views/VideoEditView.vue'),
    meta: { requiresAuth: true }
  }
]

const router = new Router({
  mode: 'hash',
  routes
})

router.beforeEach((to, from, next) => {
  const loggedIn = store.getters.isLoggedIn

  if (to.meta.requiresAuth && !loggedIn) {
    next({ name: 'login' })
  } else if (to.meta.guest && loggedIn) {
    next({ name: 'home' })
  } else {
    next()
  }
})

export default router
