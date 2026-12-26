import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { AuthSessionResponse, AuthUserDto } from '@tavlo/shared';
import type { Request, Response } from 'express';
import { StrictAuthRateLimit } from '../../common/guards/api-rate-limit.guard';
import { AuthRateLimitGuard } from '../../common/guards/auth-rate-limit.guard';
import { SESSION_COOKIE_NAME } from './auth.constants';
import { AuthService, type ValidatedSessionContext } from './auth.service';
import { CurrentAuth } from './decorators/current-auth.decorator';
import { LoginDto, RegisterDto, UpdateMeDto } from './dto/auth.dto';
import { SessionAuthGuard } from './guards/session-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @StrictAuthRateLimit()
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(HttpStatus.CREATED)
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionResponse> {
    const { user, workspace, rawToken, expiresAt } = await this.authService.register(dto);
    this.authService.setSessionCookie(res, rawToken, expiresAt);
    return { user, workspace };
  }

  @Post('login')
  @StrictAuthRateLimit()
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionResponse> {
    const { user, workspace, rawToken, expiresAt } = await this.authService.login(dto);
    this.authService.setSessionCookie(res, rawToken, expiresAt);
    return { user, workspace };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    if (rawToken) {
      await this.authService.revokeSessionByToken(rawToken);
    }
    this.authService.clearSessionCookie(res);
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  getMe(@CurrentAuth() ctx: ValidatedSessionContext): AuthSessionResponse {
    return {
      user: this.authService.toSafeUser(ctx.user),
      workspace: this.authService.toSafeWorkspace(ctx.workspace),
    };
  }

  @Patch('me')
  @UseGuards(SessionAuthGuard)
  async updateMe(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Body() dto: UpdateMeDto,
  ): Promise<{ user: AuthUserDto }> {
    return this.authService.updateMe(ctx, dto);
  }
}
