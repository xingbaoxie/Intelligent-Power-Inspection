# 平台服务器部署

下文用 `inspection.example.com` 表示部署域名。部署时替换示例域名和证书路径。Web、API 和 STOMP 使用 HTTPS 443，设备 API 使用 HTTPS 8000 的 `/robot-api/` 路径。Bridge 管理面 `127.0.0.1:8001/bridge/v1` 仅供服务器内部使用。

## 升级与数据库备份

部署前记录当前 release 和数据库迁移版本，并备份 Nginx、systemd、环境文件与业务数据库。文件型 H2 应先停止后端，再备份数据库文件。MySQL 按现场备份流程一致性导出业务库及 `flyway_schema_history`，保存到受保护位置。Bridge 自有的 SQLite 和部署缓存按 [Bridge 部署指南](../integration/robot-bridge/deploy/README.md)备份。

V39 新增图片圈次与点序，V40 迁移账号角色并初始化权限目录、菜单、角色与审计表。现有账号在升级时保留账号标识、密码和启用状态。全新正式库用 `APP_BOOTSTRAP_ADMIN_USERNAME`、`APP_BOOTSTRAP_ADMIN_PASSWORD` 创建首个管理员。演示账号开关保持关闭。

备份配置文件并记录 release：

```bash
sudo cp -a /www/server/panel/vhost/nginx/inspection.example.com.conf /www/server/panel/vhost/nginx/inspection.example.com.conf.bak
sudo cp -a /etc/systemd/system/power-inspection-backend.service /etc/systemd/system/power-inspection-backend.service.bak
sudo cp -a /etc/power-inspection/backend.env /etc/power-inspection/backend.env.bak
readlink -f /opt/power-inspection/current
```

安装时把后端 jar 和前端 `dist/` 放到版本化 release，并原子切换 `/opt/power-inspection/current`；真实凭据只写 `/etc/power-inspection/backend.env`，权限为 `root:powerinspection 0640`。已在聊天、仓库或日志出现过的 SSH/API 凭据必须在部署前轮换。

```bash
sudo install -m 0644 deploy/systemd/power-inspection-backend.service /etc/systemd/system/
sudo install -m 0644 deploy/nginx/inspection.conf.example /www/server/panel/vhost/nginx/inspection.example.com.conf
sudo systemctl daemon-reload
sudo systemctl enable --now power-inspection-backend
sudo /www/server/nginx/sbin/nginx -t && sudo systemctl reload nginx
```

无运动验收：

```bash
curl -fsS http://127.0.0.1:8080/api/v1/health
curl -fsS https://inspection.example.com/api/v1/health
sudo systemctl status power-inspection-backend robot-bridge --no-pager
sudo journalctl -u power-inspection-backend -n 200 --no-pager
ss -lntp | grep -E ':8080|:8001'
```

预期 8080/8001 仅监听回环；登录 API 可用；机器人继续 heartbeat。Nginx 公网 `/bridge/v1/health` 必须为 404。systemd 日志由 journald 归档，使用 `journalctl -u power-inspection-backend` 查询。

## 回滚

停止新服务并保留故障现场数据。确认旧 release 与数据库版本的兼容性，需要恢复数据库时，使用升级前一致性备份，单独记录备份时间点之后产生的业务数据。恢复配置与旧 release 后执行 `daemon-reload`、`nginx -t` 再启动。复核本机和公网 health、现有账号登录、机器人心跳及历史任务读取。
