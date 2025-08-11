import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';

// Import routes
import breakdownRoutes from './routes/breakdown.js';
import optimizeRoutes from './routes/optimize.js';
import {
  compressionMiddleware,
  rateLimitMiddleware,
  aiRateLimitMiddleware,
  cacheMiddleware,
  performanceMiddleware,
  timeoutMiddleware,
  securityHeadersMiddleware,
  cacheStatsMiddleware,
  cacheClearMiddleware
} from './middleware/optimization.js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Security and optimization middleware
app.use(securityHeadersMiddleware);
app.use(compressionMiddleware);
app.use(performanceMiddleware);
app.use(timeoutMiddleware(30000)); // 30 second timeout

// CORS and body parsing
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);

    // Define allowed origins
    const allowedOrigins = [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      process.env.CORS_ORIGIN
    ].filter(Boolean);

    // Allow any origin that matches localhost or local network IP patterns
    const isLocalhost = origin.includes('localhost') || origin.includes('127.0.0.1');
    const isLocalNetwork = /^https?:\/\/(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.|[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}):5173$/.test(origin);

    if (allowedOrigins.includes(origin) || isLocalhost || isLocalNetwork) {
      callback(null, true);
    } else {
      console.warn(`CORS blocked origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
app.use(rateLimitMiddleware);

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Cache management routes
app.get('/api/cache/stats', cacheStatsMiddleware);
app.delete('/api/cache/clear', cacheClearMiddleware);

// API Routes with caching and AI rate limiting
app.use('/api/breakdown', cacheMiddleware(300), aiRateLimitMiddleware, breakdownRoutes); // 5 min cache
app.use('/api/optimize', cacheMiddleware(600), aiRateLimitMiddleware, optimizeRoutes); // 10 min cache

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Environment detection for local development vs Vercel deployment
const isProduction = process.env.NODE_ENV === 'production';
const isVercel = process.env.VERCEL === '1';

// Log environment info for debugging
console.log(`🔧 Environment: ${process.env.NODE_ENV || 'development'}`);
console.log(`🌐 Platform: ${isVercel ? 'Vercel' : 'Local'}`);

// For local development, start the server
// For Vercel serverless functions, only export the app instance
if (!isProduction || !isVercel) {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/health`);
  });
} else {
  console.log(`📊 Backend configured for Vercel serverless deployment`);
}

export default app;
