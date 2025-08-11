#!/usr/bin/env node

/**
 * Environment Variables Validation Script
 * This script validates that all required environment variables are set
 * and have appropriate values for the current environment.
 */

const fs = require('fs');
const path = require('path');

// ANSI color codes for console output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

// Logging functions
function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✅ ${message}`, 'green');
}

function logWarning(message) {
  log(`⚠️  ${message}`, 'yellow');
}

function logError(message) {
  log(`❌ ${message}`, 'red');
}

function logInfo(message) {
  log(`ℹ️  ${message}`, 'blue');
}

// Environment variable definitions
const envVarDefinitions = {
  // Required variables
  required: {
    NODE_ENV: {
      description: 'Application environment',
      allowedValues: ['development', 'production', 'test'],
      default: 'development'
    },
    PORT: {
      description: 'Server port number',
      type: 'number',
      min: 1,
      max: 65535,
      default: 3001
    },
    CORS_ORIGIN: {
      description: 'Allowed CORS origins',
      type: 'string',
      required: true
    }
  },

  // Conditionally required variables
  conditionallyRequired: {
    OPENAI_API_KEY: {
      description: 'OpenAI API key for AI features',
      type: 'string',
      condition: () => process.env.ENABLE_AI_FEATURES === 'true',
      validation: (value) => value && value.startsWith('sk-') && value.length > 20
    }
  },

  // Optional variables with defaults
  optional: {
    HOST: {
      description: 'Server host',
      default: 'localhost'
    },
    OPENAI_MODEL: {
      description: 'OpenAI model to use',
      default: 'gpt-3.5-turbo',
      allowedValues: ['gpt-3.5-turbo', 'gpt-4', 'gpt-4-turbo']
    },
    OPENAI_MAX_TOKENS: {
      description: 'Maximum tokens for OpenAI requests',
      type: 'number',
      default: 1000,
      min: 1,
      max: 4000
    },
    RATE_LIMIT_MAX: {
      description: 'General rate limit maximum requests',
      type: 'number',
      default: 100,
      min: 1
    },
    RATE_LIMIT_WINDOW_MS: {
      description: 'Rate limit window in milliseconds',
      type: 'number',
      default: 900000,
      min: 1000
    },
    AI_RATE_LIMIT_MAX: {
      description: 'AI endpoint rate limit maximum requests',
      type: 'number',
      default: 10,
      min: 1
    },
    AI_RATE_LIMIT_WINDOW_MS: {
      description: 'AI rate limit window in milliseconds',
      type: 'number',
      default: 60000,
      min: 1000
    },
    CACHE_DEFAULT_TTL: {
      description: 'Default cache TTL in seconds',
      type: 'number',
      default: 600,
      min: 1
    },
    CACHE_MAX_KEYS: {
      description: 'Maximum number of cached items',
      type: 'number',
      default: 10000,
      min: 1
    },
    LOG_LEVEL: {
      description: 'Logging level',
      default: 'info',
      allowedValues: ['error', 'warn', 'info', 'debug']
    },
    ENABLE_METRICS: {
      description: 'Enable performance metrics',
      type: 'boolean',
      default: 'true'
    },
    ENABLE_AI_FEATURES: {
      description: 'Enable AI-powered features',
      type: 'boolean',
      default: 'true'
    },
    REQUEST_TIMEOUT: {
      description: 'Request timeout in milliseconds',
      type: 'number',
      default: 30000,
      min: 1000
    }
  }
};

// Validation functions
function validateType(value, type) {
  switch (type) {
    case 'number':
      const num = Number(value);
      return !isNaN(num) && isFinite(num);
    case 'boolean':
      return ['true', 'false', '1', '0'].includes(value?.toLowerCase());
    case 'string':
    default:
      return typeof value === 'string' && value.length > 0;
  }
}

function validateRange(value, min, max) {
  const num = Number(value);
  if (min !== undefined && num < min) return false;
  if (max !== undefined && num > max) return false;
  return true;
}

function validateAllowedValues(value, allowedValues) {
  return allowedValues.includes(value);
}

// Main validation function
function validateEnvironment() {
  logInfo('Starting environment validation...');

  const errors = [];
  const warnings = [];
  const info = [];

  // Check if environment file exists
  const envFile = `.env.${process.env.NODE_ENV || 'development'}`;
  if (fs.existsSync(envFile)) {
    logInfo(`Using environment file: ${envFile}`);
  } else {
    logWarning(`Environment file not found: ${envFile}`);
    logInfo('Using system environment variables only');
  }

  // Validate required variables
  Object.entries(envVarDefinitions.required).forEach(([key, config]) => {
    const value = process.env[key];

    if (!value) {
      if (config.default !== undefined) {
        warnings.push(`${key}: Using default value '${config.default}' (${config.description})`);
        process.env[key] = String(config.default);
      } else {
        errors.push(`${key}: Required variable is missing (${config.description})`);
        return;
      }
    }

    const finalValue = process.env[key];

    // Type validation
    if (config.type && !validateType(finalValue, config.type)) {
      errors.push(`${key}: Invalid type, expected ${config.type} (${config.description})`);
      return;
    }

    // Range validation
    if (config.type === 'number' && !validateRange(finalValue, config.min, config.max)) {
      const rangeStr = `${config.min || 'any'} - ${config.max || 'any'}`;
      errors.push(`${key}: Value out of range, expected ${rangeStr} (${config.description})`);
      return;
    }

    // Allowed values validation
    if (config.allowedValues && !validateAllowedValues(finalValue, config.allowedValues)) {
      errors.push(`${key}: Invalid value, allowed: ${config.allowedValues.join(', ')} (${config.description})`);
      return;
    }

    info.push(`${key}: ✓ ${finalValue}`);
  });

  // Validate conditionally required variables
  Object.entries(envVarDefinitions.conditionallyRequired).forEach(([key, config]) => {
    if (config.condition && config.condition()) {
      const value = process.env[key];

      if (!value) {
        errors.push(`${key}: Required when condition is met (${config.description})`);
        return;
      }

      if (config.validation && !config.validation(value)) {
        errors.push(`${key}: Validation failed (${config.description})`);
        return;
      }

      info.push(`${key}: ✓ [REDACTED]`);
    }
  });

  // Validate optional variables
  Object.entries(envVarDefinitions.optional).forEach(([key, config]) => {
    const value = process.env[key];

    if (!value) {
      if (config.default !== undefined) {
        process.env[key] = String(config.default);
        info.push(`${key}: Using default '${config.default}'`);
      }
      return;
    }

    // Type validation
    if (config.type && !validateType(value, config.type)) {
      warnings.push(`${key}: Invalid type, expected ${config.type}, using default`);
      process.env[key] = String(config.default);
      return;
    }

    // Range validation
    if (config.type === 'number' && !validateRange(value, config.min, config.max)) {
      const rangeStr = `${config.min || 'any'} - ${config.max || 'any'}`;
      warnings.push(`${key}: Value out of range, expected ${rangeStr}, using default`);
      process.env[key] = String(config.default);
      return;
    }

    // Allowed values validation
    if (config.allowedValues && !validateAllowedValues(value, config.allowedValues)) {
      warnings.push(`${key}: Invalid value, allowed: ${config.allowedValues.join(', ')}, using default`);
      process.env[key] = String(config.default);
      return;
    }

    info.push(`${key}: ✓ ${value}`);
  });

  // Environment-specific validations
  if (process.env.NODE_ENV === 'production') {
    // Production-specific checks
    if (process.env.JWT_SECRET === 'development_jwt_secret_not_for_production') {
      errors.push('JWT_SECRET: Using development secret in production');
    }

    if (process.env.SESSION_SECRET === 'development_session_secret') {
      errors.push('SESSION_SECRET: Using development secret in production');
    }

    if (process.env.CORS_ORIGIN?.includes('localhost')) {
      warnings.push('CORS_ORIGIN: Contains localhost in production');
    }
  }

  // Output results
  console.log('\n' + '='.repeat(60));
  log('ENVIRONMENT VALIDATION RESULTS', 'cyan');
  console.log('='.repeat(60));

  if (info.length > 0) {
    log('\n✅ VALID CONFIGURATION:', 'green');
    info.forEach(msg => log(`  ${msg}`, 'green'));
  }

  if (warnings.length > 0) {
    log('\n⚠️  WARNINGS:', 'yellow');
    warnings.forEach(msg => logWarning(`  ${msg}`));
  }

  if (errors.length > 0) {
    log('\n❌ ERRORS:', 'red');
    errors.forEach(msg => logError(`  ${msg}`));

    log('\n💡 SUGGESTIONS:', 'cyan');
    log('  1. Copy .env.example to .env.development or .env.production');
    log('  2. Update the values according to your environment');
    log('  3. Ensure all required variables are set');
    log('  4. Check the documentation for more details');

    process.exit(1);
  }

  if (warnings.length > 0) {
    log('\n⚠️  Validation completed with warnings', 'yellow');
  } else {
    logSuccess('\n✅ Environment validation passed!');
  }

  console.log('='.repeat(60) + '\n');
}

// Run validation if this script is executed directly
if (require.main === module) {
  // Load environment variables from .env file
  const envFile = `.env.${process.env.NODE_ENV || 'development'}`;
  if (fs.existsSync(envFile)) {
    require('dotenv').config({ path: envFile });
  }

  validateEnvironment();
}

module.exports = { validateEnvironment };
