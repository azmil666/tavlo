import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  RATE_LIMIT_MAX_ENTRIES,
  RATE_LIMIT_WINDOW_MS,
  SlidingWindowRateLimiter,
} from './rate-limit-store';

export const DEFAULT_AUTH_RATE_LIMIT_MAX = 10;
export const AUTH_RATE_LIMIT_WINDOW_MS = RATE_LIMIT_WINDOW_MS;
export const AUTH_RATE_LIMIT_MAX_ENTRIES = RATE_LIMIT_MAX_ENTRIES;

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  private readonly limiter = new SlidingWindowRateLimiter(
    AUTH_RATE_LIMIT_WINDOW_MS,
    AUTH_RATE_LIMIT_MAX_ENTRIES,
  );

  private getMaxRequests(): number {
    const parsed = Number(process.env.AUTH_RATE_LIMIT_MAX ?? DEFAULT_AUTH_RATE_LIMIT_MAX);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_AUTH_RATE_LIMIT_MAX;
  }

  pruneExpired(now = Date.now()): void {
    this.limiter.pruneExpired(now);
  }

  getStoreSize(): number {
    return this.limiter.getStoreSize();
  }

  hasKey(key: string): boolean {
    return this.limiter.hasKey(key);
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const routeKey = `${ip}:${req.method}:${req.path}`;
    const maxRequests = this.getMaxRequests();

    if (!this.limiter.consume(routeKey, maxRequests, Date.now())) {
      throw new HttpException(
        'Too many authentication attempts. Please try again shortly.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }
}
