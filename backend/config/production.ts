/**
 * Production environment configuration
 */

export interface ProductionConfig {
  server: {
    port: number;
    host: string;
    timeout: number;
    keepAliveTimeout: number;
    headersTimeout: number;
  };
  cors: {
    origin: string | string[];
    credentials: boolean;
    optionsSuccessStatus: number;
  };
  rateLimit: {
    windowMs: number;
    max: number;
    standardHeaders: boolean;
    legacyHeaders: boolean;
  };
  aiRateLimit: {
    windowMs: number;
    max: number;
  };
  cache: {
    defaultTTL: number;
    checkPeriod: number;
    maxKeys: number;
  };
  compression: {
    level: number;
    threshold: number;
  };
  security: {
    trustProxy: boolean;
    helmet: {
      contentSecurityPolicy: {
        directives: {
          defaultSrc: string[];
          scriptSrc: string[];
          styleSrc: string[];
          imgSrc: string[];
          connectSrc: string[];
          fontSrc: string[];
          objectSrc: string[];
          mediaSrc: string[];
          frameSrc: string[];
        };
      };
    };
  };
  logging: {
    level: string;
    format: string;
    enableRequestLogging: boolean;
    enableErrorLogging: boolean;
  };
  monitoring: {
    enableMetrics: boolean;
    metricsInterval: number;
    enableHealthCheck: boolean;
  };
}

const productionConfig: ProductionConfig = {
  server: {
    port: parseInt(process.env.PORT || '3001', 10),
    host: process.env.HOST || '0.0.0.0',
    timeout: 30000, // 30 seconds
    keepAliveTimeout: 65000, // 65 seconds
    headersTimeout: 66000, // 66 seconds
  },

  cors: {
    origin: process.env.CORS_ORIGIN?.split(',') || ['https://yourdomain.com'],
    credentials: true,
    optionsSuccessStatus: 200,
  },

  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    standardHeaders: true,
    legacyHeaders: false,
  },

  aiRateLimit: {
    windowMs: 60 * 1000, // 1 minute
    max: 5, // Stricter limit for AI endpoints in production
  },

  cache: {
    defaultTTL: 600, // 10 minutes
    checkPeriod: 120, // Check for expired keys every 2 minutes
    maxKeys: 10000, // Maximum number of cached requests
  },

  compression: {
    level: 6, // Compression level (1-9)
    threshold: 1024, // Only compress responses larger than 1KB
  },

  security: {
    trustProxy: true, // Trust proxy headers in production
    helmet: {
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", 'https://api.openai.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com'],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
    },
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: 'combined', // Apache combined log format
    enableRequestLogging: true,
    enableErrorLogging: true,
  },

  monitoring: {
    enableMetrics: true,
    metricsInterval: 60000, // Collect metrics every minute
    enableHealthCheck: true,
  },
};

export default productionConfig;

/**
 * Validate production configuration
 */
export function validateProductionConfig(): void {
  const requiredEnvVars = [
    'NODE_ENV',
    'PORT',
    'CORS_ORIGIN',
    'OPENAI_API_KEY'
  ];

  const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

  if (missingVars.length > 0) {
    throw new Error(
      `Missing required environment variables for production: ${missingVars.join(', ')}`
    );
  }

  // Validate port
  const port = parseInt(process.env.PORT || '3001', 10);
  if (isNaN(port) || port < 1 || port > 65535) {
    throw new Error('Invalid PORT environment variable');
  }

  // Validate CORS origins
  const corsOrigins = process.env.CORS_ORIGIN?.split(',') || [];
  if (corsOrigins.length === 0) {
    throw new Error('CORS_ORIGIN must be specified for production');
  }

  console.log('✅ Production configuration validated successfully');
}

/**
 * Get configuration based on environment
 */
export function getConfig(): ProductionConfig {
  if (process.env.NODE_ENV === 'production') {
    validateProductionConfig();
  }

  return productionConfig;
}
