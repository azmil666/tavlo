import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, type Session, type User, type Workspace } from '@prisma/client';
import type { AuthUserDto, AuthWorkspaceDto } from '@tavlo/shared';
import * as argon2 from 'argon2';
import type { CookieOptions, Response } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import {
  SESSION_ABSOLUTE_TTL_MS,
  SESSION_COOKIE_NAME,
  SESSION_SLIDING_TTL_MS,
} from './auth.constants';
import type { LoginDto, RegisterDto, UpdateMeDto } from './dto/auth.dto';

export interface ValidatedSessionContext {
  session: Session;
  user: User;
  workspace: Workspace;
  expiresAt: Date;
}

const WELCOME_PAGE_CONTENT_JSON = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'Getting started in Tavlo' }],
    },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'This is your personal knowledge workspace. Create new pages in the sidebar, organise them into nested hierarchies, tags, and collections, and connect related notes using internal links ([[Page]]) with automatic backlinks.',
        },
      ],
    },
  ],
};

const WELCOME_PAGE_CONTENT_TEXT =
  'Getting started in Tavlo. This is your personal knowledge workspace. Create new pages in the sidebar, organise them into nested hierarchies, tags, and collections, and connect related notes using internal links ([[Page]]) with automatic backlinks.';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  toSafeUser(user: User): AuthUserDto {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    };
  }

  toSafeWorkspace(workspace: Workspace): AuthWorkspaceDto {
    return {
      id: workspace.id,
      name: workspace.name,
      createdAt: workspace.createdAt.toISOString(),
      updatedAt: workspace.updatedAt.toISOString(),
    };
  }

  async hashPassword(password: string): Promise<string> {
    return argon2.hash(password, { type: argon2.argon2id });
  }

  async verifyPassword(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }

  generateSessionToken(): string {
    return randomBytes(32).toString('hex');
  }

  hashSessionToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  computeSlidingExpiry(now: Date, createdAt: Date): { expiresAt: Date; absoluteExpiresAt: Date } {
    const absoluteExpiresAt = new Date(createdAt.getTime() + SESSION_ABSOLUTE_TTL_MS);
    const slidingExpiresAt = new Date(now.getTime() + SESSION_SLIDING_TTL_MS);
    const expiresAt =
      slidingExpiresAt.getTime() > absoluteExpiresAt.getTime()
        ? absoluteExpiresAt
        : slidingExpiresAt;
    return { expiresAt, absoluteExpiresAt };
  }

  getSessionCookieOptions(expiresAt?: Date): CookieOptions {
    return {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      ...(expiresAt ? { expires: expiresAt } : {}),
    };
  }

  setSessionCookie(res: Response, rawToken: string, expiresAt: Date): void {
    res.cookie(SESSION_COOKIE_NAME, rawToken, this.getSessionCookieOptions(expiresAt));
  }

  clearSessionCookie(res: Response): void {
    res.clearCookie(SESSION_COOKIE_NAME, this.getSessionCookieOptions());
  }

  async register(dto: RegisterDto): Promise<{
    user: AuthUserDto;
    workspace: AuthWorkspaceDto;
    rawToken: string;
    expiresAt: Date;
  }> {
    const email = this.normalizeEmail(dto.email);
    const displayName = dto.displayName?.trim() || null;
    const passwordHash = await this.hashPassword(dto.password);

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const now = new Date();
    const rawToken = this.generateSessionToken();
    const tokenHash = this.hashSessionToken(rawToken);
    const { expiresAt } = this.computeSlidingExpiry(now, now);

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email,
            passwordHash,
            displayName,
          },
        });

        const workspace = await tx.workspace.create({
          data: {
            ownerId: user.id,
            name: 'Personal Workspace',
          },
        });

        await tx.page.create({
          data: {
            workspaceId: workspace.id,
            parentPageId: null,
            sortOrder: 0,
            title: 'Welcome to Tavlo',
            contentJson: WELCOME_PAGE_CONTENT_JSON,
            contentText: WELCOME_PAGE_CONTENT_TEXT,
          },
        });

        await tx.session.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
            lastSeenAt: now,
          },
        });

        return { user, workspace };
      });

      return {
        user: this.toSafeUser(result.user),
        workspace: this.toSafeWorkspace(result.workspace),
        rawToken,
        expiresAt,
      };
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
  }

  async login(dto: LoginDto): Promise<{
    user: AuthUserDto;
    workspace: AuthWorkspaceDto;
    rawToken: string;
    expiresAt: Date;
  }> {
    const email = this.normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { workspace: true },
    });

    if (!user || !user.workspace) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await this.verifyPassword(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const { rawToken, session } = await this.createSession(user.id);

    return {
      user: this.toSafeUser(user),
      workspace: this.toSafeWorkspace(user.workspace),
      rawToken,
      expiresAt: session.expiresAt,
    };
  }

  async updateMe(ctx: ValidatedSessionContext, dto: UpdateMeDto): Promise<{ user: AuthUserDto }> {
    const data: { displayName?: string | null; passwordHash?: string } = {};

    if (dto.displayName !== undefined) {
      const trimmed = dto.displayName.trim();
      data.displayName = trimmed.length > 0 ? trimmed : null;
    }

    if (dto.newPassword !== undefined) {
      if (!dto.currentPassword) {
        throw new BadRequestException('Current password is required to set a new password');
      }
      const matches = await this.verifyPassword(ctx.user.passwordHash, dto.currentPassword);
      if (!matches) {
        throw new UnauthorizedException('Current password is incorrect');
      }
      data.passwordHash = await this.hashPassword(dto.newPassword);
    }

    const updatedUser = await this.prisma.$transaction(async (tx) => {
      const user =
        Object.keys(data).length > 0
          ? await tx.user.update({
              where: { id: ctx.user.id },
              data,
            })
          : ctx.user;

      if (data.passwordHash) {
        await tx.session.deleteMany({
          where: {
            userId: ctx.user.id,
            id: { not: ctx.session.id },
          },
        });
      }

      return user;
    });

    return { user: this.toSafeUser(updatedUser) };
  }

  async createSession(userId: string): Promise<{ rawToken: string; session: Session }> {
    const now = new Date();
    const rawToken = this.generateSessionToken();
    const tokenHash = this.hashSessionToken(rawToken);
    const { expiresAt } = this.computeSlidingExpiry(now, now);

    const session = await this.prisma.session.create({
      data: {
        userId,
        tokenHash,
        expiresAt,
        lastSeenAt: now,
      },
    });

    return { rawToken, session };
  }

  async validateAndRefreshSession(rawToken: string): Promise<ValidatedSessionContext | null> {
    if (!rawToken || typeof rawToken !== 'string') {
      return null;
    }

    const tokenHash = this.hashSessionToken(rawToken);
    const existing = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            workspace: true,
          },
        },
      },
    });

    if (!existing || !existing.user.workspace) {
      return null;
    }

    const now = new Date();
    const absoluteExpiresAt = new Date(existing.createdAt.getTime() + SESSION_ABSOLUTE_TTL_MS);

    if (
      now.getTime() >= existing.expiresAt.getTime() ||
      now.getTime() >= absoluteExpiresAt.getTime()
    ) {
      await this.prisma.session.deleteMany({ where: { id: existing.id } });
      return null;
    }

    const { expiresAt } = this.computeSlidingExpiry(now, existing.createdAt);
    const updatedSession = await this.prisma.session.update({
      where: { id: existing.id },
      data: {
        expiresAt,
        lastSeenAt: now,
      },
    });

    return {
      session: updatedSession,
      user: existing.user,
      workspace: existing.user.workspace,
      expiresAt,
    };
  }

  async revokeSessionByToken(rawToken: string): Promise<void> {
    if (!rawToken) return;
    const tokenHash = this.hashSessionToken(rawToken);
    await this.prisma.session.deleteMany({ where: { tokenHash } });
  }
}
