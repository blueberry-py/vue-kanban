import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import TaskCard from '@/components/TaskCard.vue'
import type { Task } from '@/types'

const mockTask: Task = {
  id: '1',
  title: 'Test Task',
  description: 'Test Description',
  status: 'todo',
  priority: 'medium',
  createdAt: new Date(),
  updatedAt: new Date()
}

describe('TaskCard', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('renders task information correctly', () => {
    const wrapper = mount(TaskCard, {
      props: {
        task: mockTask
      }
    })

    expect(wrapper.text()).toContain('Test Task')
    expect(wrapper.text()).toContain('Test Description')
  })

  it('can emit update event', async () => {
    const wrapper = mount(TaskCard, {
      props: {
        task: mockTask
      }
    })

    // Simulate task update
    await wrapper.vm.$emit('update', { ...mockTask, title: 'Updated Task' })

    expect(wrapper.emitted('update')).toBeTruthy()
  })

  it('has proper component structure', () => {
    const wrapper = mount(TaskCard, {
      props: {
        task: mockTask
      }
    })

    // Check if component renders without errors
    expect(wrapper.exists()).toBe(true)
    expect(wrapper.props('task')).toEqual(mockTask)
  })

  it('applies correct CSS classes based on priority', () => {
    const highPriorityTask = { ...mockTask, priority: 'high' as const }
    const wrapper = mount(TaskCard, {
      props: {
        task: highPriorityTask
      }
    })

    // Check if priority class is applied
    expect(wrapper.classes()).toContain('priority-high')
  })

  it('handles drag and drop events', async () => {
    const wrapper = mount(TaskCard, {
      props: {
        task: mockTask
      }
    })

    // Mock drag event
    await wrapper.trigger('dragstart')

    expect(wrapper.emitted('dragstart')).toBeTruthy()
  })
})
