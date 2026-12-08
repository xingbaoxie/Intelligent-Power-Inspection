<template>
  <section v-if="summary" class="mapping-actions">
    <strong>地图作业</strong>
    <span>{{ modeLabel }}</span>
    <el-button size="small" :disabled="busy || summary.mode !== 'IDLE'" @click="submit('MAP_START')">开始建图</el-button>
    <el-input v-model="name" size="small" placeholder="地图名称" aria-label="地图名称" maxlength="64" />
    <el-button size="small" type="primary" :disabled="busy || !summary.ready || !validName || !summary.mode.endsWith('MAPPING')" @click="submit('MAP_SAVE')">保存地图</el-button>
    <el-button size="small" :disabled="busy || summary.mode !== 'MANAGED_MAPPING'" @click="submit('MAP_STOP')">结束建图</el-button>
    <template v-if="summary.navigationMap">
      <span>导航地图 · {{ summary.navigationMap.name }}</span>
      <el-button size="small" :disabled="busy || summary.mode !== 'IDLE'" @click="submit('MAP_LOAD')">加载地图并启动导航</el-button>
      <el-button size="small" :disabled="busy || summary.mode !== 'MANAGED_NAVIGATION'" @click="submit('NAV_STOP')">退出导航模式</el-button>
    </template>
    <router-link v-if="summary.lastOperation?.mapAssetId" to="/robot-operations?tab=assets">查看地图版本</router-link>
    <small role="status">{{ message || progress }}</small>
  </section>
  <p v-else role="status">{{ loadError || '正在读取车端作业状态…' }}</p>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { http } from '@/api/http'
interface Operation { kind: string; opId: string; state: string; reason: string; mapAssetId: string; savedLocally: boolean }
interface Summary { mode: string; sessionId: string; ready: boolean; navigationMap?: { assetId: string; name: string }; lastOperation: Operation | null }
type PoseRequest = { sessionId: string; revision: string; x: number; y: number; yaw: number }
const props = defineProps<{ robotId: string }>()
const name = ref('')
const summary = ref<Summary>()
const message = ref('')
const loadError = ref('')
const sending = ref(false)
const validName = computed(() => /^[A-Za-z0-9_-]{1,64}$/.test(name.value))
const busy = computed(() => sending.value || summary.value?.lastOperation?.state === 'RUNNING')
const modeLabel = computed(() => ({
  EXTERNAL_MAPPING: '厂商建图中，可保存当前地图', EXTERNAL: '厂商模式占用',
  MANAGED_MAPPING: '平台建图中', MANAGED_NAVIGATION: summary.value?.ready ? '导航地图已核验' : '等待导航地图核验', IDLE: '空闲',
}[summary.value?.mode || ''] || '状态未知'))
const explanations: Record<string, string> = {
  MODE_IN_USE: '已有建图或导航进程占用设备', EXTERNAL_SESSION: '请从厂商入口结束这个会话',
  SESSION_CHANGED: '设备会话已切换，请刷新状态', BASE_PARTIALLY_ACTIVE: '驱动仅部分运行，请先检查车端',
  BASE_NOT_READY: '缺少底盘数据或启动配置', MAP_NOT_READY: '正在等待本次建图的地图和位姿',
  OWNER_CONFLICT: '当前建图会话由其他操作员持有', OPERATION_BUSY: '上一项作业正在执行',
  MAP_CHANGED: '地图已变化，请重新选取位置', INVALID_MAP_POSE: '请选择自由栅格内的有效位姿',
  AMCL_NOT_READY: '等待 AMCL 定位服务就绪', ROBOT_NOT_STATIONARY: '请先结束导航目标并保持小车静止',
  NOT_MANAGED_NAVIGATION: '请先加载导航地图', POSE_SERVICE_UNCONFIRMED: '服务回执超时，请核对当前位姿',
  AMCL_UPDATE_UNCONFIRMED: '定位服务已返回，尚未收到新的 AMCL 估计',
  INTERRUPTED: '作业被中断，请核对设备状态',
}
const states: Record<string, string> = {
  RUNNING: '执行中', SUCCEEDED: '已完成', FAILED: '失败', QUEUED: '等待上传',
  FAILED_RETRYABLE: '上传失败，正在重试', PENDING: '等待上传', CREDENTIAL_BLOCKED: '上传凭据不可用', FAILED_FINAL: '上传失败', UPLOADING: '上传中',
}
const progress = computed(() => {
  const op = summary.value?.lastOperation
  if (!op) return ''
  if (op.kind === 'SET_INITIAL_POSE' && op.state === 'SUCCEEDED') return '初始位姿已提交，已收到新的 AMCL 估计'
  if (op.mapAssetId) return '平台可用 · ' + op.mapAssetId
  return [op.savedLocally ? '车端已保存' : '', states[op.state] || op.state, explanations[op.reason] || op.reason].filter(Boolean).join(' · ')
})
watch(() => props.robotId, (id, _, onCleanup) => {
  let active = true
  let timer: number
  summary.value = undefined
  message.value = ''
  async function poll() {
    try {
      const result = await http.get<Summary>(`/robots/${encodeURIComponent(id)}/operations?active=true`)
      if (active) summary.value = result
    } catch (err) {
      if (active) {
        summary.value = undefined
        loadError.value = err instanceof Error ? err.message : '无法读取车端作业状态'
      }
    } finally {
      if (active) timer = window.setTimeout(poll, 2000)
    }
  }
  void poll()
  onCleanup(() => { active = false; clearTimeout(timer) })
}, { immediate: true })
const poseSession = computed(() => summary.value?.mode === 'MANAGED_NAVIGATION' && summary.value.ready ? summary.value.sessionId : '')
defineExpose({ poseSession, busy, confirmPose: (pose: PoseRequest) => submit('SET_INITIAL_POSE', pose) })
async function submit(kind: 'MAP_START' | 'MAP_SAVE' | 'MAP_STOP' | 'MAP_LOAD' | 'NAV_STOP' | 'SET_INITIAL_POSE', pose?: PoseRequest) {
  if (!summary.value || busy.value) return
  const id = props.robotId
  if (kind === 'SET_INITIAL_POSE' && (!pose || pose.sessionId !== poseSession.value)) return
  const params = kind === 'SET_INITIAL_POSE' ? pose : kind === 'MAP_LOAD' ? { mapAssetId: summary.value.navigationMap?.assetId } : kind === 'MAP_START' ? {} : {
    sessionId: summary.value.sessionId, ...(kind === 'MAP_SAVE' ? { name: name.value } : {}),
  }
  const key = 'mapping-request:' + id
  const signature = JSON.stringify([kind, params])
  const previous = sessionStorage.getItem(key)
  const pending = previous ? JSON.parse(previous) : null
  const requestId = pending?.signature === signature ? pending.requestId : crypto.randomUUID()
  sessionStorage.setItem(key, JSON.stringify({ requestId, signature }))
  sending.value = true
  message.value = ''
  try {
    const op = await http.post<Operation>(`/robots/${encodeURIComponent(id)}/operations`, { requestId, kind, params })
    if (summary.value && props.robotId === id) summary.value.lastOperation = op
    sessionStorage.removeItem(key)
    return true
  } catch (err) {
    message.value = err instanceof Error ? (explanations[err.message] || err.message) : '提交失败，可重试原请求'
  } finally { sending.value = false }
}
</script>
<style scoped>
.mapping-actions { display:flex; align-items:center; flex-wrap:wrap; gap:10px; padding:12px 16px; margin-bottom:12px; background:white; border:1px solid #dce7ec }
.mapping-actions .el-input { width:160px }
.mapping-actions small { flex-basis:100% }
.mapping-actions small:empty { display:none }
</style>
