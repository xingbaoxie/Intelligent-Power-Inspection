# Web API 接入指南

浏览器调用 Spring `/api/v1`。完整路径、请求体和响应类型以 [OpenAPI](../../../shared/generated/openapi.json) 为准。Web 请求层位于 [http.ts](../src/api/http.ts)，通常响应为 `{code,message,data}`，CSV 和图片按响应类型读取。

## 认证与权限

`POST /auth/login`、`POST /auth/refresh`、`POST /auth/reauth` 和 `GET /auth/me` 返回用户、`roles[]`、生效的 `permissions[]` 和可显示的 `menus[]`。登录、刷新和重新认证响应另含访问令牌。刷新凭据由后端 Cookie 管理。

- 账号由管理员创建，公开注册和注册用途的短信请求均关闭。已启用的找回密码流程仍可使用。
- `permissions: []` 是有效登录状态。页面守卫使用页面访问权限，操作按钮使用业务权限，服务端对接口再次校验。菜单隐藏只改变导航入口。
- `401` 由请求层处理会话刷新，刷新失败回到登录。业务接口返回 `403` 时更新权限，保留当前操作的失败提示。

| Web 页面 | 管理 API |
| --- | --- |
| 用户管理 `/users` | `GET/POST /users`、`PATCH /users/{id}`、`PUT /users/{id}/roles`、`PATCH /users/{id}/enabled`、`POST /users/{id}/password-reset`、`GET /users/{id}/access` |
| 角色管理 `/roles` | `GET/POST /roles`、`PATCH/DELETE /roles/{id}`、`PUT /roles/{id}/permissions` |
| 菜单管理 `/menus` | `GET/POST /menus`、`PATCH/DELETE /menus/{id}`、`GET /menus/routes`、`PUT /menus/order` |
| 权限管理 `/permissions` | `GET /permissions`、`GET /rbac/audit-events` |

## 路线、任务与证据

- 草稿通过 `GET/PUT /routes/{routeId}/draft` 读写，发布前请求 `GET /routes/{routeId}/draft:check`。发布用 `POST /routes/{routeId}/revisions`，部署用 `POST /route-revisions/{revisionId}/deployments`。
- Bridge 模式通过 `POST /tasks` 绑定路线修订和机器人。先读 `GET /tasks/{taskId}/start-eligibility`，再根据设备能力发起 `POST /tasks/{taskId}/start`。网络重试应遵循原操作的幂等键约定。命令接受与车端开始由不同回执确认。
- `GET /records/executions/{executionId}` 包含发布时的点位、计划动作、到达、照片、识别与告警。页面和 `GET /records/executions/{executionId}/export` 使用同一执行范围，导出需要 `record:export`。
- AI 检测页面的运行查询和机器人照片接口见 OpenAPI。回传图片的自动识别见 [图片联调指南](../../../docs/integration/robot-inspection-image-upload-guide.md)。

## 实时推送

Spring 在 `/ws` 提供 WebSocket/STOMP。连接使用当前访问令牌，任务、机器人、告警、地图和研判主题按业务权限授权。个人通知使用 `/topic/notifications/{userId}`，仅该账号可订阅。权限变动后服务端关闭受影响的连接，Web 更新权限后恢复订阅。消息用于刷新页面，状态以服务端读取和车端事件为准。
