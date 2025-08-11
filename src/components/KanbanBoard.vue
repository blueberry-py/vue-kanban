<template>
  <div class="kanban-board">
    <!-- 顶部工具栏 -->
    <div class="kanban-toolbar">
      <div class="toolbar-left">
        <h1 class="board-title">
          <span class="title-icon">🚀</span>
          AI-Native Kanban Board
        </h1>
        <div class="board-stats">
          <span class="stat-item">
            <span class="stat-label">Tasks:</span>
            <span class="stat-value">{{ kanbanStore.stats.totalTasks }}</span>
          </span>
          <span class="stat-item">
            <span class="stat-label">Completed:</span>
            <span class="stat-value">{{ kanbanStore.stats.tasksByColumn.done }}</span>
          </span>
          <span class="stat-item">
            <span class="stat-label">Progress:</span>
            <span class="stat-value">{{ Math.round(kanbanStore.stats.completionRate) }}%</span>
          </span>
        </div>
      </div>

      <div class="toolbar-right">
        <!-- 过滤器 -->
        <div class="filter-group">
          <select
            v-model="kanbanStore.filter.priority"
            class="filter-select"
            @change="kanbanStore.setFilter({ priority: [($event.target as HTMLSelectElement).value as Priority] })"
          >
            <option value="">All Priorities</option>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
          </select>

          <select
            v-model="kanbanStore.filter.assignee"
            class="filter-select"
            @change="kanbanStore.setFilter({ assignee: [($event.target as HTMLSelectElement).value] })"
          >
            <option value="">All Assignees</option>
            <option v-for="assignee in uniqueAssignees" :key="assignee" :value="assignee">
              {{ assignee }}
            </option>
          </select>
        </div>

        <!-- 搜索框 -->
        <div class="search-box">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search tasks..."
            class="search-input"
            @input="handleSearch"
          />
          <span class="search-icon">🔍</span>
        </div>

        <!-- 视图切换 -->
        <div class="view-controls">
          <button
            class="view-btn"
            :class="{ active: false }"
            @click="uiStore.toggleCompactMode()"
            title="Toggle Compact Mode"
          >
            📋
          </button>
          <button
            class="view-btn"
            @click="uiStore.toggleSidebar()"
            title="Toggle Sidebar"
          >
            ☰
          </button>
        </div>
      </div>
    </div>

    <!-- 看板列容器 -->
    <div
      class="kanban-columns"
      :class="{
        'compact-mode': false,
        'sidebar-open': uiStore.sidebarOpen
      }"
    >
      <!-- 需求列 -->
      <div
        class="kanban-column requirements-column"
        @drop="handleDrop($event, 'todo')"
        @dragover="handleDragOver"
        @dragenter="handleDragEnter"
        @dragleave="handleDragLeave"
      >
        <div class="column-header">
          <div class="column-title">
            <span class="column-icon">💡</span>
            <span class="column-name">Requirements</span>
            <span class="task-count">{{ kanbanStore.tasksByColumn.requirements.length }}</span>
          </div>
          <button
            class="add-task-btn"
            @click="showAddRequirement = true"
            title="Add Requirement"
          >
            +
          </button>
        </div>

        <div class="column-content">
          <div class="tasks-container">
            <TransitionGroup name="task-list" tag="div">
              <TaskCard
                v-for="task in kanbanStore.tasksByColumn.requirements"
                :key="task.id"
                :task="task"
                :compact="false"
                @edit="handleEditTask"
                @delete="handleDeleteTask"
                @optimize="handleOptimizeTask"
                @drag-start="handleDragStart"
                @drag-end="handleDragEnd"
              />
            </TransitionGroup>
          </div>

          <!-- 空状态 -->
          <div v-if="kanbanStore.tasksByColumn.requirements.length === 0" class="empty-state">
            <div class="empty-icon">💭</div>
            <p class="empty-text">No requirements yet</p>
            <button class="empty-action" @click="showAddRequirement = true">
              Add your first requirement
            </button>
          </div>
        </div>
      </div>

      <!-- 待办列 -->
      <div
        class="kanban-column todo-column"
        @drop="handleDrop($event, 'todo')"
        @dragover="handleDragOver"
        @dragenter="handleDragEnter"
        @dragleave="handleDragLeave"
      >
        <div class="column-header">
          <div class="column-title">
            <span class="column-icon">📋</span>
            <span class="column-name">To Do</span>
            <span class="task-count">{{ kanbanStore.tasksByColumn.todo.length }}</span>
          </div>
          <button
            class="add-task-btn"
            @click="handleAddTask('todo')"
            title="Add Task"
          >
            +
          </button>
        </div>

        <div class="column-content">
          <div class="tasks-container">
            <TransitionGroup name="task-list" tag="div">
              <TaskCard
                v-for="task in kanbanStore.tasksByColumn.todo"
                :key="task.id"
                :task="task"
                :compact="false"
                @edit="handleEditTask"
                @delete="handleDeleteTask"
                @optimize="handleOptimizeTask"
                @drag-start="handleDragStart"
                @drag-end="handleDragEnd"
              />
            </TransitionGroup>
          </div>

          <!-- 空状态 -->
          <div v-if="kanbanStore.tasksByColumn.todo.length === 0" class="empty-state">
            <div class="empty-icon">📝</div>
            <p class="empty-text">Ready to start working?</p>
            <p class="empty-subtext">Drag tasks here or create new ones</p>
          </div>
        </div>
      </div>

      <!-- 进行中列 -->
      <div
        class="kanban-column in-progress-column"
        @drop="handleDrop($event, 'inprogress')"
        @dragover="handleDragOver"
        @dragenter="handleDragEnter"
        @dragleave="handleDragLeave"
      >
        <div class="column-header">
          <div class="column-title">
            <span class="column-icon">⚡</span>
            <span class="column-name">In Progress</span>
            <span class="task-count">{{ kanbanStore.tasksByColumn['inprogress'].length }}</span>
          </div>
          <button
            class="add-task-btn"
            @click="handleAddTask('inprogress')"
            title="Add Task"
          >
            +
          </button>
        </div>

        <div class="column-content">
          <div class="tasks-container">
            <TransitionGroup name="task-list" tag="div">
              <TaskCard
                v-for="task in kanbanStore.tasksByColumn['inprogress']"
                :key="task.id"
                :task="task"
                :compact="false"
                @edit="handleEditTask"
                @delete="handleDeleteTask"
                @optimize="handleOptimizeTask"
                @drag-start="handleDragStart"
                @drag-end="handleDragEnd"
              />
            </TransitionGroup>
          </div>

          <!-- 空状态 -->
          <div v-if="kanbanStore.tasksByColumn['inprogress'].length === 0" class="empty-state">
            <div class="empty-icon">🔥</div>
            <p class="empty-text">No active tasks</p>
            <p class="empty-subtext">Move tasks here when you start working</p>
          </div>
        </div>
      </div>

      <!-- 完成列 -->
      <div
        class="kanban-column done-column"
        @drop="handleDrop($event, 'done')"
        @dragover="handleDragOver"
        @dragenter="handleDragEnter"
        @dragleave="handleDragLeave"
      >
        <div class="column-header">
          <div class="column-title">
            <span class="column-icon">✅</span>
            <span class="column-name">Done</span>
            <span class="task-count">{{ kanbanStore.tasksByColumn.done.length }}</span>
          </div>
          <button
            class="add-task-btn"
            @click="handleAddTask('done')"
            title="Add Task"
          >
            +
          </button>
        </div>

        <div class="column-content">
          <div class="tasks-container">
            <TransitionGroup name="task-list" tag="div">
              <TaskCard
                v-for="task in kanbanStore.tasksByColumn.done"
                :key="task.id"
                :task="task"
                :compact="false"
                @edit="handleEditTask"
                @delete="handleDeleteTask"
                @optimize="handleOptimizeTask"
                @drag-start="handleDragStart"
                @drag-end="handleDragEnd"
              />
            </TransitionGroup>
          </div>

          <!-- 空状态 -->
          <div v-if="kanbanStore.tasksByColumn.done.length === 0" class="empty-state">
            <div class="empty-icon">🎉</div>
            <p class="empty-text">No completed tasks yet</p>
            <p class="empty-subtext">Great work will show up here!</p>
          </div>
        </div>
      </div>
    </div>

    <!-- 添加需求模态框 -->
    <AddRequirement
      v-if="showAddRequirement"
      @close="showAddRequirement = false"
      @requirement-added="handleRequirementAdded"
    />

    <!-- 任务编辑模态框 -->
    <TaskEditModal
      v-if="editingTask"
      :task="editingTask"
      @close="editingTask = null"
      @save="handleSaveTask"
    />

    <!-- 故事优化器 -->
    <StoryOptimizer
      v-if="optimizingTask"
      :selected-task="optimizingTask"
      @close="optimizingTask = null"
      @task-updated="handleOptimizedTaskUpdate"
    />

    <!-- 加载状态 -->
    <div v-if="kanbanStore.isLoading" class="loading-overlay">
      <div class="loading-spinner">
        <div class="spinner-ring"></div>
        <p class="loading-text">{{ loadingText }}</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useKanbanStore } from '../stores/kanban';
import { useUIStore } from '../stores/ui';
import { useNotificationsStore } from '../stores/notifications';
// 导入任务卡片组件
// 导入任务卡片组件,使用相对路径
// 使用相对路径导入TaskCard组件
import TaskCard from './TaskCard.vue';
import AddRequirement from './AddRequirement.vue';
import TaskEditModal from './TaskEditModal.vue';
import StoryOptimizer from './StoryOptimizer.vue';
import type { Task, ColumnType, TaskStatus, Priority } from '../types';
import {
  useComponentPerformance,
  useDebouncedInput,
  useMemoryMonitoring
} from '../composables/usePerformanceOptimization';

// Stores
const kanbanStore = useKanbanStore();
const uiStore = useUIStore();
const notificationsStore = useNotificationsStore();

// Performance monitoring
const { trackRender, trackAsyncOperation } = useComponentPerformance('KanbanBoard');
const { trackMemoryUsage } = useMemoryMonitoring();
const { debouncedValue: debouncedSearchQuery, updateDebouncedValue } = useDebouncedInput('', 300);

// 响应式数据
const showAddRequirement = ref(false);
const editingTask = ref<Task | null>(null);
const optimizingTask = ref<Task | null>(null);
const searchQuery = ref('');
const draggedTask = ref<Task | null>(null);
const dragOverColumn = ref<ColumnType | null>(null);
const loadingText = ref('Loading...');

// 计算属性
const uniqueAssignees = computed(() => {
  const assignees = new Set<string>();
  kanbanStore.tasks.forEach(task => {
    if (task.assignee) {
      assignees.add(task.assignee);
    }
  });
  return Array.from(assignees).sort();
});

// 搜索处理 - 使用防抖优化
const handleSearch = (event: Event) => {
  const value = (event.target as HTMLInputElement).value;
  updateDebouncedValue(value);
};

// 监听防抖后的搜索值
watch(debouncedSearchQuery, (newValue) => {
  trackRender('search_filter');
  kanbanStore.setFilter({ searchText: newValue });
});

// 生命周期钩子
onMounted(() => {
  // 初始化数据加载
  trackAsyncOperation('initial_load', async () => {
    kanbanStore.loadFromLocalStorage();
  });

  // 定期内存监控
  const memoryInterval = setInterval(() => {
    trackMemoryUsage('kanban_board');
  }, 30000); // 每30秒检查一次

  onUnmounted(() => {
    clearInterval(memoryInterval);
  });
});

// 监听任务数量变化，进行内存监控
watch(() => kanbanStore.tasks.length, (newLength, oldLength) => {
  if (Math.abs(newLength - oldLength) > 10) {
    // 任务数量变化较大时检查内存
    trackMemoryUsage('task_count_change');
  }
});

// 拖拽处理
const handleDragStart = (task: Task) => {
  trackRender('drag_start');
  draggedTask.value = task;

  // 添加拖拽数据
  // Store drag data for later use
  // const dragData = {
  //   taskId: task.id,
  //   sourceColumn: task.column,
  //   targetColumn: task.column,
  //   sourceIndex: 0,
  //   targetIndex: 0
  // };

  // 存储到 dataTransfer 中（如果在真实的拖拽事件中）
  // event.dataTransfer?.setData('application/json', JSON.stringify(dragData));

  // 添加视觉反馈
  document.body.classList.add('dragging');
};

const handleDragEnd = () => {
  draggedTask.value = null;
  dragOverColumn.value = null;
  document.body.classList.remove('dragging');
};

const handleDragOver = (event: DragEvent) => {
  event.preventDefault();
  event.dataTransfer!.dropEffect = 'move';
};

const handleDragEnter = (event: DragEvent) => {
  event.preventDefault();
  const column = getColumnFromElement(event.currentTarget as HTMLElement);
  dragOverColumn.value = column;
  (event.currentTarget as HTMLElement).classList.add('drag-over');
};

const handleDragLeave = (event: DragEvent) => {
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const x = event.clientX;
  const y = event.clientY;

  // 只有当鼠标真正离开元素边界时才移除样式
  if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
    (event.currentTarget as HTMLElement).classList.remove('drag-over');
    if (dragOverColumn.value === getColumnFromElement(event.currentTarget as HTMLElement)) {
      dragOverColumn.value = null;
    }
  }
};

const handleDrop = async (event: DragEvent, targetColumn: ColumnType) => {
  event.preventDefault();
  (event.currentTarget as HTMLElement).classList.remove('drag-over');

  if (!draggedTask.value) return;

  const task = draggedTask.value;
  const sourceColumn = task.column;

  if (sourceColumn === targetColumn) {
    handleDragEnd();
    return;
  }

  try {
    // 移动任务 - 使用性能监控
    await trackAsyncOperation('move_task', async () => {
      return kanbanStore.moveTask(task.id, targetColumn);
    });

    // 显示成功通知
    notificationsStore.showTaskMoved(
      task.title,
      sourceColumn,
      targetColumn
    );

    // 触发动画效果
    const taskElement = document.querySelector(`[data-task-id="${task.id}"]`);
    if (taskElement) {
      taskElement.classList.add('task-moved');
      setTimeout(() => {
        taskElement.classList.remove('task-moved');
      }, 500);
    }
  } catch (error) {
    console.error('Failed to move task:', error);
    notificationsStore.showError(
      'Failed to move task',
      'Please try again.'
    );
  }
};

// 辅助函数
const getColumnFromElement = (element: HTMLElement): ColumnType => {
    if (element.classList.contains('todo-column')) return 'todo';
    if (element.classList.contains('inprogress-column')) return 'inprogress';
    if (element.classList.contains('testing-column')) return 'testing';
    return 'done';
  };

// 任务操作
const handleAddTask = (column: ColumnType) => {
  trackRender('add_task');
  const newTask: Partial<Task> = {
    title: 'New Task',
    description: '',
    status: 'active' as TaskStatus,
    priority: 'medium',
    tags: [],
    column: column,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  kanbanStore.addTask(newTask as Task);
  notificationsStore.showTaskCreated('New Task');
};

const handleEditTask = (task: Task) => {
  editingTask.value = { ...task };
};

const handleDeleteTask = async (taskId: string) => {
  if (confirm('Are you sure you want to delete this task?')) {
    try {
      const task = kanbanStore.tasks.find(t => t.id === taskId);
      await trackAsyncOperation('delete_task', async () => {
        return kanbanStore.deleteTask(taskId);
      });

      if (task) {
        notificationsStore.showTaskDeleted(task.title);
      }
    } catch (error) {
      console.error('Failed to delete task:', error);
      notificationsStore.showError(
        'Failed to delete task',
        'Please try again.'
      );
    }
  }
};

const handleSaveTask = async (task: Task) => {
  try {
    await trackAsyncOperation('update_task', async () => {
      return kanbanStore.updateTask(task.id, task);
    });
    editingTask.value = null;
    notificationsStore.showTaskUpdated(task.title);
  } catch (error) {
    console.error('Failed to save task:', error);
    notificationsStore.showError(
      'Failed to save task',
      'Please try again.'
    );
  }
};

const handleOptimizeTask = (task: Task) => {
  trackRender('optimize_task');
  optimizingTask.value = task;
};

const handleOptimizedTaskUpdate = async (updatedTask: Task) => {
  try {
    await trackAsyncOperation('update_optimized_task', async () => {
      return kanbanStore.updateTask(updatedTask.id, updatedTask);
    });
    optimizingTask.value = null;
    notificationsStore.showSuccess(
      'Task Optimized',
      'Your task has been successfully optimized with AI assistance!'
    );
  } catch (error) {
    console.error('Failed to update optimized task:', error);
    notificationsStore.showError(
      'Failed to update task',
      'Please try again.'
    );
  }
};

const handleRequirementAdded = (_requirement: string) => {
  showAddRequirement.value = false;
  notificationsStore.showSuccess(
    'Requirement Added',
    'Your requirement has been successfully added and will be processed by AI.'
  );
};

// 键盘快捷键
const handleKeydown = (event: KeyboardEvent) => {
  // Ctrl/Cmd + N: 添加新任务
  if ((event.ctrlKey || event.metaKey) && event.key === 'n') {
    event.preventDefault();
    handleAddTask('todo');
  }

  // Ctrl/Cmd + R: 添加需求
  if ((event.ctrlKey || event.metaKey) && event.key === 'r') {
    event.preventDefault();
    showAddRequirement.value = true;
  }

  // Escape: 关闭模态框
  if (event.key === 'Escape') {
    showAddRequirement.value = false;
    editingTask.value = null;
    optimizingTask.value = null;
  }

  // Ctrl/Cmd + F: 聚焦搜索框
  if ((event.ctrlKey || event.metaKey) && event.key === 'f') {
    event.preventDefault();
    const searchInput = document.querySelector('.search-input') as HTMLInputElement;
    searchInput?.focus();
  }
};

// 生命周期
onMounted(async () => {
  // 添加键盘事件监听
  document.addEventListener('keydown', handleKeydown);

  // 加载数据
  loadingText.value = 'Loading tasks...';
  try {
    kanbanStore.loadFromLocalStorage();
    notificationsStore.showInfo('欢迎', '欢迎使用AI-Native看板系统！');
  } catch (error) {
    console.error('Failed to load data:', error);
    notificationsStore.showError('加载失败', '数据加载失败，请检查本地存储');
  }
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown);
});

// 监听加载状态
watch(
  () => kanbanStore.isLoading,
  (isLoading) => {
    if (isLoading) {
      loadingText.value = 'Processing...';
    }
  }
);

// 自动保存
watch(
  () => kanbanStore.tasks,
  () => {
    kanbanStore.saveToLocalStorage();
  },
  { deep: true }
);
</script>

<style scoped>
.kanban-board {
  @apply h-full flex flex-col bg-gray-900 text-white relative overflow-hidden;
}

/* 工具栏样式 */
.kanban-toolbar {
  @apply flex items-center justify-between p-4 bg-gray-800/50 backdrop-blur-sm border-b border-gray-700/50;
  background: linear-gradient(135deg, rgba(17, 24, 39, 0.8), rgba(31, 41, 55, 0.8));
}

.toolbar-left {
  @apply flex items-center gap-6;
}

.board-title {
  @apply text-2xl font-bold flex items-center gap-3;
  background: linear-gradient(135deg, #60a5fa, #a78bfa, #f472b6);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.title-icon {
  @apply text-2xl;
  filter: drop-shadow(0 0 8px rgba(96, 165, 250, 0.5));
}

.board-stats {
  @apply flex items-center gap-4 text-sm;
}

.stat-item {
  @apply flex items-center gap-1;
}

.stat-label {
  @apply text-gray-400;
}

.stat-value {
  @apply text-blue-400 font-semibold;
}

.toolbar-right {
  @apply flex items-center gap-4;
}

.filter-group {
  @apply flex items-center gap-2;
}

.filter-select {
  @apply bg-gray-700/50 border border-gray-600 rounded-lg px-3 py-2 text-sm text-white;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent;
  @apply backdrop-blur-sm transition-all duration-200;
}

.filter-select:hover {
  @apply bg-gray-600/50 border-gray-500;
}

.search-box {
  @apply relative;
}

.search-input {
  @apply bg-gray-700/50 border border-gray-600 rounded-lg pl-10 pr-4 py-2 text-sm text-white;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent;
  @apply backdrop-blur-sm transition-all duration-200 w-64;
}

.search-input:hover {
  @apply bg-gray-600/50 border-gray-500;
}

.search-input::placeholder {
  @apply text-gray-400;
}

.search-icon {
  @apply absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 text-sm;
}

.view-controls {
  @apply flex items-center gap-2;
}

.view-btn {
  @apply bg-gray-700/50 border border-gray-600 rounded-lg p-2 text-sm text-white;
  @apply hover:bg-gray-600/50 hover:border-gray-500 transition-all duration-200;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500;
}

.view-btn.active {
  @apply bg-blue-600/50 border-blue-500 text-blue-300;
}

/* 看板列样式 */
.kanban-columns {
  @apply flex-1 flex gap-4 p-4 overflow-x-auto overflow-y-hidden;
  min-height: 0;
}

.kanban-columns.compact-mode {
  @apply gap-2;
}

.kanban-columns.sidebar-open {
  @apply pr-80;
}

.kanban-column {
  @apply flex-1 min-w-80 max-w-96 flex flex-col bg-gray-800/30 rounded-xl border border-gray-700/50;
  @apply backdrop-blur-sm transition-all duration-300;
  height: calc(100vh - 120px);
  max-height: calc(100vh - 120px);
}

.kanban-column.compact-mode {
  @apply min-w-64 max-w-80;
}

.kanban-column:hover {
  @apply border-gray-600/50 bg-gray-800/40;
}

.kanban-column.drag-over {
  @apply border-blue-500/70 bg-blue-900/20 shadow-lg;
  box-shadow: 0 0 20px rgba(59, 130, 246, 0.3);
}

/* 列头样式 */
.column-header {
  @apply flex items-center justify-between p-4 border-b border-gray-700/50;
}

.column-title {
  @apply flex items-center gap-3;
}

.column-icon {
  @apply text-xl;
}

.column-name {
  @apply font-semibold text-lg;
}

.task-count {
  @apply bg-gray-700/50 text-gray-300 text-xs px-2 py-1 rounded-full min-w-6 text-center;
}

.add-task-btn {
  @apply w-8 h-8 bg-blue-600/20 border border-blue-500/50 rounded-lg text-blue-400;
  @apply hover:bg-blue-600/30 hover:border-blue-400 transition-all duration-200;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500;
  @apply flex items-center justify-center text-lg font-bold;
}

/* 列内容样式 */
.column-content {
  @apply flex-1 p-4 overflow-y-auto;
  min-height: 0;
  scrollbar-width: thin;
  scrollbar-color: rgba(156, 163, 175, 0.5) transparent;
}

.column-content::-webkit-scrollbar {
  width: 6px;
}

.column-content::-webkit-scrollbar-track {
  background: transparent;
}

.column-content::-webkit-scrollbar-thumb {
  background: rgba(156, 163, 175, 0.5);
  border-radius: 3px;
}

.column-content::-webkit-scrollbar-thumb:hover {
  background: rgba(156, 163, 175, 0.7);
}

.tasks-container {
  @apply space-y-3;
}

/* 空状态样式 */
.empty-state {
  @apply flex flex-col items-center justify-center text-center py-12 text-gray-400;
}

.empty-icon {
  @apply text-4xl mb-4 opacity-50;
}

.empty-text {
  @apply text-lg font-medium mb-2;
}

.empty-subtext {
  @apply text-sm opacity-75 mb-4;
}

.empty-action {
  @apply bg-blue-600/20 border border-blue-500/50 text-blue-400 px-4 py-2 rounded-lg;
  @apply hover:bg-blue-600/30 hover:border-blue-400 transition-all duration-200;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500;
}

/* 加载状态样式 */
.loading-overlay {
  @apply absolute inset-0 bg-gray-900/80 backdrop-blur-sm flex items-center justify-center z-50;
}

.loading-spinner {
  @apply flex flex-col items-center gap-4;
}

.spinner-ring {
  @apply w-12 h-12 border-4 border-gray-600 border-t-blue-500 rounded-full animate-spin;
}

.loading-text {
  @apply text-gray-300 text-lg;
}

/* 任务列表动画 */
.task-list-enter-active,
.task-list-leave-active {
  transition: all 0.3s ease;
}

.task-list-enter-from {
  opacity: 0;
  transform: translateY(-20px) scale(0.95);
}

.task-list-leave-to {
  opacity: 0;
  transform: translateY(20px) scale(0.95);
}

.task-list-move {
  transition: transform 0.3s ease;
}

/* 拖拽状态样式 */
:global(.dragging) .kanban-column {
  @apply transition-all duration-200;
}

:global(.dragging) .kanban-column:not(.drag-over) {
  @apply opacity-60;
}

/* 任务移动动画 */
:global(.task-moved) {
  animation: taskMoved 0.5s ease-out;
}

@keyframes taskMoved {
  0% {
    transform: scale(1);
    box-shadow: 0 0 0 rgba(59, 130, 246, 0);
  }
  50% {
    transform: scale(1.05);
    box-shadow: 0 0 20px rgba(59, 130, 246, 0.5);
  }
  100% {
    transform: scale(1);
    box-shadow: 0 0 0 rgba(59, 130, 246, 0);
  }
}

/* 响应式设计 */
@media (max-width: 1024px) {
  .kanban-columns {
    @apply gap-2;
  }

  .kanban-column {
    @apply min-w-72;
  }

  .toolbar-right {
    @apply flex-wrap gap-2;
  }

  .search-input {
    @apply w-48;
  }
}

@media (max-width: 768px) {
  .kanban-toolbar {
    @apply flex-col gap-4 items-start;
  }

  .toolbar-left,
  .toolbar-right {
    @apply w-full justify-between;
  }

  .board-stats {
    @apply flex-wrap;
  }

  .kanban-columns {
    @apply flex-col gap-4;
  }

  .kanban-column {
    @apply min-w-full max-w-full;
    min-height: 400px;
  }

  .search-input {
    @apply w-full;
  }
}
</style>
