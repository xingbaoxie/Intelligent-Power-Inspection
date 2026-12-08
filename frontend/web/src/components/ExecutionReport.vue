<template>
  <section>
    <div class="actions">
      <strong>执行明细</strong>
      <el-button link @click="load">刷新</el-button>
      <el-button v-if="can('record:export')" link @click="download">导出本次执行 CSV</el-button>
    </div>
    <el-alert v-if="error" type="error" :title="error" :closable="false" />
    <template v-if="report">
      <p>{{ report.status }} · {{ report.revisionId }} <span v-if="report.reason"> · {{ report.reason }}</span></p>
      <el-table :data="report.rows" empty-text="尚无车端事件或照片" size="small">
        <el-table-column prop="time" label="发生时间" min-width="170" />
        <el-table-column prop="checkpoint" label="巡检点" />
        <el-table-column prop="type" label="事件" min-width="145" />
        <el-table-column prop="result" label="处理结果" />
        <el-table-column label="证据" min-width="120">
          <template #default="{ row }">
            <el-button v-if="row.type === 'inspection_image'" link @click="openImage(row.evidence)">查看原图</el-button>
            <span v-else>{{ row.evidence }}</span>
          </template>
        </el-table-column>
      </el-table>
    </template>
    <el-dialog v-model="showImage" append-to-body title="巡检原图"><img v-if="imageUrl" :src="imageUrl" alt="巡检原图" style="max-width:100%" /></el-dialog>
  </section>
</template>
<script setup lang="ts">
import { ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { http } from '@/api/http'
import { usePermission } from '@/composables/usePermission'
import type { RobotInspectionImage } from '@/types'
const props = defineProps<{ executionId: string; lastEventAt?: string | null }>()
const { can } = usePermission()
type Row = {time:string; type:string; checkpoint:string; result:string; evidence:string}
type Report = {executionId:string; revisionId:string; status:string; reason:string; rows:Row[]}
const report = ref<Report>()
const error = ref('')
const imageUrl = ref('')
const showImage = ref(false)
let request = 0
async function load() {
  const current = ++request
  error.value = ''
  try {
    const data = await http.get<Report>(`/records/executions/${encodeURIComponent(props.executionId)}`)
    if (request === current) report.value = data
  } catch (e) {
    if (request === current) error.value = e instanceof Error ? e.message : '读取执行明细失败'
  }
}
watch(() => [props.executionId, props.lastEventAt], () => {
  if (report.value?.executionId !== props.executionId) { report.value = undefined; showImage.value = false }
  void load()
}, { immediate: true })
async function download() {
  const id = props.executionId
  try {
    const blob = await http.get<Blob>(`/records/executions/${encodeURIComponent(id)}/export`)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `巡检执行-${id}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch { ElMessage.error('导出执行明细失败') }
}
async function openImage(id:string) {
  const execution = props.executionId
  try {
    const image = await http.get<RobotInspectionImage>(`/robot-inspection-images/${encodeURIComponent(id)}`)
    if (props.executionId !== execution) return
    if (!image.imageUrl) { ElMessage.warning('原图已清理'); return }
    imageUrl.value = image.imageUrl
    showImage.value = true
  } catch { ElMessage.error('读取原图失败') }
}
</script>
<style scoped>
.actions { display:flex; align-items:center; gap:12px; margin:12px 0 }
</style>
