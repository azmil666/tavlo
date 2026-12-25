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

    const cookies = res.headers['set-cookie'] as unknown as string[];
    const sessionCookie = cookies.find((c) => c.startsWith('tavlo_session='));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain('HttpOnly');
    expect(sessionCookie).toContain('SameSite=Lax');
    expect(sessionCookie).toContain('Path=/');
  });

  it('enforces rate limiting on /api/v1/auth/login and returns 429 RATE_LIMITED', async () => {
    for (let i = 0; i < 5; i += 1) {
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
});
