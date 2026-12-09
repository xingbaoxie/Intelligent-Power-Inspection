# Isolated Robot Bridge

独立 FastAPI Robot Bridge：Jetson 主动通过 HTTPS heartbeat 领取命令、ACK、补传事件和下载 deployment；Bridge 不反向连接 Jetson。

Heartbeat 可携带顶层 `executionId`、`patrol` 和 `gnssFix`。Bridge 会柔性校验 GPS：异常 GPS 只会被丢弃并记录告警，不会拒绝 heartbeat 或阻断命令拉取；最新标准化快照可由本机管理接口 `GET /bridge/v1/robots/{robotId}` 读取。

设备地图上传使用 `POST /robot-api/v1/map-assets`：Bridge 校验设备 Token 和大小，写入受控临时目录后通过 `httpx` 流式转发到 Spring 内部接口。生产启用需设置 `BRIDGE_MAP_UPLOAD_ENABLED=true`、上传超时/大小和 `BRIDGE_MAP_UPLOAD_TEMP_DIR`；所有退出路径都会清理临时文件。

三维点云上传使用 `POST /robot-api/v1/scene-assets`，首期只接受 `pointcloud.ply` 与 `metadata.json`。生产启用需设置 `BRIDGE_SCENE_UPLOAD_ENABLED=true`；可分别通过 `BRIDGE_SCENE_UPLOAD_MAX_MODEL_BYTES`、`BRIDGE_SCENE_UPLOAD_MAX_METADATA_BYTES`、`BRIDGE_SCENE_UPLOAD_REQUEST_MAX_BYTES`、`BRIDGE_SCENE_UPLOAD_CONNECT_TIMEOUT_SEC`、`BRIDGE_SCENE_UPLOAD_READ_TIMEOUT_SEC` 和 `BRIDGE_SCENE_UPLOAD_TEMP_DIR` 控制上限、超时和临时目录。机器人重试同一次上传时必须复用原 `Idempotency-Key`。

巡检图片上传使用 `POST /robot-api/v1/inspection-images`。机器人提交 `image`、`executionId`、`taskId`、`checkpointId`、`capturedAt`、`imageSha256` 以及持久化生成的 `Idempotency-Key`。正式巡检同时携带从 1 开始的 `cycle` 和从 0 开始的 `targetIndex`；机器人身份只由设备 Token 确定，不能在表单中指定 `robotId`。生产设置 `BRIDGE_INSPECTION_IMAGE_UPLOAD_ENABLED=true`、独立连接/读取超时、20 MiB 上限和受控临时目录；Bridge 校验哈希和大小后转发到 Spring，并在所有退出路径清理临时文件。

## 本地快速验证

```bash
cd integration/robot-bridge
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
python3 smoke.py
```

## 文档入口

- [协议单一事实来源](../../docs/protocol/robot-platform-v1.md)
- [集成索引](../../docs/integration/README.md)
- [服务器部署、升级与回滚](deploy/README.md)
- [管理 API 仅本机访问](deploy/bridge-local-only.md)
- [无运动与现场验收 Runbook](../../docs/integration/acceptance-runbook.md)

生产服务绑定 `127.0.0.1:8001`。Nginx 只公开 `/robot-api/`；Spring Boot 使用 `http://127.0.0.1:8001/bridge/v1`。地图上传只进入 `PENDING_REVIEW`，不会创建 START、路线或部署。

### ROSOrin 只读联调

设备 ID 同时加入 ROBOT_AUTH_TOKENS_JSON 和 BRIDGE_READ_ONLY_ROBOTS。Spring 使用 bridge 模式，将业务设备 ID 映射到这个设备，并开启心跳同步调度。现场实例将 robot_001 映射到 rosorin-88。凭据仅在本机注入。

配置 Spring 的 app.robot.preview-robot-id 为业务设备 ID，app.robot.preview-url 为 PC 通过 SSH 隧道访问的车端 /preview.jpg 地址。机器人状态页详情使用登录凭据请求 GET /api/v1/robots/{id}/preview，需要 robot:manage 权限。只在详情打开时刷新。未配置该设备返回 404，设备无法提供新图时返回 503。

本地 Vite 可通过 ROSORIN_DEV_BACKEND 指定联调 Spring 地址，默认使用 127.0.0.1:8080。另开前端端口时，在 Spring 的 app.cors.allowed-origins 中配置实际开发页面来源。

GET /api/v1/robots/{id}/live 与预览使用相同设备绑定和 robot:manage 权限。PC 转发到该设备观察节点的 /live。当前只读版本用 HTTP 快照轮询；known 是可选 64 位十六进制地图摘要，首读或摘要变化时返回整图。同源监控页按图像原点、分辨率及 TF 绘制地图、车标和激光。设备离线时清除实时叠加。建图作业经 /api/v1/robots/{id}/operations 提交，二维地图上传校验及三维预览生成完成后可在「建图管理」查看。联调三维上传需在 HTTPS 上传网关启用 BRIDGE_SCENE_UPLOAD_ENABLED。
