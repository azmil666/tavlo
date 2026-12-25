import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { SESSION_COOKIE_NAME } from '../auth.constants';
import { AuthService, type ValidatedSessionContext } from '../auth.service';

export interface AuthenticatedRequest extends Request {
  authContext?: ValidatedSessionContext;
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const req = http.getRequest<AuthenticatedRequest>();
    const res = http.getResponse<Response>();

    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (!rawToken) {
      throw new UnauthorizedException('Authentication required');
    }

    const authContext = await this.authService.validateAndRefreshSession(rawToken);
    if (!authContext) {
      this.authService.clearSessionCookie(res);
      throw new UnauthorizedException('Authentication required');
    }

    req.authContext = authContext;
    this.authService.setSessionCookie(res, rawToken, authContext.expiresAt);
    return true;
  }
}
