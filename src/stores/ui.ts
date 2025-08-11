import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type { UserPreferences, KanbanConfig } from '../types';

const UI_STORAGE_KEY = 'kanban-ui-preferences';
const CONFIG_STORAGE_KEY = 'kanban-config';

export const useUIStore = defineStore('ui', () => {
  // 状态
  const sidebarOpen = ref(false);
  const modalStack = ref<string[]>([]);
  const activeModal = ref<string | null>(null);
  const isFullscreen = ref(false);
  const isDarkMode = ref(true); // 默认深色模式
  const showTaskDetails = ref(false);
  const selectedTaskId = ref<string | null>(null);
  const showFilters = ref(false);
  const showStats = ref(false);
  const isCompactMode = ref(false);
  const showWelcome = ref(true);

  // 用户偏好设置
  const preferences = ref<UserPreferences>({
    theme: 'dark',
    language: 'auto',
    animations: true,
    notifications: true,
    autoSave: true,
    defaultView: 'kanban',
  });

  // 看板配置
  const config = ref<KanbanConfig>({
    columns: [
      { id: 'todo', title: 'To Do', color: '#00ff88', limit: undefined },
      { id: 'inprogress', title: 'In Progress', color: '#00d4ff', limit: 3 },
      { id: 'testing', title: 'Testing', color: '#8b5cf6', limit: 2 },
      { id: 'done', title: 'Done', color: '#10b981', limit: undefined },
    ],
    autoSave: true,
    enableDragDrop: true,
    showTaskCount: true,
    defaultPriority: 'medium',
  });

  // 响应式断点
  const breakpoint = ref<'xs' | 'sm' | 'md' | 'lg' | 'xl'>('lg');

  // 计算属性
  const isMobile = computed(() => ['xs', 'sm'].includes(breakpoint.value));
  const isTablet = computed(() => breakpoint.value === 'md');
  const isDesktop = computed(() => ['lg', 'xl'].includes(breakpoint.value));

  const hasActiveModal = computed(() => modalStack.value.length > 0);
  const topModal = computed(() => modalStack.value[modalStack.value.length - 1] || null);

  const effectiveTheme = computed(() => {
    if (preferences.value.theme === 'auto') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return preferences.value.theme;
  });

  // 模态框管理
  const openModal = (modalId: string) => {
    if (!modalStack.value.includes(modalId)) {
      modalStack.value.push(modalId);
      activeModal.value = modalId;
      document.body.style.overflow = 'hidden';
    }
  };

  const closeModal = (modalId?: string) => {
    if (modalId) {
      const index = modalStack.value.indexOf(modalId);
      if (index !== -1) {
        modalStack.value.splice(index, 1);
      }
    } else {
      modalStack.value.pop();
    }

    activeModal.value = modalStack.value[modalStack.value.length - 1] || null;

    if (modalStack.value.length === 0) {
      document.body.style.overflow = '';
    }
  };

  const closeAllModals = () => {
    modalStack.value = [];
    activeModal.value = null;
    document.body.style.overflow = '';
  };

  const isModalOpen = (modalId: string) => {
    return modalStack.value.includes(modalId);
  };

  // 侧边栏管理
  const toggleSidebar = () => {
    sidebarOpen.value = !sidebarOpen.value;
  };

  const closeSidebar = () => {
    sidebarOpen.value = false;
  };

  const openSidebar = () => {
    sidebarOpen.value = true;
  };

  // 任务详情管理
  const showTaskDetailsModal = (taskId: string) => {
    selectedTaskId.value = taskId;
    showTaskDetails.value = true;
    openModal('task-details');
  };

  const hideTaskDetailsModal = () => {
    showTaskDetails.value = false;
    selectedTaskId.value = null;
    closeModal('task-details');
  };

  // 全屏模式
  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        isFullscreen.value = true;
      } else {
        await document.exitFullscreen();
        isFullscreen.value = false;
      }
    } catch (err) {
      console.error('Failed to toggle fullscreen:', err);
    }
  };

  // 主题管理
  const setTheme = (theme: UserPreferences['theme']) => {
    preferences.value.theme = theme;
    isDarkMode.value = effectiveTheme.value === 'dark';
    savePreferences();
    applyTheme();
  };

  const toggleTheme = () => {
    const newTheme = preferences.value.theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
  };

  const applyTheme = () => {
    const theme = effectiveTheme.value;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.setAttribute('data-theme', theme);
  };

  // 响应式断点管理
  const updateBreakpoint = () => {
    const width = window.innerWidth;
    if (width < 640) {
      breakpoint.value = 'xs';
    } else if (width < 768) {
      breakpoint.value = 'sm';
    } else if (width < 1024) {
      breakpoint.value = 'md';
    } else if (width < 1280) {
      breakpoint.value = 'lg';
    } else {
      breakpoint.value = 'xl';
    }
  };

  // 偏好设置管理
  const updatePreferences = (updates: Partial<UserPreferences>) => {
    preferences.value = { ...preferences.value, ...updates };
    savePreferences();

    // 应用相关设置
    if (updates.theme) {
      applyTheme();
    }
  };

  const resetPreferences = () => {
    preferences.value = {
      theme: 'dark',
      language: 'auto',
      animations: true,
      notifications: true,
      autoSave: true,
      defaultView: 'kanban',
    };
    savePreferences();
    applyTheme();
  };

  // 看板配置管理
  const updateConfig = (updates: Partial<KanbanConfig>) => {
    config.value = { ...config.value, ...updates };
    saveConfig();
  };

  const resetConfig = () => {
    config.value = {
      columns: [
        { id: 'todo', title: 'To Do', color: '#00ff88', limit: undefined },
        { id: 'inprogress', title: 'In Progress', color: '#00d4ff', limit: 3 },
        { id: 'testing', title: 'Testing', color: '#8b5cf6', limit: 2 },
        { id: 'done', title: 'Done', color: '#10b981', limit: undefined },
      ],
      autoSave: true,
      enableDragDrop: true,
      showTaskCount: true,
      defaultPriority: 'medium',
    };
    saveConfig();
  };

  // 界面状态切换
  const toggleFilters = () => {
    showFilters.value = !showFilters.value;
  };

  const toggleStats = () => {
    showStats.value = !showStats.value;
  };

  const toggleCompactMode = () => {
    isCompactMode.value = !isCompactMode.value;
    savePreferences();
  };

  const dismissWelcome = () => {
    showWelcome.value = false;
    localStorage.setItem('kanban-welcome-dismissed', 'true');
  };

  // 本地存储
  const savePreferences = () => {
    try {
      localStorage.setItem(UI_STORAGE_KEY, JSON.stringify(preferences.value));
    } catch (err) {
      console.error('Failed to save UI preferences:', err);
    }
  };

  const saveConfig = () => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config.value));
    } catch (err) {
      console.error('Failed to save kanban config:', err);
    }
  };

  const loadPreferences = () => {
    try {
      const saved = localStorage.getItem(UI_STORAGE_KEY);
      if (saved) {
        preferences.value = { ...preferences.value, ...JSON.parse(saved) };
      }

      const welcomeDismissed = localStorage.getItem('kanban-welcome-dismissed');
      showWelcome.value = !welcomeDismissed;

      applyTheme();
    } catch (err) {
      console.error('Failed to load UI preferences:', err);
    }
  };

  const loadConfig = () => {
    try {
      const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (saved) {
        config.value = { ...config.value, ...JSON.parse(saved) };
      }
    } catch (err) {
      console.error('Failed to load kanban config:', err);
    }
  };

  // 键盘快捷键处理
  const handleKeyboardShortcut = (event: KeyboardEvent) => {
    // Esc键关闭模态框
    if (event.key === 'Escape') {
      if (hasActiveModal.value) {
        closeModal();
        event.preventDefault();
      }
    }

    // Ctrl/Cmd + K 打开搜索
    if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
      openModal('search');
      event.preventDefault();
    }

    // Ctrl/Cmd + / 显示快捷键帮助
    if ((event.ctrlKey || event.metaKey) && event.key === '/') {
      openModal('shortcuts');
      event.preventDefault();
    }

    // F11 切换全屏
    if (event.key === 'F11') {
      toggleFullscreen();
      event.preventDefault();
    }
  };

  // 初始化
  const initialize = () => {
    loadPreferences();
    loadConfig();
    updateBreakpoint();

    // 监听窗口大小变化
    window.addEventListener('resize', updateBreakpoint);

    // 监听全屏状态变化
    document.addEventListener('fullscreenchange', () => {
      isFullscreen.value = !!document.fullscreenElement;
    });

    // 监听键盘事件
    document.addEventListener('keydown', handleKeyboardShortcut);

    // 监听系统主题变化
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', () => {
      if (preferences.value.theme === 'auto') {
        applyTheme();
      }
    });
  };

  // 清理
  const cleanup = () => {
    window.removeEventListener('resize', updateBreakpoint);
    document.removeEventListener('keydown', handleKeyboardShortcut);
    closeAllModals();
  };

  return {
    // 状态
    sidebarOpen,
    modalStack,
    activeModal,
    isFullscreen,
    isDarkMode,
    showTaskDetails,
    selectedTaskId,
    showFilters,
    showStats,
    isCompactMode,
    showWelcome,
    preferences,
    config,
    breakpoint,

    // 计算属性
    isMobile,
    isTablet,
    isDesktop,
    hasActiveModal,
    topModal,
    effectiveTheme,

    // 模态框管理
    openModal,
    closeModal,
    closeAllModals,
    isModalOpen,

    // 侧边栏管理
    toggleSidebar,
    closeSidebar,
    openSidebar,

    // 任务详情
    showTaskDetailsModal,
    hideTaskDetailsModal,

    // 全屏模式
    toggleFullscreen,

    // 主题管理
    setTheme,
    toggleTheme,
    applyTheme,

    // 响应式
    updateBreakpoint,

    // 偏好设置
    updatePreferences,
    resetPreferences,

    // 配置管理
    updateConfig,
    resetConfig,

    // 界面状态
    toggleFilters,
    toggleStats,
    toggleCompactMode,
    dismissWelcome,

    // 存储
    savePreferences,
    saveConfig,
    loadPreferences,
    loadConfig,

    // 生命周期
    initialize,
    cleanup,
  };
});
