import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type {
  Task,
  Requirement,
  ColumnType,
  TaskFilter,
  SortOption,
  KanbanStats,
  DragData
} from '../types';
import { apiService } from '../services/api';

const STORAGE_KEY = 'kanban-data';
const REQUIREMENTS_KEY = 'kanban-requirements';

export const useKanbanStore = defineStore('kanban', () => {
  // 状态
  const tasks = ref<Task[]>([]);
  const requirements = ref<Requirement[]>([]);
  const isLoading = ref(false);
  const error = ref<string | null>(null);
  const filter = ref<TaskFilter>({});
  const sortOption = ref<SortOption>({ field: 'updatedAt', direction: 'desc' });

  // 计算属性
  const tasksByColumn = computed(() => {
    const filtered = filteredTasks.value;
    return {
      requirements: filtered.filter((t: Task) => t.column === 'todo' && t.tags.includes('requirement')),
      todo: filtered.filter((t: Task) => t.column === 'todo' && !t.tags.includes('requirement')),
      inprogress: filtered.filter((t: Task) => t.column === 'inprogress'),
      testing: filtered.filter((t: Task) => t.column === 'testing'),
      done: filtered.filter((t: Task) => t.column === 'done'),
    };
  });

  const filteredTasks = computed(() => {
    let filtered = [...tasks.value];

    // 应用过滤器
    if (filter.value.priority?.length) {
      filtered = filtered.filter((t: Task) => filter.value.priority!.includes(t.priority));
    }

    if (filter.value.tags?.length) {
      filtered = filtered.filter((t: Task) =>
        filter.value.tags!.some((tag: string) => t.tags.includes(tag))
      );
    }

    if (filter.value.status?.length) {
      filtered = filtered.filter((t: Task) => filter.value.status!.includes(t.status));
    }

    if (filter.value.searchText) {
      const searchText = filter.value.searchText.toLowerCase();
      filtered = filtered.filter((t: Task) =>
        t.title.toLowerCase().includes(searchText) ||
        t.description.toLowerCase().includes(searchText) ||
        t.tags.some((tag: string) => tag.toLowerCase().includes(searchText))
      );
    }

    if (filter.value.dateRange) {
      filtered = filtered.filter((t: Task) => {
        const taskDate = new Date(t.createdAt);
        return taskDate >= filter.value.dateRange!.start &&
               taskDate <= filter.value.dateRange!.end;
      });
    }

    // 应用排序
    filtered.sort((a, b) => {
      const aValue = a[sortOption.value.field];
      const bValue = b[sortOption.value.field];

      if (aValue != null && bValue != null) {
        if (aValue < bValue) return sortOption.value.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortOption.value.direction === 'asc' ? 1 : -1;
      }
      return 0;
    });

    return filtered;
  });

  const stats = computed((): KanbanStats => {
    const totalTasks = tasks.value.length;
    const tasksByColumn = {
      requirements: tasks.value.filter((t: Task) => t.column === 'todo' && t.tags.includes('requirement')).length,
      todo: tasks.value.filter((t: Task) => t.column === 'todo' && !t.tags.includes('requirement')).length,
      inprogress: tasks.value.filter((t: Task) => t.column === 'inprogress').length,
      testing: tasks.value.filter((t: Task) => t.column === 'testing').length,
      done: tasks.value.filter((t: Task) => t.column === 'done').length,
    };

    const tasksByPriority = {
      low: tasks.value.filter((t: Task) => t.priority === 'low').length,
      medium: tasks.value.filter((t: Task) => t.priority === 'medium').length,
      high: tasks.value.filter((t: Task) => t.priority === 'high').length,
    };

    const completedTasks = tasksByColumn.done;
    const completionRate = totalTasks > 0 ? (completedTasks / totalTasks) * 100 : 0;

    const now = new Date();
    const overdueTasksCount = tasks.value.filter((t: Task) =>
      t.dueDate && new Date(t.dueDate) < now && t.column !== 'done'
    ).length;

    // 计算平均完成时间（简化版本）
    const completedTasksWithTime = tasks.value.filter((t: Task) =>
      t.column === 'done' && t.actualHours
    );
    const averageCompletionTime = completedTasksWithTime.length > 0
      ? completedTasksWithTime.reduce((sum: number, t: Task) => sum + (t.actualHours || 0), 0) / completedTasksWithTime.length
      : 0;

    return {
      totalTasks,
      tasksByColumn,
      tasksByPriority,
      completionRate,
      averageCompletionTime,
      overdueTasksCount,
    };
  });

  const allTags = computed(() => {
    const tagSet = new Set<string>();
    tasks.value.forEach((task: Task) => {
      task.tags.forEach((tag: string) => tagSet.add(tag));
    });
    return Array.from(tagSet).sort();
  });

  // 操作方法
  const generateId = () => {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  };

  const addTask = (taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'status'>) => {
    const newTask: Task = {
      ...taskData,
      id: generateId(),
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    tasks.value.push(newTask);
    saveToLocalStorage();
    return newTask;
  };

  const updateTask = (taskId: string, updates: Partial<Task>) => {
    const taskIndex = tasks.value.findIndex((t: Task) => t.id === taskId);
    if (taskIndex !== -1) {
      tasks.value[taskIndex] = {
        ...tasks.value[taskIndex],
        ...updates,
        updatedAt: new Date(),
      };
      saveToLocalStorage();
      return tasks.value[taskIndex];
    }
    return null;
  };

  const deleteTask = (taskId: string) => {
    const taskIndex = tasks.value.findIndex((t: Task) => t.id === taskId);
    if (taskIndex !== -1) {
      tasks.value.splice(taskIndex, 1);
      saveToLocalStorage();
      return true;
    }
    return false;
  };

  const moveTask = (taskId: string, newColumn: ColumnType, newIndex?: number) => {
    const task = tasks.value.find((t: Task) => t.id === taskId);
    if (task) {
      task.column = newColumn;
      task.updatedAt = new Date();

      // 如果指定了新位置，重新排序
      if (newIndex !== undefined) {
        const taskIndex = tasks.value.findIndex((t: Task) => t.id === taskId);
        if (taskIndex !== -1) {
          const [movedTask] = tasks.value.splice(taskIndex, 1);
          const columnTasks = tasks.value.filter((t: Task) => t.column === newColumn);
          const insertIndex = Math.min(newIndex, columnTasks.length);

          // 找到在整个数组中的插入位置
          let globalIndex = 0;
          let columnCount = 0;
          for (let i = 0; i < tasks.value.length; i++) {
            if (tasks.value[i].column === newColumn) {
              if (columnCount === insertIndex) {
                globalIndex = i;
                break;
              }
              columnCount++;
            }
            if (i === tasks.value.length - 1) {
              globalIndex = tasks.value.length;
            }
          }

          tasks.value.splice(globalIndex, 0, movedTask);
        }
      }

      saveToLocalStorage();
      return task;
    }
    return null;
  };

  const handleDragDrop = (dragData: DragData) => {
    return moveTask(dragData.taskId, dragData.targetColumn, dragData.targetIndex);
  };

  // AI功能
  const breakdownRequirement = async (requirementText: string, context?: string) => {
    setLoading(true);
    setError(null);

    try {
      const requirement: Requirement = {
        id: generateId(),
        originalText: requirementText,
        context,
        generatedTaskIds: [],
        createdAt: new Date(),
        updatedAt: new Date(),
        status: 'processing',
      };

      requirements.value.push(requirement);

      const response = await apiService.breakdownRequirement(requirementText, context);

      if (response.success && response.data) {
        const newTasks = response.data.tasks.map(taskData => {
          const task = addTask({
            ...taskData,
            column: 'todo',
            parentRequirementId: requirement.id,
          });
          return task;
        });

        requirement.generatedTaskIds = newTasks.map(t => t.id);
        requirement.status = 'completed';
        requirement.aiProcessingTime = response.data.processingTime;
        requirement.updatedAt = new Date();

        saveRequirementsToLocalStorage();
        return { requirement, tasks: newTasks };
      } else {
        requirement.status = 'failed';
        throw new Error(response.error || 'Failed to breakdown requirement');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);

      // 更新需求状态为失败
      const requirement = requirements.value[requirements.value.length - 1];
      if (requirement) {
        requirement.status = 'failed';
        requirement.updatedAt = new Date();
        saveRequirementsToLocalStorage();
      }

      throw err;
    } finally {
      setLoading(false);
    }
  };

  // 过滤和排序
  const setFilter = (newFilter: Partial<TaskFilter>) => {
    filter.value = { ...filter.value, ...newFilter };
  };

  const clearFilter = () => {
    filter.value = {};
  };

  const setSortOption = (newSortOption: SortOption) => {
    sortOption.value = newSortOption;
  };

  // 批量操作
  const bulkUpdateTasks = (taskIds: string[], updates: Partial<Task>) => {
    taskIds.forEach((id: string) => updateTask(id, updates));
  };

  const bulkDeleteTasks = (taskIds: string[]) => {
    taskIds.forEach((id: string) => deleteTask(id));
  };

  const bulkMoveTasksToColumn = (taskIds: string[], column: ColumnType) => {
    taskIds.forEach((id: string) => moveTask(id, column));
  };

  // 本地存储
  const saveToLocalStorage = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks.value));
    } catch (err) {
      console.error('Failed to save tasks to localStorage:', err);
    }
  };

  const saveRequirementsToLocalStorage = () => {
    try {
      localStorage.setItem(REQUIREMENTS_KEY, JSON.stringify(requirements.value));
    } catch (err) {
      console.error('Failed to save requirements to localStorage:', err);
    }
  };

  const loadFromLocalStorage = () => {
    try {
      const savedTasks = localStorage.getItem(STORAGE_KEY);
      if (savedTasks) {
        const parsedTasks = JSON.parse(savedTasks);
        // 确保日期字段正确解析
        tasks.value = parsedTasks.map((task: any) => ({
          ...task,
          createdAt: new Date(task.createdAt),
          updatedAt: new Date(task.updatedAt),
          dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
        }));
      }

      const savedRequirements = localStorage.getItem(REQUIREMENTS_KEY);
      if (savedRequirements) {
        const parsedRequirements = JSON.parse(savedRequirements);
        requirements.value = parsedRequirements.map((req: any) => ({
          ...req,
          createdAt: new Date(req.createdAt),
          updatedAt: new Date(req.updatedAt),
        }));
      }
    } catch (err) {
      console.error('Failed to load data from localStorage:', err);
    }
  };

  const clearLocalStorage = () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(REQUIREMENTS_KEY);
    tasks.value = [];
    requirements.value = [];
  };

  // 工具方法
  const setLoading = (loading: boolean) => {
    isLoading.value = loading;
  };

  const setError = (errorMessage: string | null) => {
    error.value = errorMessage;
  };

  const clearError = () => {
    error.value = null;
  };

  // 导出数据
  const exportData = () => {
    return {
      tasks: tasks.value,
      requirements: requirements.value,
      exportDate: new Date(),
      version: '1.0.0',
    };
  };

  // 导入数据
  const importData = (data: any) => {
    try {
      if (data.tasks) {
        tasks.value = data.tasks.map((task: any) => ({
          ...task,
          createdAt: new Date(task.createdAt),
          updatedAt: new Date(task.updatedAt),
          dueDate: task.dueDate ? new Date(task.dueDate) : undefined,
        }));
      }

      if (data.requirements) {
        requirements.value = data.requirements.map((req: any) => ({
          ...req,
          createdAt: new Date(req.createdAt),
          updatedAt: new Date(req.updatedAt),
        }));
      }

      saveToLocalStorage();
      saveRequirementsToLocalStorage();
      return true;
    } catch (err) {
      console.error('Failed to import data:', err);
      return false;
    }
  };

  return {
    // 状态
    tasks,
    requirements,
    isLoading,
    error,
    filter,
    sortOption,

    // 计算属性
    tasksByColumn,
    filteredTasks,
    stats,
    allTags,

    // 任务操作
    addTask,
    updateTask,
    deleteTask,
    moveTask,
    handleDragDrop,

    // AI功能
    breakdownRequirement,

    // 过滤和排序
    setFilter,
    clearFilter,
    setSortOption,

    // 批量操作
    bulkUpdateTasks,
    bulkDeleteTasks,
    bulkMoveTasksToColumn,

    // 存储操作
    saveToLocalStorage,
    loadFromLocalStorage,
    clearLocalStorage,

    // 工具方法
    setLoading,
    setError,
    clearError,

    // 数据导入导出
    exportData,
    importData,
  };
});
