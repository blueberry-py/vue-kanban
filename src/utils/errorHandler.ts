/**
 * Global error handling and tracking utilities
 */

export interface ErrorReport {
  id: string;
  message: string;
  stack?: string;
  timestamp: number;
  url: string;
  userAgent: string;
  userId?: string;
  context?: Record<string, any>;
  severity: 'low' | 'medium' | 'high' | 'critical';
  type: 'javascript' | 'vue' | 'api' | 'network' | 'unknown';
}

class ErrorTracker {
  private errors: ErrorReport[] = [];
  private maxErrors = 500; // Keep last 500 errors
  private isInitialized = false;

  /**
   * Initialize error tracking
   */
  init(): void {
    if (this.isInitialized) return;

    // Global JavaScript error handler
    window.addEventListener('error', (event) => {
      this.trackError({
        message: event.message,
        stack: event.error?.stack,
        severity: 'high',
        type: 'javascript',
        context: {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno
        }
      });
    });

    // Unhandled promise rejection handler
    window.addEventListener('unhandledrejection', (event) => {
      this.trackError({
        message: `Unhandled Promise Rejection: ${event.reason}`,
        stack: event.reason?.stack,
        severity: 'critical',
        type: 'javascript',
        context: {
          reason: event.reason
        }
      });
    });

    // Network error tracking
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      try {
        const response = await originalFetch(...args);
        if (!response.ok) {
          this.trackError({
            message: `Network error: ${response.status} ${response.statusText}`,
            severity: response.status >= 500 ? 'high' : 'medium',
            type: 'network',
            context: {
              url: args[0],
              status: response.status,
              statusText: response.statusText
            }
          });
        }
        return response;
      } catch (error) {
        this.trackError({
          message: `Network request failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
          stack: error instanceof Error ? error.stack : undefined,
          severity: 'high',
          type: 'network',
          context: {
            url: args[0],
            error: error instanceof Error ? error.message : 'Unknown error'
          }
        });
        throw error;
      }
    };

    this.isInitialized = true;
    console.log('🛡️ Error tracking initialized');
  }

  /**
   * Track an error
   */
  trackError(errorInfo: Partial<ErrorReport>): void {
    const error: ErrorReport = {
      id: this.generateErrorId(),
      message: errorInfo.message || 'Unknown error',
      stack: errorInfo.stack,
      timestamp: Date.now(),
      url: window.location.href,
      userAgent: navigator.userAgent,
      userId: this.getCurrentUserId(),
      context: errorInfo.context,
      severity: errorInfo.severity || 'medium',
      type: errorInfo.type || 'unknown'
    };

    this.errors.push(error);

    // Keep only the last maxErrors entries
    if (this.errors.length > this.maxErrors) {
      this.errors = this.errors.slice(-this.maxErrors);
    }

    // Log error based on severity
    this.logError(error);

    // Send to error tracking service in production
    if (import.meta.env.PROD) {
      this.sendToErrorService(error);
    }

    // Store in localStorage for debugging
    this.storeErrorLocally(error);
  }

  /**
   * Track Vue-specific errors
   */
  trackVueError(err: Error, vm: any, info: string): void {
    this.trackError({
      message: `Vue error: ${err.message}`,
      stack: err.stack,
      severity: 'high',
      type: 'vue',
      context: {
        componentName: vm?.$options?.name || 'Unknown',
        errorInfo: info,
        props: vm?.$props,
        route: vm?.$route?.path
      }
    });
  }

  /**
   * Track API errors
   */
  trackApiError(error: Error, endpoint: string, method: string): void {
    this.trackError({
      message: `API error: ${error.message}`,
      stack: error.stack,
      severity: 'high',
      type: 'api',
      context: {
        endpoint,
        method,
        timestamp: new Date().toISOString()
      }
    });
  }

  /**
   * Get all tracked errors
   */
  getErrors(): ErrorReport[] {
    return [...this.errors];
  }

  /**
   * Get errors by severity
   */
  getErrorsBySeverity(severity: ErrorReport['severity']): ErrorReport[] {
    return this.errors.filter(error => error.severity === severity);
  }

  /**
   * Get errors by type
   */
  getErrorsByType(type: ErrorReport['type']): ErrorReport[] {
    return this.errors.filter(error => error.type === type);
  }

  /**
   * Get error statistics
   */
  getErrorStats(): Record<string, number> {
    const stats = {
      total: this.errors.length,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      javascript: 0,
      vue: 0,
      api: 0,
      network: 0,
      unknown: 0
    };

    this.errors.forEach(error => {
      stats[error.severity]++;
      stats[error.type]++;
    });

    return stats;
  }

  /**
   * Clear all errors
   */
  clearErrors(): void {
    this.errors = [];
    localStorage.removeItem('error_reports');
  }

  /**
   * Generate unique error ID
   */
  private generateErrorId(): string {
    return `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get current user ID (placeholder)
   */
  private getCurrentUserId(): string | undefined {
    // In a real application, you would get this from your auth system
    return localStorage.getItem('userId') || undefined;
  }

  /**
   * Log error to console
   */
  private logError(error: ErrorReport): void {
    const emoji = {
      critical: '🚨',
      high: '❌',
      medium: '⚠️',
      low: '💡'
    }[error.severity];

    console.group(`${emoji} ${error.severity.toUpperCase()} ERROR`);
    console.error('Message:', error.message);
    console.error('Type:', error.type);
    console.error('Timestamp:', new Date(error.timestamp).toISOString());
    if (error.stack) {
      console.error('Stack:', error.stack);
    }
    if (error.context) {
      console.error('Context:', error.context);
    }
    console.groupEnd();
  }

  /**
   * Send error to external service (placeholder)
   */
  private sendToErrorService(error: ErrorReport): void {
    // In a real application, you would send this to your error tracking service
    // Example: Sentry, LogRocket, Bugsnag, etc.

    // Placeholder functionality - API endpoint not implemented
    // TODO: Connect to actual error tracking service (e.g., Sentry)
    console.warn('Error tracking service not configured. Error would be sent to external service:', {
      id: error.id,
      message: error.message,
      severity: error.severity,
      type: error.type
    });

    // Commented out until backend /api/errors endpoint is implemented
    /*
    fetch('/api/errors', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(error)
    }).catch(() => {
      // Silently fail if error reporting fails
      console.warn('Failed to send error report to service');
    });
    */
  }

  /**
   * Store error in localStorage for debugging
   */
  private storeErrorLocally(error: ErrorReport): void {
    try {
      const existingErrors = JSON.parse(localStorage.getItem('error_reports') || '[]');
      existingErrors.push(error);

      // Keep only last 50 errors in localStorage
      const recentErrors = existingErrors.slice(-50);
      localStorage.setItem('error_reports', JSON.stringify(recentErrors));
    } catch (e) {
      console.warn('Failed to store error report locally:', e);
    }
  }
}

// Create singleton instance
export const errorTracker = new ErrorTracker();

// Vue error handler function
export const vueErrorHandler = (err: unknown, instance: any, info: string): void => {
  const error = err instanceof Error ? err : new Error(String(err));
  errorTracker.trackVueError(error, instance, info);
};

// Convenience functions
export const trackError = (errorInfo: Partial<ErrorReport>): void => {
  errorTracker.trackError(errorInfo);
};

export const trackApiError = (error: Error, endpoint: string, method: string): void => {
  errorTracker.trackApiError(error, endpoint, method);
};

// Initialize error tracking
export const initErrorTracking = (): void => {
  errorTracker.init();
};

// Error tracking composable for Vue
export function useErrorTracking() {
  return {
    trackError,
    trackApiError,
    getErrors: errorTracker.getErrors.bind(errorTracker),
    getErrorStats: errorTracker.getErrorStats.bind(errorTracker),
    clearErrors: errorTracker.clearErrors.bind(errorTracker)
  };
}
