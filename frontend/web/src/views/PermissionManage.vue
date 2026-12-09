<template>
  <PageHeader title="权限管理" description="查询权限覆盖范围、授权角色和变更记录" />
  <el-card shadow="never">
    <el-tabs v-model="tab" @tab-change="loadAudit">
      <el-tab-pane label="权限目录" name="catalog">
        <el-input v-model="keyword" placeholder="搜索权限名称、编码或模块" clearable class="search" />
        <el-table :data="filtered" v-loading="loading">
          <el-table-column prop="module" label="模块" width="115" />
          <el-table-column prop="name" label="权限" min-width="165">
            <template #default="{row}"><strong>{{ row.name }}</strong><small>{{ row.code }}</small></template>
          </el-table-column>
          <el-table-column label="类型" width="110">
            <template #default="{row}">{{ row.kind === 'PAGE' ? '页面入口' : '操作权限' }}</template>
          </el-table-column>
          <el-table-column label="关联页面与接口" min-width="250">
            <template #default="{row}">
              <div>{{ row.pages.join('、') || '—' }}</div>
              <small v-if="row.description !== row.name">{{ row.description }}</small>
              <small v-for="endpoint in row.interfaces" :key="endpoint">{{ endpoint }}</small>
            </template>
          </el-table-column>
          <el-table-column label="关联角色" min-width="185"><template #default="{row}">{{ row.roles.join('、') }}</template></el-table-column>
        </el-table>
      </el-tab-pane>
      <el-tab-pane label="授权审计" name="audit">
        <el-table :data="events" v-loading="loading">
          <el-table-column label="时间" width="195"><template #default="{row}">{{ new Date(row.createdAt).toLocaleString() }}</template></el-table-column>
          <el-table-column prop="actorId" label="操作人 ID" min-width="125" />
          <el-table-column label="操作" min-width="135"><template #default="{row}">{{ actions[row.action] ?? row.action }}</template></el-table-column>
          <el-table-column prop="targetId" label="对象 ID" min-width="165" />
          <el-table-column width="90" label="明细"><template #default="{row}"><el-button link type="primary" @click="selected = row; detail = true">查看</el-button></template></el-table-column>
        </el-table>
        <div class="pagination">
          <el-button :disabled="page === 0" @click="loadAudit(page - 1)">上一页</el-button><span>第 {{ page + 1 }} 页</span>
          <el-button :disabled="events.length < size" @click="loadAudit(page + 1)">下一页</el-button>
        </div>
      </el-tab-pane>
    </el-tabs>
  </el-card>
  <el-dialog v-model="detail" title="变更明细" width="min(720px, 94vw)">
    <h4>变更前</h4><pre>{{ selected?.before == null ? '—' : JSON.stringify(selected.before, null, 2) }}</pre>
    <h4>变更后</h4><pre>{{ selected?.after == null ? '—' : JSON.stringify(selected.after, null, 2) }}</pre>
  </el-dialog>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { rbacApi, type AuditEvent } from '@/api/rbac'
import PageHeader from '@/components/PageHeader.vue'
import type { PermissionEntry } from '@/types/rbac'
const tab = ref('catalog')
const keyword = ref('')
const permissions = ref<PermissionEntry[]>([])
const events = ref<AuditEvent[]>([])
const loading = ref(false)
const detail = ref(false)
const selected = ref<AuditEvent>()
const page = ref(0)
const size = 30
const actions: Record<string, string> = {
  USER_CREATE:'新建账号',USER_UPDATE:'编辑账号',USER_ROLES:'分配角色',USER_ENABLED:'修改账号状态',USER_PASSWORD_RESET:'重置密码',
  ROLE_CREATE:'新建角色',ROLE_UPDATE:'编辑角色',ROLE_DELETE:'删除角色',ROLE_GRANTS:'调整授权',
  MENU_CREATE:'添加菜单',MENU_UPDATE:'编辑菜单',MENU_DELETE:'删除菜单',MENU_ORDER:'调整菜单顺序',
}
const filtered = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  return permissions.value.filter(p => `${p.name} ${p.code} ${p.module}`.toLowerCase().includes(q))
})
const message = (e: unknown) => e instanceof Error ? e.message : '加载失败'
async function loadAudit(next: number | string) {
  if (tab.value !== 'audit') return
  const index = typeof next === 'number' ? next : 0
  loading.value = true
  try {
    events.value = await rbacApi.audit(index, size)
    page.value = index
  } catch (e) { ElMessage.error(message(e)) }
  finally { loading.value = false }
}
onMounted(async () => {
  loading.value = true
  try { permissions.value = await rbacApi.permissions() }
  catch (e) { ElMessage.error(message(e)) }
  finally { loading.value = false }
})
</script>
<style scoped>
.search { max-width:380px; margin-bottom:12px }
small { display:block; color:var(--el-text-color-secondary) }
.pagination { display:flex; gap:12px; align-items:center; justify-content:flex-end; margin-top:16px }
pre { max-height:32vh; overflow:auto; white-space:pre-wrap; overflow-wrap:anywhere; background:var(--el-fill-color-light); padding:12px }
</style>
