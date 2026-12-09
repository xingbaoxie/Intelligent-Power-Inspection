const { hasPermission } = require('../utils/permission')
const { resolveSession } = require('../utils/session-user')

const TAB_DASHBOARD = {
  pagePath: '/pages/dashboard/index',
  text: '首页',
  iconPath: '/assets/tabbar/dashboard.png',
  selectedIconPath: '/assets/tabbar/dashboard-active.png',
}

const TAB_MONITOR = {
  pagePath: '/pages/monitor/index',
  text: '监控',
  iconPath: '/assets/tabbar/monitor.png',
  selectedIconPath: '/assets/tabbar/monitor-active.png',
}

const TAB_WORKORDERS = {
  pagePath: '/pages/workorders/index',
  text: '工单',
  iconPath: '/assets/tabbar/workorders.png',
  selectedIconPath: '/assets/tabbar/workorders-active.png',
}

const TAB_ALARMS = {
  pagePath: '/pages/alarms/index',
  text: '告警',
  iconPath: '/assets/tabbar/alarms.png',
  selectedIconPath: '/assets/tabbar/alarms-active.png',
}

const TAB_TASKS = {
  pagePath: '/pages/tasks/index',
  text: '任务',
  iconPath: '/assets/tabbar/schedule.png',
  selectedIconPath: '/assets/tabbar/schedule-active.png',
}

const TAB_USERS = {
  pagePath: '/pages/profile/users/index',
  text: '用户',
  iconPath: '/assets/tabbar/users.png',
  selectedIconPath: '/assets/tabbar/users-active.png',
}

const TAB_PROFILE = {
  pagePath: '/pages/profile/info/index',
  text: '我的',
  iconPath: '/assets/tabbar/profile.png',
  selectedIconPath: '/assets/tabbar/profile-active.png',
}

/** 管理员/调度员告警中心（非底部 Tab，带仿底栏） */
const ADMIN_ALARMS_PAGE = '/pages/alarms/center/index'

/**
 * app.json tabBar.list — 原生 Tab 槽位（最多 5 个）：总览/监控/用户/工单/我的
 * 观察员「告警」、调度员「任务」走 reLaunch + inline-tab-bar
 */
const NATIVE_TAB_PATHS = [
  TAB_DASHBOARD.pagePath,
  TAB_MONITOR.pagePath,
  TAB_USERS.pagePath,
  TAB_WORKORDERS.pagePath,
  TAB_PROFILE.pagePath,
]

const TAB_PAGE_PATHS = [
  ...NATIVE_TAB_PATHS,
  TAB_ALARMS.pagePath,
  ADMIN_ALARMS_PAGE,
  TAB_TASKS.pagePath,
]

function normalizePath(url) {
  const path = String(url || '').split('?')[0]
  if (!path) return ''
  return path.startsWith('/') ? path : `/${path}`
}

function isNativeTabPage(url) {
  const path = normalizePath(url)
  if (!path) return false
  return NATIVE_TAB_PATHS.some((p) => path === p || path.endsWith(p.replace(/^\//, '')))
}

const MODULE_TABS = [
  [TAB_DASHBOARD, '/dashboard', ['page:dashboard', 'task:view']],
  [TAB_WORKORDERS, '/workorders', ['page:workorders', 'workorder:view']],
  [TAB_MONITOR, '/monitor', ['page:monitor', 'task:view']],
  [TAB_ALARMS, '/alarms', ['page:alarms', 'task:view']],
  [TAB_TASKS, '/tasks', ['page:tasks', 'task:view']],
  [TAB_USERS, '/users', ['page:users', 'user:manage']],
]

function requiredForPath(url) {
  const path = normalizePath(url)
  if (path.startsWith('/pages/notifications/')) return ['page:notifications']
  for (const [tab, , codes] of MODULE_TABS) {
    const prefix = tab.pagePath.replace(/index$/, '')
    if (path.startsWith(prefix)) return codes
  }
  return []
}

function getTabList(permissions) {
  const menus = resolveSession().menus ?? []
  const pathOrder = menus.filter(menu => menu.path).map(menu => menu.path)
  const visible = MODULE_TABS
    .filter(([, path, codes]) => pathOrder.includes(path) && codes.every(code => hasPermission(permissions, code)))
    .sort((left, right) => pathOrder.indexOf(left[1]) - pathOrder.indexOf(right[1]))
  return [...visible.map(([tab, path]) => {
    const menu = menus.find(item => item.path === path)
    return { ...tab, text: menu?.name ?? tab.text }
  }), TAB_PROFILE]
}

function isUserTabPage(url, permissions, role) {
  const path = normalizePath(url)
  return getTabList(permissions, role).some((t) => t.pagePath === path)
}

function canSwitchTab(url, permissions, role) {
  return isNativeTabPage(url) && isUserTabPage(url, permissions, role)
}

function currentPagePath() {
  const pages = getCurrentPages()
  if (!pages.length) return ''
  const route = pages[pages.length - 1].route || ''
  return normalizePath(route.startsWith('/') ? route : `/${route}`)
}

function resolveTarget(url, permissions, role) {
  const raw = String(url || '')
  const path = normalizePath(raw)
  const query = raw.includes('?') ? raw.slice(raw.indexOf('?')) : ''
  let targetPath = path
  if (!path || requiredForPath(path).some(code => !hasPermission(permissions, code))) {
    targetPath = getTabList(permissions)[0].pagePath
  } else if (path === TAB_ALARMS.pagePath && hasPermission(permissions, 'workorder:create')) {
    targetPath = ADMIN_ALARMS_PAGE
  }
  return `${targetPath}${query}`
}

let navLockUntil = 0
let lastNavTarget = ''

function shouldSkipNav(target) {
  const targetPath = normalizePath(target)
  if (targetPath === currentPagePath()) return true
  const now = Date.now()
  if (target === lastNavTarget && now < navLockUntil) return true
  lastNavTarget = target
  navLockUntil = now + 700
  return false
}

function preloadTabBarIcons(permissions, role) {
  const list = getTabList(permissions, role)
  const urls = [...new Set(
    list.flatMap((t) => [t.iconPath, t.selectedIconPath].filter(Boolean)),
  )]
  if (!urls.length) return Promise.resolve()
  return Promise.all(urls.map((src) => new Promise((resolve) => {
    wx.getImageInfo({ src, success: resolve, fail: resolve })
  })))
}

/** 登录/自动登录进入主界面：优先 switchTab，虚拟 Tab 用 reLaunch；延迟到首屏就绪避免 appLaunch 栈错误 */
function enterMainApp(url, permissions, role) {
  const target = resolveTarget(url, permissions, role)
  const targetPath = normalizePath(target)
  if (shouldSkipNav(target)) return Promise.resolve()
  return preloadTabBarIcons(permissions, role).then(() => new Promise((resolve) => {
    const navigate = () => {
      const done = () => {
        try {
          const app = getApp()
          if (app?.applyTabBarBadges) app.applyTabBarBadges()
          if (app?.refreshBadges) app.refreshBadges()
        } catch {
          // ignore
        }
        resolve()
      }
      // 登录后 reLaunch 清栈，避免上一账号的仿底栏/页面栈残留导致底栏角色错乱
      wx.reLaunch({ url: target, complete: done })
    }
    if (typeof wx.nextTick === 'function') wx.nextTick(navigate)
    else setTimeout(navigate, 50)
  }))
}

function openPage(url, permissions, role) {
  const target = resolveTarget(url, permissions, role)
  const targetPath = normalizePath(target)
  if (shouldSkipNav(target)) return
  if (canSwitchTab(targetPath, permissions, role)) {
    wx.switchTab({ url: target })
  } else if (isUserTabPage(targetPath, permissions, role)) {
    // 仿 Tab 页用 reLaunch，避免 navigateTo 产生返回键
    wx.reLaunch({ url: target })
  } else {
    wx.navigateTo({ url: target })
  }
}

function isTabPage(url) {
  const path = normalizePath(url)
  if (!path) return false
  return TAB_PAGE_PATHS.some((p) => path === p || path.endsWith(p.replace(/^\//, '')))
}

module.exports = {
  getTabList,
  isTabPage,
  isNativeTabPage,
  isUserTabPage,
  canSwitchTab,
  enterMainApp,
  preloadTabBarIcons,
  openPage,
  NATIVE_TAB_PATHS,
  requiredForPath,
  ADMIN_ALARMS_PAGE,
  TAB_ALARMS,
  TAB_USERS,
}
