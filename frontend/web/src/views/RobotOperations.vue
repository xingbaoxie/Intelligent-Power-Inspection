<template>
  <PageHeader title="建图与定位" :breadcrumbs="[{ label: '巡检作业' }, { label: '建图与定位' }]">
    <template #actions>
      <el-select :model-value="selectedId" aria-label="选择机器人" placeholder="选择机器人" style="width: 220px" @change="selectRobot">
        <el-option v-for="robot in store.robots" :key="robot.id" :label="robot.name" :value="robot.id" />
      </el-select>
    </template>
  </PageHeader>
  <template v-if="selectedId">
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
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageHeader from '@/components/PageHeader.vue'
import RobotMappingActions from '@/components/RobotMappingActions.vue'
import RosSlamMonitorMap from '@/components/RosSlamMonitorMap.vue'
import { useRobotLive } from '@/composables/useRobotLive'
import { useAuthStore } from '@/stores/auth'
import { useRobotStore } from '@/stores/robot'

const route = useRoute()
const router = useRouter()
const store = useRobotStore()
const auth = useAuthStore()
const canOperate = computed(() => auth.permissions.includes('route:edit'))
const selectedId = computed(() => {
  const id = route.query.robotId
  if (id === undefined && store.robots.length === 1) return store.robots[0].id
  return store.robots.find(robot => robot.id === id)?.id ?? ''
})
function selectRobot(robotId: string) {
  void router.replace({ name: 'RobotOperations', query: { robotId } })
}
const { state, snapshot, unavailable } = useRobotLive(selectedId)
const position = computed(() => {
  const pose = state.value?.pose
  return pose ? { ...pose, lng: pose.x, lat: pose.y } : null
})
</script>

<style scoped>
.map-panel { height: clamp(380px, 65vh, 820px); }
</style>
