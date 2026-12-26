import { Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import request from 'supertest';
import { configureApp, parseTrustProxyHops } from './app.setup';
import { ApiRateLimitGuard } from './common/guards/api-rate-limit.guard';
import { AuthRateLimitGuard } from './common/guards/auth-rate-limit.guard';

@Controller('test-proxy')
class TestProxyController {
  @Get('ip')
  getIp(@Req() req: Request): { ip: string | undefined } {
    return { ip: req.ip };
  }

  @Get('api-limited')
  @UseGuards(ApiRateLimitGuard)
  getApiLimited(@Req() req: Request): { ip: string | undefined } {
    return { ip: req.ip };
  }

  @Post('auth-limited')
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(HttpStatus.OK)
  postAuthLimited(@Req() req: Request): { ip: string | undefined } {
    return { ip: req.ip };
  }
}

describe('parseTrustProxyHops', () => {
  it('defaults to 0 when undefined or blank', () => {
    expect(parseTrustProxyHops(undefined)).toBe(0);
    expect(parseTrustProxyHops('')).toBe(0);
    expect(parseTrustProxyHops('   ')).toBe(0);
  });

  it('accepts valid non-negative integers', () => {
    expect(parseTrustProxyHops('0')).toBe(0);
    expect(parseTrustProxyHops('1')).toBe(1);
    expect(parseTrustProxyHops(' 2 ')).toBe(2);
  });

  it('rejects boolean strings, negative numbers, floats, and non-numeric values', () => {
    for (const invalid of ['true', 'false', '-1', '1.5', 'abc', '1px']) {
      expect(() => parseTrustProxyHops(invalid)).toThrow(/Invalid TRUST_PROXY_HOPS/);
    }
  });
});

describe('configureApp trust proxy & rate limiting', () => {
  const originalTrustProxy = process.env.TRUST_PROXY_HOPS;
  const originalApiLimit = process.env.API_RATE_LIMIT_MAX;
  const originalAuthLimit = process.env.AUTH_RATE_LIMIT_MAX;

  afterEach(() => {
    if (originalTrustProxy === undefined) {
      delete process.env.TRUST_PROXY_HOPS;
    } else {
      process.env.TRUST_PROXY_HOPS = originalTrustProxy;
    }
    if (originalApiLimit === undefined) {
      delete process.env.API_RATE_LIMIT_MAX;
    } else {
      process.env.API_RATE_LIMIT_MAX = originalApiLimit;
    }
    if (originalAuthLimit === undefined) {
      delete process.env.AUTH_RATE_LIMIT_MAX;
    } else {
      process.env.AUTH_RATE_LIMIT_MAX = originalAuthLimit;
    }
  });

  async function createTestApp(trustProxyHops?: string) {
    if (trustProxyHops === undefined) {
      delete process.env.TRUST_PROXY_HOPS;
    } else {
      process.env.TRUST_PROXY_HOPS = trustProxyHops;
    }

    const moduleRef = await Test.createTestingModule({
      controllers: [TestProxyController],
      providers: [ApiRateLimitGuard, AuthRateLimitGuard],
    }).compile();

    const app = moduleRef.createNestApplication({ bodyParser: false });
    configureApp(app);
    await app.init();
    return app;
  }

  it('ignores forged X-Forwarded-For when TRUST_PROXY_HOPS is unset or 0', async () => {
    const app = await createTestApp(undefined);
    try {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-proxy/ip')
        .set('X-Forwarded-For', '203.0.113.99');

      expect(res.status).toBe(200);
      expect(res.body.ip).not.toBe('203.0.113.99');
      expect(['127.0.0.1', '::1', '::ffff:127.0.0.1']).toContain(res.body.ip);
    } finally {
      await app.close();
    }
  });

  it('extracts right-to-left hop IP when TRUST_PROXY_HOPS=2 and resists leftmost forgery', async () => {
    const app = await createTestApp('2');
    try {
      const res = await request(app.getHttpServer())
        .get('/api/v1/test-proxy/ip')
        .set('X-Forwarded-For', '203.0.113.99, 198.51.100.10, 10.0.0.5');

      expect(res.status).toBe(200);
      expect(res.body.ip).toBe('198.51.100.10');
    } finally {
      await app.close();
    }
  });

  it('handles missing or malformed X-Forwarded-For safely', async () => {
    const app = await createTestApp('2');
    try {
      const missingRes = await request(app.getHttpServer()).get('/api/v1/test-proxy/ip');
      expect(missingRes.status).toBe(200);
      expect(['127.0.0.1', '::1', '::ffff:127.0.0.1']).toContain(missingRes.body.ip);

      const malformedRes = await request(app.getHttpServer())
        .get('/api/v1/test-proxy/ip')
        .set('X-Forwarded-For', ' , , ');
      expect(malformedRes.status).toBe(200);
      expect(malformedRes.body.ip).toBeTruthy();
    } finally {
      await app.close();
    }
  });

  it('isolates rate-limit buckets by extracted req.ip in ApiRateLimitGuard and AuthRateLimitGuard', async () => {
    process.env.API_RATE_LIMIT_MAX = '1';
    process.env.AUTH_RATE_LIMIT_MAX = '1';
    const app = await createTestApp('2');
    try {
      const server = app.getHttpServer();

      await request(server)
        .get('/api/v1/test-proxy/api-limited')
        .set('X-Forwarded-For', '198.51.100.1, 10.0.0.5')
        .expect(200);

      await request(server)
        .get('/api/v1/test-proxy/api-limited')
        .set('X-Forwarded-For', '203.0.113.77, 198.51.100.1, 10.0.0.5')
        .expect(429);

      await request(server)
        .get('/api/v1/test-proxy/api-limited')
        .set('X-Forwarded-For', '198.51.100.2, 10.0.0.5')
        .expect(200);

      await request(server)
        .post('/api/v1/test-proxy/auth-limited')
        .set('X-Forwarded-For', '198.51.100.1, 10.0.0.5')
        .expect(200);

      await request(server)
        .post('/api/v1/test-proxy/auth-limited')
        .set('X-Forwarded-For', '203.0.113.77, 198.51.100.1, 10.0.0.5')
        .expect(429);
    } finally {
      await app.close();
    }
  });
});
