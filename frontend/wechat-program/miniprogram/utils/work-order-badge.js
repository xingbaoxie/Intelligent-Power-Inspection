const { hasPermission } = require('./permission')
const { isWorkOrderUnassigned } = require('./work-order')
const { isWorkOrderAssignee } = require('./work-order-permission')

function countWorkOrderBadge(orders, user, permissions) {
  if (!user || !hasPermission(permissions, 'workorder:view')) return 0
  const review = hasPermission(permissions, 'workorder:review') ? orders.filter(o => o.status === 'REVIEW').length : 0
  if (hasPermission(permissions, 'workorder:process')) {
    const visible = orders
    const pool = visible.filter((o) => isWorkOrderUnassigned(o) && o.status === 'PENDING').length
    const mine = visible.filter((o) => isWorkOrderAssignee(o, user) && o.status === 'PROCESSING').length
    return pool + mine + review
  }
  return review
}

module.exports = { countWorkOrderBadge }
