/**
 * Performance monitoring utilities
 */

export interface PerformanceMetric {
  operation: string;
  duration: number;
  timestamp: number;
  metadata?: Record<string, any>;
}

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private maxMetrics = 1000; // Keep last 1000 metrics

  /**
   * Track performance of an operation
   */
  trackPerformance(
    operation: string,
    duration: number,
    metadata?: Record<string, any>
  ): void {
    const metric: PerformanceMetric = {
      operation,
      duration,
      timestamp: Date.now(),
      metadata
    };

    this.metrics.push(metric);

    // Keep only the last maxMetrics entries
    if (this.metrics.length > this.maxMetrics) {
      this.metrics = this.metrics.slice(-this.maxMetrics);
    }

    // Log performance metric
    console.log(`🚀 ${operation} completed in ${duration.toFixed(2)}ms`);

    // Send to analytics service in production
    if (import.meta.env.PROD) {
      this.sendToAnalytics(metric);
    }
  }

  /**
   * Measure and track a function's execution time
   */
  async measureAsync<T>(
    operation: string,
    fn: () => Promise<T>,
    metadata?: Record<string, any>
  ): Promise<T> {
    const start = performance.now();
    try {
      const result = await fn();
      const duration = performance.now() - start;
      this.trackPerformance(operation, duration, metadata);
      return result;
    } catch (error) {
      const duration = performance.now() - start;
      this.trackPerformance(`${operation}_error`, duration, {
        ...metadata,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Measure and track a synchronous function's execution time
   */
  measure<T>(
    operation: string,
    fn: () => T,
    metadata?: Record<string, any>
  ): T {
    const start = performance.now();
    try {
      const result = fn();
      const duration = performance.now() - start;
      this.trackPerformance(operation, duration, metadata);
      return result;
    } catch (error) {
      const duration = performance.now() - start;
      this.trackPerformance(`${operation}_error`, duration, {
        ...metadata,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Get performance metrics
   */
  getMetrics(): PerformanceMetric[] {
    return [...this.metrics];
  }

  /**
   * Get average duration for an operation
   */
  getAverageDuration(operation: string): number {
    const operationMetrics = this.metrics.filter(m => m.operation === operation);
    if (operationMetrics.length === 0) return 0;

    const totalDuration = operationMetrics.reduce((sum, m) => sum + m.duration, 0);
    return totalDuration / operationMetrics.length;
  }

  /**
   * Get performance summary
   */
  getSummary(): Record<string, { count: number; avgDuration: number; totalDuration: number }> {
    const summary: Record<string, { count: number; avgDuration: number; totalDuration: number }> = {};

    this.metrics.forEach(metric => {
      if (!summary[metric.operation]) {
        summary[metric.operation] = { count: 0, avgDuration: 0, totalDuration: 0 };
      }

      summary[metric.operation].count++;
      summary[metric.operation].totalDuration += metric.duration;
    });

    // Calculate averages
    Object.keys(summary).forEach(operation => {
      summary[operation].avgDuration = summary[operation].totalDuration / summary[operation].count;
    });

    return summary;
  }

  /**
   * Clear all metrics
   */
  clear(): void {
    this.metrics = [];
  }

  /**
   * Send metrics to analytics service (placeholder)
   */
  private sendToAnalytics(metric: PerformanceMetric): void {
    // In a real application, you would send this to your analytics service
    // Example: analytics.track('performance', metric);

    // For now, we'll just store it in localStorage for debugging
    try {
      const existingMetrics = JSON.parse(localStorage.getItem('performance_metrics') || '[]');
      existingMetrics.push(metric);

      // Keep only last 100 metrics in localStorage
      const recentMetrics = existingMetrics.slice(-100);
      localStorage.setItem('performance_metrics', JSON.stringify(recentMetrics));
    } catch (error) {
      console.warn('Failed to store performance metric:', error);
    }
  }
}

// Create singleton instance
export const performanceMonitor = new PerformanceMonitor();

// Convenience function for backward compatibility
export const trackPerformance = (
  operation: string,
  duration: number,
  metadata?: Record<string, any>
): void => {
  performanceMonitor.trackPerformance(operation, duration, metadata);
};

// Performance decorator for Vue composables
export function usePerformanceTracking() {
  return {
    trackPerformance,
    measureAsync: performanceMonitor.measureAsync.bind(performanceMonitor),
    measure: performanceMonitor.measure.bind(performanceMonitor),
    getMetrics: performanceMonitor.getMetrics.bind(performanceMonitor),
    getSummary: performanceMonitor.getSummary.bind(performanceMonitor),
    getAverageDuration: performanceMonitor.getAverageDuration.bind(performanceMonitor)
  };
}
