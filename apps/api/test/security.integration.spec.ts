import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://tavlo:tavlo_dev_password@127.0.0.1:5433/tavlo_test';

function assertSafeTestDatabase(url: string): void {
  const parsed = new URL(url);
  const dbName = parsed.pathname.replace(/^\//, '');
  if (!dbName.endsWith('_test')) {
    throw new Error(`Refusing to run destructive tests on non-test DB "${dbName}"`);
  }
}

describe('Auth Security Hardening (Integration)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    assertSafeTestDatabase(TEST_DATABASE_URL);
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
    process.env.AUTH_RATE_LIMIT_MAX = '5';

    prisma = new PrismaClient({
      datasources: { db: { url: TEST_DATABASE_URL } },
    });
    await prisma.$connect();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  beforeEach(async () => {
    assertSafeTestDatabase(TEST_DATABASE_URL);
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    delete process.env.AUTH_RATE_LIMIT_MAX;
    delete process.env.API_RATE_LIMIT_MAX;
    await app.close();
    await prisma.$disconnect();
  });

  it('rejects state-changing requests with invalid Origin or missing CSRF header', async () => {
    const invalidOrigin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'https://evil.example')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'a@tavlo.local', password: 'password-123' })
      .expect(403);
    expect(invalidOrigin.body.error.code).toBe('FORBIDDEN');

    const missingCsrf = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: 'a@tavlo.local', password: 'password-123' })
      .expect(403);
    expect(missingCsrf.body.error.code).toBe('FORBIDDEN');
  });

  it('sets security headers and HttpOnly SameSite=Lax cookies on valid same-origin requests', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'secure@tavlo.local', password: 'secure-password-10' })
      .expect(201);

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');

    const csp = res.headers['content-security-policy'];
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");

    const cookies = res.headers['set-cookie'] as unknown as string[];
    const sessionCookie = cookies.find((c) => c.startsWith('tavlo_session='));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain('HttpOnly');
    expect(sessionCookie).toContain('SameSite=Lax');
    expect(sessionCookie).toContain('Path=/');
  });

  it('enforces strict CORS allowlist and does not reflect disallowed origins', async () => {
    const allowedGet = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173')
      .expect(200);
    expect(allowedGet.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowedGet.headers['access-control-allow-credentials']).toBe('true');

    const disallowedGet = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('Origin', 'https://evil.example')
      .expect(200);
    expect(disallowedGet.headers['access-control-allow-origin']).toBeUndefined();

    const disallowedPreflight = await request(app.getHttpServer())
      .options('/api/v1/auth/login')
      .set('Origin', 'https://evil.example')
      .set('Access-Control-Request-Method', 'POST');
    expect(disallowedPreflight.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('supports Referer fallback for CSRF and allows safe GET requests without X-Requested-With', async () => {
    // Safe GET does not require X-Requested-With
    await request(app.getHttpServer()).get('/api/v1/health').expect(200);

    // Invalid Referer is rejected
    const invalidReferer = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Referer', 'https://evil.example/phish')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'a@tavlo.local', password: 'password-123' })
      .expect(403);
    expect(invalidReferer.body.error.code).toBe('FORBIDDEN');

    // Valid Referer fallback passes CSRF and reaches auth validation (401 invalid credentials)
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Referer', 'http://localhost:5173/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'missing@tavlo.local', password: 'password-123' })
      .expect(401);
  });

  it('enforces rate limiting on /api/v1/auth/login and /api/v1/auth/register and returns 429 RATE_LIMITED', async () => {
    // 1 registration already ran in the headers test above (count=1 of 5 for /register).
    // 4 more registrations succeed (reaching limit=5), then the 6th returns 429.
    for (let i = 0; i < 4; i += 1) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ email: `rl-reg-${i}@tavlo.local`, password: 'secure-password-10' })
        .expect(201);
    }

    const regLimited = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'rl-reg-blocked@tavlo.local', password: 'secure-password-10' })
      .expect(429);
    expect(regLimited.body.error.code).toBe('RATE_LIMITED');
    expect(JSON.stringify(regLimited.body)).not.toContain('password');

    // Login has its own route bucket; 1 login ran in the Referer test above (count=1 of 5).
    for (let i = 0; i < 4; i += 1) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('Origin', 'http://localhost:5173')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ email: 'ratelimit@tavlo.local', password: 'wrong-password' })
        .expect(401);
    }

    const limited = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'ratelimit@tavlo.local', password: 'wrong-password' })
      .expect(429);

    expect(limited.body.error.code).toBe('RATE_LIMITED');
  });

  it('enforces general API_RATE_LIMIT_MAX (429 RATE_LIMITED) while keeping GET /api/v1/health accessible', async () => {
    process.env.API_RATE_LIMIT_MAX = '4';

    // 4 general API requests succeed (401 on unauthenticated workspace proves request reached controller/guard)
    for (let i = 0; i < 4; i += 1) {
      await request(app.getHttpServer()).get('/api/v1/workspace').expect(401);
    }

    // 5th general API request exceeds API_RATE_LIMIT_MAX=4 -> 429 RATE_LIMITED without leaking IP/internal state
    const limited = await request(app.getHttpServer()).get('/api/v1/workspace').expect(429);
    expect(limited.body.error.code).toBe('RATE_LIMITED');
    expect(JSON.stringify(limited.body)).not.toContain('127.0.0.1');

    // GET /api/v1/health remains accessible even after general API limit is exceeded
    await request(app.getHttpServer()).get('/api/v1/health').expect(200);
  });
});
