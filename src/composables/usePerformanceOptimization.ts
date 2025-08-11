/**
 * Performance optimization composables
 */

import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { performanceMonitor } from '../utils/performance'

/**
 * Lazy loading composable for components
 */
export function useLazyLoading() {
  const isVisible = ref(false)
  const target = ref<HTMLElement | null>(null)
  let observer: IntersectionObserver | null = null

  const startObserving = () => {
    if (!target.value || observer) return

    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            isVisible.value = true
            observer?.disconnect()
          }
        })
      },
      {
        rootMargin: '50px', // Load 50px before element comes into view
        threshold: 0.1
      }
    )

    observer.observe(target.value)
  }

  onMounted(() => {
    nextTick(() => {
      startObserving()
    })
  })

  onUnmounted(() => {
    observer?.disconnect()
  })

  return {
    isVisible,
    target
  }
}

/**
 * Virtual scrolling composable for large lists
 */
export function useVirtualScrolling<T>(
  items: T[],
  itemHeight: number,
  containerHeight: number
) {
  const scrollTop = ref(0)
  const containerRef = ref<HTMLElement | null>(null)

  const visibleRange = computed(() => {
    const start = Math.floor(scrollTop.value / itemHeight)
    const visibleCount = Math.ceil(containerHeight / itemHeight)
    const end = Math.min(start + visibleCount + 2, items.length) // +2 for buffer

    return {
      start: Math.max(0, start - 1), // -1 for buffer
      end
    }
  })

  const visibleItems = computed(() => {
    const { start, end } = visibleRange.value
    return items.slice(start, end).map((item, index) => ({
      item,
      index: start + index,
      top: (start + index) * itemHeight
    }))
  })

  const totalHeight = computed(() => items.length * itemHeight)

  const onScroll = (event: Event) => {
    const target = event.target as HTMLElement
    scrollTop.value = target.scrollTop
  }

  return {
    containerRef,
    visibleItems,
    totalHeight,
    onScroll,
    visibleRange
  }
}

/**
 * Image lazy loading composable
 */
export function useImageLazyLoading() {
  const imageRef = ref<HTMLImageElement | null>(null)
  const isLoaded = ref(false)
  const isError = ref(false)
  const isLoading = ref(false)

  const loadImage = (src: string) => {
    if (!imageRef.value) return

    isLoading.value = true
    isError.value = false

    const img = new Image()

    img.onload = () => {
      if (imageRef.value) {
        imageRef.value.src = src
        isLoaded.value = true
        isLoading.value = false
      }
    }

    img.onerror = () => {
      isError.value = true
      isLoading.value = false
    }

    img.src = src
  }

  return {
    imageRef,
    isLoaded,
    isError,
    isLoading,
    loadImage
  }
}

/**
 * Debounced input composable
 */
export function useDebouncedInput(initialValue = '', delay = 300) {
  const inputValue = ref(initialValue)
  const debouncedValue = ref(initialValue)
  let timeoutId: number | null = null

  const updateDebouncedValue = (value: string) => {
    inputValue.value = value

    if (timeoutId) {
      clearTimeout(timeoutId)
    }

    timeoutId = window.setTimeout(() => {
      debouncedValue.value = value
    }, delay)
  }

  onUnmounted(() => {
    if (timeoutId) {
      clearTimeout(timeoutId)
    }
  })

  return {
    inputValue,
    debouncedValue,
    updateDebouncedValue
  }
}

/**
 * Performance tracking for component lifecycle
 */
export function useComponentPerformance(componentName: string) {
  const mountStart = performance.now()

  onMounted(() => {
    const mountTime = performance.now() - mountStart
    performanceMonitor.trackPerformance(
      `component_mount_${componentName}`,
      mountTime,
      { componentName }
    )
  })

  const trackRender = (renderType = 'update') => {
    const renderStart = performance.now()

    nextTick(() => {
      const renderTime = performance.now() - renderStart
      performanceMonitor.trackPerformance(
        `component_render_${componentName}`,
        renderTime,
        { componentName, renderType }
      )
    })
  }

  const trackAsyncOperation = async <T>(
    operationName: string,
    operation: () => Promise<T>
  ): Promise<T> => {
    return performanceMonitor.measureAsync(
      `${componentName}_${operationName}`,
      operation,
      { componentName }
    )
  }

  return {
    trackRender,
    trackAsyncOperation
  }
}

/**
 * Memory usage monitoring
 */
export function useMemoryMonitoring() {
  const getMemoryUsage = () => {
    if ('memory' in performance) {
      const memory = (performance as any).memory
      return {
        usedJSHeapSize: memory.usedJSHeapSize,
        totalJSHeapSize: memory.totalJSHeapSize,
        jsHeapSizeLimit: memory.jsHeapSizeLimit,
        usagePercentage: (memory.usedJSHeapSize / memory.jsHeapSizeLimit) * 100
      }
    }
    return null
  }

  const trackMemoryUsage = (context?: string) => {
    const memoryInfo = getMemoryUsage()
    if (memoryInfo) {
      performanceMonitor.trackPerformance(
        'memory_usage',
        memoryInfo.usagePercentage,
        {
          ...memoryInfo,
          context
        }
      )
    }
  }

  return {
    getMemoryUsage,
    trackMemoryUsage
  }
}

/**
 * Bundle size optimization helpers
 */
export function useBundleOptimization() {
  // Dynamic import helper
  const importComponent = async (importFn: () => Promise<any>) => {
    const start = performance.now()
    try {
      const component = await importFn()
      const loadTime = performance.now() - start
      performanceMonitor.trackPerformance('dynamic_import', loadTime)
      return component
    } catch (error) {
      const loadTime = performance.now() - start
      performanceMonitor.trackPerformance('dynamic_import_error', loadTime, {
        error: error instanceof Error ? error.message : 'Unknown error'
      })
      throw error
    }
  }

  // Preload critical resources
  const preloadResource = (href: string, as: string) => {
    const link = document.createElement('link')
    link.rel = 'preload'
    link.href = href
    link.as = as
    document.head.appendChild(link)
  }

  // Prefetch non-critical resources
  const prefetchResource = (href: string) => {
    const link = document.createElement('link')
    link.rel = 'prefetch'
    link.href = href
    document.head.appendChild(link)
  }

  return {
    importComponent,
    preloadResource,
    prefetchResource
  }
}
