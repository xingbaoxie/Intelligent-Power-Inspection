# AI Services

本目录放置智能巡检平台的 Python 模型服务。Spring Boot 后端不直接运行模型，而是通过 HTTP 调用这里的 FastAPI 服务。

## 服务

- `locate-anything-service`：检查点图像检测 / grounding，默认端口 `9001`。

## GPU 容器部署

在已配置 NVIDIA Container Toolkit 的 Linux x86_64 模型服务器上执行。服务镜像默认基于已准备好的 `locateanything:3b-c32291c-cuda13` 模型运行时镜像，沿用其中的 CUDA 和模型依赖。构建上下文使用 `ai-services/`，权重通过只读挂载复用，标注图写入独立 Docker 卷。

```bash
cd ai-services
docker build -f locate-anything-service/Dockerfile -t ipi-locate-anything:cuda13 .

MODEL_DIR=/实际路径/LocateAnything-3B
test -f "$MODEL_DIR/config.json" && docker run -d \
  --name ipi-locate-anything --restart unless-stopped \
  --gpus all --network host \
  --mount "type=bind,src=$MODEL_DIR,dst=/models/locate-anything,readonly" \
  --mount type=volume,src=ipi-locate-anything-annotated,dst=/var/lib/locate-anything/annotated \
  ipi-locate-anything:cuda13

docker logs --tail 100 ipi-locate-anything
curl -fsS http://127.0.0.1:9001/ready
```

模型目录需要包含完整的权重、配置、分词器和模型代码。若模型来自 Hugging Face 缓存，挂载前确认快照内的权重链接在容器内有效。如果已有同等的模型运行时镜像，可以通过 `--build-arg MODEL_RUNTIME_IMAGE=镜像名:标签` 指定。`/ready` 返回 `ready: true` 表示权重已加载。

服务串行执行推理请求。`LOCATE_ANYTHING_MAX_VISION_TOKENS` 默认限制为 `4096`，用于控制大图的显存开销。原图、标注图和结果坐标继续使用原始分辨率。

标注图需要显示中文且镜像没有 CJK 字体时，将服务器上的字体文件只读挂载进容器，并设置 `ANNOTATION_FONT_PATH` 为容器内字体路径。11.92 上使用的是 `/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc`。

### 模型服务器与平台互通

容器通过 Linux 主机网络访问本机回环地址。平台后端与模型服务器分开运行时，可从平台所在机器建立双向 SSH 转发。以下联调示例使用平台后端端口 `18083`。

```bash
ssh -N -o ExitOnForwardFailure=yes \
  -L 127.0.0.1:9001:127.0.0.1:9001 \
  -R 127.0.0.1:18083:127.0.0.1:18083 \
  ai-server
```

平台后端使用 `app.model.mode=http`，`app.model.locate-anything.base-url=http://127.0.0.1:9001`，以及 `APP_MODEL_LOCATE_ANYTHING_INPUT_FILE_BASE_URL=http://127.0.0.1:18083/model-files/`。模型服务地址经过转发访问远端容器，图片地址供容器回取平台原图。

联调时，先从平台侧请求 `/ready`，再从模型服务器确认能下载一张实际巡检原图。最后在平台发起一次手动检测，核对检测结果和标注图。如果要验收自动识别，使用配置了「拍照并识别」的巡检点，核对任务详情中的结果和符合规则的告警。

## 开发启动

```powershell
cd ai-services/locate-anything-service
conda activate ipi-locate-anything
uvicorn app:app --host 0.0.0.0 --port 9001
```

LocateAnything 服务已接入真实模型 runner。

LocateAnything 标注结果图默认保存到 `locate-anything-service/annotated-images/`，并通过 `http://127.0.0.1:9001/files/annotated/{filename}` 访问。该目录仅保留 `.gitkeep`，实际生成的图片不提交 Git。

## 后端配置

```yaml
app:
  model:
    mode: http
    locate-anything:
      base-url: http://127.0.0.1:9001
      timeout-seconds: 900
      generation-mode: fast
```

不要提交模型权重、视频、点云、mesh、token 或真实生产地址。
