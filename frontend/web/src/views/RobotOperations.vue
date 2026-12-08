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
    <RobotMappingActions v-if="canOperate" :key="selectedId" :robot-id="selectedId" />
    <p v-if="!canOperate">当前账号可查看地图，执行作业需要路线编辑权限。</p>
    <section v-if="snapshot" class="map-panel" aria-label="实车地图与位姿">
      <RosSlamMonitorMap :live-snapshot="snapshot" :live-scan="state?.scan" :robot-position="position" />
    </section>
    <el-empty v-else :description="unavailable ? '当前机器人实时地图接口不可用' : '等待车端发布地图'" />
  </template>
  <el-empty v-else description="请选择机器人以查看地图和作业状态" />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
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
  void router.replace({ query: { ...route.query, robotId: current?.id ?? (robots.value.length === 1 ? robots.value[0].id : undefined) } })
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
</script>

<style scoped>
.map-panel { height: clamp(380px, 65vh, 820px); }
</style>
