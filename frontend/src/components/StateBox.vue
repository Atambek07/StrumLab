<script setup>
// Общее состояние экрана: загрузка или ошибка с кнопкой «Повторить».
defineProps({ loading: Boolean, error: String, retry: Function })
</script>
<template>
  <div v-if="error" class="err-box" role="alert">{{ error }}<button v-if="retry" class="txt-btn tap retry" @click="retry">Повторить</button></div>
  <div v-else-if="loading" class="empty" role="status" aria-live="polite"><span class="spin" aria-hidden="true" />Загружаю…</div>
</template>
<style scoped>
.err-box{display:flex;align-items:center;justify-content:space-between;gap:10px}
.retry{flex:none;color:var(--warn);text-decoration:underline}
.spin{display:inline-block;width:14px;height:14px;margin-right:8px;vertical-align:-2px;border:2px solid var(--line);border-top-color:var(--accent);border-radius:50%;animation:spin .8s linear infinite}
@keyframes spin{to{transform:rotate(360deg)}}
</style>
