<template>
  <div class="story-optimizer">
    <!-- 优化器模态框 -->
    <div class="optimizer-modal">
      <div class="modal-backdrop" @click="closeOptimizer"></div>
      <div class="modal-content">
        <!-- 头部 -->
        <div class="modal-header">
          <h2 class="modal-title">
            <span class="ai-icon">🚀</span>
            AI Story Optimizer
          </h2>
          <button @click="closeOptimizer" class="close-button">
            ✕
          </button>
        </div>

        <!-- 内容区域 -->
        <div class="modal-body">
          <!-- 当前任务信息 -->
          <div v-if="selectedTask" class="current-task">
            <h3 class="section-title">Current Task</h3>
            <div class="task-preview">
              <div class="task-title">{{ selectedTask.title }}</div>
              <div class="task-description">{{ selectedTask.description }}</div>
              <div class="task-meta">
                <span class="priority-badge" :class="`priority-${selectedTask.priority}`">
                  {{ selectedTask.priority.toUpperCase() }}
                </span>
                <span class="tags">
                  <span v-for="tag in selectedTask.tags" :key="tag" class="tag">
                    {{ tag }}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <!-- 优化选项 -->
          <div class="optimization-options">
            <h3 class="section-title">Optimization Focus</h3>
            <div class="options-grid">
              <label v-for="option in optimizationOptions" :key="option.id" class="option-card">
                <input
                  type="checkbox"
                  v-model="selectedOptions"
                  :value="option.id"
                  class="option-checkbox"
                >
                <div class="option-content">
                  <div class="option-icon">{{ option.icon }}</div>
                  <div class="option-text">
                    <div class="option-title">{{ option.title }}</div>
                    <div class="option-description">{{ option.description }}</div>
                  </div>
                </div>
              </label>
            </div>
          </div>

          <!-- 额外上下文 -->
          <div class="context-section">
            <h3 class="section-title">Additional Context (Optional)</h3>
            <textarea
              v-model="additionalContext"
              placeholder="Provide any additional context, constraints, or specific requirements for optimization..."
              class="context-textarea"
              rows="3"
            ></textarea>
          </div>

          <!-- 优化进度 -->
          <div v-if="isOptimizing" class="optimization-progress">
            <div class="progress-header">
              <span class="ai-icon spinning">🤖</span>
              <span class="progress-text">{{ progressText }}</span>
            </div>
            <div class="progress-bar">
              <div class="progress-fill" :style="{ width: progress + '%' }"></div>
            </div>
            <div class="progress-steps">
              <div
                v-for="(step, index) in optimizationSteps"
                :key="index"
                class="progress-step"
                :class="{
                  'active': index === currentStep,
                  'completed': index < currentStep
                }"
              >
                {{ step }}
              </div>
            </div>
          </div>

          <!-- 优化结果 -->
          <div v-if="optimizationResult" class="optimization-result">
            <h3 class="section-title">
              <span class="ai-icon">✨</span>
              Optimization Results
            </h3>

            <!-- 改进建议 -->
            <div class="improvements-section">
              <h4 class="subsection-title">Suggested Improvements</h4>
              <div class="improvements-list">
                <div
                  v-for="(improvement, index) in optimizationResult.improvements"
                  :key="index"
                  class="improvement-item"
                >
                  <div class="improvement-type">{{ typeof improvement === 'string' ? improvement : improvement.type }}</div>
                  <div class="improvement-description">{{ typeof improvement === 'string' ? '' : improvement.description }}</div>
                  <div class="improvement-impact" v-if="typeof improvement !== 'string'">
                    Impact: <span class="impact-level" :class="`impact-${improvement.impact}`">
                      {{ improvement.impact }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 优化后的任务 -->
            <div class="optimized-task">
              <h4 class="subsection-title">Optimized Task</h4>
              <div class="task-comparison">
                <div class="comparison-section">
                  <h5>Original</h5>
                  <div class="task-content original">
                    <div class="task-title">{{ selectedTask?.title }}</div>
                    <div class="task-description">{{ selectedTask?.description }}</div>
                  </div>
                </div>
                <div class="comparison-arrow">→</div>
                <div class="comparison-section">
                  <h5>Optimized</h5>
                  <div class="task-content optimized">
                    <div class="task-title">{{ optimizationResult.optimizedTask?.title }}</div>
                    <div class="task-description">{{ optimizationResult.optimizedTask?.description }}</div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 置信度和建议 -->
            <div class="result-meta">
              <div class="confidence-score">
                <span class="label">Confidence:</span>
                <div class="confidence-bar">
                  <div
                    class="confidence-fill"
                    :style="{ width: (optimizationResult.confidence * 100) + '%' }"
                  ></div>
                </div>
                <span class="confidence-value">{{ Math.round(optimizationResult.confidence * 100) }}%</span>
              </div>

              <div v-if="optimizationResult.suggestions && optimizationResult.suggestions.length > 0" class="ai-suggestions">
                <h5>Additional Suggestions</h5>
                <ul class="suggestions-list">
                  <li v-for="suggestion in optimizationResult.suggestions" :key="suggestion">
                    {{ suggestion }}
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <!-- 底部操作 -->
        <div class="modal-footer">
          <button
            v-if="!optimizationResult && !isOptimizing"
            @click="startOptimization"
            class="btn btn-primary"
            :disabled="selectedOptions.length === 0"
          >
            <span class="ai-icon">🚀</span>
            Start Optimization
          </button>

          <div v-if="optimizationResult" class="result-actions">
            <button @click="applyOptimization" class="btn btn-success">
              <span class="icon">✅</span>
              Apply Changes
            </button>
            <button @click="restartOptimization" class="btn btn-secondary">
              <span class="icon">🔄</span>
              Try Again
            </button>
          </div>

          <button @click="closeOptimizer" class="btn btn-ghost">
            Cancel
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useKanbanStore } from '../stores/kanban';
import { useNotificationsStore } from '../stores/notifications';
import type { Task, OptimizationResult } from '../types';

// Emits
const emit = defineEmits<{
  close: [];
  taskUpdated: [task: Task];
}>();

// Props
interface Props {
  taskId?: string;
  selectedTask?: Task;
}

const props = withDefaults(defineProps<Props>(), {
  taskId: '',
  selectedTask: undefined
});

// Stores
const kanbanStore = useKanbanStore();
const notificationsStore = useNotificationsStore();

// 状态
const isOptimizing = ref(false);
const currentStep = ref(0);
const progress = ref(0);
const selectedOptions = ref<string[]>([]);
const additionalContext = ref('');
const optimizationResult = ref<OptimizationResult | null>(null);

// 计算属性
const selectedTask = computed(() => {
  if (props.selectedTask) {
    return props.selectedTask;
  }
  if (props.taskId) {
    return kanbanStore.tasks.find(task => task.id === props.taskId);
  }
  return null;
});

const progressText = computed(() => {
  const steps = [
    'Analyzing task structure...',
    'Identifying improvement opportunities...',
    'Generating optimizations...',
    'Finalizing recommendations...'
  ];
  return steps[currentStep.value] || 'Processing...';
});

// 优化选项
const optimizationOptions = ref([
  {
    id: 'clarity',
    icon: '🎯',
    title: 'Clarity & Specificity',
    description: 'Make the task description more clear and specific'
  },
  {
    id: 'acceptance',
    icon: '✅',
    title: 'Acceptance Criteria',
    description: 'Add or improve acceptance criteria'
  },
  {
    id: 'breakdown',
    icon: '🔧',
    title: 'Task Breakdown',
    description: 'Suggest breaking down into smaller tasks'
  },
  {
    id: 'estimation',
    icon: '⏱️',
    title: 'Time Estimation',
    description: 'Improve time and effort estimates'
  },
  {
    id: 'dependencies',
    icon: '🔗',
    title: 'Dependencies',
    description: 'Identify and clarify task dependencies'
  },
  {
    id: 'risks',
    icon: '⚠️',
    title: 'Risk Assessment',
    description: 'Identify potential risks and mitigation strategies'
  }
]);

const optimizationSteps = ref([
  'Analyzing',
  'Identifying',
  'Generating',
  'Finalizing'
]);

// 方法
const closeOptimizer = () => {
  resetOptimizer();
  emit('close');
};

const resetOptimizer = () => {
  isOptimizing.value = false;
  currentStep.value = 0;
  progress.value = 0;
  selectedOptions.value = [];
  additionalContext.value = '';
  optimizationResult.value = null;
};

const startOptimization = async () => {
  if (!selectedTask.value || selectedOptions.value.length === 0) {
    return;
  }

  isOptimizing.value = true;
  currentStep.value = 0;
  progress.value = 0;

  try {
    // 模拟优化过程
    for (let i = 0; i < optimizationSteps.value.length; i++) {
      currentStep.value = i;
      progress.value = ((i + 1) / optimizationSteps.value.length) * 100;
      await new Promise(resolve => setTimeout(resolve, 1500));
    }

    // 调用API或生成模拟结果
    const result = await generateOptimizationResult();
    optimizationResult.value = result;

    notificationsStore.showSuccess(
      'Optimization Complete',
      'Your task has been analyzed and optimized!'
    );
  } catch (error) {
    console.error('Optimization failed:', error);
    notificationsStore.showError(
      'Optimization Failed',
      'Failed to optimize the task. Please try again.'
    );
  } finally {
    isOptimizing.value = false;
  }
};

const generateOptimizationResult = async (): Promise<OptimizationResult> => {
  // 模拟API调用
  await new Promise(resolve => setTimeout(resolve, 500));

  const task = selectedTask.value!;

  return {
    optimizedStory: `Enhanced: ${task.title}`,
    originalStory: task.title,
    timestamp: new Date(),
    originalTask: task,
    optimizedTask: {
      title: `Enhanced: ${task.title}`,
      description: `${task.description}\n\nAcceptance Criteria:\n- Feature is fully implemented\n- All tests pass\n- Documentation is updated\n- Code review is completed`,
      priority: task.priority,
      tags: [...task.tags, 'optimized'],
      estimatedHours: task.estimatedHours ? task.estimatedHours * 1.2 : 4
    },
    improvements: [
      {
        type: 'Clarity',
        description: 'Added specific acceptance criteria to reduce ambiguity',
        impact: 'high' as const
      },
      {
        type: 'Estimation',
        description: 'Adjusted time estimate based on task complexity',
        impact: 'medium' as const
      },
      {
        type: 'Documentation',
        description: 'Added documentation requirements to ensure knowledge transfer',
        impact: 'medium' as const
      }
    ],
    confidence: 0.87,
    suggestions: [
      'Consider breaking this task into smaller, more manageable pieces',
      'Add specific testing requirements to ensure quality',
      'Define clear dependencies with other tasks or teams'
    ],
    processingTime: 2500
  };
};

const applyOptimization = () => {
  if (!optimizationResult.value || !selectedTask.value || !optimizationResult.value.optimizedTask) {
    return;
  }

  const optimized = optimizationResult.value.optimizedTask;

  const updatedTask: Task = {
    ...selectedTask.value,
    title: optimized.title || selectedTask.value.title,
    description: optimized.description || selectedTask.value.description,
    tags: optimized.tags || selectedTask.value.tags,
    estimatedHours: optimized.estimatedHours || selectedTask.value.estimatedHours,
    updatedAt: new Date()
  };

  emit('taskUpdated', updatedTask);
  closeOptimizer();
};

const restartOptimization = () => {
  optimizationResult.value = null;
  selectedOptions.value = [];
  additionalContext.value = '';
};

// 生命周期
onMounted(() => {
  // 默认选择一些常用的优化选项
  selectedOptions.value = ['clarity', 'acceptance'];
  // 组件挂载时自动重置状态
  resetOptimizer();
});
</script>

<style scoped>
.story-optimizer {
  @apply relative;
}

.optimizer-trigger {
  @apply px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600;
  @apply text-white rounded-lg font-medium;
  @apply hover:from-purple-700 hover:to-blue-700;
  @apply disabled:opacity-50 disabled:cursor-not-allowed;
  @apply transition-all duration-200;
  @apply flex items-center gap-2;
  box-shadow: 0 0 20px rgba(168, 85, 247, 0.3);
}

.optimizer-trigger:hover {
  box-shadow: 0 0 25px rgba(168, 85, 247, 0.4);
  transform: translateY(-1px);
}

.optimizer-modal {
  @apply fixed inset-0 z-50 flex items-center justify-center;
}

.modal-backdrop {
  @apply absolute inset-0 bg-black/50 backdrop-blur-sm;
}

.modal-content {
  @apply relative bg-gray-800 rounded-xl shadow-2xl;
  @apply max-w-4xl w-full mx-4 max-h-[90vh] overflow-hidden;
  @apply border border-gray-700 flex flex-col;
  box-shadow: 0 0 50px rgba(168, 85, 247, 0.2);
}

.modal-header {
  @apply flex items-center justify-between p-6 border-b border-gray-700;
}

.modal-title {
  @apply text-xl font-bold text-white flex items-center gap-2;
}

.close-button {
  @apply w-8 h-8 flex items-center justify-center;
  @apply text-gray-400 hover:text-white;
  @apply rounded-lg hover:bg-gray-700;
  @apply transition-colors duration-200;
}

.modal-body {
  @apply p-6 overflow-y-auto space-y-6 flex-1 min-h-0;
}

.section-title {
  @apply text-lg font-semibold text-white mb-3 flex items-center gap-2;
}

.subsection-title {
  @apply text-base font-medium text-gray-300 mb-2;
}

.current-task {
  @apply space-y-3;
}

.task-preview {
  @apply bg-gray-700/50 rounded-lg p-4 space-y-3;
}

.task-title {
  @apply font-medium text-white;
}

.task-description {
  @apply text-gray-300 text-sm;
}

.task-meta {
  @apply flex items-center gap-3;
}

.priority-badge {
  @apply px-2 py-1 rounded text-xs font-medium;
}

.priority-low {
  @apply bg-green-600/20 text-green-400 border border-green-500/30;
}

.priority-medium {
  @apply bg-yellow-600/20 text-yellow-400 border border-yellow-500/30;
}

.priority-high {
  @apply bg-red-600/20 text-red-400 border border-red-500/30;
}

.tags {
  @apply flex gap-1;
}

.tag {
  @apply px-2 py-1 bg-gray-600/50 text-gray-300 rounded text-xs;
}

.optimization-options {
  @apply space-y-3;
}

.options-grid {
  @apply grid grid-cols-1 md:grid-cols-2 gap-3;
}

.option-card {
  @apply relative block cursor-pointer;
}

.option-checkbox {
  @apply sr-only;
}

.option-content {
  @apply flex items-start gap-3 p-4 rounded-lg border;
  @apply bg-gray-700/30 border-gray-600;
  @apply hover:bg-gray-700/50 hover:border-purple-500/50;
  @apply transition-all duration-200;
}

.option-checkbox:checked + .option-content {
  @apply bg-purple-600/20 border-purple-500;
  box-shadow: 0 0 15px rgba(168, 85, 247, 0.2);
}

.option-icon {
  @apply text-xl;
}

.option-text {
  @apply flex-1;
}

.option-title {
  @apply font-medium text-white mb-1;
}

.option-description {
  @apply text-sm text-gray-400;
}

.context-section {
  @apply space-y-3;
}

.context-textarea {
  @apply w-full p-3 bg-gray-700/50 border border-gray-600;
  @apply rounded-lg text-white placeholder-gray-400;
  @apply focus:outline-none focus:border-purple-500;
  @apply resize-none;
}

.optimization-progress {
  @apply space-y-4;
}

.progress-header {
  @apply flex items-center gap-3;
}

.progress-text {
  @apply text-white font-medium;
}

.spinning {
  animation: spin 2s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.progress-bar {
  @apply w-full h-2 bg-gray-700 rounded-full overflow-hidden;
}

.progress-fill {
  @apply h-full bg-gradient-to-r from-purple-500 to-blue-500;
  @apply transition-all duration-300;
}

.progress-steps {
  @apply flex justify-between text-sm;
}

.progress-step {
  @apply text-gray-500;
}

.progress-step.active {
  @apply text-purple-400 font-medium;
}

.progress-step.completed {
  @apply text-green-400;
}

.optimization-result {
  @apply space-y-6;
}

.improvements-section {
  @apply space-y-3;
}

.improvements-list {
  @apply space-y-3;
}

.improvement-item {
  @apply bg-gray-700/30 rounded-lg p-4 space-y-2;
}

.improvement-type {
  @apply font-medium text-purple-400;
}

.improvement-description {
  @apply text-gray-300;
}

.improvement-impact {
  @apply text-sm text-gray-400;
}

.impact-level {
  @apply font-medium;
}

.impact-high {
  @apply text-red-400;
}

.impact-medium {
  @apply text-yellow-400;
}

.impact-low {
  @apply text-green-400;
}

.optimized-task {
  @apply space-y-3;
}

.task-comparison {
  @apply grid grid-cols-1 lg:grid-cols-3 gap-4 items-center;
}

.comparison-section {
  @apply space-y-2;
}

.comparison-section h5 {
  @apply text-sm font-medium text-gray-400 uppercase tracking-wide;
}

.task-content {
  @apply p-4 rounded-lg space-y-2;
}

.task-content.original {
  @apply bg-gray-700/30 border border-gray-600;
}

.task-content.optimized {
  @apply bg-green-600/10 border border-green-500/30;
}

.comparison-arrow {
  @apply text-2xl text-purple-400 text-center;
}

.result-meta {
  @apply space-y-4;
}

.confidence-score {
  @apply flex items-center gap-3;
}

.label {
  @apply text-gray-400 font-medium;
}

.confidence-bar {
  @apply flex-1 h-2 bg-gray-700 rounded-full overflow-hidden;
}

.confidence-fill {
  @apply h-full bg-gradient-to-r from-green-500 to-blue-500;
}

.confidence-value {
  @apply text-white font-medium;
}

.ai-suggestions {
  @apply space-y-2;
}

.suggestions-list {
  @apply space-y-1 text-gray-300;
}

.suggestions-list li {
  @apply text-sm;
}

.modal-footer {
  @apply flex items-center justify-between p-6 border-t border-gray-700 flex-shrink-0;
}

.result-actions {
  @apply flex gap-3;
}

.btn {
  @apply px-4 py-2 rounded-lg font-medium;
  @apply transition-all duration-200;
  @apply flex items-center gap-2;
}

.btn-primary {
  @apply bg-gradient-to-r from-purple-600 to-blue-600 text-white;
  @apply hover:from-purple-700 hover:to-blue-700;
  @apply disabled:opacity-50 disabled:cursor-not-allowed;
}

.btn-success {
  @apply bg-green-600 text-white hover:bg-green-700;
}

.btn-secondary {
  @apply bg-gray-600 text-white hover:bg-gray-700;
}

.btn-ghost {
  @apply text-gray-400 hover:text-white hover:bg-gray-700;
}

.ai-icon {
  @apply text-lg;
}

.icon {
  @apply text-sm;
}
</style>
