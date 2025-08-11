import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { Notification } from '../types';

export const useNotificationsStore = defineStore('notifications', () => {
  // 状态
  const notifications = ref<Notification[]>([]);
  const maxNotifications = ref(5);
  const defaultDuration = ref(5000); // 5秒

  // 计算属性
  const activeNotifications = computed(() =>
    notifications.value.filter((n: Notification) => !n.id.includes('dismissed'))
  );

  const hasNotifications = computed(() => activeNotifications.value.length > 0);

  const notificationsByType = computed(() => {
    return {
      success: activeNotifications.value.filter((n: Notification) => n.type === 'success'),
      error: activeNotifications.value.filter((n: Notification) => n.type === 'error'),
      warning: activeNotifications.value.filter((n: Notification) => n.type === 'warning'),
      info: activeNotifications.value.filter((n: Notification) => n.type === 'info'),
    };
  });

  // 生成唯一ID
  const generateId = () => {
    return `notification-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  };

  // 添加通知
  const addNotification = (notification: Omit<Notification, 'id' | 'timestamp'>) => {
    const newNotification: Notification = {
      ...notification,
      id: generateId(),
      timestamp: new Date(),
      duration: notification.duration ?? defaultDuration.value,
    };

    notifications.value.unshift(newNotification);

    // 限制通知数量
    if (notifications.value.length > maxNotifications.value) {
      notifications.value = notifications.value.slice(0, maxNotifications.value);
    }

    // 自动移除通知
    if (newNotification.duration && newNotification.duration > 0) {
      setTimeout(() => {
        removeNotification(newNotification.id);
      }, newNotification.duration);
    }

    return newNotification;
  };

  // 移除通知
  const removeNotification = (id: string) => {
    const index = notifications.value.findIndex((n: Notification) => n.id === id);
    if (index !== -1) {
      notifications.value.splice(index, 1);
    }
  };

  // 清除所有通知
  const clearAllNotifications = () => {
    notifications.value = [];
  };

  // 清除指定类型的通知
  const clearNotificationsByType = (type: Notification['type']) => {
    notifications.value = notifications.value.filter((n: Notification) => n.type !== type);
  };

  // 便捷方法
  const showSuccess = (title: string, message: string, options?: Partial<Notification>) => {
    return addNotification({
      type: 'success',
      title,
      message,
      ...options,
    });
  };

  const showError = (title: string, message: string, options?: Partial<Notification>) => {
    return addNotification({
      type: 'error',
      title,
      message,
      duration: 0, // 错误通知不自动消失
      ...options,
    });
  };

  const showWarning = (title: string, message: string, options?: Partial<Notification>) => {
    return addNotification({
      type: 'warning',
      title,
      message,
      duration: 8000, // 警告通知显示更长时间
      ...options,
    });
  };

  const showInfo = (title: string, message: string, options?: Partial<Notification>) => {
    return addNotification({
      type: 'info',
      title,
      message,
      ...options,
    });
  };

  // 特定场景的通知
  const showTaskCreated = (taskTitle: string) => {
    return showSuccess(
      'Task Created',
      `"${taskTitle}" has been added to your kanban board.`,
      { duration: 3000 }
    );
  };

  const showTaskUpdated = (taskTitle: string) => {
    return showInfo(
      'Task Updated',
      `"${taskTitle}" has been updated.`,
      { duration: 2000 }
    );
  };

  const showTaskDeleted = (taskTitle: string) => {
    return showWarning(
      'Task Deleted',
      `"${taskTitle}" has been removed from your kanban board.`,
      {
        duration: 5000,
        actions: [
          {
            label: 'Undo',
            action: () => {
              // 这里可以实现撤销功能
              console.log('Undo delete task');
            }
          }
        ]
      }
    );
  };

  const showTaskMoved = (taskTitle: string, fromColumn: string, toColumn: string) => {
    return showInfo(
      'Task Moved',
      `"${taskTitle}" moved from ${fromColumn} to ${toColumn}.`,
      { duration: 2000 }
    );
  };

  const showRequirementProcessed = (taskCount: number) => {
    return showSuccess(
      'Requirement Processed',
      `Successfully generated ${taskCount} task${taskCount > 1 ? 's' : ''} from your requirement.`,
      { duration: 4000 }
    );
  };

  const showStoryOptimized = () => {
    return showSuccess(
      'Story Optimized',
      'Your user story has been optimized with AI suggestions.',
      { duration: 3000 }
    );
  };

  const showNetworkError = () => {
    return showError(
      'Network Error',
      'Unable to connect to the server. Please check your internet connection.',
      {
        actions: [
          {
            label: 'Retry',
            action: () => {
              // 这里可以实现重试逻辑
              console.log('Retry network request');
            }
          }
        ]
      }
    );
  };

  const showAIError = (error: string) => {
    return showError(
      'AI Processing Error',
      `Failed to process your request: ${error}`,
      {
        actions: [
          {
            label: 'Try Again',
            action: () => {
              console.log('Retry AI request');
            }
          }
        ]
      }
    );
  };

  const showSaveError = () => {
    return showError(
      'Save Failed',
      'Unable to save your changes. Your data might be lost.',
      {
        actions: [
          {
            label: 'Retry Save',
            action: () => {
              console.log('Retry save');
            }
          }
        ]
      }
    );
  };

  const showDataLoaded = () => {
    return showInfo(
      'Data Loaded',
      'Your kanban board has been loaded from local storage.',
      { duration: 2000 }
    );
  };

  const showDataExported = (format: string) => {
    return showSuccess(
      'Data Exported',
      `Your kanban data has been exported as ${format}.`,
      { duration: 3000 }
    );
  };

  const showDataImported = (taskCount: number) => {
    return showSuccess(
      'Data Imported',
      `Successfully imported ${taskCount} task${taskCount > 1 ? 's' : ''}.`,
      { duration: 3000 }
    );
  };

  const showWelcome = () => {
    return showInfo(
      'Welcome to AI-Native Kanban Board!',
      'Start by adding a requirement or creating your first task.',
      {
        duration: 8000,
        actions: [
          {
            label: 'Get Started',
            action: () => {
              // 这里可以打开新手引导
              console.log('Show onboarding');
            }
          }
        ]
      }
    );
  };

  const showKeyboardShortcuts = () => {
    return showInfo(
      'Keyboard Shortcuts',
      'Press Ctrl+/ to view all available keyboard shortcuts.',
      { duration: 4000 }
    );
  };

  // 批量操作通知
  const showBulkOperationSuccess = (operation: string, count: number) => {
    return showSuccess(
      'Bulk Operation Complete',
      `Successfully ${operation} ${count} task${count > 1 ? 's' : ''}.`,
      { duration: 3000 }
    );
  };

  const showBulkOperationError = (operation: string, failedCount: number) => {
    return showError(
      'Bulk Operation Failed',
      `Failed to ${operation} ${failedCount} task${failedCount > 1 ? 's' : ''}.`
    );
  };

  // 更新通知
  const updateNotification = (id: string, updates: Partial<Notification>) => {
    const notification = notifications.value.find((n: Notification) => n.id === id);
    if (notification) {
      Object.assign(notification, updates);
    }
  };

  // 查找通知
  const findNotification = (id: string) => {
    return notifications.value.find((n: Notification) => n.id === id);
  };

  // 检查是否存在特定类型的通知
  const hasNotificationType = (type: Notification['type']) => {
    return activeNotifications.value.some((n: Notification) => n.type === type);
  };

  // 获取最新的通知
  const getLatestNotification = () => {
    return activeNotifications.value[0] || null;
  };

  // 获取最新的错误通知
  const getLatestError = () => {
    return notificationsByType.value.error[0] || null;
  };

  return {
    // 状态
    notifications,
    maxNotifications,
    defaultDuration,

    // 计算属性
    activeNotifications,
    hasNotifications,
    notificationsByType,

    // 基础方法
    addNotification,
    removeNotification,
    clearAllNotifications,
    clearNotificationsByType,
    updateNotification,
    findNotification,

    // 便捷方法
    showSuccess,
    showError,
    showWarning,
    showInfo,

    // 特定场景通知
    showTaskCreated,
    showTaskUpdated,
    showTaskDeleted,
    showTaskMoved,
    showRequirementProcessed,
    showStoryOptimized,
    showNetworkError,
    showAIError,
    showSaveError,
    showDataLoaded,
    showDataExported,
    showDataImported,
    showWelcome,
    showKeyboardShortcuts,
    showBulkOperationSuccess,
    showBulkOperationError,

    // 查询方法
    hasNotificationType,
    getLatestNotification,
    getLatestError,
  };
});
