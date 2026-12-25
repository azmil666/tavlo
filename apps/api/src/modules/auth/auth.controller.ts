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
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthSessionResponse, AuthUserDto } from '@tavlo/shared';
import type { Request, Response } from 'express';
import { SESSION_COOKIE_NAME } from './auth.constants';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto, UpdateMeDto } from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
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
  async getMe(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthSessionResponse> {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const ctx = rawToken ? await this.authService.validateAndRefreshSession(rawToken) : null;
    if (!ctx) {
      if (rawToken) {
        this.authService.clearSessionCookie(res);
      }
      throw new UnauthorizedException('Authentication required');
    }

    this.authService.setSessionCookie(res, rawToken!, ctx.expiresAt);
    return {
      user: this.authService.toSafeUser(ctx.user),
      workspace: this.authService.toSafeWorkspace(ctx.workspace),
    };
  }

  @Patch('me')
  async updateMe(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() dto: UpdateMeDto,
  ): Promise<{ user: AuthUserDto }> {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const ctx = rawToken ? await this.authService.validateAndRefreshSession(rawToken) : null;
    if (!ctx) {
      throw new UnauthorizedException('Authentication required');
    }

    this.authService.setSessionCookie(res, rawToken!, ctx.expiresAt);
    return this.authService.updateMe(ctx, dto);
  }
}
