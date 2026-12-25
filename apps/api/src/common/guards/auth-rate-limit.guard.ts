import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';

interface RateLimitEntry {
  timestamps: number[];
}

@Injectable()
export class AuthRateLimitGuard implements CanActivate {
  private readonly store = new Map<string, RateLimitEntry>();
  private readonly windowMs = 60_000;

  private getMaxRequests(): number {
    const parsed = Number(process.env.AUTH_RATE_LIMIT_MAX ?? 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 10;
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const routeKey = `${ip}:${req.method}:${req.path}`;
    const now = Date.now();
    const maxRequests = this.getMaxRequests();

    const entry = this.store.get(routeKey) ?? { timestamps: [] };
    entry.timestamps = entry.timestamps.filter((ts) => now - ts < this.windowMs);

    if (entry.timestamps.length >= maxRequests) {
      throw new HttpException(
        'Too many authentication attempts. Please try again shortly.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    entry.timestamps.push(now);
    this.store.set(routeKey, entry);
    return true;
  }
}
