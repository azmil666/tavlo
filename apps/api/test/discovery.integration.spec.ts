import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaClient } from '@prisma/client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

const CSRF_HEADERS = {
  Origin: 'http://localhost:5173',
  'X-Requested-With': 'XMLHttpRequest',
};

function makeTipTapDoc(text: string) {
  return {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text }],
      },
    ],
  };
}

describe('Discovery Integration (PostgreSQL Full-Text Search)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    const dbUrl =
      process.env.TEST_DATABASE_URL ??
      'postgresql://tavlo:tavlo_dev_password@127.0.0.1:5433/tavlo_test';
    process.env.DATABASE_URL = dbUrl;

    prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
    await prisma.$connect();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
  });

  async function registerAgent(email: string) {
    const agent = request.agent(app.getHttpServer());
    const res = await agent
      .post('/api/v1/auth/register')
      .set(CSRF_HEADERS)
      .send({ email, password: 'strong-password-10' })
      .expect(201);
    return { agent, workspace: res.body.workspace as { id: string } };
  }

  async function createPageWithContent(
    agent: ReturnType<typeof request.agent>,
    title: string,
    bodyText: string,
  ) {
    const created = await agent.post('/api/v1/pages').set(CSRF_HEADERS).send({ title }).expect(201);
    const page = created.body.page as { id: string; version: number };

    const updated = await agent
      .patch(`/api/v1/pages/${page.id}`)
      .set(CSRF_HEADERS)
      .send({
        contentJson: makeTipTapDoc(bodyText),
        expectedVersion: page.version,
      })
      .expect(200);

    return updated.body.page as { id: string; title: string; updatedAt: string };
  }

  it('rejects unauthenticated search requests with 401', async () => {
    await request(app.getHttpServer()).get('/api/v1/search?q=architecture').expect(401);
  });

  it('ranks title matches above body-only matches, supports English stemming, and generates safe snippets', async () => {
    const { agent } = await registerAgent('search-rank@tavlo.local');

    const bodyMatch = await createPageWithContent(
      agent,
      'Weekly Notes',
      'We spent the afternoon running benchmarks on our database queries.',
    );
    const titleMatch = await createPageWithContent(
      agent,
      'Running Checklist',
      'Includes \u0001spoofed\u0002 and <<mark>mark>nested</<mark>/mark> text.',
    );

    const res = await agent.get('/api/v1/search?q=run').expect(200);
    expect(res.body.total).toBe(2);
    expect(res.body.limit).toBe(20);
    expect(res.body.offset).toBe(0);
    expect(res.body.results.map((r: { id: string }) => r.id)).toEqual([
      titleMatch.id,
      bodyMatch.id,
    ]);
    expect(res.body.results[0].rank).toBeGreaterThan(res.body.results[1].rank);
    expect(res.body.results[1].snippet).toContain('\u0001running\u0002');
    expect(res.body.results[0].snippet).toContain('spoofed');
    expect(res.body.results[0].snippet).toContain('nested');
    expect(res.body.results[0].snippet).not.toContain('\u0001');
    expect(res.body.results[0].snippet).not.toContain('\u0002');

    // Phrase and negation operators via websearch_to_tsquery
    const phraseRes = await agent
      .get('/api/v1/search')
      .query({ q: '"database queries"' })
      .expect(200);
    expect(phraseRes.body.total).toBe(1);
    expect(phraseRes.body.results[0].id).toBe(bodyMatch.id);

    const negatedRes = await agent
      .get('/api/v1/search')
      .query({ q: 'run -benchmarks' })
      .expect(200);
    expect(negatedRes.body.total).toBe(1);
    expect(negatedRes.body.results[0].id).toBe(titleMatch.id);
  });

  it('filters by tagId, collectionId, and combined tagId + collectionId', async () => {
    const { agent } = await registerAgent('search-filters@tavlo.local');

    const pBoth = await createPageWithContent(
      agent,
      'Graph Algorithms',
      'Breadth-first traversal notes.',
    );
    const pTagOnly = await createPageWithContent(
      agent,
      'Graph Theory',
      'Adjacency list traversal notes.',
    );
    const pColOnly = await createPageWithContent(
      agent,
      'Graph Visualization',
      'Canvas traversal notes.',
    );

    const tagRes = await agent
      .post('/api/v1/tags')
      .set(CSRF_HEADERS)
      .send({ name: 'Algorithms' })
      .expect(201);
    const tagId = tagRes.body.tag.id as string;

    const colRes = await agent
      .post('/api/v1/collections')
      .set(CSRF_HEADERS)
      .send({ name: 'CS Study' })
      .expect(201);
    const collectionId = colRes.body.collection.id as string;

    await agent
      .put(`/api/v1/pages/${pBoth.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [tagId] })
      .expect(200);
    await agent
      .put(`/api/v1/pages/${pTagOnly.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [tagId] })
      .expect(200);

    await agent
      .post(`/api/v1/collections/${collectionId}/pages`)
      .set(CSRF_HEADERS)
      .send({ pageId: pBoth.id })
      .expect(201);
    await agent
      .post(`/api/v1/collections/${collectionId}/pages`)
      .set(CSRF_HEADERS)
      .send({ pageId: pColOnly.id })
      .expect(201);

    const byTag = await agent.get(`/api/v1/search?q=traversal&tagId=${tagId}`).expect(200);
    expect(byTag.body.total).toBe(2);
    expect(byTag.body.results.map((r: { id: string }) => r.id).sort()).toEqual(
      [pBoth.id, pTagOnly.id].sort(),
    );
    expect(byTag.body.results[0].tags).toEqual([{ id: tagId, name: 'Algorithms' }]);

    const byCol = await agent
      .get(`/api/v1/search?q=traversal&collectionId=${collectionId}`)
      .expect(200);
    expect(byCol.body.total).toBe(2);
    expect(byCol.body.results.map((r: { id: string }) => r.id).sort()).toEqual(
      [pBoth.id, pColOnly.id].sort(),
    );

    const byBoth = await agent
      .get(`/api/v1/search?q=traversal&tagId=${tagId}&collectionId=${collectionId}`)
      .expect(200);
    expect(byBoth.body.total).toBe(1);
    expect(byBoth.body.results[0].id).toBe(pBoth.id);
  });

  it('excludes soft-deleted pages and enforces workspace isolation on pages and filters', async () => {
    const { agent: agentA } = await registerAgent('search-iso-a@tavlo.local');
    const { agent: agentB } = await registerAgent('search-iso-b@tavlo.local');

    const activeA = await createPageWithContent(agentA, 'Kyoto Itinerary', 'Temples and gardens.');
    const trashedA = await createPageWithContent(agentA, 'Kyoto Draft', 'Old temple notes.');
    await agentA.delete(`/api/v1/pages/${trashedA.id}`).set(CSRF_HEADERS).expect(204);

    await createPageWithContent(agentB, 'Kyoto Secret', 'Foreign workspace page.');
    const tagB = (
      await agentB.post('/api/v1/tags').set(CSRF_HEADERS).send({ name: 'PrivateTag' }).expect(201)
    ).body.tag.id as string;
    const colB = (
      await agentB
        .post('/api/v1/collections')
        .set(CSRF_HEADERS)
        .send({ name: 'PrivateCol' })
        .expect(201)
    ).body.collection.id as string;

    const searchA = await agentA.get('/api/v1/search?q=Kyoto').expect(200);
    expect(searchA.body.total).toBe(1);
    expect(searchA.body.results[0].id).toBe(activeA.id);

    // Foreign-workspace and nonexistent UUIDs return 404; invalid UUIDs return 400
    await agentA.get(`/api/v1/search?q=Kyoto&tagId=${tagB}`).expect(404);
    await agentA.get(`/api/v1/search?q=Kyoto&collectionId=${colB}`).expect(404);
    await agentA
      .get('/api/v1/search?q=Kyoto&tagId=00000000-0000-4000-8000-000000000000')
      .expect(404);
    await agentA.get('/api/v1/search?q=Kyoto&tagId=not-a-uuid').expect(400);
    await agentA.get('/api/v1/search?q=Kyoto&collectionId=not-a-uuid').expect(400);
  });

  it('supports pagination, deterministic ordering, and empty/whitespace queries for recent pages', async () => {
    const { agent } = await registerAgent('search-page@tavlo.local');

    const p1 = await createPageWithContent(agent, 'Alpha Entry', 'Shared keyword obsidian.');
    const p2 = await createPageWithContent(agent, 'Beta Entry', 'Shared keyword obsidian.');
    const p3 = await createPageWithContent(agent, 'Gamma Entry', 'Shared keyword obsidian.');

    // Touch p1 so its updatedAt is newest
    await agent
      .patch(`/api/v1/pages/${p1.id}`)
      .set(CSRF_HEADERS)
      .send({ title: 'Alpha Entry Updated', expectedVersion: 2 })
      .expect(200);

    // Empty and whitespace-only queries return recent active pages ordered by updatedAt DESC, id ASC
    // (includes the 1 starter page created on registration + 3 newly created pages = 4 total)
    const emptyRes = await agent.get('/api/v1/search?q=&limit=2&offset=0').expect(200);
    expect(emptyRes.body.total).toBe(4);
    expect(emptyRes.body.limit).toBe(2);
    expect(emptyRes.body.offset).toBe(0);
    expect(emptyRes.body.results).toHaveLength(2);
    expect(emptyRes.body.results[0].id).toBe(p1.id);
    expect(emptyRes.body.results[0].rank).toBe(0);
    expect(emptyRes.body.results[0].snippet).toBe('');

    const whitespaceRes = await agent
      .get('/api/v1/search?q=%20%20%09&limit=2&offset=2')
      .expect(200);
    expect(whitespaceRes.body.total).toBe(4);
    expect(whitespaceRes.body.results).toHaveLength(2);
    expect([p2.id, p3.id]).toContain(whitespaceRes.body.results[0].id);

    // Paginated FTS query preserves total even when offset >= total
    const ftsPage1 = await agent.get('/api/v1/search?q=obsidian&limit=2&offset=0').expect(200);
    const ftsPage2 = await agent.get('/api/v1/search?q=obsidian&limit=2&offset=2').expect(200);
    const ftsPageEmpty = await agent.get('/api/v1/search?q=obsidian&limit=2&offset=10').expect(200);

    expect(ftsPage1.body.total).toBe(3);
    expect(ftsPage1.body.results).toHaveLength(2);
    expect(ftsPage2.body.total).toBe(3);
    expect(ftsPage2.body.results).toHaveLength(1);
    expect(ftsPageEmpty.body.total).toBe(3);
    expect(ftsPageEmpty.body.results).toEqual([]);

    const allIds = [
      ...ftsPage1.body.results.map((r: { id: string }) => r.id),
      ...ftsPage2.body.results.map((r: { id: string }) => r.id),
    ];
    expect(new Set(allIds).size).toBe(3);

    // Reject invalid pagination bounds and accept max offset 100000
    await agent.get('/api/v1/search?offset=100000').expect(200);
    await agent.get('/api/v1/search?offset=100001').expect(400);
    await agent.get('/api/v1/search?limit=0').expect(400);
    await agent.get('/api/v1/search?limit=101').expect(400);
    await agent.get('/api/v1/search?offset=-1').expect(400);
    await agent.get('/api/v1/search?limit=abc').expect(400);
    await agent.get('/api/v1/search?offset=xyz').expect(400);
  });

  it('safely handles special characters, malformed queries, and SQL injection-style inputs', async () => {
    const { agent: agentA } = await registerAgent('search-safe-a@tavlo.local');
    const { agent: agentB } = await registerAgent('search-safe-b@tavlo.local');

    await createPageWithContent(agentA, "User's Guide (v2)", 'Read-only & safe parsing.');
    await createPageWithContent(agentB, 'Secret Workspace Page', 'Should never be exposed.');

    const trickyQueries = [
      '"unclosed quote',
      '((nested & | ! parens))',
      '!@#$%^&*()_+-=[]{}|;:\'",.<>/?',
      "' OR 1=1 --",
      "'; DROP TABLE pages; --",
      'the and of',
    ];

    for (const q of trickyQueries) {
      const res = await agentA.get('/api/v1/search').query({ q }).expect(200);
      expect(Array.isArray(res.body.results)).toBe(true);
      expect(typeof res.body.total).toBe('number');
      for (const item of res.body.results as Array<{ title: string }>) {
        expect(item.title).not.toBe('Secret Workspace Page');
      }
    }
  });
});
