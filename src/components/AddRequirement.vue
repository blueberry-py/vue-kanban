<template>
  <div class="modal-overlay" @click="handleOverlayClick">
    <div class="modal-container" @click.stop>
      <!-- 模态框头部 -->
      <div class="modal-header">
        <h2 class="modal-title">
          <span class="title-icon">💡</span>
          Add Requirement
          <span class="ai-badge">🤖 AI-Powered</span>
        </h2>
        <button class="close-btn" @click="$emit('close')" title="Close">
          ✕
        </button>
      </div>

      <!-- 模态框内容 -->
      <div class="modal-content">
        <!-- 步骤指示器 -->
        <div class="step-indicator">
          <div class="step" :class="{ active: currentStep === 1, completed: currentStep > 1 }">
            <div class="step-number">1</div>
            <div class="step-label">Describe</div>
          </div>
          <div class="step-line" :class="{ completed: currentStep > 1 }"></div>
          <div class="step" :class="{ active: currentStep === 2, completed: currentStep > 2 }">
            <div class="step-number">2</div>
            <div class="step-label">AI Analysis</div>
          </div>
          <div class="step-line" :class="{ completed: currentStep > 2 }"></div>
          <div class="step" :class="{ active: currentStep === 3 }">
            <div class="step-number">3</div>
            <div class="step-label">Review</div>
          </div>
        </div>

        <!-- 步骤1: 需求描述 -->
        <div v-if="currentStep === 1" class="step-content">
          <form @submit.prevent="handleAnalyze" class="requirement-form">
            <div class="form-group">
              <label for="requirement-text" class="form-label">
                Describe your requirement *
              </label>
              <textarea
                id="requirement-text"
                v-model="requirementText"
                class="form-textarea"
                placeholder="Describe what you want to build or achieve. Be as detailed as possible. For example: 'Create a user authentication system with login, registration, password reset, and email verification features.'"
                rows="6"
                required
                maxlength="5000"
                @input="validateInput"
              ></textarea>
              <div class="char-count">{{ requirementText.length }}/5000</div>
              <div v-if="inputError" class="error-message">{{ inputError }}</div>
            </div>

            <div class="form-group">
              <label for="context-text" class="form-label">
                Additional Context (Optional)
              </label>
              <textarea
                id="context-text"
                v-model="contextText"
                class="form-textarea"
                placeholder="Provide any additional context, constraints, or specific requirements. For example: technology stack preferences, timeline, target audience, etc."
                rows="3"
                maxlength="2000"
              ></textarea>
              <div class="char-count">{{ contextText.length }}/2000</div>
            </div>

            <!-- 快速模板 -->
            <div class="templates-section">
              <h3 class="templates-title">Quick Templates</h3>
              <div class="templates-grid">
                <button
                  v-for="template in templates"
                  :key="template.id"
                  type="button"
                  class="template-card"
                  @click="applyTemplate(template)"
                >
                  <div class="template-icon">{{ template.icon }}</div>
                  <div class="template-name">{{ template.name }}</div>
                  <div class="template-description">{{ template.description }}</div>
                </button>
              </div>
            </div>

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
                :disabled="!isFormValid || isAnalyzing"
              >
                <span v-if="isAnalyzing" class="loading-spinner"></span>
                {{ isAnalyzing ? 'Analyzing...' : 'Analyze with AI' }}
                <span class="ai-icon">🤖</span>
              </button>
            </div>
          </form>
        </div>

        <!-- 步骤2: AI分析中 -->
        <div v-if="currentStep === 2" class="step-content">
          <div class="analysis-progress">
            <div class="progress-animation">
              <div class="ai-brain">
                <div class="brain-wave"></div>
                <div class="brain-wave"></div>
                <div class="brain-wave"></div>
              </div>
            </div>
            <h3 class="progress-title">AI is analyzing your requirement...</h3>
            <p class="progress-description">
              Our AI is breaking down your requirement into actionable tasks,
              estimating complexity, and suggesting the best approach.
            </p>
            <div class="progress-steps">
              <div class="progress-step" :class="{ active: analysisStep >= 1 }">
                ✓ Understanding requirement
              </div>
              <div class="progress-step" :class="{ active: analysisStep >= 2 }">
                ✓ Identifying key components
              </div>
              <div class="progress-step" :class="{ active: analysisStep >= 3 }">
                ✓ Breaking down into tasks
              </div>
              <div class="progress-step" :class="{ active: analysisStep >= 4 }">
                ✓ Estimating complexity
              </div>
              <div class="progress-step" :class="{ active: analysisStep >= 5 }">
                ✓ Generating recommendations
              </div>
            </div>
          </div>
        </div>

        <!-- 步骤3: 结果审查 -->
        <div v-if="currentStep === 3" class="step-content">
          <div class="results-section">
            <div class="results-header">
              <h3 class="results-title">
                <span class="success-icon">✨</span>
                AI Analysis Complete!
              </h3>
              <p class="results-summary">
                Generated {{ analysisResult?.tasks?.length || 0 }} tasks from your requirement
              </p>
            </div>

            <!-- 原始需求 -->
            <div class="original-requirement">
              <h4 class="section-title">Original Requirement</h4>
              <div class="requirement-card">
                <p class="requirement-text">{{ requirementText }}</p>
                <div v-if="contextText" class="context-text">
                  <strong>Context:</strong> {{ contextText }}
                </div>
              </div>
            </div>

            <!-- 生成的任务 -->
            <div class="generated-tasks">
              <h4 class="section-title">
                Generated Tasks
                <span class="task-count">({{ analysisResult?.tasks?.length || 0 }})</span>
              </h4>
              <div class="tasks-list">
                <div
                  v-for="(task, index) in analysisResult?.tasks"
                  :key="index"
                  class="task-preview"
                  :class="`priority-${task.priority}`"
                >
                  <div class="task-header">
                    <div class="task-priority">
                      <span class="priority-dot" :class="`priority-${task.priority}`"></span>
                      <span class="priority-text">{{ task.priority.toUpperCase() }}</span>
                    </div>
                    <div class="task-actions">
                      <button
                        class="edit-task-btn"
                        @click="editTask(index)"
                        title="Edit task"
                      >
                        ✏️
                      </button>
                      <button
                        class="remove-task-btn"
                        @click="removeTask(index)"
                        title="Remove task"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                  <h5 class="task-title">{{ task.title }}</h5>
                  <p class="task-description">{{ task.description }}</p>
                  <div class="task-meta">
                    <span class="task-tags">
                      <span
                        v-for="tag in task.tags"
                        :key="tag"
                        class="task-tag"
                      >
                        {{ tag }}
                      </span>
                    </span>
                    <span class="task-estimate" v-if="task.estimatedHours">
                      ~{{ task.estimatedHours }}h
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- AI建议 -->
            <div v-if="mockSuggestions.length > 0" class="ai-suggestions">
              <h4 class="section-title">
                <span class="ai-icon">🤖</span>
                AI Recommendations
              </h4>
              <div class="suggestions-list">
                <div
                  v-for="(suggestion, index) in mockSuggestions"
                  :key="index"
                  class="suggestion-item"
                >
                  <div class="suggestion-icon">💡</div>
                  <div class="suggestion-content">
                    <h5 class="suggestion-title">{{ suggestion.title }}</h5>
                    <p class="suggestion-description">{{ suggestion.description }}</p>
                  </div>
                </div>
              </div>
            </div>

            <!-- 操作按钮 -->
            <div class="form-actions">
              <button
                type="button"
                class="btn btn-secondary"
                @click="goBack"
              >
                ← Back to Edit
              </button>
              <button
                type="button"
                class="btn btn-outline"
                @click="regenerateAnalysis"
                :disabled="isAnalyzing"
              >
                <span v-if="isAnalyzing" class="loading-spinner"></span>
                {{ isAnalyzing ? 'Regenerating...' : '🔄 Regenerate' }}
              </button>
              <button
                type="button"
                class="btn btn-primary"
                @click="addTasks"
                :disabled="!analysisResult?.tasks?.length"
              >
                Add {{ analysisResult?.tasks?.length || 0 }} Tasks
                <span class="success-icon">✨</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useKanbanStore } from '../stores/kanban';
import { useNotificationsStore } from '../stores/notifications';
import { api } from '../services/api';
import type { Task, BreakdownResponse } from '../types';

// Emits
const emit = defineEmits<{
  close: [];
  requirementAdded: [requirement: string];
}>();

// Stores
const kanbanStore = useKanbanStore();
const notificationsStore = useNotificationsStore();

// 响应式数据
const currentStep = ref(1);
const requirementText = ref('');
const contextText = ref('');
const isAnalyzing = ref(false);
const analysisStep = ref(0);
const analysisResult = ref<BreakdownResponse['data'] | null>(null);
  const mockSuggestions = ref([
    {
      title: 'Consider breaking down complex tasks',
      description: 'Some tasks might be too large and could benefit from being split into smaller, more manageable pieces.'
    },
    {
      title: 'Add acceptance criteria',
      description: 'Define clear acceptance criteria for each task to improve clarity and reduce ambiguity.'
    }
  ]);
const inputError = ref('');

// 模板数据
const templates = ref([
  {
    id: 'web-app',
    name: 'Web Application',
    icon: '🌐',
    description: 'Full-stack web application',
    template: 'Create a web application with user authentication, dashboard, and data management features. Include responsive design and modern UI components.'
  },
  {
    id: 'api',
    name: 'REST API',
    icon: '🔌',
    description: 'Backend API development',
    template: 'Develop a RESTful API with CRUD operations, authentication, data validation, error handling, and comprehensive documentation.'
  },
  {
    id: 'mobile-app',
    name: 'Mobile App',
    icon: '📱',
    description: 'Mobile application',
    template: 'Build a mobile application with user interface, navigation, data synchronization, push notifications, and offline capabilities.'
  },
  {
    id: 'dashboard',
    name: 'Analytics Dashboard',
    icon: '📊',
    description: 'Data visualization dashboard',
    template: 'Create an analytics dashboard with data visualization, real-time updates, filtering capabilities, and export functionality.'
  },
  {
    id: 'ecommerce',
    name: 'E-commerce',
    icon: '🛒',
    description: 'Online store platform',
    template: 'Build an e-commerce platform with product catalog, shopping cart, payment processing, order management, and customer accounts.'
  },
  {
    id: 'cms',
    name: 'Content Management',
    icon: '📝',
    description: 'Content management system',
    template: 'Develop a content management system with content creation, editing, publishing, user roles, and media management.'
  }
]);

// 计算属性
const isFormValid = computed(() => {
  return requirementText.value.trim().length >= 10 && !inputError.value;
});

// 方法
const handleOverlayClick = () => {
  emit('close');
};

const validateInput = () => {
  const text = requirementText.value.trim();
  if (text.length < 10) {
    inputError.value = 'Requirement must be at least 10 characters long';
  } else if (text.length > 5000) {
    inputError.value = 'Requirement is too long (maximum 5000 characters)';
  } else {
    inputError.value = '';
  }
};

const applyTemplate = (template: any) => {
  requirementText.value = template.template;
  validateInput();
};

const handleAnalyze = async () => {
  if (!isFormValid.value || isAnalyzing.value) return;

  isAnalyzing.value = true;
  currentStep.value = 2;
  analysisStep.value = 0;

  // 模拟分析步骤
  const steps = [
    { step: 1, delay: 500 },
    { step: 2, delay: 800 },
    { step: 3, delay: 1200 },
    { step: 4, delay: 1000 },
    { step: 5, delay: 800 }
  ];

  try {
    // 逐步更新分析进度
    for (const { step, delay } of steps) {
      await new Promise(resolve => setTimeout(resolve, delay));
      analysisStep.value = step;
    }

    // 调用AI API
    const response = await api.breakdown(
      requirementText.value,
      contextText.value || undefined
    );

    if (response.success && response.data) {
      analysisResult.value = response.data;
      currentStep.value = 3;

      notificationsStore.showSuccess(
        'Analysis Complete',
        `Successfully generated ${response.data.tasks.length} tasks from your requirement!`
      );
    } else {
      throw new Error(response.error || 'Failed to analyze requirement');
    }
  } catch (error) {
    console.error('Analysis failed:', error);

    // 生成模拟数据作为后备
    analysisResult.value = generateMockAnalysis();
    currentStep.value = 3;

    notificationsStore.showWarning(
      'Offline Mode',
      'Using offline analysis. Connect to AI service for better results.'
    );
  } finally {
    isAnalyzing.value = false;
  }
};

const generateMockAnalysis = () => {
  const words = requirementText.value.split(' ');
  const taskCount = Math.min(Math.max(Math.floor(words.length / 10), 2), 8);

  const tasks = [];
  for (let i = 0; i < taskCount; i++) {
    tasks.push({
      title: `Task ${i + 1}: Implementation Phase`,
      description: `Implement key functionality based on the requirement analysis.`,
      priority: ['low', 'medium', 'high'][Math.floor(Math.random() * 3)] as 'low' | 'medium' | 'high',
      tags: ['implementation', 'development'],
      estimatedHours: Math.floor(Math.random() * 16) + 4
    });
  }

  return {
    tasks,
    suggestions: [
      {
        title: 'Consider breaking down complex tasks',
        description: 'Large tasks can be split into smaller, more manageable pieces for better tracking.'
      },
      {
        title: 'Set realistic deadlines',
        description: 'Allow buffer time for testing and unexpected challenges.'
      }
    ],
    confidence: 0.85,
    processingTime: 2500
  };
};

const editTask = (index: number) => {
  // 实现任务编辑功能
  console.log('Edit task:', index);
};

const removeTask = (index: number) => {
  if (analysisResult.value?.tasks) {
    analysisResult.value.tasks.splice(index, 1);
  }
};

const goBack = () => {
  currentStep.value = 1;
};

const regenerateAnalysis = () => {
  handleAnalyze();
};

const addTasks = async () => {
  if (!analysisResult.value?.tasks) return;

  try {
    // 添加原始需求作为第一个任务
    const requirementTask: Partial<Task> = {
      title: 'Requirement: ' + requirementText.value.slice(0, 50) + (requirementText.value.length > 50 ? '...' : ''),
      description: requirementText.value + (contextText.value ? '\n\nContext: ' + contextText.value : ''),
      status: 'active',
      priority: 'medium',
      tags: ['requirement', 'ai-generated'],
      column: 'todo',
      aiGenerated: true,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    await kanbanStore.addTask(requirementTask as Task);

    // 添加生成的任务
    for (const taskData of analysisResult.value.tasks) {
      const task: Partial<Task> = {
        title: taskData.title,
        description: taskData.description,
        status: 'active',
        priority: taskData.priority,
        tags: [...(taskData.tags || []), 'ai-generated'], // 不包含'requirement'标签，所以会显示在To Do列
        column: 'todo',
        aiGenerated: true,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      await kanbanStore.addTask(task as Task);
    }

    emit('requirementAdded', requirementText.value);

    notificationsStore.showSuccess(
      'Tasks Added',
      `Successfully added ${analysisResult.value.tasks.length + 1} tasks to your board!`
    );

    emit('close');
  } catch (error) {
    console.error('Failed to add tasks:', error);
    notificationsStore.showError(
      'Error',
      'Failed to add tasks. Please try again.'
    );
  }
};

// 键盘快捷键
const handleKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    emit('close');
  }
};

// 生命周期
onMounted(() => {
  document.addEventListener('keydown', handleKeydown);

  // 聚焦到文本区域
  const textarea = document.getElementById('requirement-text') as HTMLTextAreaElement;
  if (textarea) {
    textarea.focus();
  }
});

onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown);
});
</script>

<style scoped>
.modal-overlay {
  @apply fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4;
}

.modal-container {
  @apply bg-gray-800/95 border border-gray-600/50 rounded-xl shadow-2xl;
  @apply w-full max-w-4xl max-h-[90vh] overflow-hidden backdrop-blur-sm;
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

.ai-badge {
  @apply bg-purple-600/20 border border-purple-500/50 text-purple-300 px-3 py-1 rounded-lg text-sm;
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

/* 步骤指示器 */
.step-indicator {
  @apply flex items-center justify-center mb-8;
}

.step {
  @apply flex flex-col items-center gap-2;
}

.step-number {
  @apply w-10 h-10 rounded-full border-2 border-gray-600 bg-gray-700/50;
  @apply flex items-center justify-center text-gray-400 font-semibold;
  @apply transition-all duration-300;
}

.step.active .step-number {
  @apply border-blue-500 bg-blue-600/20 text-blue-400;
  box-shadow: 0 0 15px rgba(59, 130, 246, 0.3);
}

.step.completed .step-number {
  @apply border-green-500 bg-green-600/20 text-green-400;
}

.step-label {
  @apply text-sm text-gray-400 font-medium;
}

.step.active .step-label {
  @apply text-blue-400;
}

.step.completed .step-label {
  @apply text-green-400;
}

.step-line {
  @apply w-16 h-0.5 bg-gray-600 mx-4 transition-all duration-300;
}

.step-line.completed {
  @apply bg-green-500;
}

/* 步骤内容 */
.step-content {
  @apply space-y-6;
}

/* 表单样式 */
.requirement-form {
  @apply space-y-6;
}

.form-group {
  @apply space-y-2;
}

.form-label {
  @apply block text-sm font-medium text-gray-300;
}

.form-textarea {
  @apply w-full bg-gray-700/50 border border-gray-600/50 rounded-lg px-4 py-3;
  @apply text-white placeholder-gray-400 resize-none;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent;
  @apply transition-all duration-200;
}

.form-textarea:hover {
  @apply border-gray-500/50 bg-gray-600/50;
}

.char-count {
  @apply text-xs text-gray-400 text-right;
}

.error-message {
  @apply text-red-400 text-sm;
}

/* 模板部分 */
.templates-section {
  @apply space-y-4;
}

.templates-title {
  @apply text-lg font-semibold text-gray-300;
}

.templates-grid {
  @apply grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3;
}

.template-card {
  @apply bg-gray-700/30 border border-gray-600/50 rounded-lg p-4;
  @apply hover:bg-gray-700/50 hover:border-gray-500 transition-all duration-200;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500;
  @apply text-left;
}

.template-icon {
  @apply text-2xl mb-2;
}

.template-name {
  @apply font-semibold text-white mb-1;
}

.template-description {
  @apply text-sm text-gray-400;
}

/* 分析进度 */
.analysis-progress {
  @apply text-center space-y-6;
}

.progress-animation {
  @apply flex justify-center mb-6;
}

.ai-brain {
  @apply relative w-20 h-20 bg-purple-600/20 border border-purple-500/50 rounded-full;
  @apply flex items-center justify-center;
}

.brain-wave {
  @apply absolute inset-0 border-2 border-purple-400/30 rounded-full;
  animation: brainWave 2s ease-in-out infinite;
}

.brain-wave:nth-child(2) {
  animation-delay: 0.5s;
}

.brain-wave:nth-child(3) {
  animation-delay: 1s;
}

@keyframes brainWave {
  0%, 100% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.2);
    opacity: 0.3;
  }
}

.progress-title {
  @apply text-xl font-semibold text-white;
}

.progress-description {
  @apply text-gray-400 max-w-md mx-auto;
}

.progress-steps {
  @apply space-y-3 max-w-sm mx-auto;
}

.progress-step {
  @apply text-gray-500 text-sm transition-all duration-300;
}

.progress-step.active {
  @apply text-green-400;
}

/* 结果部分 */
.results-section {
  @apply space-y-6;
}

.results-header {
  @apply text-center space-y-2;
}

.results-title {
  @apply text-xl font-bold text-white flex items-center justify-center gap-2;
}

.success-icon {
  @apply text-yellow-400;
}

.results-summary {
  @apply text-gray-400;
}

.section-title {
  @apply text-lg font-semibold text-gray-300 flex items-center gap-2;
}

.task-count {
  @apply text-blue-400 text-sm;
}

/* 原始需求 */
.original-requirement {
  @apply space-y-3;
}

.requirement-card {
  @apply bg-gray-700/30 border border-gray-600/50 rounded-lg p-4;
}

.requirement-text {
  @apply text-gray-300 leading-relaxed;
}

.context-text {
  @apply text-gray-400 text-sm mt-3 pt-3 border-t border-gray-600/50;
}

/* 生成的任务 */
.generated-tasks {
  @apply space-y-4;
}

.tasks-list {
  @apply space-y-3;
}

.task-preview {
  @apply bg-gray-700/30 border border-gray-600/50 rounded-lg p-4;
  @apply transition-all duration-200 hover:bg-gray-700/50;
}

.task-preview.priority-high {
  @apply border-red-500/30;
}

.task-preview.priority-medium {
  @apply border-yellow-500/30;
}

.task-preview.priority-low {
  @apply border-green-500/30;
}

.task-header {
  @apply flex items-center justify-between mb-2;
}

.task-priority {
  @apply flex items-center gap-2;
}

.priority-dot {
  @apply w-2 h-2 rounded-full;
}

.priority-dot.priority-high {
  @apply bg-red-500;
}

.priority-dot.priority-medium {
  @apply bg-yellow-500;
}

.priority-dot.priority-low {
  @apply bg-green-500;
}

.priority-text {
  @apply text-xs text-gray-400 font-medium;
}

.task-actions {
  @apply flex items-center gap-2;
}

.edit-task-btn,
.remove-task-btn {
  @apply w-6 h-6 flex items-center justify-center rounded text-xs;
  @apply hover:bg-gray-600/50 transition-all duration-200;
  @apply focus:outline-none focus:ring-2 focus:ring-blue-500;
}

.task-title {
  @apply font-semibold text-white mb-2;
}

.task-description {
  @apply text-gray-300 text-sm leading-relaxed mb-3;
}

.task-meta {
  @apply flex items-center justify-between;
}

.task-tags {
  @apply flex items-center gap-1;
}

.task-tag {
  @apply bg-blue-600/20 border border-blue-500/50 text-blue-300 px-2 py-1 rounded text-xs;
}

.task-estimate {
  @apply text-gray-400 text-xs;
}

/* AI建议 */
.ai-suggestions {
  @apply space-y-4;
}

.suggestions-list {
  @apply space-y-3;
}

.suggestion-item {
  @apply flex items-start gap-3 bg-purple-600/10 border border-purple-500/30 rounded-lg p-4;
}

.suggestion-icon {
  @apply text-lg flex-shrink-0;
}

.suggestion-content {
  @apply flex-1;
}

.suggestion-title {
  @apply font-semibold text-purple-300 mb-1;
}

.suggestion-description {
  @apply text-gray-400 text-sm;
}

/* 按钮样式 */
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

.btn-outline {
  @apply bg-transparent border border-gray-600/50 text-gray-300;
  @apply hover:bg-gray-700/30 hover:border-gray-500 hover:text-white;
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

.ai-icon {
  @apply text-sm;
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

  .templates-grid {
    @apply grid-cols-1;
  }

  .form-actions {
    @apply flex-col-reverse;
  }

  .btn {
    @apply w-full justify-center;
  }

  .step-indicator {
    @apply scale-90;
  }
}
</style>
