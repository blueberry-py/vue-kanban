<template>
  <div
    v-memo="[task.id, task.title, task.description, task.priority, task.status, task.updatedAt, compact, isDragging]"
    class="task-card"
    :class="[
      `priority-${task.priority}`,
      {
        'compact': compact,
        'dragging': isDragging,
        'overdue': isOverdue,
        'completed': task.status === 'completed'
      }
    ]"
    :data-task-id="task.id"
    draggable="true"
    @dragstart="handleDragStart"
    @dragend="handleDragEnd"
    @click="handleClick"
    @dblclick="handleEdit"
  >
    <!-- 卡片头部 -->
    <div class="card-header">
      <div class="task-meta">
        <span class="task-id">#{{ task.id.slice(-6) }}</span>
        <div class="priority-indicator" :class="`priority-${task.priority}`">
          <span class="priority-dot"></span>
          <span class="priority-text">{{ task.priority.toUpperCase() }}</span>
        </div>
      </div>

      <div class="card-actions">
        <button
          class="action-btn optimize-btn"
          @click.stop="handleOptimize"
          title="Optimize Story with AI"
        >
          🚀
        </button>
        <button
          class="action-btn edit-btn"
          @click.stop="handleEdit"
          title="Edit Task"
        >
          ✏️
        </button>
        <button
          class="action-btn delete-btn"
          @click.stop="handleDelete"
          title="Delete Task"
        >
          🗑️
        </button>
      </div>
    </div>

    <!-- 任务标题 -->
    <div class="task-title">
      <h3 class="title-text">{{ task.title }}</h3>
      <div v-if="task.aiGenerated" class="ai-badge" title="AI Generated">
        🤖
      </div>
    </div>

    <!-- 任务描述 -->
    <div v-if="task.description && !compact" class="task-description">
      <p class="description-text">{{ truncatedDescription }}</p>
      <button
        v-if="task.description.length > 100"
        class="expand-btn"
        @click.stop="toggleDescription"
      >
        {{ showFullDescription ? 'Show Less' : 'Show More' }}
      </button>
    </div>

    <!-- 任务标签 -->
    <div v-if="task.tags && task.tags.length > 0" class="task-tags">
      <span
        v-for="tag in displayTags"
        :key="tag"
        class="task-tag"
        :style="getTagStyle(tag)"
      >
        {{ tag }}
      </span>
      <span
        v-if="task.tags.length > maxDisplayTags"
        class="more-tags"
        @click.stop="showAllTags = !showAllTags"
      >
        +{{ task.tags.length - maxDisplayTags }}
      </span>
    </div>

    <!-- 任务进度 -->
    <div v-if="task.progress !== undefined" class="task-progress">
      <div class="progress-header">
        <span class="progress-label">Progress</span>
        <span class="progress-value">{{ Math.round(task.progress) }}%</span>
      </div>
      <div class="progress-bar">
        <div
          class="progress-fill"
          :style="{ width: `${task.progress}%` }"
        ></div>
      </div>
    </div>

    <!-- 任务底部信息 -->
    <div class="card-footer">
      <!-- 分配者和截止日期 -->
      <div class="task-info">
        <div v-if="task.assignee" class="assignee-info">
          <div class="assignee-avatar">
            {{ getInitials(task.assignee) }}
          </div>
          <span class="assignee-name">{{ task.assignee }}</span>
        </div>

        <div v-if="task.dueDate" class="due-date" :class="{ 'overdue': isOverdue }">
          <span class="due-icon">📅</span>
          <span class="due-text">{{ formatDueDate(task.dueDate) }}</span>
        </div>
      </div>

      <!-- 时间戳 -->
      <div class="timestamps">
        <div class="timestamp created" title="Created">
          <span class="timestamp-icon">➕</span>
          <span class="timestamp-text">{{ formatTimestamp(task.createdAt) }}</span>
        </div>
        <div
          v-if="task.updatedAt && task.updatedAt !== task.createdAt"
          class="timestamp updated"
          title="Last Updated"
        >
          <span class="timestamp-icon">🔄</span>
          <span class="timestamp-text">{{ formatTimestamp(task.updatedAt) }}</span>
        </div>
      </div>
    </div>

    <!-- 拖拽指示器 -->
    <div class="drag-indicator">
      <div class="drag-dots">
        <span class="dot"></span>
        <span class="dot"></span>
        <span class="dot"></span>
      </div>
    </div>

    <!-- 霓虹边框效果 -->
    <div class="neon-border"></div>

    <!-- 悬浮工具提示 -->
    <div v-if="showTooltip" class="task-tooltip">
      <div class="tooltip-content">
        <h4>{{ task.title }}</h4>
        <p v-if="task.description">{{ task.description }}</p>
        <div class="tooltip-meta">
          <span>Priority: {{ task.priority }}</span>
          <span>Status: {{ task.status }}</span>
          <span v-if="task.assignee">Assignee: {{ task.assignee }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import type { Task } from '../types';

// Props
interface Props {
  task: Task;
  compact?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  compact: false
});

// Emits
const emit = defineEmits<{
  edit: [task: Task];
  delete: [taskId: string];
  optimize: [task: Task];
  'drag-start': [task: Task];
  'drag-end': [];
}>();

// 性能监控
import { useComponentPerformance } from '../composables/usePerformanceOptimization';
const { trackRender } = useComponentPerformance('TaskCard');

// 响应式数据
const isDragging = ref(false);
const showFullDescription = ref(false);
const showAllTags = ref(false);
const showTooltip = ref(false);
const tooltipTimer = ref<number | null>(null);
const maxDisplayTags = ref(3);

// 计算属性
const isOverdue = computed(() => {
  if (!props.task.dueDate || props.task.status === 'completed') return false;
  return new Date(props.task.dueDate) < new Date();
});

const truncatedDescription = computed(() => {
  if (!props.task.description) return '';
  if (showFullDescription.value || props.task.description.length <= 100) {
    return props.task.description;
  }
  return props.task.description.slice(0, 100) + '...';
});

const displayTags = computed(() => {
  if (!props.task.tags) return [];
  if (showAllTags.value || props.task.tags.length <= maxDisplayTags.value) {
    return props.task.tags;
  }
  return props.task.tags.slice(0, maxDisplayTags.value);
});

// 方法
const handleDragStart = (event: DragEvent) => {
  trackRender('drag_start');
  isDragging.value = true;
  emit('drag-start', props.task);

  // 设置拖拽数据
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('application/json', JSON.stringify({
      taskId: props.task.id,
      sourceColumn: props.task.status
    }));
  }

  // 添加拖拽样式
  setTimeout(() => {
    (event.target as HTMLElement).classList.add('dragging');
  }, 0);
};

const handleDragEnd = (event: DragEvent) => {
  isDragging.value = false;

  // 移除拖拽样式类
  const target = event.target as HTMLElement;
  if (target) {
    target.classList.remove('dragging');
  }

  emit('drag-end');
};

const handleClick = () => {
  // 点击卡片的基本交互
};

const handleEdit = () => {
  trackRender('edit_action');
  emit('edit', props.task);
};

const handleDelete = () => {
  emit('delete', props.task.id);
};

const handleOptimize = () => {
  trackRender('optimize_action');
  emit('optimize', props.task);
};

const toggleDescription = () => {
  trackRender('toggle_description');
  showFullDescription.value = !showFullDescription.value;
};

const getInitials = (name: string): string => {
  return name
    .split(' ')
    .map(word => word.charAt(0).toUpperCase())
    .join('')
    .slice(0, 2);
};

const formatDueDate = (date: Date): string => {
  const now = new Date();
  const dueDate = new Date(date);
  const diffTime = dueDate.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return `${Math.abs(diffDays)} days overdue`;
  } else if (diffDays === 0) {
    return 'Due today';
  } else if (diffDays === 1) {
    return 'Due tomorrow';
  } else if (diffDays <= 7) {
    return `Due in ${diffDays} days`;
  } else {
    return dueDate.toLocaleDateString();
  }
};

const formatTimestamp = (date: Date): string => {
  const now = new Date();
  const timestamp = new Date(date);
  const diffTime = now.getTime() - timestamp.getTime();
  const diffMinutes = Math.floor(diffTime / (1000 * 60));
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMinutes < 1) {
    return 'Just now';
  } else if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  } else if (diffHours < 24) {
    return `${diffHours}h ago`;
  } else if (diffDays < 7) {
    return `${diffDays}d ago`;
  } else {
    return timestamp.toLocaleDateString();
  }
};

const getTagStyle = (tag: string) => {
  // 根据标签名生成颜色
  const colors = [
    { bg: 'rgba(59, 130, 246, 0.2)', border: 'rgb(59, 130, 246)', text: 'rgb(147, 197, 253)' },
    { bg: 'rgba(16, 185, 129, 0.2)', border: 'rgb(16, 185, 129)', text: 'rgb(110, 231, 183)' },
    { bg: 'rgba(245, 158, 11, 0.2)', border: 'rgb(245, 158, 11)', text: 'rgb(251, 191, 36)' },
    { bg: 'rgba(239, 68, 68, 0.2)', border: 'rgb(239, 68, 68)', text: 'rgb(248, 113, 113)' },
    { bg: 'rgba(168, 85, 247, 0.2)', border: 'rgb(168, 85, 247)', text: 'rgb(196, 181, 253)' },
    { bg: 'rgba(236, 72, 153, 0.2)', border: 'rgb(236, 72, 153)', text: 'rgb(244, 114, 182)' },
  ];

  const hash = tag.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const colorIndex = hash % colors.length;
  const color = colors[colorIndex];

  return {
    backgroundColor: color.bg,
    borderColor: color.border,
    color: color.text
  };
};

// 工具提示处理
// const showTooltipDelayed = () => {
//   tooltipTimer.value = window.setTimeout(() => {
//     showTooltip.value = true;
//   }, 1000);
// };

// const hideTooltip = () => {
//   if (tooltipTimer.value) {
//     clearTimeout(tooltipTimer.value);
//     tooltipTimer.value = null;
//   }
//   showTooltip.value = false;
// };

// 生命周期
onMounted(() => {
  // 可以添加一些初始化逻辑
});

onUnmounted(() => {
  if (tooltipTimer.value) {
    clearTimeout(tooltipTimer.value);
  }
});
</script>

<style scoped>
.task-card {
  @apply relative bg-gray-800/40 border border-gray-700/50 rounded-xl p-4 cursor-pointer;
  @apply transition-all duration-300 backdrop-blur-sm;
  @apply hover:bg-gray-800/60 hover:border-gray-600/50 hover:shadow-lg;
  min-height: 120px;
}

.task-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 25px rgba(0, 0, 0, 0.3), 0 0 20px rgba(59, 130, 246, 0.1);
}

.task-card.compact {
  @apply p-3;
  min-height: 80px;
}

.task-card.dragging {
  @apply opacity-50 transform rotate-2 scale-105;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
}

/* 优先级样式 */
.task-card.priority-low {
  @apply border-green-500/30;
}

.task-card.priority-low:hover {
  @apply border-green-400/50;
  box-shadow: 0 8px 25px rgba(0, 0, 0, 0.3), 0 0 20px rgba(34, 197, 94, 0.2);
}

.task-card.priority-medium {
  @apply border-yellow-500/30;
}

.task-card.priority-medium:hover {
  @apply border-yellow-400/50;
  box-shadow: 0 8px 25px rgba(0, 0, 0, 0.3), 0 0 20px rgba(245, 158, 11, 0.2);
}

.task-card.priority-high {
  @apply border-red-500/30;
}

.task-card.priority-high:hover {
  @apply border-red-400/50;
  box-shadow: 0 8px 25px rgba(0, 0, 0, 0.3), 0 0 20px rgba(239, 68, 68, 0.2);
}

.task-card.overdue {
  @apply border-red-600/50 bg-red-900/20;
}

.task-card.completed {
  @apply opacity-75 border-green-500/30 bg-green-900/10;
}

/* 卡片头部 */
.card-header {
  @apply flex items-center justify-between mb-3;
}

.task-meta {
  @apply flex items-center gap-3;
}

.task-id {
  @apply text-xs text-gray-400 font-mono bg-gray-700/50 px-2 py-1 rounded;
}

.priority-indicator {
  @apply flex items-center gap-1 text-xs;
}

.priority-dot {
  @apply w-2 h-2 rounded-full;
}

.priority-indicator.priority-low .priority-dot {
  @apply bg-green-500;
  box-shadow: 0 0 6px rgba(34, 197, 94, 0.5);
}

.priority-indicator.priority-medium .priority-dot {
  @apply bg-yellow-500;
  box-shadow: 0 0 6px rgba(245, 158, 11, 0.5);
}

.priority-indicator.priority-high .priority-dot {
  @apply bg-red-500;
  box-shadow: 0 0 6px rgba(239, 68, 68, 0.5);
}

.priority-text {
  @apply text-gray-300 font-medium;
}

.card-actions {
  @apply flex items-center gap-1 opacity-0 transition-opacity duration-200;
}

.task-card:hover .card-actions {
  @apply opacity-100;
}

.action-btn {
  @apply w-6 h-6 flex items-center justify-center rounded text-xs;
  @apply hover:bg-gray-700/50 transition-all duration-200;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500;
}

.edit-btn:hover {
  @apply bg-blue-600/20 text-blue-400;
}

.optimize-btn:hover {
  @apply bg-purple-600/20 text-purple-400;
}

.delete-btn:hover {
  @apply bg-red-600/20 text-red-400;
}

/* 任务标题 */
.task-title {
  @apply flex items-start gap-2 mb-3;
}

.title-text {
  @apply text-white font-semibold text-base leading-tight flex-1;
}

.ai-badge {
  @apply text-sm bg-purple-600/20 border border-purple-500/50 rounded px-1;
  @apply text-purple-300 flex-shrink-0;
}

/* 任务描述 */
.task-description {
  @apply mb-3;
}

.description-text {
  @apply text-gray-300 text-sm leading-relaxed mb-2;
}

.expand-btn {
  @apply text-blue-400 text-xs hover:text-blue-300 transition-colors duration-200;
  @apply focus:outline-none focus:underline;
}

/* 任务标签 */
.task-tags {
  @apply flex flex-wrap gap-1 mb-3;
}

.task-tag {
  @apply text-xs px-2 py-1 rounded border backdrop-blur-sm;
  @apply transition-all duration-200 hover:scale-105;
}

.more-tags {
  @apply text-xs px-2 py-1 rounded bg-gray-700/50 border border-gray-600/50;
  @apply text-gray-300 cursor-pointer hover:bg-gray-600/50 transition-all duration-200;
}

/* 任务进度 */
.task-progress {
  @apply mb-3;
}

.progress-header {
  @apply flex items-center justify-between mb-1;
}

.progress-label {
  @apply text-xs text-gray-400;
}

.progress-value {
  @apply text-xs text-blue-400 font-semibold;
}

.progress-bar {
  @apply w-full h-2 bg-gray-700/50 rounded-full overflow-hidden;
}

.progress-fill {
  @apply h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-500;
  box-shadow: 0 0 10px rgba(59, 130, 246, 0.5);
}

/* 卡片底部 */
.card-footer {
  @apply space-y-2;
}

.task-info {
  @apply flex items-center justify-between;
}

.assignee-info {
  @apply flex items-center gap-2;
}

.assignee-avatar {
  @apply w-6 h-6 bg-blue-600/20 border border-blue-500/50 rounded-full;
  @apply flex items-center justify-center text-xs text-blue-300 font-semibold;
}

.assignee-name {
  @apply text-sm text-gray-300;
}

.due-date {
  @apply flex items-center gap-1 text-xs text-gray-400;
}

.due-date.overdue {
  @apply text-red-400;
}

.due-icon {
  @apply text-xs;
}

.timestamps {
  @apply flex items-center justify-between text-xs text-gray-500;
}

.timestamp {
  @apply flex items-center gap-1;
}

.timestamp-icon {
  @apply text-xs;
}

/* 拖拽指示器 */
.drag-indicator {
  @apply absolute top-2 right-2 opacity-0 transition-opacity duration-200;
}

.task-card:hover .drag-indicator {
  @apply opacity-30;
}

.drag-dots {
  @apply flex flex-col gap-1;
}

.dot {
  @apply w-1 h-1 bg-gray-400 rounded-full;
}

/* 霓虹边框效果 */
.neon-border {
  @apply absolute inset-0 rounded-xl opacity-0 transition-opacity duration-300 pointer-events-none;
  background: linear-gradient(45deg, transparent, rgba(59, 130, 246, 0.1), transparent);
  border: 1px solid transparent;
  background-clip: padding-box;
}

.task-card:hover .neon-border {
  @apply opacity-100;
}

/* 工具提示 */
.task-tooltip {
  @apply absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 z-50;
  @apply bg-gray-800/95 border border-gray-600/50 rounded-lg p-3 backdrop-blur-sm;
  @apply shadow-xl min-w-64 max-w-80;
}

.tooltip-content h4 {
  @apply text-white font-semibold mb-2;
}

.tooltip-content p {
  @apply text-gray-300 text-sm mb-2;
}

.tooltip-meta {
  @apply flex flex-col gap-1 text-xs text-gray-400;
}

/* 动画效果 */
@keyframes glow {
  0%, 100% {
    box-shadow: 0 0 5px rgba(59, 130, 246, 0.3);
  }
  50% {
    box-shadow: 0 0 20px rgba(59, 130, 246, 0.6);
  }
}

.task-card.priority-high:hover {
  animation: glow 2s ease-in-out infinite;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .task-card {
    @apply p-3;
  }

  .task-card.compact {
    @apply p-2;
  }

  .title-text {
    @apply text-sm;
  }

  .description-text {
    @apply text-xs;
  }

  .task-tags {
    @apply gap-1;
  }

  .task-tag {
    @apply text-xs px-1 py-0.5;
  }
}
</style>
