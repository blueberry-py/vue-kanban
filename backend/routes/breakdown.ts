import express from 'express';
import { openaiService, BreakdownRequest } from '../services/openai';

const router = express.Router();

// Rate limiting helper (simple in-memory implementation)
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 10; // requests per window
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
function validateBreakdownRequest(req: express.Request, res: express.Response, next: express.NextFunction) {
  const { requirement } = req.body;

  if (!requirement || typeof requirement !== 'string') {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'requirement is required and must be a string'
    });
  }

  if (requirement.trim().length < 10) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'requirement must be at least 10 characters long'
    });
  }

  if (requirement.length > 2000) {
    return res.status(400).json({
      error: 'Validation Error',
      message: 'requirement must be less than 2000 characters'
    });
  }

  next();
}

/**
 * POST /api/breakdown
 * Break down a requirement into actionable tasks
 */
router.post('/', validateBreakdownRequest, async (req: express.Request, res: express.Response) => {
  try {
    const clientIp = req.ip || req.connection.remoteAddress || 'unknown';

    // Check rate limit
    if (!checkRateLimit(clientIp)) {
      return res.status(429).json({
        error: 'Rate Limit Exceeded',
        message: 'Too many requests. Please try again later.'
      });
    }

    const { requirement, context } = req.body as BreakdownRequest;

    console.log(`Breaking down requirement: ${requirement.substring(0, 100)}...`);

    const result = await openaiService.breakdownRequirement({
      requirement: requirement.trim(),
      context: context?.trim()
    });

    // Add unique IDs if not provided
    result.tasks = result.tasks.map((task, index) => ({
      ...task,
      id: task.id || `task-${Date.now()}-${index}`
    }));

    res.json({
      success: true,
      data: result,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Breakdown API error:', error);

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
      message: 'Failed to process requirement breakdown'
    });
  }
});

/**
 * GET /api/breakdown/health
 * Health check for the breakdown service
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

export default router;
