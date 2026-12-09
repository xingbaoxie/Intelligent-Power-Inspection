import type { Router } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { hasPermission } from '@/utils/permission'

export function setupRouterGuards(router: Router) {
  router.beforeEach(async (to) => {
    const auth = useAuthStore()
    if (auth.isLoggedIn && !auth.ready) await auth.refreshMe()
    const requiresAuth = to.matched.some(record => record.meta.requiresAuth)
    if (to.meta.public === true && auth.isLoggedIn) return { path: auth.landingPath }
    if (requiresAuth && !auth.isLoggedIn) return { path: '/login', query: { redirect: to.fullPath } }
    if (requiresAuth && !auth.permissions.length && to.path !== '/access-empty' && !to.path.startsWith('/profile')) {
      return { path: '/access-empty' }
    }
    if (to.matched.some(({ meta }) => meta.permissions?.some(code => !hasPermission(auth.permissions, code)))) {
      return { path: '/403' }
    }
    return true
  })
}
