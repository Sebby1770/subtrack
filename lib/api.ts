// A small wrapper that gives every API route: a request id, structured access
// logging, consistent error handling, and optional per-caller rate limiting.
import { NextRequest, NextResponse } from 'next/server';
import { logger, newRequestId } from './logger';
import { clientKey, rateLimitAsync, type RateLimitOptions } from './rate-limit';
import { recordError, recordRateLimited, recordRequest } from './metrics';

export interface ApiContext {
  requestId: string;
}

export interface WithApiOptions {
  rateLimit?: RateLimitOptions;
}

type Handler = (req: NextRequest, ctx: ApiContext) => Promise<NextResponse> | NextResponse;

export function withApi(handler: Handler, opts: WithApiOptions = {}) {
  return async (req: NextRequest): Promise<NextResponse> => {
    const requestId = newRequestId();
    const started = Date.now();
    const path = new URL(req.url).pathname;
    recordRequest(`${req.method} ${path}`);

    if (opts.rateLimit) {
      const rl = await rateLimitAsync(`${req.method}:${path}:${clientKey(req)}`, opts.rateLimit);
      if (!rl.allowed) {
        recordRateLimited();
        logger.warn('rate_limited', { requestId, path, method: req.method });
        return NextResponse.json(
          { error: 'Too many requests', requestId },
          {
            status: 429,
            headers: {
              'Retry-After': String(rl.retryAfterSec),
              'X-RateLimit-Limit': String(rl.limit),
              'X-RateLimit-Remaining': String(rl.remaining),
              'X-Request-Id': requestId,
            },
          },
        );
      }
    }

    try {
      const res = await handler(req, { requestId });
      res.headers.set('X-Request-Id', requestId);
      logger.info('request', {
        requestId,
        method: req.method,
        path,
        status: res.status,
        ms: Date.now() - started,
      });
      return res;
    } catch (err) {
      recordError();
      logger.error('unhandled_error', {
        requestId,
        path,
        method: req.method,
        error: err instanceof Error ? err.message : String(err),
      });
      return NextResponse.json(
        { error: 'Internal server error', requestId },
        { status: 500, headers: { 'X-Request-Id': requestId } },
      );
    }
  };
}
