import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { ValidatedSessionContext } from '../auth.service';
import type { AuthenticatedRequest } from '../guards/session-auth.guard';

export const CurrentAuth = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): ValidatedSessionContext => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!req.authContext) {
      throw new Error('CurrentAuth used without SessionAuthGuard');
    }
    return req.authContext;
  },
);
