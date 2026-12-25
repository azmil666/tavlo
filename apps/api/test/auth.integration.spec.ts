import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://tavlo:tavlo_dev_password@127.0.0.1:5433/tavlo_test';

const CSRF_HEADERS = {
  Origin: 'http://localhost:5173',
  'X-Requested-With': 'XMLHttpRequest',
};

function assertSafeTestDatabase(url: string): void {
  const parsed = new URL(url);
  const dbName = parsed.pathname.replace(/^\//, '');
  if (!dbName.endsWith('_test')) {
    throw new Error(`Refusing to run destructive tests on non-test DB "${dbName}"`);
  }
}

describe('Auth Endpoints (Integration)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    assertSafeTestDatabase(TEST_DATABASE_URL);
    process.env.DATABASE_URL = TEST_DATABASE_URL;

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
    await app.close();
    await prisma.$disconnect();
  });

  it('registers a user atomically with 1 workspace, 1 Welcome to Tavlo page, and HttpOnly session cookie', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADERS)
      .send({
        email: '  Alice@Tavlo.Local ',
        password: 'super-secret-password',
        displayName: '  Alice  ',
      })
      .expect(201);

    expect(res.body.user.email).toBe('alice@tavlo.local');
    expect(res.body.user.displayName).toBe('Alice');
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.workspace.name).toBe('Personal Workspace');

    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith('tavlo_session=') && c.includes('HttpOnly'))).toBe(
      true,
    );

    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.workspace.count()).toBe(1);
    expect(await prisma.page.count()).toBe(1);
    const starterPage = await prisma.page.findFirst();
    expect(starterPage?.title).toBe('Welcome to Tavlo');
    expect(starterPage?.workspaceId).toBe(res.body.workspace.id);
  });

  it('returns 409 CONFLICT on duplicate email registration', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADERS)
      .send({ email: 'dup@tavlo.local', password: 'super-secret-password' })
      .expect(201);

    const dupRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADERS)
      .send({ email: 'DUP@tavlo.local', password: 'super-secret-password' })
      .expect(409);

    expect(dupRes.body.error.code).toBe('CONFLICT');
  });

  it('logs in with valid credentials, rejects invalid credentials with generic 401, and revokes on logout', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set(CSRF_HEADERS)
      .send({ email: 'bob@tavlo.local', password: 'bob-password-123' })
      .expect(201);

    const badLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set(CSRF_HEADERS)
      .send({ email: 'bob@tavlo.local', password: 'wrong-password' })
      .expect(401);
    expect(badLogin.body.error.message).toBe('Invalid email or password');

    const unknownLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set(CSRF_HEADERS)
      .send({ email: 'nobody@tavlo.local', password: 'wrong-password' })
      .expect(401);
    expect(unknownLogin.body.error.message).toBe('Invalid email or password');

    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/v1/auth/login')
      .set(CSRF_HEADERS)
      .send({ email: 'bob@tavlo.local', password: 'bob-password-123' })
      .expect(200);

    const meRes = await agent.get('/api/v1/auth/me').expect(200);
    expect(meRes.body.user.email).toBe('bob@tavlo.local');

    await agent.post('/api/v1/auth/logout').set(CSRF_HEADERS).expect(204);
    await agent.get('/api/v1/auth/me').expect(401);
  });

  it('updates displayName and password on PATCH /api/v1/auth/me while revoking other sessions', async () => {
    const agent1 = request.agent(app.getHttpServer());
    const agent2 = request.agent(app.getHttpServer());

    await agent1
      .post('/api/v1/auth/register')
      .set(CSRF_HEADERS)
      .send({ email: 'carol@tavlo.local', password: 'initial-password-10' })
      .expect(201);

    await agent2
      .post('/api/v1/auth/login')
      .set(CSRF_HEADERS)
      .send({ email: 'carol@tavlo.local', password: 'initial-password-10' })
      .expect(200);

    // Wrong current password rejected
    await agent1
      .patch('/api/v1/auth/me')
      .set(CSRF_HEADERS)
      .send({ currentPassword: 'wrong', newPassword: 'updated-password-10' })
      .expect(401);

    const updated = await agent1
      .patch('/api/v1/auth/me')
      .set(CSRF_HEADERS)
      .send({
        displayName: '  Carol M  ',
        currentPassword: 'initial-password-10',
        newPassword: 'updated-password-10',
      })
      .expect(200);

    expect(updated.body.user.displayName).toBe('Carol M');

    // Other session was revoked on password change
    await agent2.get('/api/v1/auth/me').expect(401);
    // Active session remains valid
    await agent1.get('/api/v1/auth/me').expect(200);
  });
});
