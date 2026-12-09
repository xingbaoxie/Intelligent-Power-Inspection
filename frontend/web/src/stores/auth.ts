import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { loginApi, updateProfileApi } from '@/api/auth'
import { ApiError, http } from '@/api/http'
import { loadAppData, stopRealtime } from '@/stores/bootstrap'
import { useUserStore } from '@/stores/user'
import type { AuthSession, MeResponse, ProfileForm, User } from '@/types/auth'
import type { Permission } from '@/utils/permission'
import { loadFromStorage, saveToStorage } from '@/utils/storage'
import { clearRegisteredPointCloudCache } from '@/utils/pointCloudCacheControl'

const SESSION_KEY = 'pi_session'

function withExpires(session: AuthSession, previousExpiresAt?: number): AuthSession {
  return {
    ...session,
    expiresAt: session.expiresAt ?? previousExpiresAt,
  }
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(null)
  const user = ref<User | null>(null)
  const permissions = ref<Permission[]>([])
  const roles = ref<NonNullable<AuthSession['roles']>>([])
  const menus = ref<NonNullable<AuthSession['menus']>>([])
  const ready = ref(false)
  let pendingAccess: Promise<void> | undefined
  let sessionRevision = 0
  const landingPath = computed(() => menus.value.find(item => item.path)?.path ?? '/access-empty')
  const scopes = ref<AuthSession['scopes']>()
  const features = ref<AuthSession['features']>()
  const expiresAt = ref<number | undefined>()

  const isLoggedIn = computed(() => !!token.value && !!user.value)

  function persistSession(session: AuthSession | null) {
    if (session) {
      saveToStorage(SESSION_KEY, session)
    } else {
      localStorage.removeItem(SESSION_KEY)
    }
  }

  function applySession(session: AuthSession) {
    const next = withExpires(session, expiresAt.value)
    token.value = next.token
    user.value = next.user
    permissions.value = Array.isArray(next.permissions) ? (next.permissions as Permission[]) : []
    roles.value = next.roles ?? []
    menus.value = next.menus ?? []
    scopes.value = next.scopes
    features.value = next.features
    expiresAt.value = next.expiresAt
    persistSession({
      ...next,
      permissions: permissions.value,
    })
  }

  function restoreSession() {
    const session = loadFromStorage<AuthSession | null>(SESSION_KEY, null)
    if (!session?.token || !session.user) {
      token.value = null
      user.value = null
      permissions.value = []
      scopes.value = undefined
      features.value = undefined
      expiresAt.value = undefined
      return
    }
    if (session.expiresAt && Date.now() > session.expiresAt) {
      // Access token expired: keep session shell and let http refresh via cookie.
    }
    applySession(session)
    if (typeof http.get === 'function') void refreshMe()
  }

  function clearSession() {
    sessionRevision++
    pendingAccess = undefined
    menus.value = []
    roles.value = []
    ready.value = false
    token.value = null
    user.value = null
    permissions.value = []
    scopes.value = undefined
    features.value = undefined
    expiresAt.value = undefined
    stopRealtime()
    clearRegisteredPointCloudCache()
    persistSession(null)
  }

  async function login(username: string, password: string, remember = false) {
    sessionRevision++
    const session = await loginApi(username, password, remember)
    applySession(session)
    ready.value = true
    await loadAppData()
    return session.user
  }

  async function logout() {
    try {
      // Keep the current Access Token until the server has revoked the refresh session.
      await http.post('/auth/logout')
    } catch {
      // Local logout must still complete when the server is unavailable.
    } finally {
      clearSession()
    }
  }

  function currentSessionBase(): AuthSession | null {
    if (!token.value || !user.value) return null
    return {
      token: token.value,
      user: user.value,
      permissions: permissions.value,
      menus: menus.value,
      roles: roles.value,
      scopes: scopes.value,
      features: features.value,
      expiresAt: expiresAt.value,
    }
  }

  function patchUser(patch: Partial<User>) {
    if (!user.value) return
    user.value = { ...user.value, ...patch }
    const base = currentSessionBase()
    if (base) {
      persistSession(base)
    }
    if (patch.id || user.value.id) {
      useUserStore().syncUser(user.value)
    }
  }

  async function updateProfile(form: ProfileForm) {
    if (!user.value) throw new Error('未登录')
    const updated = await updateProfileApi(user.value.id, form)
    user.value = { ...updated }
    const base = currentSessionBase()
    if (base) {
      persistSession(base)
    }
    useUserStore().syncUser(updated)
    return updated
  }

  function refreshMe(): Promise<void> {
    if (!isLoggedIn.value) return Promise.resolve()
    if (pendingAccess) return pendingAccess
    const revision = sessionRevision
    const refresh = (async () => {
      try {
        const fresh = await http.get<MeResponse>('/auth/me')
        if (revision !== sessionRevision) return
        const base = currentSessionBase()
        if (!base) return
        const stored = loadFromStorage<AuthSession | null>(SESSION_KEY, null)
        applySession({ ...base, ...fresh, token: stored?.token || base.token, expiresAt: stored?.expiresAt ?? base.expiresAt })
        ready.value = true
      } catch (error) {
        if (revision === sessionRevision && error instanceof ApiError && error.status === 401) clearSession()
      }
    })()
    pendingAccess = refresh
    void refresh.finally(() => { if (pendingAccess === refresh) pendingAccess = undefined })
    return refresh
  }

  async function reauth(password: string) {
    const session = await http.post<AuthSession>('/auth/reauth', { password })
    applySession(withExpires(session, expiresAt.value))
    return session
  }

  return {
    token,
    user,
    permissions,
    scopes,
    features,
    roles,
    menus,
    ready,
    landingPath,
    expiresAt,
    isLoggedIn,
    restoreSession,
    clearSession,
    login,
    logout,
    patchUser,
    updateProfile,
    refreshMe,
    reauth,
  }
})

