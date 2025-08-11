<template>
  <div class="modal-overlay" @click="handleOverlayClick">
    <div class="modal-container" @click.stop>
      <!-- 模态框头部 -->
      <div class="modal-header">
        <h2 class="modal-title">
          <span class="title-icon">✏️</span>
          Edit Task
        </h2>
        <button class="close-btn" @click="$emit('close')" title="Close">
          ✕
        </button>
      </div>

      <!-- 模态框内容 -->
      <div class="modal-content">
        <form @submit.prevent="handleSave" class="task-form">
          <!-- 任务标题 -->
          <div class="form-group">
            <label for="task-title" class="form-label">Title *</label>
            <input
              id="task-title"
              v-model="editedTask.title"
              type="text"
              class="form-input"
              placeholder="Enter task title..."
              required
              maxlength="200"
            />
            <div class="char-count">{{ editedTask.title.length }}/200</div>
          </div>

          <!-- 任务描述 -->
          <div class="form-group">
            <label for="task-description" class="form-label">Description</label>
            <textarea
              id="task-description"
              v-model="editedTask.description"
              class="form-textarea"
              placeholder="Enter task description..."
              rows="4"
              maxlength="1000"
            ></textarea>
            <div class="char-count">{{ (editedTask.description || '').length }}/1000</div>
          </div>

          <!-- 任务状态和优先级 -->
          <div class="form-row">
            <div class="form-group">
              <label for="task-status" class="form-label">Status</label>
              <select id="task-status" v-model="editedTask.status" class="form-select">
                <option value="requirements">Requirements</option>
                <option value="todo">To Do</option>
                <option value="in-progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>

            <div class="form-group">
              <label for="task-priority" class="form-label">Priority</label>
              <select id="task-priority" v-model="editedTask.priority" class="form-select">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <!-- 分配者和截止日期 -->
          <div class="form-row">
            <div class="form-group">
              <label for="task-assignee" class="form-label">Assignee</label>
              <input
                id="task-assignee"
                v-model="editedTask.assignee"
                type="text"
                class="form-input"
                placeholder="Enter assignee name..."
                list="assignee-suggestions"
              />
              <datalist id="assignee-suggestions">
                <option v-for="assignee in assigneeSuggestions" :key="assignee" :value="assignee" />
              </datalist>
            </div>

            <div class="form-group">
              <label for="task-due-date" class="form-label">Due Date</label>
              <input
                id="task-due-date"
                v-model="dueDateString"
                type="datetime-local"
                class="form-input"
              />
            </div>
          </div>

          <!-- 任务进度 -->
          <div class="form-group">
            <label for="task-progress" class="form-label">
              Progress: {{ Math.round(editedTask.progress || 0) }}%
            </label>
            <div class="progress-input-container">
              <input
                id="task-progress"
                v-model.number="editedTask.progress"
                type="range"
                min="0"
                max="100"
                step="5"
                class="progress-slider"
              />
              <div class="progress-markers">
                <span class="marker" style="left: 0%">0%</span>
                <span class="marker" style="left: 25%">25%</span>
                <span class="marker" style="left: 50%">50%</span>
                <span class="marker" style="left: 75%">75%</span>
                <span class="marker" style="left: 100%">100%</span>
              </div>
            </div>
          </div>

          <!-- 任务标签 -->
          <div class="form-group">
            <label for="task-tags" class="form-label">Tags</label>
            <div class="tags-input-container">
              <div class="tags-display">
                <span
                  v-for="(tag, index) in editedTask.tags"
                  :key="index"
                  class="tag-item"
                  :style="getTagStyle(tag)"
                >
                  {{ tag }}
                  <button
                    type="button"
                    class="tag-remove"
                    @click="removeTag(index)"
                    title="Remove tag"
                  >
                    ✕
                  </button>
                </span>
              </div>
              <input
                v-model="newTag"
                type="text"
                class="tag-input"
                placeholder="Add a tag..."
                @keydown.enter.prevent="addTag"
                @keydown.comma.prevent="addTag"
                maxlength="20"
              />
              <button
                type="button"
                class="add-tag-btn"
                @click="addTag"
                :disabled="!newTag.trim()"
              >
                Add
              </button>
            </div>
            <div class="form-hint">Press Enter or comma to add tags</div>
          </div>

          <!-- AI生成标记 -->
          <div class="form-group">
            <label class="checkbox-label">
              <input
                v-model="editedTask.aiGenerated"
                type="checkbox"
                class="form-checkbox"
              />
              <span class="checkbox-text">Mark as AI Generated</span>
              <span class="ai-badge" v-if="editedTask.aiGenerated">🤖</span>
            </label>
          </div>

          <!-- 表单按钮 -->
          <div class="form-actions">
            <button
              type="button"
              class="btn btn-secondary"
              @click="$emit('close')"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="btn btn-primary"
              :disabled="!isFormValid || isSaving"
            >
              <span v-if="isSaving" class="loading-spinner"></span>
              {{ isSaving ? 'Saving...' : 'Save Changes' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import type { Task } from '../types';

// Props
interface Props {
  task: Task;
}

const props = defineProps<Props>();

// Emits
const emit = defineEmits<{
  close: [];
  save: [task: Task];
}>();

// 响应式数据
const editedTask = ref<Task>({ ...props.task });
const newTag = ref('');
const isSaving = ref(false);
const assigneeSuggestions = ref([
  'John Doe',
  'Jane Smith',
  'Mike Johnson',
  'Sarah Wilson',
  'David Brown',
  'Emily Davis'
]);

// 计算属性
const dueDateString = computed({
  get: () => {
    if (!editedTask.value.dueDate) return '';
    const date = new Date(editedTask.value.dueDate);
    return date.toISOString().slice(0, 16); // YYYY-MM-DDTHH:mm format
  },
  set: (value: string) => {
    editedTask.value.dueDate = value ? new Date(value) : undefined;
  }
});

const isFormValid = computed(() => {
  return editedTask.value.title.trim().length > 0;
});

// 方法
const handleOverlayClick = () => {
  emit('close');
};

const handleSave = async () => {
  if (!isFormValid.value || isSaving.value) return;

  isSaving.value = true;

  try {
    // 清理数据
    const taskToSave = {
      ...editedTask.value,
      title: editedTask.value.title.trim(),
      description: editedTask.value.description?.trim() || '',
      assignee: editedTask.value.assignee?.trim() || undefined,
      tags: editedTask.value.tags?.filter(tag => tag.trim().length > 0) || [],
      updatedAt: new Date()
    };

    // 模拟保存延迟
    await new Promise(resolve => setTimeout(resolve, 500));

    emit('save', taskToSave);
  } catch (error) {
    console.error('Failed to save task:', error);
  } finally {
    isSaving.value = false;
  }
};

const addTag = () => {
  const tag = newTag.value.trim();
  if (!tag || editedTask.value.tags?.includes(tag)) {
    newTag.value = '';
    return;
  }

  if (!editedTask.value.tags) {
    editedTask.value.tags = [];
  }

  editedTask.value.tags.push(tag);
  newTag.value = '';
};

const removeTag = (index: number) => {
  if (editedTask.value.tags) {
    editedTask.value.tags.splice(index, 1);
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

// 键盘快捷键
const handleKeydown = (event: KeyboardEvent) => {
  // Ctrl/Cmd + Enter: 保存
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    handleSave();
  }

  // Escape: 关闭
  if (event.key === 'Escape') {
    event.preventDefault();
    emit('close');
  }
};

// 生命周期
onMounted(() => {
  document.addEventListener('keydown', handleKeydown);

  // 聚焦到标题输入框
  const titleInput = document.getElementById('task-title') as HTMLInputElement;
  if (titleInput) {
    titleInput.focus();
    titleInput.select();
  }
});

// 监听器
watch(
  () => props.task,
  (newTask) => {
    editedTask.value = { ...newTask };
  },
  { deep: true }
);
</script>

<style scoped>
.modal-overlay {
  @apply fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50;
  @apply p-4;
}

.modal-container {
  @apply bg-gray-800/95 border border-gray-600/50 rounded-xl shadow-2xl;
  @apply w-full max-w-2xl max-h-[90vh] overflow-hidden;
  @apply backdrop-blur-sm;
}

/* 模态框头部 */
.modal-header {
  @apply flex items-center justify-between p-6 border-b border-gray-700/50;
  background: linear-gradient(135deg, rgba(17, 24, 39, 0.8), rgba(31, 41, 55, 0.8));
}

.modal-title {
  @apply text-xl font-bold text-white flex items-center gap-3;
}

.title-icon {
  @apply text-xl;
}

.close-btn {
  @apply w-8 h-8 bg-gray-700/50 border border-gray-600/50 rounded-lg;
  @apply text-gray-400 hover:text-white hover:bg-gray-600/50;
  @apply transition-all duration-200 flex items-center justify-center;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500;
}

/* 模态框内容 */
.modal-content {
  @apply p-6 overflow-y-auto max-h-[calc(90vh-80px)];
}

.task-form {
  @apply space-y-6;
}

/* 表单组件 */
.form-group {
  @apply space-y-2;
}

.form-row {
  @apply grid grid-cols-1 md:grid-cols-2 gap-4;
}

.form-label {
  @apply block text-sm font-medium text-gray-300;
}

.form-input,
.form-textarea,
.form-select {
  @apply w-full bg-gray-700/50 border border-gray-600/50 rounded-lg px-4 py-3;
  @apply text-white placeholder-gray-400;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent;
  @apply transition-all duration-200;
}

.form-input:hover,
.form-textarea:hover,
.form-select:hover {
  @apply border-gray-500/50 bg-gray-600/50;
}

.form-textarea {
  @apply resize-none;
}

.char-count {
  @apply text-xs text-gray-400 text-right;
}

/* 进度滑块 */
.progress-input-container {
  @apply relative;
}

.progress-slider {
  @apply w-full h-2 bg-gray-700/50 rounded-lg appearance-none cursor-pointer;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500;
}

.progress-slider::-webkit-slider-thumb {
  @apply appearance-none w-5 h-5 bg-blue-500 rounded-full cursor-pointer;
  @apply hover:bg-blue-400 transition-colors duration-200;
  box-shadow: 0 0 10px rgba(59, 130, 246, 0.5);
}

.progress-slider::-moz-range-thumb {
  @apply w-5 h-5 bg-blue-500 rounded-full cursor-pointer border-0;
  @apply hover:bg-blue-400 transition-colors duration-200;
  box-shadow: 0 0 10px rgba(59, 130, 246, 0.5);
}

.progress-markers {
  @apply flex justify-between mt-2 text-xs text-gray-400;
}

.marker {
  @apply absolute transform -translate-x-1/2;
}

/* 标签输入 */
.tags-input-container {
  @apply space-y-3;
}

.tags-display {
  @apply flex flex-wrap gap-2 min-h-8;
}

.tag-item {
  @apply flex items-center gap-2 px-3 py-1 rounded-lg border text-sm;
  @apply transition-all duration-200 hover:scale-105;
}

.tag-remove {
  @apply text-xs hover:text-red-400 transition-colors duration-200;
  @apply focus:outline-none;
}

.tag-input {
  @apply flex-1 bg-gray-700/50 border border-gray-600/50 rounded-lg px-3 py-2;
  @apply text-white placeholder-gray-400 text-sm;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent;
}

.add-tag-btn {
  @apply bg-blue-600/20 border border-blue-500/50 text-blue-400 px-4 py-2 rounded-lg;
  @apply hover:bg-blue-600/30 hover:border-blue-400 transition-all duration-200;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500;
  @apply disabled:opacity-50 disabled:cursor-not-allowed;
}

.form-hint {
  @apply text-xs text-gray-400;
}

/* 复选框 */
.checkbox-label {
  @apply flex items-center gap-3 cursor-pointer;
}

.form-checkbox {
  @apply w-4 h-4 bg-gray-700/50 border border-gray-600/50 rounded;
  @apply text-blue-500 focus:ring-2 focus:ring-blue-500;
  @apply transition-all duration-200;
}

.checkbox-text {
  @apply text-gray-300;
}

.ai-badge {
  @apply text-sm bg-purple-600/20 border border-purple-500/50 rounded px-2 py-1;
  @apply text-purple-300;
}

/* 表单按钮 */
.form-actions {
  @apply flex items-center justify-end gap-3 pt-4 border-t border-gray-700/50;
}

.btn {
  @apply px-6 py-3 rounded-lg font-medium transition-all duration-200;
  @apply focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800;
  @apply disabled:opacity-50 disabled:cursor-not-allowed;
  @apply flex items-center gap-2;
}

.btn-secondary {
  @apply bg-gray-700/50 border border-gray-600/50 text-gray-300;
  @apply hover:bg-gray-600/50 hover:border-gray-500 hover:text-white;
  @apply focus:ring-gray-500;
}

.btn-primary {
  @apply bg-blue-600/20 border border-blue-500/50 text-blue-400;
  @apply hover:bg-blue-600/30 hover:border-blue-400 hover:text-blue-300;
  @apply focus:ring-blue-500;
}

.loading-spinner {
  @apply w-4 h-4 border-2 border-blue-400/30 border-t-blue-400 rounded-full animate-spin;
}

/* 动画效果 */
.modal-overlay {
  animation: fadeIn 0.2s ease-out;
}

.modal-container {
  animation: slideIn 0.3s ease-out;
}

@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateY(-20px) scale(0.95);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

/* 响应式设计 */
@media (max-width: 768px) {
  .modal-container {
    @apply mx-2 max-w-none;
  }

  .modal-header,
  .modal-content {
    @apply p-4;
  }

  .form-row {
    @apply grid-cols-1;
  }

  .form-actions {
    @apply flex-col-reverse;
  }

  .btn {
    @apply w-full justify-center;
  }
}
</style>
