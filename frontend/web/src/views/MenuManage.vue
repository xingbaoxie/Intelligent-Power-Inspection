<template>
  <PageHeader title="菜单管理" description="配置导航分组、显示状态和排列顺序">
    <template #actions>
      <el-button @click="open(undefined, false)">新建分组</el-button>
      <el-button type="primary" @click="open(undefined, true)">添加页面</el-button>
    </template>
  </PageHeader>
  <el-card shadow="never">
    <el-table :data="tree" row-key="id" default-expand-all v-loading="loading">
      <el-table-column prop="name" label="菜单名称" min-width="190" />
      <el-table-column label="关联页面 / 入口权限" min-width="225">
        <template #default="{row}"><div v-if="row.path">{{ row.path }}<small>{{ row.permission }}</small></div><span v-else>分组</span></template>
      </el-table-column>
      <el-table-column label="显示状态" width="115">
        <template #default="{row}"><el-tag :type="row.visible ? 'success' : 'info'">{{ row.visible ? '显示' : '隐藏' }}</el-tag></template>
      </el-table-column>
      <el-table-column label="排序" width="100">
        <template #default="{row}"><el-button link aria-label="上移" :disabled="!canMove(row,-1) || saving" @click="move(row,-1)">↑</el-button>
          <el-button link aria-label="下移" :disabled="!canMove(row,1) || saving" @click="move(row,1)">↓</el-button></template>
      </el-table-column>
      <el-table-column label="操作" width="190">
        <template #default="{row}">
          <el-button link type="primary" @click="open(row)">编辑</el-button>
          <el-button link type="danger" :disabled="row.protectedEntry || !!row.children?.length" @click="remove(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
  </el-card>
  <el-dialog v-model="editing" :title="editId ? '编辑菜单' : isPage ? '添加页面' : '新建分组'" width="min(530px, 94vw)">
    <el-form label-position="top" @submit.prevent="save">
      <el-form-item label="名称" required><el-input v-model.trim="form.name" maxlength="100" /></el-form-item>
      <template v-if="isPage">
        <el-form-item label="菜单分组" required>
          <el-select v-model="form.parentId" :disabled="protectedEntry" class="full">
            <el-option v-for="group in tree" :key="group.id" :label="group.name" :value="group.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="关联页面" required>
          <el-select v-model="form.routeKey" :disabled="protectedEntry" class="full">
            <el-option v-for="route in availableRoutes" :key="route.key" :label="route.name" :value="route.key" />
          </el-select>
          <small v-if="selectedRoute">入口权限 {{ selectedRoute.permission.toLowerCase().replace('page_', 'page:').replace(/_/g, '-') }}</small>
        </el-form-item>
        <el-form-item label="图标">
          <el-select v-model="form.icon" class="full">
            <el-option v-for="icon in icons" :key="icon" :label="icon" :value="icon"><el-icon><component :is="icon" /></el-icon> {{ icon }}</el-option>
          </el-select>
        </el-form-item>
      </template>
      <el-form-item label="显示"><el-switch v-model="form.visible" :disabled="protectedEntry" /></el-form-item>
      <el-alert v-if="error" :title="error" type="error" :closable="false" />
      <div class="footer"><el-button @click="editing = false">取消</el-button><el-button type="primary" native-type="submit" :loading="saving">保存</el-button></div>
    </el-form>
  </el-dialog>
</template>
<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { rbacApi, type MenuEdit, type RegisteredRoute } from '@/api/rbac'
import PageHeader from '@/components/PageHeader.vue'
import { useAuthStore } from '@/stores/auth'
import type { MenuEntry } from '@/types/rbac'
const auth = useAuthStore()
const entries = ref<MenuEntry[]>([])
const routes = ref<RegisteredRoute[]>([])
const icons = ['Menu','Odometer','Monitor','Bell','Tickets','Connection','Message','Aim','VideoPlay','MapLocation','Cpu','View','Document','DataAnalysis','User','UserFilled','Lock']
const loading = ref(false)
const editing = ref(false)
const saving = ref(false)
const error = ref('')
const editId = ref('')
const isPage = ref(false)
const protectedEntry = ref(false)
const form = reactive<MenuEdit>({ name: '', routeKey: null, parentId: null, icon: null, visible: true, sortOrder: 0 })
const message = (e: unknown) => e instanceof Error ? e.message : '操作失败'
const tree = computed(() => entries.value.filter(i => !i.parentId).map(group => ({
  ...group, children: entries.value.filter(i => i.parentId === group.id),
})))
const availableRoutes = computed(() => routes.value.filter(r => !entries.value.some(i => i.routeKey === r.key && i.id !== editId.value)))
const selectedRoute = computed(() => routes.value.find(route => route.key === form.routeKey))
async function load() {
  loading.value = true
  try { [entries.value, routes.value] = await Promise.all([rbacApi.menus(), rbacApi.routes()]) }
  catch (e) { ElMessage.error(message(e)) }
  finally { loading.value = false }
}
function open(row?: MenuEntry, page = false) {
  editId.value = row?.id ?? ''
  isPage.value = row ? !!row.routeKey : page
  protectedEntry.value = !!row?.protectedEntry
  Object.assign(form, { name: row?.name ?? '', routeKey: row?.routeKey ?? null,
    parentId: row?.parentId ?? (page ? tree.value[0]?.id ?? null : null), icon: row?.icon ?? (page ? 'Menu' : null),
    sortOrder: row?.sortOrder ?? Math.max(0, ...entries.value.map(item => item.sortOrder)) + 1, visible: row?.visible ?? true })
  error.value = ''
  editing.value = true
}
async function save() {
  saving.value = true
  error.value = ''
  try {
    if (isPage.value && !form.routeKey) throw new Error('请选择关联页面')
    if (editId.value) await rbacApi.updateMenu(editId.value, form)
    else await rbacApi.createMenu(form)
    editing.value = false
    await Promise.all([load(), auth.refreshMe()])
  } catch (e) { error.value = message(e) }
  finally { saving.value = false }
}
function siblings(row: MenuEntry) { return entries.value.filter(i => i.parentId === row.parentId) }
function canMove(row: MenuEntry, delta: number) {
  const group = siblings(row)
  const to = group.findIndex(i => i.id === row.id) + delta
  return to >= 0 && to < group.length
}
async function move(row: MenuEntry, delta: number) {
  if (!canMove(row, delta)) return
  const group = siblings(row)
  const index = group.findIndex(i => i.id === row.id)
  group.splice(index + delta, 0, ...group.splice(index, 1))
  saving.value = true
  try {
    entries.value = await rbacApi.order(group.map(({ id, parentId }, sortOrder) => ({ id, parentId, sortOrder })))
    await auth.refreshMe()
  } catch (e) { ElMessage.error(message(e)) }
  finally { saving.value = false }
}
async function remove(row: MenuEntry) {
  try { await ElMessageBox.confirm(`删除菜单「${row.name}」？`, '删除菜单') }
  catch { return }
  try { await rbacApi.deleteMenu(row.id); await Promise.all([load(), auth.refreshMe()]) }
  catch (e) { ElMessage.error(message(e)) }
}
onMounted(load)
</script>
<style scoped>
.full { width:100% }
small { display:block; color:var(--el-text-color-secondary) }
.footer { display:flex; justify-content:flex-end; gap:8px }
</style>
