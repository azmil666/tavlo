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

function makeDoc(nodes: Array<Record<string, unknown>>) {
  return {
    type: 'doc',
    content: nodes,
  };
}

function paragraph(text: string) {
  return {
    type: 'paragraph',
    content: [{ type: 'text', text }],
  };
}

function linkParagraph(targetPageId: string, labelFallback: string) {
  return {
    type: 'paragraph',
    content: [
      { type: 'text', text: 'See ' },
      { type: 'internalLink', attrs: { targetPageId, labelFallback } },
    ],
  };
}

describe('Related Pages Integration (PostgreSQL)', () => {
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

  async function createPage(
    agent: ReturnType<typeof request.agent>,
    title: string,
    nodes: Array<Record<string, unknown>> = [paragraph('Body text')],
  ) {
    const created = await agent.post('/api/v1/pages').set(CSRF_HEADERS).send({ title }).expect(201);
    const page = created.body.page as { id: string; version: number };

    const updated = await agent
      .patch(`/api/v1/pages/${page.id}`)
      .set(CSRF_HEADERS)
      .send({
        contentJson: makeDoc(nodes),
        expectedVersion: page.version,
      })
      .expect(200);

    return updated.body.page as { id: string; title: string; version: number };
  }

  it('rejects unauthenticated requests, invalid UUIDs, invalid limits, and missing/trashed/foreign pages', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/pages/00000000-0000-4000-8000-000000000000/related')
      .expect(401);

    const { agent: agentA } = await registerAgent('rel-guard-a@tavlo.local');
    const { agent: agentB } = await registerAgent('rel-guard-b@tavlo.local');

    const pageA = await createPage(agentA, 'Workspace A Note');
    const trashedA = await createPage(agentA, 'Trashed Note');
    await agentA.delete(`/api/v1/pages/${trashedA.id}`).set(CSRF_HEADERS).expect(204);

    const pageB = await createPage(agentB, 'Workspace B Note');

    await agentA.get('/api/v1/pages/not-a-uuid/related').expect(400);
    await agentA.get(`/api/v1/pages/${pageA.id}/related?limit=0`).expect(400);
    await agentA.get(`/api/v1/pages/${pageA.id}/related?limit=21`).expect(400);
    await agentA.get(`/api/v1/pages/${pageA.id}/related?limit=1`).expect(200);
    await agentA.get(`/api/v1/pages/${pageA.id}/related?limit=20`).expect(200);

    await agentA.get('/api/v1/pages/00000000-0000-4000-8000-000000000000/related').expect(404);
    await agentA.get(`/api/v1/pages/${trashedA.id}/related`).expect(404);
    await agentA.get(`/api/v1/pages/${pageB.id}/related`).expect(404);
  });

  it('scores shared tags, shared collections, 2-hop bridges, and lexical overlap while excluding direct links, trashed pages, and foreign workspaces', async () => {
    const { agent: agentA } = await registerAgent('rel-rank-a@tavlo.local');
    const { agent: agentB } = await registerAgent('rel-rank-b@tavlo.local');

    // Create tags and collections in Workspace A
    const tagDesign = (
      await agentA.post('/api/v1/tags').set(CSRF_HEADERS).send({ name: 'Design' }).expect(201)
    ).body.tag.id as string;
    const tagSystems = (
      await agentA.post('/api/v1/tags').set(CSRF_HEADERS).send({ name: 'Systems' }).expect(201)
    ).body.tag.id as string;

    const colResearch = (
      await agentA
        .post('/api/v1/collections')
        .set(CSRF_HEADERS)
        .send({ name: 'Research' })
        .expect(201)
    ).body.collection.id as string;

    // Candidate pages (created before current page links)
    const candMulti = await createPage(agentA, 'Distributed Systems Notes', [
      paragraph('Consensus and graph architecture.'),
    ]);
    const candTagOnly = await createPage(agentA, 'Visual Grid Study');
    const candColOnly = await createPage(agentA, 'Reading List');
    const candBridge = await createPage(agentA, 'Two-Hop Neighbor');
    const candLexicalStrong = await createPage(agentA, 'Systems Architecture Guide', [
      paragraph('Systems architecture patterns.'),
    ]);
    const candDirectOut = await createPage(agentA, 'Direct Outgoing Target');
    const candDirectIn = await createPage(agentA, 'Direct Incoming Source');
    const candTrashed = await createPage(agentA, 'Trashed Candidate');
    const candViaTrashedBridge = await createPage(agentA, 'Behind Trashed Bridge');

    // Bridge pages
    const activeBridge = await createPage(agentA, 'Bridge Hub', [
      linkParagraph(candBridge.id, candBridge.title),
    ]);
    const trashedBridge = await createPage(agentA, 'Trashed Bridge', [
      linkParagraph(candViaTrashedBridge.id, candViaTrashedBridge.title),
    ]);

    // Current page P links to activeBridge, trashedBridge, and candDirectOut
    const currentP = await createPage(agentA, 'Systems Architecture', [
      linkParagraph(activeBridge.id, activeBridge.title),
      linkParagraph(trashedBridge.id, trashedBridge.title),
      linkParagraph(candDirectOut.id, candDirectOut.title),
    ]);

    // candDirectIn links to currentP (must be excluded even though it shares a tag)
    await agentA
      .patch(`/api/v1/pages/${candDirectIn.id}`)
      .set(CSRF_HEADERS)
      .send({
        contentJson: makeDoc([linkParagraph(currentP.id, currentP.title)]),
        expectedVersion: candDirectIn.version,
      })
      .expect(200);

    // Assign tags BEFORE trashing candTrashed so it has shared tags while trashed
    for (const pid of [
      currentP.id,
      candMulti.id,
      candDirectOut.id,
      candDirectIn.id,
      candTrashed.id,
    ]) {
      await agentA
        .put(`/api/v1/pages/${pid}/tags`)
        .set(CSRF_HEADERS)
        .send({ tagIds: [tagDesign, tagSystems] })
        .expect(200);
    }
    await agentA
      .put(`/api/v1/pages/${candTagOnly.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [tagDesign] })
      .expect(200);

    // Trash candTrashed and trashedBridge
    await agentA.delete(`/api/v1/pages/${candTrashed.id}`).set(CSRF_HEADERS).expect(204);
    await agentA.delete(`/api/v1/pages/${trashedBridge.id}`).set(CSRF_HEADERS).expect(204);

    // Assign collections: currentP, candMulti, candColOnly in Research
    for (const pid of [currentP.id, candMulti.id, candColOnly.id]) {
      await agentA
        .post(`/api/v1/collections/${colResearch}/pages`)
        .set(CSRF_HEADERS)
        .send({ pageId: pid })
        .expect(201);
    }

    // Foreign workspace page with matching title and tag must never appear
    const tagB = (
      await agentB.post('/api/v1/tags').set(CSRF_HEADERS).send({ name: 'Design' }).expect(201)
    ).body.tag.id as string;
    const foreignPage = await createPage(agentB, 'Systems Architecture Foreign');
    await agentB
      .put(`/api/v1/pages/${foreignPage.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [tagB] })
      .expect(200);

    const res1 = await agentA.get(`/api/v1/pages/${currentP.id}/related?limit=6`).expect(200);
    const res2 = await agentA.get(`/api/v1/pages/${currentP.id}/related?limit=6`).expect(200);

    // Deterministic ordering across repeated requests
    expect(res1.body).toEqual(res2.body);

    const suggestions = res1.body.suggestions as Array<{
      pageId: string;
      title: string;
      score: number;
      reasons: string[];
    }>;

    const ids = suggestions.map((s) => s.pageId);

    // Exclusions: self, direct outgoing, direct incoming, trashed candidate, behind trashed bridge, foreign workspace
    expect(ids).not.toContain(currentP.id);
    expect(ids).not.toContain(candDirectOut.id);
    expect(ids).not.toContain(candDirectIn.id);
    expect(ids).not.toContain(candTrashed.id);
    expect(ids).not.toContain(candViaTrashedBridge.id);
    expect(ids).not.toContain(foreignPage.id);

    // Multi-signal candidate ranks first (2 shared tags: +4, 1 shared col: +3, lexical: +1..+2)
    expect(suggestions[0]?.pageId).toBe(candMulti.id);
    expect(suggestions[0]?.score).toBeGreaterThanOrEqual(7);
    expect(suggestions[0]?.reasons).toEqual(
      expect.arrayContaining(['Shares 2 tags: Design, Systems', 'In same collection: Research']),
    );

    // Verify all expected single-signal candidates appear with accurate explanations
    const byId = new Map(suggestions.map((s) => [s.pageId, s]));
    expect(byId.get(candTagOnly.id)?.reasons).toEqual(['Shares 1 tag: Design']);
    expect(byId.get(candColOnly.id)?.reasons).toEqual(['In same collection: Research']);
    expect(byId.get(candBridge.id)?.reasons).toEqual(['Connected via Bridge Hub']);
    expect(byId.get(candLexicalStrong.id)?.reasons).toEqual(['Similar topic keywords']);
  });

  it('supports reverse-direction 2-hop bridges, excludes body-only weak lexical matches, and caps results at limit', async () => {
    const { agent } = await registerAgent('rel-edge@tavlo.local');

    const currentP = await createPage(agent, 'Quantum Computing', [
      paragraph('Introductory quantum notes.'),
    ]);

    // Reverse 2-hop bridge: candReverse -> bridgeReverse -> currentP
    const bridgeReverse = await createPage(agent, 'Reverse Bridge', [
      linkParagraph(currentP.id, currentP.title),
    ]);
    const candReverse = await createPage(agent, 'Reverse Two-Hop Candidate', [
      linkParagraph(bridgeReverse.id, bridgeReverse.title),
    ]);

    // Body-only weak lexical match (+1) without other signals must be excluded by threshold 2
    const weakLexicalOnly = await createPage(agent, 'Unrelated Grocery List', [
      paragraph(
        'Buy apples, bread, milk, cheese, coffee, and a book mentioning quantum physics in passing.',
      ),
    ]);

    // Create 6 additional tagged candidates to test limit=6 truncation (with candReverse = 7+ total)
    const tagId = (
      await agent.post('/api/v1/tags').set(CSRF_HEADERS).send({ name: 'Physics' }).expect(201)
    ).body.tag.id as string;

    await agent
      .put(`/api/v1/pages/${currentP.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [tagId] })
      .expect(200);

    for (let i = 1; i <= 6; i += 1) {
      const extra = await createPage(agent, `Physics Note ${i}`);
      await agent
        .put(`/api/v1/pages/${extra.id}/tags`)
        .set(CSRF_HEADERS)
        .send({ tagIds: [tagId] })
        .expect(200);
    }

    const res = await agent.get(`/api/v1/pages/${currentP.id}/related?limit=6`).expect(200);
    const suggestions = res.body.suggestions as Array<{
      pageId: string;
      score: number;
      reasons: string[];
    }>;

    expect(suggestions).toHaveLength(6);
    const ids = suggestions.map((s) => s.pageId);
    expect(ids).not.toContain(weakLexicalOnly.id);

    const fullRes = await agent.get(`/api/v1/pages/${currentP.id}/related?limit=20`).expect(200);
    const fullSuggestions = fullRes.body.suggestions as Array<{
      pageId: string;
      score: number;
      reasons: string[];
    }>;
    expect(fullSuggestions.some((s) => s.pageId === weakLexicalOnly.id)).toBe(false);
    const revEntry = fullSuggestions.find((s) => s.pageId === candReverse.id);
    expect(revEntry?.reasons).toEqual(['Connected via Reverse Bridge']);
  });
});
