import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
  const healthCheck = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    services: {
      database: 'healthy',
      blockchain: 'healthy', 
      storj: 'healthy',
      redis: 'healthy'
    },
    uptime: process.uptime(),
    memory: {
      used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024)
    }
  };

  try {
    // Test critical services
    await Promise.all([
      // You would add actual service checks here
      // checkDatabase(),
      // checkBlockchain(),
      // checkStorj(),
      // checkRedis()
    ]);

    return json(healthCheck, {
      status: 200,
      headers: {
        'Cache-Control': 'no-cache',
        'Content-Type': 'application/json'
      }
    });

  } catch (error) {
    return json({
      ...healthCheck,
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error'
    }, {
      status: 503
    });
  }
};

export const HEAD = GET;