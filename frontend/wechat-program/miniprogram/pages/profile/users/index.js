const api = require('../../../services/index')
const { syncTabBar, refreshTabBarBadges } = require('../../../utils/tab-page')
const { formatDateTimeShort } = require('../../../utils/date-time')

Page({
  data: {
    users: [],
    loading: false,
  },

  onShow() {
    const app = getApp()
    if (!app.requireAuth('/pages/profile/users/index')) return
    if (!app.requirePermission('user:manage')) return
    if (typeof wx.hideHomeButton === 'function') wx.hideHomeButton()
    syncTabBar(this)
    refreshTabBarBadges(this)
    this.load()
  },

  decorate(account, currentUserId) {
    const {user, roles} = account
    const enabled = user.enabled !== false
    return {
      ...user,
      roleLabel: roles.map(role => role.name).join('、') || '未分配',
      enabled,
      statusLabel: enabled ? '已启用' : '已禁用',
      createdLabel: formatDateTimeShort(user.createdAt),
      isSelf: user.id === currentUserId,
    }
  },

  async load() {
    this.setData({ loading: true })
    try {
      const currentUserId = getApp().globalData.user.id
      const list = await api.listUsers()
      const users = list
        .slice()
        .sort((a, b) => new Date(a.user.createdAt) - new Date(b.user.createdAt))
        .map((u) => this.decorate(u, currentUserId))
      this.setData({ users })
    } catch (e) {
      wx.showToast({ title: e.message || '加载失败', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  toggleEnabled(e) {
    const { id } = e.currentTarget.dataset
    const currentlyEnabled = e.currentTarget.dataset.enabled === true || e.currentTarget.dataset.enabled === 'true'
    const nextEnabled = !currentlyEnabled
    wx.showModal({
      title: nextEnabled ? '启用用户' : '禁用用户',
      content: nextEnabled ? '确认启用该用户？' : '禁用后该用户将无法登录系统，确认禁用？',
      confirmColor: nextEnabled ? '#1768f2' : '#f04438',
      success: (res) => {
        if (!res.confirm) return
        api.toggleUserEnabled(id, nextEnabled)
          .then(() => {
            wx.showToast({ title: nextEnabled ? '已启用' : '已禁用' })
            this.load()
          })
          .catch((err) => {
            wx.showToast({ title: err.message || '操作失败', icon: 'none' })
          })
      },
    })
  },
})
