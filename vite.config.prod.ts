import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { resolve } from 'path';

// Production-specific Vite configuration
export default defineConfig({
  plugins: [vue()],

  // Build configuration for production
  build: {
    // Output directory
    outDir: 'dist',

    // Generate source maps for debugging
    sourcemap: false,

    // Minification
    minify: 'terser',

    // Terser options for better compression
    terserOptions: {
      compress: {
        drop_console: true, // Remove console.log in production
        drop_debugger: true, // Remove debugger statements
        pure_funcs: ['console.log', 'console.info', 'console.debug']
      },
      mangle: {
        safari10: true
      }
    },

    // Chunk splitting strategy
    rollupOptions: {
      output: {
        // Manual chunk splitting for better caching
        manualChunks: {
          // Vendor chunks
          'vue-vendor': ['vue', 'pinia'],
          'ui-vendor': ['@vueuse/core', '@vueuse/motion'],

          // App chunks
          'stores': [
            './src/stores/kanban.ts',
            './src/stores/ui.ts'
          ],
          'utils': [
            './src/utils/performance.ts',
            './src/utils/errorHandler.ts'
          ]
        },

        // File naming strategy
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name?.split('.') || [];
          const ext = info[info.length - 1];

          if (/\.(css)$/.test(assetInfo.name || '')) {
            return 'assets/css/[name]-[hash].[ext]';
          }

          if (/\.(png|jpe?g|gif|svg|webp|ico)$/.test(assetInfo.name || '')) {
            return 'assets/images/[name]-[hash].[ext]';
          }

          if (/\.(woff2?|eot|ttf|otf)$/.test(assetInfo.name || '')) {
            return 'assets/fonts/[name]-[hash].[ext]';
          }

          return 'assets/[name]-[hash].[ext]';
        }
      }
    },

    // Asset handling
    assetsInlineLimit: 4096, // 4KB - inline smaller assets

    // CSS code splitting
    cssCodeSplit: true,

    // Report compressed file sizes
    reportCompressedSize: true,

    // Chunk size warning limit
    chunkSizeWarningLimit: 1000 // 1MB
  },

  // Path resolution
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '@components': resolve(__dirname, 'src/components'),
      '@stores': resolve(__dirname, 'src/stores'),
      '@utils': resolve(__dirname, 'src/utils'),
      '@services': resolve(__dirname, 'src/services')
    }
  },

  // CSS configuration
  css: {
    // CSS modules configuration
    modules: {
      localsConvention: 'camelCase'
    },

    // PostCSS configuration
    postcss: {
      plugins: [
        // Autoprefixer is already included in Tailwind
      ]
    }
  },

  // Server configuration for preview
  preview: {
    port: 4173,
    host: true,
    strictPort: true
  },

  // Environment variables
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString())
  },

  // Experimental features
  experimental: {
    renderBuiltUrl(filename, { hostType }) {
      if (hostType === 'js') {
        return { js: `window.__assetsPath(${JSON.stringify(filename)})` };
      } else {
        return { relative: true };
      }
    }
  }
});
