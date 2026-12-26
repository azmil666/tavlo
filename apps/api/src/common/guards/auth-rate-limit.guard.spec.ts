import { ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiRateLimitGuard, STRICT_AUTH_RATE_LIMIT_KEY } from './api-rate-limit.guard';
import {
  AUTH_RATE_LIMIT_MAX_ENTRIES,
  AUTH_RATE_LIMIT_WINDOW_MS,
  AuthRateLimitGuard,
} from './auth-rate-limit.guard';
import { SlidingWindowRateLimiter } from './rate-limit-store';

function createMockContext(ip: string, path = '/api/v1/auth/login', method = 'POST') {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        ip,
        method,
        path,
        socket: { remoteAddress: ip },
      }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('AuthRateLimitGuard & ApiRateLimitGuard', () => {
  const originalAuthMax = process.env.AUTH_RATE_LIMIT_MAX;
  const originalApiMax = process.env.API_RATE_LIMIT_MAX;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-26T12:00:00.000Z'));
    process.env.AUTH_RATE_LIMIT_MAX = '3';
    process.env.API_RATE_LIMIT_MAX = '4';
  });

  afterEach(() => {
    jest.useRealTimers();
    if (originalAuthMax === undefined) {
      delete process.env.AUTH_RATE_LIMIT_MAX;
    } else {
      process.env.AUTH_RATE_LIMIT_MAX = originalAuthMax;
    }
    if (originalApiMax === undefined) {
      delete process.env.API_RATE_LIMIT_MAX;
    } else {
      process.env.API_RATE_LIMIT_MAX = originalApiMax;
    }
  });

  it('allows requests within the limit and blocks excess requests with 429', () => {
    const guard = new AuthRateLimitGuard();
    const ctx = createMockContext('10.0.0.1');

    expect(guard.canActivate(ctx)).toBe(true);
    expect(guard.canActivate(ctx)).toBe(true);
    expect(guard.canActivate(ctx)).toBe(true);

    try {
      guard.canActivate(ctx);
      fail('Expected rate-limit exception');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    }
  });

  it('cleans up expired entries without disturbing active entries and allows requests after window expiry', () => {
    const guard = new AuthRateLimitGuard();
    const expiredIpCtx = createMockContext('10.0.0.2');
    const activeIpCtx = createMockContext('10.0.0.3');

    // t = 0: exhaust 10.0.0.2
    expect(guard.canActivate(expiredIpCtx)).toBe(true);
    expect(guard.canActivate(expiredIpCtx)).toBe(true);
    expect(guard.canActivate(expiredIpCtx)).toBe(true);
    expect(() => guard.canActivate(expiredIpCtx)).toThrow(HttpException);

    // t = 30s: 10.0.0.3 uses 2 of 3 attempts
    jest.advanceTimersByTime(30_000);
    expect(guard.canActivate(activeIpCtx)).toBe(true);
    expect(guard.canActivate(activeIpCtx)).toBe(true);
    expect(guard.getStoreSize()).toBe(2);

    // t = 61s: 10.0.0.2 window expired, 10.0.0.3 still active
    jest.advanceTimersByTime(31_000);
    guard.pruneExpired();
    expect(guard.getStoreSize()).toBe(1);

    // 10.0.0.3 still has 2 active attempts, so 3rd succeeds and 4th is blocked
    expect(guard.canActivate(activeIpCtx)).toBe(true);
    expect(() => guard.canActivate(activeIpCtx)).toThrow(HttpException);

    // 10.0.0.2 can authenticate again after expiry
    expect(guard.canActivate(expiredIpCtx)).toBe(true);
  });

  it('bounds store size under floods of distinct IP addresses', () => {
    const guard = new AuthRateLimitGuard();

    for (let i = 0; i < AUTH_RATE_LIMIT_MAX_ENTRIES + 50; i += 1) {
      expect(guard.canActivate(createMockContext(`192.0.2.${i}`))).toBe(true);
    }

    expect(guard.getStoreSize()).toBeLessThanOrEqual(AUTH_RATE_LIMIT_MAX_ENTRIES);

    jest.advanceTimersByTime(AUTH_RATE_LIMIT_WINDOW_MS + 1);
    expect(guard.canActivate(createMockContext('198.51.100.1'))).toBe(true);
    expect(guard.getStoreSize()).toBe(1);
  });

  it('evicts the least recently used entry only after pruning expired entries', () => {
    const limiter = new SlidingWindowRateLimiter(60_000, 3);
    const t0 = Date.now();

    expect(limiter.consume('ip-a', 5, t0)).toBe(true);
    expect(limiter.consume('ip-b', 5, t0 + 100)).toBe(true);
    expect(limiter.consume('ip-c', 5, t0 + 200)).toBe(true);

    // Access ip-a again to refresh its recency -> LRU is now ip-b
    expect(limiter.consume('ip-a', 5, t0 + 300)).toBe(true);

    // Insert ip-d within active window -> ip-b (least recently used) must be evicted
    expect(limiter.consume('ip-d', 5, t0 + 400)).toBe(true);
    expect(limiter.getStoreSize()).toBe(3);
    expect(limiter.hasKey('ip-a')).toBe(true);
    expect(limiter.hasKey('ip-b')).toBe(false);
    expect(limiter.hasKey('ip-c')).toBe(true);
    expect(limiter.hasKey('ip-d')).toBe(true);
  });

  it('enforces ApiRateLimitGuard on general endpoints while excluding GET /api/v1/health and strict auth endpoints', () => {
    const reflector = new Reflector();
    const getAllSpy = jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
    const guard = new ApiRateLimitGuard(reflector);

    const apiCtx = createMockContext('10.1.0.1', '/api/v1/pages/tree', 'GET');
    expect(guard.canActivate(apiCtx)).toBe(true);
    expect(guard.canActivate(apiCtx)).toBe(true);
    expect(guard.canActivate(apiCtx)).toBe(true);
    expect(guard.canActivate(apiCtx)).toBe(true);

    // 5th request exceeds API_RATE_LIMIT_MAX=4
    expect(() => guard.canActivate(apiCtx)).toThrow(HttpException);

    // GET /api/v1/health remains accessible even after limit is exceeded
    const healthCtx = createMockContext('10.1.0.1', '/api/v1/health', 'GET');
    expect(guard.canActivate(healthCtx)).toBe(true);

    // Endpoints marked with StrictAuthRateLimit are skipped by ApiRateLimitGuard
    getAllSpy.mockImplementation((key) => key === STRICT_AUTH_RATE_LIMIT_KEY);
    const authCtx = createMockContext('10.1.0.1', '/api/v1/auth/login', 'POST');
    expect(guard.canActivate(authCtx)).toBe(true);
  });
});
