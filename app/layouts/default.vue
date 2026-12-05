<script setup lang="ts">
// Общий макет: боковое меню слева, шапка сверху, содержимое страницы справа
const menuOpen = ref(false)
const { restore } = useTheme()
onMounted(restore)

// Данные приходят из API — пока они грузятся, показываем заглушку, при ошибке — кнопку «Повторить»
const data = useAppData()
onMounted(() => data.ensureLoaded())
</script>

<template>
  <div class="layout">
    <AppSidebar :open="menuOpen" @close="menuOpen = false" />
    <div v-if="menuOpen" class="backdrop" @click="menuOpen = false" />
    <div class="main">
      <AppHeader @menu="menuOpen = true" />
      <main class="content">
        <slot v-if="data.status.value === 'ready'" />
        <div v-else-if="data.status.value === 'error'" class="card state" role="alert">
          <h2>Не удалось загрузить данные</h2>
          <p class="muted">{{ data.error.value }}</p>
          <button type="button" class="btn btn--primary" @click="data.load()">Повторить</button>
        </div>
        <div v-else class="state" aria-busy="true" aria-live="polite">
          <div class="spinner" aria-hidden="true" />
          <p class="muted">Загружаем данные…</p>
        </div>
      </main>
    </div>
    <AppToasts />
  </div>
</template>

<style scoped>
.main { margin-left: var(--sidebar); min-height: 100vh; }
.content { padding: 24px; max-width: 1200px; }
.state { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 64px 16px; text-align: center; }
.spinner { width: 36px; height: 36px; border-radius: 50%; border: 3px solid var(--border); border-top-color: var(--accent); animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .spinner { animation-duration: 2.4s; } }
.backdrop { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.35); z-index: 15; }
@media (max-width: 860px) {
  .main { margin-left: 0; }
  .content { padding: 16px; }
}
</style>
