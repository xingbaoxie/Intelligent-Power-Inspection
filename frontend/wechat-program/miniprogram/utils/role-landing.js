const { getTabList } = require('../config/tab-bar')
function getRoleLandingPath(permissions) {
  return getTabList(permissions)[0].pagePath
}
module.exports = { getRoleLandingPath }
