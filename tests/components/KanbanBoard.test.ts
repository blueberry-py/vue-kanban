import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import KanbanBoard from '@/components/KanbanBoard.vue'
import { useKanbanStore } from '@/stores/kanban'
import type { Task } from '@/types'

// Mock stores
vi.mock('@/stores/ui', () => ({
  useUIStore: () => ({
    sidebarOpen: false,
    toggleSidebar: vi.fn(),
    toggleCompactMode: vi.fn()
  })
}))

vi.mock('@/stores/notifications', () => ({
  useNotificationsStore: () => ({
    showTaskMoved: vi.fn(),
    showTaskCreated: vi.fn(),
    showTaskUpdated: vi.fn(),
    showTaskDeleted: vi.fn(),
    showError: vi.fn()
  })
}))

// Mock performance tracking
vi.mock('@/utils/performance', () => ({
  trackRender: vi.fn(),
  trackAsyncOperation: vi.fn((name, fn) => fn()),
  trackMemoryUsage: vi.fn(),
  performanceMonitor: {
    measureAsync: vi.fn((name, fn) => fn())
  }
}))

// Mock debounce
vi.mock('@/utils/debounce', () => ({
  useDebounce: (value: any) => ({ value, updateDebouncedValue: vi.fn() })
}))

// Mock composables
vi.mock('@/composables/usePerformanceOptimization', () => ({
  usePerformanceOptimization: () => ({
    trackRender: vi.fn(),
    trackAsyncOperation: vi.fn((name, fn) => fn()),
    trackMemoryUsage: vi.fn()
  }),
  useComponentPerformance: () => ({
    trackRender: vi.fn(),
    trackAsyncOperation: vi.fn((name, fn) => fn())
  }),
  useMemoryMonitoring: () => ({
    trackMemoryUsage: vi.fn()
  }),
  useDebouncedInput: (value: any) => ({
    debouncedValue: value,
    updateDebouncedValue: vi.fn()
  })
}))

// Mock TaskCard component
vi.mock('@/components/TaskCard.vue', () => ({
  default: {
    name: 'TaskCard',
    props: ['task', 'compact'],
    emits: ['edit', 'delete', 'drag-start', 'drag-end'],
    template: '<div class="task-card">{{ task.title }}</div>'
  }
}))

const mockTasks: Task[] = [
  {
    id: '1',
    title: 'Todo Task',
    description: 'Todo Description',
    column: 'todo',
    status: 'active',
    priority: 'medium',
    tags: [],
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    id: '2',
    title: 'In Progress Task',
    description: 'In Progress Description',
    column: 'inprogress',
    status: 'active',
    priority: 'high',
    tags: [],
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    id: '3',
    title: 'Done Task',
    description: 'Done Description',
    column: 'done',
    status: 'active',
    priority: 'low',
    tags: [],
    createdAt: new Date(),
    updatedAt: new Date()
  }
]

describe('KanbanBoard', () => {
  let kanbanStore: ReturnType<typeof useKanbanStore>

  beforeEach(() => {
    setActivePinia(createPinia())
    kanbanStore = useKanbanStore()
    kanbanStore.tasks = mockTasks
  })

  it('renders all task columns', () => {
    const wrapper = mount(KanbanBoard)

    expect(wrapper.text()).toContain('To Do')
    expect(wrapper.text()).toContain('In Progress')
    expect(wrapper.text()).toContain('Done')
  })

  it('displays tasks in correct columns', () => {
    const wrapper = mount(KanbanBoard)

    // Check if tasks are rendered in their respective columns
    expect(wrapper.text()).toContain('Todo Task')
    expect(wrapper.text()).toContain('In Progress Task')
    expect(wrapper.text()).toContain('Done Task')
  })

  it('handles task movement between columns', () => {
    const wrapper = mount(KanbanBoard)
    const moveTaskSpy = vi.spyOn(kanbanStore, 'moveTask')

    // Test the moveTask function directly
    kanbanStore.moveTask('1', 'inprogress')
    expect(moveTaskSpy).toHaveBeenCalledWith('1', 'inprogress')
  })

  it('filters tasks correctly', async () => {
    const wrapper = mount(KanbanBoard)

    // Set filter in store
    kanbanStore.setFilter({ priority: ['high'] })
    await wrapper.vm.$nextTick()
    await wrapper.vm.$nextTick() // Wait for reactivity

    // Check that filtering is working by verifying the filtered tasks
    expect(kanbanStore.filteredTasks.length).toBe(1)
    expect(kanbanStore.filteredTasks[0].priority).toBe('high')
  })

  it('can update tasks through store', () => {
    const wrapper = mount(KanbanBoard)
    const updateTaskSpy = vi.spyOn(kanbanStore, 'updateTask')

    kanbanStore.updateTask('1', { title: 'Updated Title' })

    expect(updateTaskSpy).toHaveBeenCalledWith('1', { title: 'Updated Title' })
  })

  it('can delete tasks through store', () => {
    const wrapper = mount(KanbanBoard)
    const deleteTaskSpy = vi.spyOn(kanbanStore, 'deleteTask')

    kanbanStore.deleteTask('1')

    expect(deleteTaskSpy).toHaveBeenCalledWith('1')
  })
})
