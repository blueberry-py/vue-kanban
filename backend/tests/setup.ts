import { vi } from 'vitest'
import dotenv from 'dotenv'

// Load test environment variables
dotenv.config({ path: '.env.test' })

// Mock OpenAI if no API key is provided in test environment
if (!process.env.OPENAI_API_KEY) {
  vi.mock('openai', () => {
    return {
      default: vi.fn().mockImplementation(() => ({
        chat: {
          completions: {
            create: vi.fn().mockResolvedValue({
              choices: [{
                message: {
                  content: JSON.stringify({
                    tasks: [
                      {
                        id: 'test-1',
                        title: 'Test Task',
                        description: 'Test Description',
                        status: 'todo',
                        priority: 'medium',
                        createdAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString()
                      }
                    ]
                  })
                }
              }]
            })
          }
        }
      }))
    }
  })
}

// Global test setup
beforeEach(() => {
  // Reset all mocks before each test
  vi.clearAllMocks()
})
