import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

if (!process.env.OPENAI_API_KEY) {
  throw new Error('OPENAI_API_KEY is required in environment variables');
}

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const MODEL_NAME = process.env.OPENAI_MODEL || 'gpt-4';

export interface BreakdownRequest {
  requirement: string;
  context?: string;
}

export interface BreakdownResponse {
  tasks: Array<{
    id: string;
    title: string;
    description: string;
    priority: 'low' | 'medium' | 'high';
    estimatedHours: number;
    dependencies: string[];
    tags: string[];
  }>;
  summary: string;
}

export interface OptimizeRequest {
  story: string;
  context?: string;
  currentTasks?: Array<{
    title: string;
    description: string;
    status: string;
  }>;
}

export interface OptimizeResponse {
  optimizedStory: string;
  suggestions: string[];
  improvements: Array<{
    type: 'clarity' | 'scope' | 'priority' | 'technical';
    description: string;
    impact: 'low' | 'medium' | 'high';
  }>;
}

export class OpenAIService {
  /**
   * Break down a requirement into actionable tasks
   */
  async breakdownRequirement(request: BreakdownRequest): Promise<BreakdownResponse> {
    try {
      const prompt = `
You are an expert project manager and software architect. Break down the following requirement into specific, actionable tasks.

Requirement: ${request.requirement}
${request.context ? `Context: ${request.context}` : ''}

Please provide:
1. A list of specific tasks with clear titles and descriptions
2. Priority levels (low, medium, high)
3. Estimated hours for each task
4. Any dependencies between tasks
5. Relevant tags for categorization
6. A brief summary of the breakdown

Respond in JSON format with the following structure:
{
  "tasks": [
    {
      "id": "unique-task-id",
      "title": "Task Title",
      "description": "Detailed description",
      "priority": "high|medium|low",
      "estimatedHours": 8,
      "dependencies": ["other-task-id"],
      "tags": ["frontend", "api"]
    }
  ],
  "summary": "Brief summary of the breakdown"
}
`;

      const completion = await openai.chat.completions.create({
        model: MODEL_NAME,
        messages: [
          {
            role: 'system',
            content: 'You are an expert project manager. Always respond with valid JSON only.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 2000
      });

      const response = completion.choices[0]?.message?.content;
      if (!response) {
        throw new Error('No response from OpenAI');
      }

      // Clean the response by removing markdown code blocks if present
      const cleanedResponse = response
        .replace(/```json\s*/g, '')
        .replace(/```\s*/g, '')
        .trim();

      return JSON.parse(cleanedResponse) as BreakdownResponse;
    } catch (error) {
      console.error('Error in breakdownRequirement:', error);
      throw new Error(`Failed to breakdown requirement: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Optimize a user story for better clarity and actionability
   */
  async optimizeStory(request: OptimizeRequest): Promise<OptimizeResponse> {
    try {
      const currentTasksContext = request.currentTasks
        ? `\nCurrent related tasks:\n${request.currentTasks.map(task => `- ${task.title}: ${task.description} (${task.status})`).join('\n')}`
        : '';

      const prompt = `
You are an expert product manager and user story specialist. Optimize the following user story for better clarity, actionability, and value delivery.

Original Story: ${request.story}
${request.context ? `Context: ${request.context}` : ''}${currentTasksContext}

Please provide:
1. An optimized version of the story with better clarity and structure
2. Specific suggestions for improvement
3. Areas of improvement with impact assessment

Respond in JSON format with the following structure:
{
  "optimizedStory": "Improved version of the story",
  "suggestions": [
    "Specific suggestion 1",
    "Specific suggestion 2"
  ],
  "improvements": [
    {
      "type": "clarity|scope|priority|technical",
      "description": "What was improved",
      "impact": "high|medium|low"
    }
  ]
}
`;

      const completion = await openai.chat.completions.create({
        model: MODEL_NAME,
        messages: [
          {
            role: 'system',
            content: 'You are an expert product manager. Always respond with valid JSON only.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 1500
      });

      const response = completion.choices[0]?.message?.content;
      if (!response) {
        throw new Error('No response from OpenAI');
      }

      // Clean the response by removing markdown code blocks if present
      const cleanedResponse = response
        .replace(/```json\s*/g, '')
        .replace(/```\s*/g, '')
        .trim();

      return JSON.parse(cleanedResponse) as OptimizeResponse;
    } catch (error) {
      console.error('Error in optimizeStory:', error);
      throw new Error(`Failed to optimize story: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Test the OpenAI connection
   */
  async testConnection(): Promise<boolean> {
    try {
      const completion = await openai.chat.completions.create({
        model: MODEL_NAME,
        messages: [{ role: 'user', content: 'Hello, please respond with "OK"' }],
        max_tokens: 10
      });

      return completion.choices[0]?.message?.content?.includes('OK') || false;
    } catch (error) {
      console.error('OpenAI connection test failed:', error);
      return false;
    }
  }
}

export const openaiService = new OpenAIService();
