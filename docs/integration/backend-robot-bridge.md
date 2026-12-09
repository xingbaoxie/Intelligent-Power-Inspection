# Spring Boot 对接 Robot Bridge

Spring 负责用户鉴权、路线修订、部署状态、任务执行记录和 Web 实时更新。Bridge 保存设备身份、命令租约、事件与路线包；实际导航和采集由车端执行。[协议正文](../protocol/robot-platform-v1.md)维护设备与 Bridge 间的字段和状态。

## 配置

使用 [后端配置模板](../../backend/src/main/resources/application.example.yml) 配置 `APP_ROBOT_MODE=bridge`、`ROBOT_BRIDGE_BASE_URL`、`ROBOT_BRIDGE_ADMIN_TOKEN` 和 Bridge 到平台机器人 ID 的映射。管理 API 用同机回环地址或部署网段中的受控地址。设备通过 HTTPS 访问 `/robot-api/v1`，读取同一 Bridge 提供的部署包。

## 对账与排障

| 现象 | 核对项 |
| --- | --- |
| 小车在线但版本暂未到车端 | 核对修订、机器人和部署 ID。Bridge 就绪后，车端收到绑定部署的 START 才按需下载。单独接收文件可用车端预下载脚本 |
| Bridge 部署失败 | 检查平台到 Bridge 管理地址、凭据、路线修订与地图资产可读性。对账同一部署 ID 和内容摘要 |
| 启动已受理但任务没有进入运行 | 查看命令投递、机器人 ACK、`route_started` 及平台事件同步。核对车端导航会话、加载地图与冻结修订绑定是否匹配 |
| `EVENT_OWNERSHIP_CONFLICT` 或事件游标停滞 | 核对 `robot_id`、`execution_id`、`deployment_id`、`request_id`、`command_id` 和 sequence。先确认现场实际状态，保留原事件和游标，按受控对账处理 |
| 图片已回传但尚无结果 | 查看执行绑定的点位动作与冻结模板、检测运行状态及告警状态。检测配置由 [AI 服务指南](../../ai-services/README.md)说明 |

联调记录使用设备、部署、执行和命令 ID 关联诊断。涉及新版本下载或核对时先做无运动验收，后续按 [Runbook](acceptance-runbook.md) 由现场操作员执行。
