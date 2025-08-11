import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useKanbanStore } from '@/stores/kanban'
import type { Task, Requirement } from '@/types'

// Mock localStorage
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: vi.fn(),
    setItem: vi.fn(),
    removeItem: vi.fn(),
    clear: vi.fn(),
  },
  writable: true,
})

// Mock API service
vi.mock('@/services/api', () => ({
  apiService: {
    breakdownRequirement: vi.fn().mockResolvedValue({
      success: true,
      data: {
        tasks: [
          {
            id: '1',
            title: 'Test Task 1',
            description: 'Test Description 1',
            column: 'todo',
            priority: 'medium',
            tags: [],
            createdAt: new Date(),
            updatedAt: new Date()
          }
        ],
        processingTime: 1000
      }
    }),
    optimizeStory: vi.fn().mockResolvedValue({
      success: true,
      data: {
        optimizedTitle: 'Optimized Title',
        optimizedDescription: 'Optimized Description',
        suggestions: ['Suggestion 1', 'Suggestion 2']
      }
    })
  }
}))

const mockTask: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'status'> = {
  title: 'Test Task',
  description: 'Test Description',
  column: 'todo',
  priority: 'medium',
  tags: []
}

const mockRequirement = 'Test requirement text'

describe('Kanban Store', () => {
  let store: ReturnType<typeof useKanbanStore>

  beforeEach(() => {
    setActivePinia(createPinia())
    store = useKanbanStore()

    // Clear localStorage mock
    vi.clearAllMocks()
  })

  describe('Task Management', () => {
    it('adds a new task', () => {
      const newTask = store.addTask(mockTask)

      expect(store.tasks).toHaveLength(1)
      expect(store.tasks[0].title).toBe(mockTask.title)
      expect(store.tasks[0].description).toBe(mockTask.description)
      expect(store.tasks[0].column).toBe(mockTask.column)
      expect(store.tasks[0].priority).toBe(mockTask.priority)
    })

    it('updates an existing task', () => {
      const newTask = store.addTask(mockTask)
      const taskId = newTask.id

      store.updateTask(taskId, { title: 'Updated Title' })

      expect(store.tasks[0].title).toBe('Updated Title')
    })

    it('deletes a task', () => {
      const newTask = store.addTask(mockTask)
      const taskId = newTask.id
      store.deleteTask(taskId)

      expect(store.tasks).toHaveLength(0)
    })

    it('moves a task to different column', () => {
      const newTask = store.addTask(mockTask)
      const taskId = newTask.id
      store.moveTask(taskId, 'inprogress')

      expect(store.tasks[0].column).toBe('inprogress')
      expect(store.tasks[0].updatedAt).toBeInstanceOf(Date)
    })
  })

  describe('Filtering and Sorting', () => {
    beforeEach(() => {
      const tasks = [
        { ...mockTask, priority: 'high', column: 'todo' },
        { ...mockTask, priority: 'low', column: 'inprogress' },
        { ...mockTask, priority: 'medium', column: 'done' }
      ]
      tasks.forEach(task => store.addTask(task))
    })

    it('groups tasks by column', () => {
      const todoTasks = store.tasksByColumn.todo
      expect(todoTasks).toHaveLength(1)
      expect(todoTasks[0].column).toBe('todo')
    })

    it('filters tasks by priority', () => {
      store.setFilter({ priority: ['high'] })
      const filteredTasks = store.filteredTasks
      expect(filteredTasks).toHaveLength(1)
      expect(filteredTasks[0].priority).toBe('high')
    })

    it('sorts tasks correctly', () => {
      store.setSortOption({ field: 'priority', direction: 'asc' })
      const filteredTasks = store.filteredTasks

      expect(filteredTasks[0].priority).toBe('high')
      expect(filteredTasks[1].priority).toBe('low')
      expect(filteredTasks[2].priority).toBe('medium')
    })
  })

  describe('AI Features', () => {
    it('breaks down requirement into tasks', async () => {
      const result = await store.breakdownRequirement(mockRequirement)

      expect(store.tasks).toHaveLength(1)
      expect(store.tasks[0].title).toBe('Test Task 1')
      expect(store.requirements).toHaveLength(1)
      expect(result.tasks).toHaveLength(1)
    })

    it('handles breakdown errors gracefully', async () => {
      const { apiService } = await import('@/services/api')
      vi.mocked(apiService.breakdownRequirement).mockRejectedValueOnce(new Error('API Error'))

      await expect(store.breakdownRequirement(mockRequirement)).rejects.toThrow('API Error')
    })
  })

  describe('Local Storage', () => {
    it('saves tasks to localStorage', () => {
      store.addTask(mockTask)
      store.saveToLocalStorage()

      expect(localStorage.setItem).toHaveBeenCalledWith(
        'kanban-data',
        expect.any(String)
      )
    })

    it('loads tasks from localStorage', () => {
      const now = new Date()
      const taskWithStringDates = {
        ...mockTask,
        id: '1',
        status: 'active',
        createdAt: now.toISOString(),
        updatedAt: now.toISOString()
      }
      const tasksJson = JSON.stringify([taskWithStringDates])
      vi.mocked(localStorage.getItem).mockReturnValue(tasksJson)

      store.loadFromLocalStorage()

      expect(localStorage.getItem).toHaveBeenCalledWith('kanban-data')
      expect(store.tasks).toHaveLength(1)
      expect(store.tasks[0].title).toBe(mockTask.title)
    })

    it('handles invalid localStorage data', () => {
      vi.mocked(localStorage.getItem).mockReturnValue('invalid json')

      // Should not throw and should handle gracefully
      store.loadFromLocalStorage()
      expect(localStorage.getItem).toHaveBeenCalledWith('kanban-data')
      expect(store.tasks).toHaveLength(0)
    })
  })
})
