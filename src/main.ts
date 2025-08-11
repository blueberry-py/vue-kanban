import { createApp } from 'vue'
import { createPinia } from 'pinia'
import './style.css'
import App from './App.vue'
import { initErrorTracking, vueErrorHandler } from './utils/errorHandler'
import { performanceMonitor } from './utils/performance'

// Initialize error tracking
initErrorTracking()

const app = createApp(App)
const pinia = createPinia()

// Configure global error handler
app.config.errorHandler = vueErrorHandler

// Configure global warning handler
app.config.warnHandler = (msg, vm, trace) => {
  console.warn('Vue warning:', msg, trace)
  // Track warnings as low severity errors
  if (import.meta.env.DEV) {
    performanceMonitor.trackPerformance('vue_warning', 0, {
      message: msg,
      trace,
      component: vm?.$options?.name || 'Unknown'
    })
  }
}

// Track app initialization performance
const initStart = performance.now()

app.use(pinia)

// Mount app and track performance
performanceMonitor.measureAsync('app_initialization', async () => {
  app.mount('#app')

  // Log successful initialization
  const initTime = performance.now() - initStart
  console.log(`🚀 App initialized successfully in ${initTime.toFixed(2)}ms`)

  // Track initial page load performance
  if (typeof window !== 'undefined') {
    window.addEventListener('load', () => {
      const loadTime = performance.now()
      performanceMonitor.trackPerformance('page_load', loadTime, {
        url: window.location.href,
        userAgent: navigator.userAgent
      })
    })
  }
})
