import type {
  BreakdownResponse,
  OptimizationResponse,
  StoryOptimizationRequest,
  ApiResponse,
  AppError
} from '../types';
import { ErrorType } from '../types';
import { performanceMonitor } from '../utils/performance';
import { trackApiError } from '../utils/errorHandler';

// API配置
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';
const API_TIMEOUT = 30000; // 30秒超时

// 错误处理类
class APIError extends Error {
  public type: ErrorType;
  public details?: any;
  public status?: number;

  constructor(message: string, type: ErrorType = ErrorType.API, details?: any, status?: number) {
    super(message);
    this.name = 'APIError';
    this.type = type;
    this.details = details;
    this.status = status;
  }
}

// HTTP客户端类
class HTTPClient {
  private baseURL: string;
  private timeout: number;
  private defaultHeaders: Record<string, string>;

  constructor(baseURL: string, timeout: number = API_TIMEOUT) {
    this.baseURL = baseURL;
    this.timeout = timeout;
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
  }

  private async request<T = any>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeout);

    return performanceMonitor.measureAsync(
      `api_request_${endpoint.replace(/\//g, '_')}`,
      async () => {
        try {
          const response = await fetch(url, {
            ...options,
            headers: {
              ...this.defaultHeaders,
              ...options.headers,
            },
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new APIError(
              errorData.error || `HTTP ${response.status}: ${response.statusText}`,
              this.getErrorType(response.status),
              errorData,
              response.status
            );
          }

          const data = await response.json();
          return data;
        } catch (error) {
          clearTimeout(timeoutId);

          if (error instanceof APIError) {
             // Track API errors
             trackApiError(error, endpoint, options.method || 'GET');
             throw error;
           }

           if (error instanceof Error) {
             if (error.name === 'AbortError') {
               const timeoutError = new APIError(
                 'Request timeout - the server took too long to respond',
                 ErrorType.NETWORK
               );
               trackApiError(timeoutError, endpoint, options.method || 'GET');
               throw timeoutError;
             }

             if (error.message.includes('Failed to fetch')) {
               const networkError = new APIError(
                 'Network error - please check your internet connection',
                 ErrorType.NETWORK
               );
               trackApiError(networkError, endpoint, options.method || 'GET');
               throw networkError;
             }
           }

           const unknownError = new APIError(
             'An unexpected error occurred',
             ErrorType.UNKNOWN,
             error
           );
           trackApiError(unknownError, endpoint, options.method || 'GET');
           throw unknownError;
        }
      },
      { endpoint, method: options.method || 'GET' }
    );
  }

  private getErrorType(status: number): ErrorType {
    if (status >= 400 && status < 500) {
      return ErrorType.VALIDATION;
    }
    if (status >= 500) {
      return ErrorType.API;
    }
    return ErrorType.UNKNOWN;
  }

  async get<T = any>(endpoint: string, headers?: Record<string, string>): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'GET',
      headers,
    });
  }

  async post<T = any>(
    endpoint: string,
    data?: any,
    headers?: Record<string, string>
  ): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      headers,
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async put<T = any>(
    endpoint: string,
    data?: any,
    headers?: Record<string, string>
  ): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      headers,
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  async delete<T = any>(endpoint: string, headers?: Record<string, string>): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'DELETE',
      headers,
    });
  }
}

// API服务类
class APIService {
  private client: HTTPClient;
  private retryAttempts: number = 3;
  private retryDelay: number = 1000; // 1秒

  constructor() {
    this.client = new HTTPClient(API_BASE_URL);
  }

  // 重试机制
  private async withRetry<T>(
    operation: () => Promise<T>,
    attempts: number = this.retryAttempts
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (attempts > 1 && this.shouldRetry(error)) {
        await this.delay(this.retryDelay);
        return this.withRetry(operation, attempts - 1);
      }
      throw error;
    }
  }

  private shouldRetry(error: any): boolean {
    if (error instanceof APIError) {
      // 只对网络错误和服务器错误重试
      return error.type === ErrorType.NETWORK ||
             (error.status !== undefined && error.status >= 500);
    }
    return false;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // 健康检查
  async healthCheck(): Promise<{ status: string; timestamp: Date }> {
    try {
      const response = await this.client.get('/health');
      return {
        status: 'healthy',
        timestamp: new Date(),
        ...response
      };
    } catch (error) {
      throw new APIError(
        'Health check failed - API server is not responding',
        ErrorType.NETWORK
      );
    }
  }

  // AI需求分解
  async breakdownRequirement(
    requirement: string,
    context?: string
  ): Promise<BreakdownResponse> {
    if (!requirement || requirement.trim().length === 0) {
      throw new APIError(
        'Requirement text is required',
        ErrorType.VALIDATION
      );
    }

    if (requirement.length > 5000) {
      throw new APIError(
        'Requirement text is too long (maximum 5000 characters)',
        ErrorType.VALIDATION
      );
    }

    return performanceMonitor.measureAsync(
      'requirement_breakdown',
      () => this.withRetry(async () => {
        const startTime = Date.now();

        const response = await this.client.post<BreakdownResponse>('/api/breakdown', {
          requirement: requirement.trim(),
          context: context?.trim(),
          timestamp: new Date().toISOString(),
        });

        const processingTime = Date.now() - startTime;

        // 验证响应格式
        if (!response.success || !response.data || !Array.isArray(response.data.tasks)) {
          throw new APIError(
            'Invalid response format from breakdown API',
            ErrorType.API,
            response
          );
        }

        // 添加处理时间到响应中
        response.data.processingTime = processingTime;

        return response;
      }),
      { requirementLength: requirement.length, hasContext: !!context }
    );
  }

  // AI故事优化
  async optimizeStory(
    request: StoryOptimizationRequest
  ): Promise<OptimizationResponse> {
    if (!request.story || request.story.trim().length === 0) {
      throw new APIError(
        'Story text is required',
        ErrorType.VALIDATION
      );
    }

    if (request.story.length > 3000) {
      throw new APIError(
        'Story text is too long (maximum 3000 characters)',
        ErrorType.VALIDATION
      );
    }

    return performanceMonitor.measureAsync(
      'story_optimization',
      () => this.withRetry(async () => {
        const startTime = Date.now();

        const response = await this.client.post<OptimizationResponse>('/api/optimize', {
          ...request,
          story: request.story.trim(),
          context: request.context?.trim(),
          timestamp: new Date().toISOString(),
        });

        const processingTime = Date.now() - startTime;

        // 验证响应格式
        if (!response.success || !response.data) {
          throw new APIError(
            'Invalid response format from optimization API',
            ErrorType.API,
            response
          );
        }

        // 添加处理时间到响应中
        response.data.processingTime = processingTime;
        response.data.timestamp = new Date();

        return response;
      }),
      { storyLength: request.story.length, hasContext: !!request.context }
    );
  }

  // 获取API状态
  async getAPIStatus(): Promise<{
    status: 'online' | 'offline' | 'degraded';
    version?: string;
    uptime?: number;
    features?: string[];
  }> {
    try {
      const response = await this.client.get('/api/status');
      return {
        status: 'online',
        ...response
      };
    } catch (error) {
      return {
        status: 'offline'
      };
    }
  }

  // 获取API使用统计
  async getUsageStats(): Promise<{
    requestsToday: number;
    requestsThisMonth: number;
    averageResponseTime: number;
    errorRate: number;
  }> {
    try {
      return await this.client.get('/api/usage-stats');
    } catch (error) {
      // 如果统计API不可用，返回默认值
      return {
        requestsToday: 0,
        requestsThisMonth: 0,
        averageResponseTime: 0,
        errorRate: 0,
      };
    }
  }

  // 发送反馈
  async sendFeedback(feedback: {
    type: 'bug' | 'feature' | 'improvement' | 'other';
    title: string;
    description: string;
    email?: string;
    priority?: 'low' | 'medium' | 'high';
  }): Promise<ApiResponse> {
    if (!feedback.title || !feedback.description) {
      throw new APIError(
        'Feedback title and description are required',
        ErrorType.VALIDATION
      );
    }

    return this.client.post('/api/feedback', {
      ...feedback,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href,
    });
  }

  // 错误报告
  async reportError(error: AppError): Promise<void> {
    try {
      await this.client.post('/api/error-report', {
        ...error,
        userAgent: navigator.userAgent,
        url: window.location.href,
        timestamp: error.timestamp.toISOString(),
      });
    } catch (reportError) {
      // 静默失败，不要因为错误报告失败而影响用户体验
      console.warn('Failed to report error:', reportError);
    }
  }
}

// 创建API服务实例
export const apiService = new APIService();

// 导出错误类型
export { APIError };
export type { ErrorType };

// 导出类型
export type { AppError };

// 便捷方法
export const api = {
  // 健康检查
  health: () => apiService.healthCheck(),

  // AI功能
  breakdown: (requirement: string, context?: string) =>
    apiService.breakdownRequirement(requirement, context),

  optimize: (request: StoryOptimizationRequest) =>
    apiService.optimizeStory(request),

  // 状态和统计
  status: () => apiService.getAPIStatus(),
  stats: () => apiService.getUsageStats(),

  // 反馈和错误报告
  feedback: (feedback: Parameters<typeof apiService.sendFeedback>[0]) =>
    apiService.sendFeedback(feedback),

  reportError: (error: AppError) =>
    apiService.reportError(error),
};

// 默认导出
export default apiService;
