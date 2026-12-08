<template>
<img v-if="previewUrl" :src="previewUrl" alt="小车当前 RGB 画面" style="width:100%">
          <span v-else>{{ previewMessage }}</span>
</template>
<script setup lang="ts">
import { ref, watch } from 'vue'
import { http } from '@/api/http'
const props = defineProps<{ robotId: string }>()
const previewUrl = ref('')
const previewMessage = ref('')
watch(() => props.robotId, (id, _, onCleanup) => {
  if (!id) return
  let active = true
  let timer: number
  function clearFrame() {
    if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = ''
  }
  async function updateFrame() {
    try {
      const blob = await http.get<Blob>(`/robots/${encodeURIComponent(id)}/preview`)
      if (active) {
        clearFrame()
        previewUrl.value = URL.createObjectURL(blob)
      }
    } catch {
      if (active) {
        clearFrame()
        previewMessage.value = '相机画面暂不可用，正在重试'
      }
    } finally {
      if (active) timer = window.setTimeout(updateFrame, 1000)
    }
  }
  previewMessage.value = '正在获取画面'
  void updateFrame()
  onCleanup(() => { active = false; window.clearTimeout(timer); clearFrame() })
}, { immediate: true })
</script>
