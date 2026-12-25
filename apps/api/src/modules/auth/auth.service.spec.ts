import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../../prisma/prisma.service';
import { SESSION_ABSOLUTE_TTL_MS, SESSION_SLIDING_TTL_MS } from './auth.constants';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto, UpdateMeDto } from './dto/auth.dto';

describe('AuthService (Milestone A)', () => {
  const mockPrisma = {} as PrismaService;
  const authService = new AuthService(mockPrisma);

  it('hashes passwords with Argon2id and verifies valid vs incorrect passwords', async () => {
    const hash = await authService.hashPassword('correct-horse-battery');
    expect(hash.startsWith('$argon2id$')).toBe(true);

    expect(await authService.verifyPassword(hash, 'correct-horse-battery')).toBe(true);
    expect(await authService.verifyPassword(hash, 'wrong-password-123')).toBe(false);
    expect(await authService.verifyPassword('not-a-valid-hash', 'anything')).toBe(false);
  });

  it('generates 32-byte random hex tokens and deterministic SHA-256 hashes', () => {
    const token1 = authService.generateSessionToken();
    const token2 = authService.generateSessionToken();

    expect(token1).toMatch(/^[a-f0-9]{64}$/);
    expect(token2).toMatch(/^[a-f0-9]{64}$/);
    expect(token1).not.toBe(token2);

    const hash1 = authService.hashSessionToken(token1);
    const hash1Again = authService.hashSessionToken(token1);
    expect(hash1).toMatch(/^[a-f0-9]{64}$/);
    expect(hash1).toBe(hash1Again);
    expect(hash1).not.toBe(token1);
  });

  it('computes 14-day sliding expiry clamped at 30-day absolute lifetime', () => {
    const createdAt = new Date('2026-01-01T00:00:00.000Z');
    const day5 = new Date(createdAt.getTime() + 5 * 24 * 60 * 60 * 1000);
    const day25 = new Date(createdAt.getTime() + 25 * 24 * 60 * 60 * 1000);

    const resDay5 = authService.computeSlidingExpiry(day5, createdAt);
    expect(resDay5.expiresAt.getTime()).toBe(day5.getTime() + SESSION_SLIDING_TTL_MS);

    const resDay25 = authService.computeSlidingExpiry(day25, createdAt);
    expect(resDay25.expiresAt.getTime()).toBe(createdAt.getTime() + SESSION_ABSOLUTE_TTL_MS);
  });

  it('configures HttpOnly, SameSite=Lax, and environment-aware Secure cookie options', () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const prodOpts = authService.getSessionCookieOptions(new Date('2026-02-01T00:00:00.000Z'));
    expect(prodOpts.httpOnly).toBe(true);
    expect(prodOpts.sameSite).toBe('lax');
    expect(prodOpts.secure).toBe(true);
    expect(prodOpts.path).toBe('/');

    process.env.NODE_ENV = 'development';
    const devOpts = authService.getSessionCookieOptions();
    expect(devOpts.httpOnly).toBe(true);
    expect(devOpts.sameSite).toBe('lax');
    expect(devOpts.secure).toBe(false);
    process.env.NODE_ENV = prevEnv;
  });

  it('validates RegisterDto, LoginDto, and UpdateMeDto rules', async () => {
    const badRegister = plainToInstance(RegisterDto, {
      email: 'not-an-email',
      password: 'short',
    });
    const badRegErrors = await validate(badRegister);
    expect(badRegErrors.length).toBeGreaterThanOrEqual(2);

    const goodRegister = plainToInstance(RegisterDto, {
      email: 'user@tavlo.local',
      password: 'valid-password-10',
      displayName: 'Azmil',
    });
    expect(await validate(goodRegister)).toHaveLength(0);

    const badLogin = plainToInstance(LoginDto, { email: 'bad', password: '' });
    expect((await validate(badLogin)).length).toBeGreaterThanOrEqual(2);

    const badUpdate = plainToInstance(UpdateMeDto, { newPassword: '123' });
    expect((await validate(badUpdate)).length).toBeGreaterThanOrEqual(1);
  });
});
