// 核心数据类型定义

/**
 * 任务优先级枚举
 */
export type Priority = 'low' | 'medium' | 'high';

/**
 * 看板列类型枚举
 */
export type ColumnType = 'todo' | 'inprogress' | 'testing' | 'done';

/**
 * 任务状态枚举
 */
export type TaskStatus = 'active' | 'completed' | 'archived';

/**
 * 任务接口
 */
export interface Task {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  column: ColumnType;
  tags: string[];
  status: TaskStatus;
  createdAt: Date;
  updatedAt: Date;
  dueDate?: Date;
  assignee?: string;
  estimatedHours?: number;
  actualHours?: number;
  parentRequirementId?: string;
  aiGenerated?: boolean;
  progress?: number;
}

/**
 * 需求接口
 */
export interface Requirement {
  id: string;
  originalText: string;
  context?: string;
  generatedTaskIds: string[];
  createdAt: Date;
  updatedAt: Date;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  aiProcessingTime?: number;
}

/**
 * 改进建议接口
 */
export interface Improvement {
  type: string;
  description: string;
  impact: 'low' | 'medium' | 'high';
}

/**
 * AI优化结果接口
 */
export interface OptimizationResult {
  optimizedStory: string;
  improvements: string[] | Improvement[];
  confidence: number;
  processingTime: number;
  originalStory: string;
  timestamp: Date;
  acceptanceCriteria?: string[];
  // 新增属性以支持StoryOptimizer组件
  originalTask?: Task;
  optimizedTask?: Partial<Task>;
  suggestions?: string[];
}

/**
 * 故事优化请求接口
 */
export interface StoryOptimizationRequest {
  story: string;
  context?: string;
  targetAudience?: string;
  optimizationGoals?: string[];
}

/**
 * API响应基础接口
 */
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  timestamp: Date;
}

/**
 * 需求分解API响应
 */
export interface BreakdownResponse extends ApiResponse {
  data: {
    tasks: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'column' | 'status'>[];
    processingTime: number;
    confidence: number;
  };
}

/**
 * 故事优化API响应
 */
export interface OptimizationResponse extends ApiResponse {
  data: OptimizationResult;
}

/**
 * 看板配置接口
 */
export interface KanbanConfig {
  columns: {
    id: ColumnType;
    title: string;
    color: string;
    limit?: number;
  }[];
  autoSave: boolean;
  enableDragDrop: boolean;
  showTaskCount: boolean;
  defaultPriority: Priority;
}

/**
 * 用户偏好设置接口
 */
export interface UserPreferences {
  theme: 'dark' | 'light' | 'auto';
  language: 'en' | 'zh' | 'auto';
  animations: boolean;
  notifications: boolean;
  autoSave: boolean;
  defaultView: 'kanban' | 'list' | 'calendar';
}

/**
 * 拖拽事件数据接口
 */
export interface DragData {
  taskId: string;
  sourceColumn: ColumnType;
  targetColumn: ColumnType;
  sourceIndex: number;
  targetIndex: number;
}

/**
 * 过滤器接口
 */
export interface TaskFilter {
  priority?: Priority[];
  tags?: string[];
  assignee?: string[];
  status?: TaskStatus[];
  dateRange?: {
    start: Date;
    end: Date;
  };
  searchText?: string;
}

/**
 * 排序选项接口
 */
export interface SortOption {
  field: keyof Task;
  direction: 'asc' | 'desc';
}

/**
 * 统计数据接口
 */
export interface KanbanStats {
  totalTasks: number;
  tasksByColumn: Record<ColumnType, number> & { requirements: number };
  tasksByPriority: Record<Priority, number>;
  completionRate: number;
  averageCompletionTime: number;
  overdueTasksCount: number;
}

/**
 * 导出数据接口
 */
export interface ExportData {
  tasks: Task[];
  requirements: Requirement[];
  config: KanbanConfig;
  exportDate: Date;
  version: string;
}

/**
 * 错误类型枚举
 */
export const ErrorType = {
  VALIDATION: 'validation',
  NETWORK: 'network',
  API: 'api',
  STORAGE: 'storage',
  UNKNOWN: 'unknown'
} as const;

export type ErrorType = typeof ErrorType[keyof typeof ErrorType];

/**
 * 应用错误接口
 */
export interface AppError {
  type: ErrorType;
  message: string;
  details?: any;
  timestamp: Date;
  stack?: string;
}

/**
 * 通知接口
 */
export interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  duration?: number;
  actions?: {
    label: string;
    action: () => void;
  }[];
  timestamp: Date;
}

/**
 * 键盘快捷键接口
 */
export interface KeyboardShortcut {
  key: string;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  action: string;
  description: string;
}

/**
 * 组件Props基础接口
 */
export interface BaseComponentProps {
  class?: string;
  style?: string;
}

/**
 * 模态框Props接口
 */
export interface ModalProps extends BaseComponentProps {
  visible: boolean;
  title?: string;
  closable?: boolean;
  maskClosable?: boolean;
  width?: string | number;
  zIndex?: number;
}

/**
 * 表单验证规则接口
 */
export interface ValidationRule {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  validator?: (value: any) => boolean | string;
  message?: string;
}

/**
 * 表单字段接口
 */
export interface FormField {
  name: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'checkbox' | 'radio' | 'date';
  placeholder?: string;
  options?: { label: string; value: any }[];
  rules?: ValidationRule[];
  defaultValue?: any;
}
