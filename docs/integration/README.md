# Robot Bridge 集成索引

浏览器和小程序通过 Spring 调用业务接口。Spring 通过服务端管理接口与 Robot Bridge 通信。机器人通过 HTTPS 主动领取命令、发送心跳和事件、下载部署包并上传图片。设备令牌仅用于设备接口，管理令牌仅由服务端持有。

## 当前流程

1. **地图与路线。** 建图操作产出 YAML/PGM 地图资产，正式路线修订绑定地图摘要。发起部署后由 Bridge 缓存清单、路线、YAML 与 PGM。设备侧 HTTPS 路径和平台管理路径应连接同一个 Bridge 实例。
2. **部署与执行。** `READY_FOR_ROBOT` 表示 Bridge 已经备好路线包。任务绑定不可变修订，实际收到 START 后车端按需下载。离线验证可单独使用车端的 `rosorin_stage_deployment.py` 接收路线包。接收并校验文件不会自动切换当前导航地图。
3. **确认运行。** HTTP 202 表示请求已受理，命令 ACK 表示设备接收。Web 以对应的正式执行事件确认导航与任务状态。启动失败后，平台重试会保留原执行审计并创建新的执行实例。
4. **照片与识别。** 点位停稳后采集并进入持久上传队列。识别点按冻结模板发起检测。任务详情与报告按本次执行和点位显示结果。

## 按场景查阅

| 场景 | 指南 |
| --- | --- |
| 设备 API、Bridge 管理 API、标识、幂等和状态机 | [Robot Platform Protocol v1](../protocol/robot-platform-v1.md) |
| Spring 配置、状态同步和故障诊断 | [后端对接](backend-robot-bridge.md) · [状态与事件合同](state-event-contract.md) |
| 管理端 UI、权限与 REST/STOMP | [Web API](../../frontend/web/docs/API.md) · [小程序 API](../../frontend/wechat-program/docs/API.md) |
| 地图上传、审核、暂存及现场定位 | [地图上传指南](robot-map-upload-guide.md) · [ROSOrin 建图作业](rosorin-mapping-operations.md) |
| 巡检图片、自动检测与报告 | [图片上传与检测联调](robot-inspection-image-upload-guide.md) |
| 安装、回滚及开放路径 | [Bridge 部署](../../integration/robot-bridge/deploy/README.md) · [管理接口访问范围](../../integration/robot-bridge/deploy/bridge-local-only.md) |
| 分阶段验收 | [验收 Runbook](acceptance-runbook.md) |

真实运动由现场操作员按安全条件执行。无运动联调可以验证心跳、下载、回执、图片和报告链路。记录验证结论时注明设备版本和测试范围；隔离环境的导航结果和测试模型输出按模拟结果记录。
