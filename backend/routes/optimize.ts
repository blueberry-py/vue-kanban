import express from 'express';
import { openaiService, OptimizeRequest } from '../services/openai';

const router = express.Router();

// Rate limiting helper (simple in-memory implementation)
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 15; // requests per window
const RATE_WINDOW = 60 * 1000; // 1 minute

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const userLimit = rateLimitMap.get(ip);

  if (!userLimit || now > userLimit.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + RATE_WINDOW });
    return true;
  }

  if (userLimit.count >= RATE_LIMIT) {
    return false;
  }

  userLimit.count++;
  return true;
}

// Validation middleware
function validateOptimizeRequest(req: express.Request, res: express.Response, next: express.NextFunction) {
  const { story } = req.body;

  if (!story || typeof story !== 'string') {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'story is required and must be a string'
    });
  }

  if (story.trim().length < 5) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'story must be at least 5 characters long'
    });
  }

  if (story.length > 1500) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'story must be less than 1500 characters'
    });
  }

  // Validate currentTasks if provided
  const { currentTasks } = req.body;
  if (currentTasks && !Array.isArray(currentTasks)) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'currentTasks must be an array if provided'
    });
  }

  if (currentTasks && currentTasks.length > 20) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'currentTasks array cannot exceed 20 items'
    });
  }

  next();
}

/**
 * POST /api/optimize
 * Optimize a user story for better clarity and actionability
 */
router.post('/', validateOptimizeRequest, async (req: express.Request, res: express.Response) => {
  try {
    const clientIp = req.ip || req.connection.remoteAddress || 'unknown';

    // Check rate limit
    if (!checkRateLimit(clientIp)) {
      return res.status(429).json({
        error: 'Rate Limit Exceeded',
        message: 'Too many requests. Please try again later.'
      });
    }

    const { story, context, currentTasks } = req.body as OptimizeRequest;

    console.log(`Optimizing story: ${story.substring(0, 100)}...`);

    // Validate and sanitize currentTasks
    const sanitizedTasks = currentTasks?.map(task => ({
      title: String(task.title || '').trim(),
      description: String(task.description || '').trim(),
      status: String(task.status || '').trim()
    })).filter(task => task.title.length > 0);

    const result = await openaiService.optimizeStory({
      story: story.trim(),
      context: context?.trim(),
      currentTasks: sanitizedTasks
    });

    res.json({
      success: true,
      data: result,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Optimize API error:', error);

    if (error instanceof Error && error.message.includes('API key')) {
      return res.status(401).json({
        error: 'Configuration Error',
        message: 'OpenAI API key is not configured properly'
      });
    }

    if (error instanceof Error && error.message.includes('quota')) {
      return res.status(402).json({
        error: 'Quota Exceeded',
        message: 'OpenAI API quota exceeded. Please try again later.'
      });
    }

    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to process story optimization'
    });
  }
});

/**
 * GET /api/optimize/health
 * Health check for the optimize service
 */
router.get('/health', async (req: express.Request, res: express.Response) => {
  try {
    const isConnected = await openaiService.testConnection();

    res.json({
      status: 'OK',
      openai_connected: isConnected,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      openai_connected: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    });
  }
});

/**
 * GET /api/optimize/examples
 * Get example stories for testing
 */
router.get('/examples', (req: express.Request, res: express.Response) => {
  const examples = [
    {
      id: 1,
      title: 'User Authentication',
      story: 'As a user, I want to login so that I can access my account.',
      context: 'Web application with email/password authentication'
    },
    {
      id: 2,
      title: 'Product Search',
      story: 'Users should be able to search for products.',
      context: 'E-commerce platform with product catalog'
    },
    {
      id: 3,
      title: 'Data Export',
      story: 'Export data to CSV file.',
      context: 'Analytics dashboard with reporting features'
    }
  ];

  res.json({
    success: true,
    data: examples,
    timestamp: new Date().toISOString()
  });
});

export default router;
