<script setup lang="ts">
import { onMounted } from 'vue';

import KanbanBoard from './components/KanbanBoard.vue';
import { useNotificationsStore } from './stores/notifications';
import { useKanbanStore } from './stores/kanban';
import { useUIStore } from './stores/ui';

// 初始化stores
const notificationsStore = useNotificationsStore();
const kanbanStore = useKanbanStore();
const uiStore = useUIStore();

// 组件挂载时初始化
onMounted(async () => {
  // 加载保存的数据
  await kanbanStore.loadFromLocalStorage();
  await uiStore.loadPreferences();

  // 添加一些示例数据（如果没有数据）
  if (kanbanStore.tasks.length === 0) {
    await kanbanStore.addTask({
      title: 'Welcome to AI-Native Kanban',
      description: 'This is your first task! Try editing it or creating new ones using AI-powered features.',
      column: 'todo',
      priority: 'medium',
      tags: ['welcome', 'getting-started'],
      aiGenerated: false,


    });

    await kanbanStore.addTask({
      title: 'Explore AI Features',
      description: 'Try the "Add Requirement" button to break down complex requirements into tasks using AI.',
      column: 'todo',
      priority: 'high',
      tags: ['ai', 'features'],
      aiGenerated: false,


    });

    await kanbanStore.addTask({
      title: 'Optimize Your Stories',
      description: 'Use the Story Optimizer to enhance your task descriptions with AI assistance.',
      column: 'inprogress',
      priority: 'medium',
      tags: ['optimization', 'ai'],
      aiGenerated: false,


    });
  }
});
</script>

<template>
  <div id="app" class="app-container">
    <!-- 背景效果 -->
    <div class="background-effects">
      <div class="grid-background"></div>
      <div class="gradient-overlay"></div>
      <div class="floating-particles">
        <div class="particle" v-for="i in 20" :key="i"></div>
      </div>
    </div>

    <!-- 主要内容 -->
    <div class="main-content">
      <!-- 应用头部 -->
      <header class="app-header">
        <div class="header-content">
          <div class="logo-section">
            <div class="logo-icon">
              <svg viewBox="0 0 24 24" class="logo-svg">
                <path d="M4 4h6v6H4V4zm10 0h6v6h-6V4zM4 14h6v6H4v-6zm10 0h6v6h-6v-6z" fill="currentColor"/>
              </svg>
            </div>
            <div class="logo-text">
              <h1 class="app-title">AI-Native Kanban</h1>
              <p class="app-subtitle">Intelligent Project Management</p>
            </div>
          </div>

          <div class="header-actions">
            <div class="status-indicator">
              <div class="status-dot"></div>
              <span class="status-text">AI Ready</span>
            </div>
          </div>
        </div>
      </header>

      <!-- Kanban Board -->
      <main class="app-main">
        <KanbanBoard />
      </main>

      <!-- 通知容器 -->
      <div class="notifications-container">
        <div
          v-for="notification in notificationsStore.activeNotifications"
          :key="notification.id"
          class="notification"
          :class="[
            `notification-${notification.type}`,
            'notification-entering'
          ]"
        >
          <div class="notification-content">
            <div class="notification-icon">
              <span v-if="notification.type === 'success'">✅</span>
              <span v-else-if="notification.type === 'error'">❌</span>
              <span v-else-if="notification.type === 'warning'">⚠️</span>
              <span v-else-if="notification.type === 'info'">ℹ️</span>
              <span v-else>📢</span>
            </div>
            <div class="notification-text">
              <div class="notification-title">{{ notification.title }}</div>
              <div v-if="notification.message" class="notification-message">
                {{ notification.message }}
              </div>
            </div>
            <button
              class="notification-close"
              @click="notificationsStore.removeNotification(notification.id)"
            >
              ✕
            </button>
          </div>
          <div class="notification-progress" v-if="notification.duration">
            <div class="progress-bar"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style>
/* 全局样式重置 */
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  height: 100%;
  overflow-x: hidden;
}

#app {
  height: 100vh;
  width: 100vw;
}

/* 应用容器 */
.app-container {
  @apply relative min-h-screen bg-gray-900 text-white overflow-hidden;
}

/* 背景效果 */
.background-effects {
  @apply absolute inset-0 pointer-events-none;
}

.grid-background {
  @apply absolute inset-0 opacity-20;
  background-image:
    linear-gradient(rgba(168, 85, 247, 0.1) 1px, transparent 1px),
    linear-gradient(90deg, rgba(168, 85, 247, 0.1) 1px, transparent 1px);
  background-size: 50px 50px;
  animation: gridMove 20s linear infinite;
}

@keyframes gridMove {
  0% { transform: translate(0, 0); }
  100% { transform: translate(50px, 50px); }
}

.gradient-overlay {
  @apply absolute inset-0;
  background: radial-gradient(
    ellipse at center,
    rgba(168, 85, 247, 0.1) 0%,
    rgba(59, 130, 246, 0.05) 50%,
    transparent 100%
  );
}

.floating-particles {
  @apply absolute inset-0;
}

.particle {
  @apply absolute w-1 h-1 bg-purple-400/30 rounded-full;
  animation: float 6s ease-in-out infinite;
}

.particle:nth-child(odd) {
  animation-delay: -2s;
}

.particle:nth-child(3n) {
  animation-delay: -4s;
}

@keyframes float {
  0%, 100% {
    transform: translateY(0) translateX(0) scale(1);
    opacity: 0;
  }
  10% {
    opacity: 1;
  }
  50% {
    transform: translateY(-100vh) translateX(50px) scale(1.2);
    opacity: 0.7;
  }
  90% {
    opacity: 1;
  }
}

/* 为粒子随机分布 */
.particle:nth-child(1) { left: 10%; animation-duration: 8s; }
.particle:nth-child(2) { left: 20%; animation-duration: 6s; }
.particle:nth-child(3) { left: 30%; animation-duration: 7s; }
.particle:nth-child(4) { left: 40%; animation-duration: 9s; }
.particle:nth-child(5) { left: 50%; animation-duration: 5s; }
.particle:nth-child(6) { left: 60%; animation-duration: 8s; }
.particle:nth-child(7) { left: 70%; animation-duration: 6s; }
.particle:nth-child(8) { left: 80%; animation-duration: 7s; }
.particle:nth-child(9) { left: 90%; animation-duration: 9s; }
.particle:nth-child(10) { left: 15%; animation-duration: 5s; }
.particle:nth-child(11) { left: 25%; animation-duration: 8s; }
.particle:nth-child(12) { left: 35%; animation-duration: 6s; }
.particle:nth-child(13) { left: 45%; animation-duration: 7s; }
.particle:nth-child(14) { left: 55%; animation-duration: 9s; }
.particle:nth-child(15) { left: 65%; animation-duration: 5s; }
.particle:nth-child(16) { left: 75%; animation-duration: 8s; }
.particle:nth-child(17) { left: 85%; animation-duration: 6s; }
.particle:nth-child(18) { left: 95%; animation-duration: 7s; }
.particle:nth-child(19) { left: 5%; animation-duration: 9s; }
.particle:nth-child(20) { left: 95%; animation-duration: 5s; }

/* 主要内容 */
.main-content {
  @apply relative z-10 min-h-screen flex flex-col;
}

/* 应用头部 */
.app-header {
  @apply bg-gray-800/50 backdrop-blur-sm border-b border-gray-700/50;
  @apply sticky top-0 z-20;
}

.header-content {
  @apply max-w-7xl mx-auto px-6 py-4 flex items-center justify-between;
}

.logo-section {
  @apply flex items-center gap-4;
}

.logo-icon {
  @apply w-12 h-12 bg-gradient-to-br from-purple-500 to-blue-500 rounded-xl;
  @apply flex items-center justify-center shadow-lg;
  box-shadow: 0 0 20px rgba(168, 85, 247, 0.3);
}

.logo-svg {
  @apply w-6 h-6 text-white;
}

.logo-text {
  @apply space-y-1;
}

.app-title {
  @apply text-xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent;
}

.app-subtitle {
  @apply text-sm text-gray-400;
}

.header-actions {
  @apply flex items-center gap-4;
}

.status-indicator {
  @apply flex items-center gap-2 px-3 py-2 bg-green-600/20 border border-green-500/30 rounded-lg;
}

.status-dot {
  @apply w-2 h-2 bg-green-400 rounded-full;
  animation: pulse 2s ease-in-out infinite;
}

.status-text {
  @apply text-sm text-green-400 font-medium;
}

@keyframes pulse {
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.7;
    transform: scale(1.2);
  }
}

/* 主要内容区域 */
.app-main {
  @apply flex-1 p-6;
}

/* 通知系统 */
.notifications-container {
  @apply fixed top-20 right-6 z-50 space-y-3 max-w-sm;
}

.notification {
  @apply bg-gray-800/95 backdrop-blur-sm border rounded-lg shadow-lg;
  @apply transform transition-all duration-300 ease-out;
  @apply translate-x-full opacity-0;
}

.notification-entering {
  @apply translate-x-0 opacity-100;
}

.notification-success {
  @apply border-green-500/50 shadow-green-500/20;
}

.notification-error {
  @apply border-red-500/50 shadow-red-500/20;
}

.notification-warning {
  @apply border-yellow-500/50 shadow-yellow-500/20;
}

.notification-info {
  @apply border-blue-500/50 shadow-blue-500/20;
}

.notification-default {
  @apply border-gray-500/50 shadow-gray-500/20;
}

.notification-content {
  @apply flex items-start gap-3 p-4;
}

.notification-icon {
  @apply text-lg flex-shrink-0 mt-0.5;
}

.notification-text {
  @apply flex-1 min-w-0;
}

.notification-title {
  @apply font-semibold text-white text-sm;
}

.notification-message {
  @apply text-gray-300 text-sm mt-1 leading-relaxed;
}

.notification-close {
  @apply w-6 h-6 bg-gray-700/50 hover:bg-gray-600/50 rounded;
  @apply flex items-center justify-center text-gray-400 hover:text-white;
  @apply transition-colors duration-200 flex-shrink-0;
  @apply focus:outline-none focus:ring-2 focus:ring-purple-500;
}

.notification-progress {
  @apply h-1 bg-gray-700/50 overflow-hidden;
}

.progress-bar {
  @apply h-full bg-gradient-to-r from-purple-500 to-blue-500;
  animation: progressBar 5s linear forwards;
}

@keyframes progressBar {
  from {
    width: 100%;
  }
  to {
    width: 0%;
  }
}

/* 响应式设计 */
@media (max-width: 768px) {
  .header-content {
    @apply px-4 py-3;
  }

  .logo-section {
    @apply gap-3;
  }

  .logo-icon {
    @apply w-10 h-10;
  }

  .logo-svg {
    @apply w-5 h-5;
  }

  .app-title {
    @apply text-lg;
  }

  .app-subtitle {
    @apply text-xs;
  }

  .app-main {
    @apply p-4;
  }

  .notifications-container {
    @apply top-16 right-4 left-4 max-w-none;
  }
}

@media (max-width: 480px) {
  .header-content {
    @apply flex-col gap-3 items-start;
  }

  .status-indicator {
    @apply self-end;
  }
}

/* 滚动条样式 */
::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

::-webkit-scrollbar-track {
  @apply bg-gray-800/50;
}

::-webkit-scrollbar-thumb {
  @apply bg-gray-600/50 rounded-full;
}

::-webkit-scrollbar-thumb:hover {
  @apply bg-gray-500/50;
}

/* Firefox滚动条 */
* {
  scrollbar-width: thin;
  scrollbar-color: rgba(75, 85, 99, 0.5) rgba(31, 41, 55, 0.5);
}
</style>
