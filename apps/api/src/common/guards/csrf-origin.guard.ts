import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function parseAllowedOrigins(): string[] {
  const raw = process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

@Injectable()
export class CsrfOriginGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();

    if (SAFE_METHODS.has(req.method.toUpperCase())) {
      return true;
    }

    const allowedOrigins = parseAllowedOrigins();
    const originHeader = req.get('origin');
    const refererHeader = req.get('referer');

    if (originHeader) {
      if (!allowedOrigins.includes(originHeader)) {
        throw new ForbiddenException('Invalid request origin');
      }
    } else if (refererHeader) {
      let refererOrigin: string | null = null;
      try {
        refererOrigin = new URL(refererHeader).origin;
      } catch {
        refererOrigin = null;
      }
      if (!refererOrigin || !allowedOrigins.includes(refererOrigin)) {
        throw new ForbiddenException('Invalid request referer');
      }
    }

    const requestedWith = req.get('x-requested-with');
    if (requestedWith !== 'XMLHttpRequest' && requestedWith !== 'tavlo') {
      throw new ForbiddenException('Missing required CSRF protection header');
    }

    return true;
  }
}
