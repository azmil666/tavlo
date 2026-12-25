import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Session, User, Workspace } from '@prisma/client';
import * as argon2 from 'argon2';
import type { CookieOptions, Response } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import {
  SESSION_ABSOLUTE_TTL_MS,
  SESSION_COOKIE_NAME,
  SESSION_SLIDING_TTL_MS,
} from './auth.constants';

export interface ValidatedSessionContext {
  session: Session;
  user: User;
  workspace: Workspace;
  expiresAt: Date;
}

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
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

  async revokeOtherUserSessions(userId: string, keepSessionId?: string): Promise<void> {
    await this.prisma.session.deleteMany({
      where: {
        userId,
        ...(keepSessionId ? { id: { not: keepSessionId } } : {}),
      },
    });
  }
}
