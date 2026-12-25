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

describe('Workspace & SessionAuthGuard (Integration)', () => {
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

  it('rejects unauthenticated workspace access with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/workspace').expect(401);
    await request(app.getHttpServer())
      .patch('/api/v1/workspace')
      .set(CSRF_HEADERS)
      .send({ name: 'Hacked' })
      .expect(401);
  });

  it('allows authenticated user to read and update only their own workspace', async () => {
    const agentA = request.agent(app.getHttpServer());
    const agentB = request.agent(app.getHttpServer());

    const regA = await agentA
      .post('/api/v1/auth/register')
      .set(CSRF_HEADERS)
      .send({ email: 'usera@tavlo.local', password: 'password-user-a' })
      .expect(201);

    const regB = await agentB
      .post('/api/v1/auth/register')
      .set(CSRF_HEADERS)
      .send({ email: 'userb@tavlo.local', password: 'password-user-b' })
      .expect(201);

    const wsA = await agentA.get('/api/v1/workspace').expect(200);
    expect(wsA.body.id).toBe(regA.body.workspace.id);
    expect(wsA.body.name).toBe('Personal Workspace');

    const updatedA = await agentA
      .patch('/api/v1/workspace')
      .set(CSRF_HEADERS)
      .send({ name: '  Research Studio  ' })
      .expect(200);
    expect(updatedA.body.name).toBe('Research Studio');

    // User B still sees only User B's workspace
    const wsB = await agentB.get('/api/v1/workspace').expect(200);
    expect(wsB.body.id).toBe(regB.body.workspace.id);
    expect(wsB.body.name).toBe('Personal Workspace');

    // Client-supplied ownerId/id rejected by strict DTO validation
    await agentB
      .patch('/api/v1/workspace')
      .set(CSRF_HEADERS)
      .send({ name: 'Bypass', ownerId: regA.body.user.id })
      .expect(400);
  });

  it('rejects and revokes expired sessions and rejects deleted/revoked sessions', async () => {
    const agent = request.agent(app.getHttpServer());
    const reg = await agent
      .post('/api/v1/auth/register')
      .set(CSRF_HEADERS)
      .send({ email: 'expiry@tavlo.local', password: 'password-expiry-10' })
      .expect(201);

    // Simulate sliding inactivity timeout expired
    await prisma.session.updateMany({
      where: { userId: reg.body.user.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    await agent.get('/api/v1/workspace').expect(401);
    expect(await prisma.session.count({ where: { userId: reg.body.user.id } })).toBe(0);

    // Re-login and simulate 30-day absolute lifetime exceeded
    await agent
      .post('/api/v1/auth/login')
      .set(CSRF_HEADERS)
      .send({ email: 'expiry@tavlo.local', password: 'password-expiry-10' })
      .expect(200);

    await prisma.session.updateMany({
      where: { userId: reg.body.user.id },
      data: {
        createdAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    await agent.get('/api/v1/workspace').expect(401);
    expect(await prisma.session.count({ where: { userId: reg.body.user.id } })).toBe(0);
  });
});
