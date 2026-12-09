# 智能巡检平台 · 管理端

本仓库提供 Web、微信小程序、Java 后端、Robot Bridge 和检测服务。ROS 2 驱动、导航、车端巡检执行与采集在 [electric-power-inspection-robot](https://github.com/liaojingwu20041031/electric-power-inspection-robot) 工作空间运行。

## 本地启动

需要 JDK 17、Maven、Node.js 和 npm。先启动后端，再启动 Web。

```bash
# 终端一：内存 H2、模拟机器人和模拟检测
cd backend
SPRING_PROFILES_ACTIVE=test mvn spring-boot:test-run
```

```bash
# 终端二：从仓库根目录启动 Web
cd frontend/web
npm ci
npm run dev
```

访问 [本地 Web](http://localhost:5173/)。Vite 默认代理到本机后端 8080，连接其他开发实例可设置 `ROSORIN_DEV_BACKEND`。

### 数据库与账号

- **内存 H2** 用于演示和自动化测试。重启会重新初始化。演示账号为 `admin`、`dispatcher`、`viewer`，具体配置见 [SeedDataInitializer](backend/src/main/java/com/powerinspection/data/SeedDataInitializer.java)。
- **文件型 H2** 适合保留本地数据。设置 `SPRING_DATASOURCE_URL=jdbc:h2:file:./data/inspection;MODE=MySQL;DATABASE_TO_LOWER=TRUE`，驱动 `org.h2.Driver`，用户名 `sa`，开发库密码可为空。
- **MySQL** 使用预先创建的数据库，复制 [application.example.yml](backend/src/main/resources/application.example.yml) 为本地 `application.yml`，设置 `DB_URL`、`DB_USERNAME`、`DB_PASSWORD` 和 `JWT_SECRET`，运行 `mvn spring-boot:run`。
- 正式空库通过 `APP_BOOTSTRAP_ADMIN_USERNAME` 和 `APP_BOOTSTRAP_ADMIN_PASSWORD` 初始化首个管理员。其他账号由管理员创建。演示账号只在测试 profile 或显式启用 `APP_DEMO_ACCOUNTS_ENABLED=true` 时创建。
- H2 和 MySQL 共用 [Flyway 迁移](backend/src/main/resources/db/migration/)。V39 增加图片圈次和点序，V40 增加角色、菜单、权限和审计，并按原角色迁移账号。升级步骤见 [服务器部署](deploy/README.md)。

## 巡检操作

1. 在「建图管理」保存或导入二维地图，选择可用地图资产。现场导航加载及定位按 ROSOrin 接入流程准备。
2. 在「路线规划」标注起点、巡检点及朝向，配置停留时间和需要的禁行区。每个点可设为**仅停留**、**拍照留档**或**拍照并识别**。识别点选择 AI 检测的检查点模板。
3. 保存草稿、校验，点击「发布版本」。正式路线使用 v3 文档，发布后生成不可变修订，模板中启用的检测项和告警规则随修订冻结。
4. 选修订和目标机器人，点「发起部署」。`READY_FOR_ROBOT` 表示 Bridge 已备好部署包。小车收到绑定该部署的 START 命令时，才检查车端缓存并按需下载。新版本按部署 ID 保存，正在运行的任务继续使用它绑定的版本。
5. 在「任务调度」创建任务并核对绑定的修订。启动方式取决于车端上报能力和平台配置。由现场操作员在地图、定位、导航和停机条件都确认后启动。任务状态以车端执行事件为准。
6. 从「任务详情」和「巡检记录 → 报告」查看计划动作、到达情况、原图、识别结果和告警。只有采集回执到达后才显示「已拍待传」，照片入库后显示「已回传」。重复巡检按执行、圈次和点序关联，报告可导出本次执行 CSV。

拍照并识别点的图片回传后，后端按发布时冻结的检测项发起识别，命中告警规则的结果进入告警中心。AI 检测页面也可使用本地或机器人图片做人工检测。人工补图和补发告警为后续功能。

## 账号与权限

「系统管理」提供用户、角色、菜单和权限管理。管理员拥有全部已登记的功能权限。角色可分配多个，菜单和按钮读取服务端的有效权限，业务接口独立鉴权。机器人启动、工单流转和研判审批继续走各自的条件校验。

## 联调与维护入口

| 场景 | 文档 |
| --- | --- |
| 管理服务安装、升级和备份 | [服务器部署](deploy/README.md) |
| Bridge、车端和平台业务联调 | [集成索引](docs/integration/README.md) · [Robot Platform Protocol v1](docs/protocol/robot-platform-v1.md) |
| 巡检图片回传、识别及告警 | [图片上传与检测联调](docs/integration/robot-inspection-image-upload-guide.md) |
| 检测服务安装和后端连接 | [AI 服务](ai-services/README.md) |
| Web 接口、会话和报告 | [Web API](frontend/web/docs/API.md) |
| 微信小程序运行与接口 | [小程序启动](frontend/wechat-program/README.md) · [小程序 API](frontend/wechat-program/docs/API.md) |

后端在线接口文档为 `/swagger-ui.html` 和 `/v3/api-docs`。仓库内契约为 [OpenAPI JSON](shared/generated/openapi.json)。

| 检查 | 命令 |
| --- | --- |
| 后端 | `cd backend && mvn test` |
| Web | `cd frontend/web && npm run build && npm test` |
| 接口契约 | 仓库根目录执行 `npm run codegen:check` |
| 更新生成物 | 按变更范围运行 `npm run codegen` 或 `npm run api:export-and-generate` |
