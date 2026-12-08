# ROSOrin 建图作业接口约定（待实现）

浏览器通过已登录的 Spring 业务接口操作一台设备。已有只读观察接口 GET /api/v1/robots/{id}/live 与 /preview。以下写接口尚未上线。

| 接口 | 输入 | 返回 |
| --- | --- | --- |
| POST /api/v1/robots/{id}/operations | requestId、kind、params | 首次受理返回 202，含 opId、sessionId、state |
| GET /api/v1/robots/{id}/operations/{opId} | 平台设备 ID、作业 ID | state、updatedAt、reason、result |
| GET /api/v1/robots/{id}/operations?active=true | 平台设备 ID | 正在进行的作业数组 |
| PUT /adapter/v1/operations/{opId} | 后端认证、设备 ID、requestId、sessionId、操作人标识、kind、params | 车端已经持久化的作业状态。重复传输同一作业不重复启动进程 |
| GET /adapter/v1/operations/{opId} | 后端认证、作业 ID | 车端执行结果，供 Spring 在超时后对账 |

## 作业参数与成功判据

| kind | params | 成功判据 |
| --- | --- | --- |
| MAP_START | 空对象 | 车端取得控制权并记录 launch 归属；会话开始后从正确发布者收到新地图与有效 TF。返回 sessionId。外部导航或建图已占用时先返回冲突，由现场交接。 |
| MAP_SAVE | sessionId、name | 同一会话具名保存，先落盘 YAML/PGM、计算摘要，再上传并取得 mapAssetId。查询结果区分本地保存和平台接收，上传失败保留文件。 |
| MAP_STOP | sessionId | 只停止当前受管进程组，核实退出、驱动归属和地图发布者，保留已保存文件。 |

服务端从登录身份判断权限及会话所有者。PC、车端分别持久化去重键。相同设备和 requestId 的相同内容返回已有作业，内容冲突返回 409。作业完成和建图会话存续分别记录，浏览器刷新须能够恢复两者。车端状态未知时以原 opId 对账，避免再次启动 SLAM。

## 验收用例

1. 同一建图请求投递两次，只有一个受管进程组及会话。
2. 两个操作员同时发起建图，后到者收到冲突并能识别已占用模式。
3. 新会话首帧前禁止保存，上一会话地图即使摘要相同也不能作为就绪证据。
4. 保存过程中中断传输，恢复后沿用本地文件摘要和同一作业，平台只有一个对应版本。
5. 重载已保存版本并核对栅格、原点和坐标；跨设备查询、过期会话及无权限操作不能取得控制权。
