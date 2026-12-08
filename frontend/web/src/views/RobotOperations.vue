<template>
  <PageHeader title="建图管理" :breadcrumbs="[{ label: '巡检作业' }, { label: '建图管理' }]">
    <template #actions>
      <el-select v-if="activeTab === 'live'" v-model="siteFilter" clearable placeholder="全部站点" aria-label="筛选站点" style="width: 190px" @change="onSiteChange">
        <el-option v-for="site in sites.sites" :key="site.id" :label="site.name" :value="site.id" />
      </el-select>
      <el-select v-if="activeTab === 'live'" :model-value="selectedId" aria-label="选择机器人" placeholder="选择机器人" style="width: 220px" @change="selectRobot">
        <el-option v-for="robot in robots" :key="robot.id" :label="robot.name" :value="robot.id" />
      </el-select>
    </template>
  </PageHeader>
  <el-tabs v-model="activeTab">
    <el-tab-pane v-if="canManage" label="现场建图" name="live" />
    <el-tab-pane label="地图与场景" name="assets" />
  </el-tabs>
  <RobotAssetLibrary v-if="activeTab === 'assets'" />
  <template v-else-if="selectedId">
    <RobotMappingActions ref="actions" v-if="canOperate" :key="selectedId" :robot-id="selectedId" :requested-deployment="typeof route.query.deploymentId === 'string' ? route.query.deploymentId : ''" :requested-map="typeof route.query.mapAssetId === 'string' ? route.query.mapAssetId : ''" :site-id="robots.find(robot => robot.id === selectedId)?.siteId" />
    <p v-if="!canOperate">当前账号可查看地图，执行作业需要路线编辑权限。</p>
    <el-descriptions v-if="state" class="localization-state" :column="3" border size="small">
      <el-descriptions-item label="车端电压">
        {{ voltageLabel }}
        <el-tag v-if="lowBattery" type="warning" size="small">低电压，请关机充电</el-tag>
      </el-descriptions-item>
      <template v-if="navigationMode">
        <el-descriptions-item label="地图服务">{{ lifecycleLabel('map_server') }}</el-descriptions-item>
        <el-descriptions-item label="AMCL 定位">{{ amclLabel }}</el-descriptions-item>
        <el-descriptions-item label="地图坐标">{{ position ? `x ${position.x.toFixed(2)} m，y ${position.y.toFixed(2)} m` : '等待有效 TF' }}</el-descriptions-item>
        <el-descriptions-item label="车头朝向">{{ position ? (position.yaw * 180 / Math.PI).toFixed(1) + '°' : '—' }}</el-descriptions-item>
        <el-descriptions-item label="激光叠加">{{ state.scan.length }} 点</el-descriptions-item>
      </template>
    </el-descriptions>
    <div v-if="snapshot && navigationMode && canOperate" class="pose-tools">
      <el-button size="small" :type="pickingPose && targetMode === 'pose' ? 'primary' : 'default'" @click="togglePicking('pose')">{{ pickingPose && targetMode === 'pose' ? '取消选取' : '预览初始位姿' }}</el-button>
      <el-button v-if="actions?.goalEnabled" size="small" :disabled="!poseSession || actions?.busy" @click="togglePicking('goal')">{{ pickingPose && targetMode === 'goal' ? '取消选取目标' : '预览导航目标' }}</el-button>
      <span role="status">{{ pickHint }}</span>
      <el-button v-if="posePreview" size="small" type="primary" :disabled="!poseSession || actions?.busy || state?.navigation?.lifecycle.amcl !== 'active'" @click="confirmPose">{{ targetMode === 'goal' ? '确认并开始导航' : '确认初始位姿' }}</el-button>
      <el-button v-if="posePreview" size="small" text @click="clearPreview">清除预览</el-button>
    </div>
    <section v-if="snapshot" class="map-panel" aria-label="实车地图与位姿">
      <RosSlamMonitorMap :pick-pose="pickingPose" :pose-preview="posePreview" @pose-picked="onPosePicked" @pick-error="pickHint = $event" :live-snapshot="snapshot" :live-scan="state?.scan" :robot-position="position" />
    </section>
    <el-empty v-else :description="unavailable ? '当前机器人实时地图接口不可用' : '等待车端发布地图'" />
  </template>
  <el-empty v-else description="请选择机器人以查看地图和作业状态" />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import RobotAssetLibrary from '@/components/RobotAssetLibrary.vue'
import PageHeader from '@/components/PageHeader.vue'
import RobotMappingActions from '@/components/RobotMappingActions.vue'
import RosSlamMonitorMap from '@/components/RosSlamMonitorMap.vue'
import { useRobotLive } from '@/composables/useRobotLive'
import { useAuthStore } from '@/stores/auth'
import { useSiteStore } from '@/stores/site'
import { useRobotStore } from '@/stores/robot'

const route = useRoute()
const router = useRouter()
const store = useRobotStore()
const sites = useSiteStore()
const siteFilter = ref('')
const robots = computed(() => store.robots.filter(robot => !siteFilter.value || robot.siteId === siteFilter.value))
function onSiteChange() {
  const current = robots.value.find(robot => robot.id === route.query.robotId)
  void router.replace({ query: { ...route.query, deploymentId: undefined, mapAssetId: undefined, robotId: current?.id ?? (robots.value.length === 1 ? robots.value[0].id : undefined) } })
}
const auth = useAuthStore()
const canManage = computed(() => auth.permissions.includes('robot:manage'))
const canOperate = computed(() => auth.permissions.includes('route:edit'))
const activeTab = computed({
  get: () => !canManage.value || route.query.tab === 'assets' ? 'assets' : 'live',
  set: (tab: string) => { void router.replace({ query: { ...route.query, tab } }) },
})
const selectedId = computed(() => {
  const id = route.query.robotId
  if (id === undefined && robots.value.length === 1) return robots.value[0].id
  return robots.value.find(robot => robot.id === id)?.id ?? ''
})
function selectRobot(robotId: string) {
  void router.replace({ name: 'RobotOperations', query: { robotId } })
}
const { state, snapshot, unavailable } = useRobotLive(computed(() => activeTab.value === 'live' ? selectedId.value : ''))
const position = computed(() => {
  const pose = state.value?.pose
  return pose ? { ...pose, lng: pose.x, lat: pose.y } : null
})
const navigationMode = computed(() => state.value?.health.launches?.some(entry => entry.mode === '厂商导航'))
const actions = ref<InstanceType<typeof RobotMappingActions>>()
const poseSession = computed(() => actions.value?.poseSession || '')
const targetMode = ref<'pose' | 'goal'>('pose')
const pickingPose = ref(false)
const posePreview = ref<{ x: number; y: number; yaw: number }>()
const pickHint = ref('')
function clearPreview() {
  pickingPose.value = false
  posePreview.value = undefined
  pickHint.value = ''
}
function togglePicking(mode: 'pose' | 'goal') {
  if (pickingPose.value && mode === targetMode.value) return clearPreview()
  clearPreview()
  targetMode.value = mode
  pickingPose.value = true
  pickHint.value = mode === 'goal' ? '在目标点按下，沿到达时的朝向拖动，松开后点「确认并开始导航」' : '在图上从车身中心沿车头方向拖动，仅预览'
}
function onPosePicked(pose: { x: number; y: number; yaw: number }) {
  pickingPose.value = false
  posePreview.value = pose
  pickHint.value = `${targetMode.value === 'goal' ? '导航目标' : '预览'} · x ${pose.x.toFixed(2)} m，y ${pose.y.toFixed(2)} m，朝向 ${(pose.yaw * 180 / Math.PI).toFixed(1)}°`
}
async function confirmPose() {
  const pose = posePreview.value
  if (!pose || !state.value?.revision || !poseSession.value) return
  const request = { ...pose, revision: state.value.revision, sessionId: poseSession.value }
  const submitted = targetMode.value === 'goal' ? await actions.value?.sendGoal(request) : await actions.value?.confirmPose(request)
  if (submitted && pose === posePreview.value) clearPreview()
}
watch([selectedId, activeTab, snapshot, navigationMode, poseSession], () => {
  const hadSelection = pickingPose.value || !!posePreview.value
  clearPreview()
  if (hadSelection) pickHint.value = '设备、地图或导航状态已变化，请重新选点'
}, { flush: 'sync' })
function lifecycleLabel(name: string) {
  const status = state.value?.navigation?.lifecycle[name]
  return status === 'active' ? '已激活' : status === 'inactive' ? '未激活' : '未就绪'
}
const amclLabel = computed(() => {
  if (state.value?.navigation?.lifecycle.amcl !== 'active') return lifecycleLabel('amcl')
  return state.value.navigation.amclStamp ? '已收到位姿估计' : '等待位姿估计'
})
const lowBattery = computed(() => {
  const battery = state.value?.health.battery
  return battery && battery.ageMs <= 3000 && battery.millivolts > 0 && battery.millivolts < 10000
})
const voltageLabel = computed(() => {
  const battery = state.value?.health.battery
  if (!battery) return '等待采样'
  const age = battery.ageMs
  const voltage = (battery.millivolts / 1000).toFixed(3) + ' V'
  return age > 3000 ? `${voltage}（${Math.round(age / 1000)} 秒前）` : voltage
})
</script>

<style scoped>
.localization-state { margin: 0 0 12px; }
.pose-tools { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
.map-panel { height: clamp(380px, 65vh, 820px); }
</style>
