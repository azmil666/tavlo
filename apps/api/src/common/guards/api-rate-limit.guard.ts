import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  RATE_LIMIT_MAX_ENTRIES,
  RATE_LIMIT_WINDOW_MS,
  SlidingWindowRateLimiter,
} from './rate-limit-store';

export const DEFAULT_API_RATE_LIMIT_MAX = 120;
export const STRICT_AUTH_RATE_LIMIT_KEY = 'strict_auth_rate_limit';

/**
 * Marks an endpoint as governed by the stricter AuthRateLimitGuard so the
 * global ApiRateLimitGuard does not double-count it.
 */
export const StrictAuthRateLimit = () => SetMetadata(STRICT_AUTH_RATE_LIMIT_KEY, true);

@Injectable()
export class ApiRateLimitGuard implements CanActivate {
  private readonly limiter = new SlidingWindowRateLimiter(
    RATE_LIMIT_WINDOW_MS,
    RATE_LIMIT_MAX_ENTRIES,
  );

  constructor(private readonly reflector: Reflector) {}

  private getMaxRequests(): number {
    const parsed = Number(process.env.API_RATE_LIMIT_MAX ?? DEFAULT_API_RATE_LIMIT_MAX);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_API_RATE_LIMIT_MAX;
  }

  pruneExpired(now = Date.now()): void {
    this.limiter.pruneExpired(now);
  }

  getStoreSize(): number {
    return this.limiter.getStoreSize();
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();

    // Exclude only GET /api/v1/health
    if (req.method.toUpperCase() === 'GET' && req.path === '/api/v1/health') {
      return true;
    }

    // Do not double-limit endpoints handled by AuthRateLimitGuard
    const hasStrictAuthLimit = this.reflector.getAllAndOverride<boolean>(
      STRICT_AUTH_RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (hasStrictAuthLimit) {
      return true;
    }

    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const maxRequests = this.getMaxRequests();

    if (!this.limiter.consume(ip, maxRequests, Date.now())) {
      throw new HttpException(
        'Too many requests. Please try again shortly.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
