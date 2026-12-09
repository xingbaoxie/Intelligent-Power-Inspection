CREATE TABLE rbac_roles (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  description VARCHAR(500) NOT NULL,
  builtin BOOLEAN NOT NULL,
  enabled BOOLEAN NOT NULL
);
CREATE TABLE rbac_permissions (
  code VARCHAR(64) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  module VARCHAR(100) NOT NULL,
  kind VARCHAR(20) NOT NULL,
  description VARCHAR(500) NOT NULL
);
CREATE TABLE rbac_user_roles (
  user_id VARCHAR(64) NOT NULL,
  role_id VARCHAR(64) NOT NULL,
  PRIMARY KEY (user_id, role_id),
  FOREIGN KEY (user_id) REFERENCES app_users(id),
  FOREIGN KEY (role_id) REFERENCES rbac_roles(id)
);
CREATE INDEX idx_rbac_user_roles_role ON rbac_user_roles (role_id);
CREATE TABLE rbac_role_permissions (
  role_id VARCHAR(64) NOT NULL,
  permission_code VARCHAR(64) NOT NULL,
  PRIMARY KEY (role_id, permission_code),
  FOREIGN KEY (role_id) REFERENCES rbac_roles(id),
  FOREIGN KEY (permission_code) REFERENCES rbac_permissions(code)
);
CREATE TABLE rbac_menus (
  id VARCHAR(64) PRIMARY KEY,
  parent_id VARCHAR(64),
  name VARCHAR(100) NOT NULL,
  icon VARCHAR(64),
  route_key VARCHAR(64) UNIQUE,
  sort_order INT NOT NULL,
  visible BOOLEAN NOT NULL,
  access_permission_code VARCHAR(64),
  FOREIGN KEY (parent_id) REFERENCES rbac_menus(id),
  FOREIGN KEY (access_permission_code) REFERENCES rbac_permissions(code)
);
CREATE TABLE rbac_audit_events (
  id VARCHAR(64) PRIMARY KEY,
  actor_id VARCHAR(64) NOT NULL,
  action VARCHAR(40) NOT NULL,
  target_id VARCHAR(64) NOT NULL,
  before_json TEXT,
  after_json TEXT,
  created_at VARCHAR(40) NOT NULL
);
CREATE INDEX idx_rbac_audit_time ON rbac_audit_events (created_at);

INSERT INTO rbac_roles (id, code, name, description, builtin, enabled) VALUES
('ADMIN', 'ADMIN', '管理员', '自动拥有全部已登记权限', True, True),
('DISPATCHER', 'DISPATCHER', '调度员', '巡检调度与日常处置', True, True),
('VIEWER', 'VIEWER', '观察员', '查看巡检和工单数据', True, True);

INSERT INTO rbac_permissions (code, name, module, kind, description) VALUES
('task:view', '查看巡检数据', '巡检作业', 'OPERATION', '供任务、运行总览、实时监控、告警和巡检记录等接口共用'),
('task:create', '创建任务', '巡检作业', 'OPERATION', '创建任务'),
('task:dispatch', '下发任务及部署', '巡检作业', 'OPERATION', '下发任务及部署'),
('task:start-local', '本地确认启动', '巡检作业', 'OPERATION', '本地确认启动'),
('task:start-remote', '远程启动', '巡检作业', 'OPERATION', '远程启动'),
('task:control', '控制巡检任务', '巡检作业', 'OPERATION', '控制巡检任务'),
('task:takeover', '人工接管', '巡检作业', 'OPERATION', '人工接管'),
('task:estop', '应急急停', '巡检作业', 'OPERATION', '应急急停'),
('route:edit', '编辑及发布路线', '巡检作业', 'OPERATION', '编辑及发布路线'),
('alarm:ack', '确认告警', '告警中心', 'OPERATION', '确认告警'),
('robot:manage', '管理机器人', '机器人', 'OPERATION', '管理机器人'),
('robot:location:view', '查看机器人位置', '机器人', 'OPERATION', '查看机器人位置'),
('robot:track:view', '查看机器人轨迹', '机器人', 'OPERATION', '查看机器人轨迹'),
('detection:manage', '管理检测', 'AI 检测', 'OPERATION', '管理检测'),
('user:manage', '管理账号与授权', '系统管理', 'OPERATION', '管理账号与授权'),
('record:export', '导出巡检记录', '数据中心', 'OPERATION', '导出巡检记录'),
('workorder:view', '查看工单', '工单管理', 'OPERATION', '查看工单'),
('workorder:create', '创建工单', '工单管理', 'OPERATION', '创建工单'),
('workorder:process', '接单及处理工单', '工单管理', 'OPERATION', '接单及处理工单'),
('workorder:review', '复核工单', '工单管理', 'OPERATION', '复核工单'),
('alarm:policy', '配置告警策略', '告警中心', 'OPERATION', '配置告警策略'),
('agent:view', '查看智能研判', '智能研判', 'OPERATION', '查看智能研判'),
('agent:run', '发起智能研判', '智能研判', 'OPERATION', '发起智能研判'),
('agent:approve', '审批研判动作', '智能研判', 'OPERATION', '审批研判动作'),
('agent:admin', '管理智能研判', '智能研判', 'OPERATION', '管理智能研判'),
('workorder:view-all', '查看全部工单', '工单管理', 'OPERATION', '查看全部工单'),
('page:dashboard', '运行总览', '监控中心', 'PAGE', '打开运行总览'),
('page:monitor', '实时监控', '监控中心', 'PAGE', '打开实时监控'),
('page:alarms', '告警中心', '监控中心', 'PAGE', '打开告警中心'),
('page:workorders', '工单管理', '运维处置', 'PAGE', '打开工单管理'),
('page:agents', '智能研判', '运维处置', 'PAGE', '打开智能研判'),
('page:notifications', '通知中心', '运维处置', 'PAGE', '打开通知中心'),
('page:robot-operations', '建图管理', '巡检作业', 'PAGE', '打开建图管理'),
('page:tasks', '任务调度', '巡检作业', 'PAGE', '打开任务调度'),
('page:routes', '路线规划', '巡检作业', 'PAGE', '打开路线规划'),
('page:robots', '机器人管理', '基础资源', 'PAGE', '打开机器人管理'),
('page:detection', 'AI 检测', '基础资源', 'PAGE', '打开AI 检测'),
('page:records', '巡检记录', '数据中心', 'PAGE', '打开巡检记录'),
('page:statistics', '统计分析', '数据中心', 'PAGE', '打开统计分析'),
('page:users', '用户管理', '系统管理', 'PAGE', '打开用户管理'),
('page:roles', '角色管理', '系统管理', 'PAGE', '打开角色管理'),
('page:menus', '菜单管理', '系统管理', 'PAGE', '打开菜单管理'),
('page:permissions', '权限管理', '系统管理', 'PAGE', '打开权限管理');

INSERT INTO rbac_role_permissions (role_id, permission_code) VALUES
('DISPATCHER', 'task:view'),
('DISPATCHER', 'task:create'),
('DISPATCHER', 'task:dispatch'),
('DISPATCHER', 'task:start-local'),
('DISPATCHER', 'task:start-remote'),
('DISPATCHER', 'task:control'),
('DISPATCHER', 'task:takeover'),
('DISPATCHER', 'route:edit'),
('DISPATCHER', 'alarm:ack'),
('DISPATCHER', 'record:export'),
('DISPATCHER', 'workorder:view'),
('DISPATCHER', 'workorder:process'),
('DISPATCHER', 'agent:view'),
('DISPATCHER', 'agent:run'),
('DISPATCHER', 'agent:approve'),
('DISPATCHER', 'robot:location:view'),
('DISPATCHER', 'robot:track:view'),
('DISPATCHER', 'page:dashboard'),
('DISPATCHER', 'page:monitor'),
('DISPATCHER', 'page:alarms'),
('DISPATCHER', 'page:workorders'),
('DISPATCHER', 'page:agents'),
('DISPATCHER', 'page:notifications'),
('DISPATCHER', 'page:robot-operations'),
('DISPATCHER', 'page:tasks'),
('DISPATCHER', 'page:routes'),
('DISPATCHER', 'page:records'),
('DISPATCHER', 'page:statistics'),
('VIEWER', 'task:view'),
('VIEWER', 'workorder:view'),
('VIEWER', 'robot:location:view'),
('VIEWER', 'workorder:view-all'),
('VIEWER', 'page:dashboard'),
('VIEWER', 'page:monitor'),
('VIEWER', 'page:alarms'),
('VIEWER', 'page:workorders'),
('VIEWER', 'page:notifications'),
('VIEWER', 'page:robot-operations'),
('VIEWER', 'page:tasks'),
('VIEWER', 'page:records'),
('VIEWER', 'page:statistics');

INSERT INTO rbac_user_roles (user_id, role_id)
SELECT u.id, r.id FROM app_users u JOIN rbac_roles r ON r.code = u.role;

INSERT INTO rbac_menus (id, parent_id, name, icon, route_key, sort_order, visible, access_permission_code) VALUES
('monitoring', NULL, '监控中心', NULL, NULL, 0, True, NULL),
('operations', NULL, '运维处置', NULL, NULL, 1, True, NULL),
('inspection', NULL, '巡检作业', NULL, NULL, 2, True, NULL),
('assets', NULL, '基础资源', NULL, NULL, 3, True, NULL),
('data', NULL, '数据中心', NULL, NULL, 4, True, NULL),
('system', NULL, '系统管理', NULL, NULL, 5, True, NULL);

INSERT INTO rbac_menus (id, parent_id, name, icon, route_key, sort_order, visible, access_permission_code) VALUES
('dashboard', 'monitoring', '运行总览', 'Odometer', 'dashboard', 0, True, 'page:dashboard'),
('monitor', 'monitoring', '实时监控', 'Monitor', 'monitor', 1, True, 'page:monitor'),
('alarms', 'monitoring', '告警中心', 'Bell', 'alarms', 2, True, 'page:alarms'),
('workorders', 'operations', '工单管理', 'Tickets', 'workorders', 3, True, 'page:workorders'),
('agents', 'operations', '智能研判', 'Connection', 'agents', 4, True, 'page:agents'),
('notifications', 'operations', '通知中心', 'Message', 'notifications', 5, True, 'page:notifications'),
('robot-operations', 'inspection', '建图管理', 'Aim', 'robot-operations', 6, True, 'page:robot-operations'),
('tasks', 'inspection', '任务调度', 'VideoPlay', 'tasks', 7, True, 'page:tasks'),
('routes', 'inspection', '路线规划', 'MapLocation', 'routes', 8, True, 'page:routes'),
('robots', 'assets', '机器人管理', 'Cpu', 'robots', 9, True, 'page:robots'),
('detection', 'assets', 'AI 检测', 'View', 'detection', 10, True, 'page:detection'),
('records', 'data', '巡检记录', 'Document', 'records', 11, True, 'page:records'),
('statistics', 'data', '统计分析', 'DataAnalysis', 'statistics', 12, True, 'page:statistics'),
('users', 'system', '用户管理', 'User', 'users', 13, True, 'page:users'),
('roles', 'system', '角色管理', 'UserFilled', 'roles', 14, True, 'page:roles'),
('menus', 'system', '菜单管理', 'Menu', 'menus', 15, True, 'page:menus'),
('permissions', 'system', '权限管理', 'Lock', 'permissions', 16, True, 'page:permissions');

