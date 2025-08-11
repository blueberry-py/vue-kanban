/**
 * Backend optimization middleware
 */

import express from 'express';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import NodeCache from 'node-cache';
import { createHash } from 'crypto';

// Request cache instance
const requestCache = new NodeCache({
  stdTTL: 300, // 5 minutes default TTL
  checkperiod: 60, // Check for expired keys every 60 seconds
  maxKeys: 1000 // Maximum number of cached requests
});

// Performance metrics
interface PerformanceMetrics {
  requestCount: number;
  cacheHits: number;
  cacheMisses: number;
  averageResponseTime: number;
  totalResponseTime: number;
}

const metrics: PerformanceMetrics = {
  requestCount: 0,
  cacheHits: 0,
  cacheMisses: 0,
  averageResponseTime: 0,
  totalResponseTime: 0
};

/**
 * Response compression middleware
 */
export const compressionMiddleware = compression({
  filter: (req, res) => {
    // Don't compress if the request includes a cache-control: no-transform directive
    if (req.headers['cache-control'] && req.headers['cache-control'].includes('no-transform')) {
      return false;
    }

    // Compress all responses by default
    return compression.filter(req, res);
  },
  level: 6, // Compression level (1-9, 6 is default)
  threshold: 1024, // Only compress responses larger than 1KB
});

/**
 * Rate limiting middleware
 */
export const rateLimitMiddleware = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: {
    error: 'Too many requests',
    message: 'Rate limit exceeded. Please try again later.',
    retryAfter: '15 minutes'
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  handler: (req, res) => {
    console.warn(`Rate limit exceeded for IP: ${req.ip}`);
    res.status(429).json({
      error: 'Too many requests',
      message: 'Rate limit exceeded. Please try again later.',
      retryAfter: '15 minutes'
    });
  }
});

/**
 * Strict rate limiting for AI endpoints
 */
export const aiRateLimitMiddleware = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // Limit each IP to 10 AI requests per minute
  message: {
    error: 'AI rate limit exceeded',
    message: 'Too many AI requests. Please wait before making another request.',
    retryAfter: '1 minute'
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    console.warn(`AI rate limit exceeded for IP: ${req.ip}`);
    res.status(429).json({
      error: 'AI rate limit exceeded',
      message: 'Too many AI requests. Please wait before making another request.',
      retryAfter: '1 minute'
    });
  }
});

/**
 * Request caching middleware
 */
export const cacheMiddleware = (ttl: number = 300) => {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    // Generate cache key from URL and query parameters
    const cacheKey = generateCacheKey(req);

    // Check if response is cached
    const cachedResponse = requestCache.get(cacheKey);

    if (cachedResponse) {
      metrics.cacheHits++;
      console.log(`Cache HIT for ${req.path}`);

      // Set cache headers
      res.set({
        'X-Cache': 'HIT',
        'X-Cache-Key': cacheKey
      });

      return res.json(cachedResponse);
    }

    metrics.cacheMisses++;
    console.log(`Cache MISS for ${req.path}`);

    // Override res.json to cache the response
    const originalJson = res.json;
    res.json = function(data: any) {
      // Cache successful responses only
      if (res.statusCode >= 200 && res.statusCode < 300) {
        requestCache.set(cacheKey, data, ttl);
        console.log(`Cached response for ${req.path} (TTL: ${ttl}s)`);
      }

      // Set cache headers
      res.set({
        'X-Cache': 'MISS',
        'X-Cache-Key': cacheKey
      });

      return originalJson.call(this, data);
    };

    next();
  };
};

/**
 * Performance monitoring middleware
 */
export const performanceMiddleware = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const startTime = Date.now();

  // Override res.end to measure response time
  const originalEnd = res.end;
  res.end = function(...args: any[]) {
    const responseTime = Date.now() - startTime;

    // Update metrics
    metrics.requestCount++;
    metrics.totalResponseTime += responseTime;
    metrics.averageResponseTime = metrics.totalResponseTime / metrics.requestCount;

    // Add performance headers
    res.set({
      'X-Response-Time': `${responseTime}ms`,
      'X-Request-ID': generateRequestId()
    });

    // Log slow requests
    if (responseTime > 1000) {
      console.warn(`Slow request: ${req.method} ${req.path} took ${responseTime}ms`);
    }

    console.log(`${req.method} ${req.path} - ${res.statusCode} - ${responseTime}ms`);

    return originalEnd.apply(this, args);
  };

  next();
};

/**
 * Request timeout middleware
 */
export const timeoutMiddleware = (timeout: number = 30000) => {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    // Set request timeout
    req.setTimeout(timeout, () => {
      if (!res.headersSent) {
        res.status(408).json({
          error: 'Request Timeout',
          message: 'The request took too long to process'
        });
      }
    });

    // Set response timeout
    res.setTimeout(timeout, () => {
      if (!res.headersSent) {
        res.status(408).json({
          error: 'Response Timeout',
          message: 'The server took too long to respond'
        });
      }
    });

    next();
  };
};

/**
 * Security headers middleware
 */
export const securityHeadersMiddleware = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';"
  });

  next();
};

/**
 * Cache management endpoints
 */
export const cacheStatsMiddleware = (req: express.Request, res: express.Response) => {
  const cacheStats = {
    keys: requestCache.keys().length,
    hits: metrics.cacheHits,
    misses: metrics.cacheMisses,
    hitRate: metrics.cacheHits / (metrics.cacheHits + metrics.cacheMisses) || 0,
    performance: {
      requestCount: metrics.requestCount,
      averageResponseTime: Math.round(metrics.averageResponseTime),
      totalResponseTime: metrics.totalResponseTime
    }
  };

  res.json(cacheStats);
};

export const cacheClearMiddleware = (req: express.Request, res: express.Response) => {
  const clearedKeys = requestCache.keys().length;
  requestCache.flushAll();

  res.json({
    message: 'Cache cleared successfully',
    clearedKeys
  });
};

/**
 * Helper functions
 */
function generateCacheKey(req: express.Request): string {
  const url = req.originalUrl || req.url;
  const query = JSON.stringify(req.query);
  const body = req.method === 'POST' ? JSON.stringify(req.body) : '';

  return createHash('md5')
    .update(`${req.method}:${url}:${query}:${body}`)
    .digest('hex');
}

function generateRequestId(): string {
  return createHash('md5')
    .update(`${Date.now()}-${Math.random()}`)
    .digest('hex')
    .substring(0, 8);
}

/**
 * Get current performance metrics
 */
export const getMetrics = (): PerformanceMetrics => ({ ...metrics });

/**
 * Reset performance metrics
 */
export const resetMetrics = (): void => {
  metrics.requestCount = 0;
  metrics.cacheHits = 0;
  metrics.cacheMisses = 0;
  metrics.averageResponseTime = 0;
  metrics.totalResponseTime = 0;
};
