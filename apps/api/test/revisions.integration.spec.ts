import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma, PrismaClient } from '@prisma/client';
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
      { type: 'text', text: 'Ref ' },
      { type: 'internalLink', attrs: { targetPageId, labelFallback } },
    ],
  };
}

describe('Page Revisions & Restore Integration (PostgreSQL)', () => {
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

  async function createPage(agent: ReturnType<typeof request.agent>, title: string) {
    const res = await agent.post('/api/v1/pages').set(CSRF_HEADERS).send({ title }).expect(201);
    return res.body.page as {
      id: string;
      title: string;
      version: number;
      contentJson: Record<string, unknown>;
    };
  }

  it('creates throttled auto revisions on title/content changes, skips unchanged/metadata updates, and supports manual checkpoints', async () => {
    const { agent } = await registerAgent('rev-auto@tavlo.local');
    const page = await createPage(agent, 'Initial Title');

    // Unchanged update does NOT create a revision
    const unchanged = await agent
      .patch(`/api/v1/pages/${page.id}`)
      .set(CSRF_HEADERS)
      .send({ title: 'Initial Title', expectedVersion: page.version })
      .expect(200);
    let version = unchanged.body.page.version as number;

    // Metadata-only update (isArchived) does NOT create a revision
    const archived = await agent
      .patch(`/api/v1/pages/${page.id}`)
      .set(CSRF_HEADERS)
      .send({ isArchived: true, expectedVersion: version })
      .expect(200);
    version = archived.body.page.version as number;

    let listRes = await agent.get(`/api/v1/pages/${page.id}/revisions`).expect(200);
    expect(listRes.body.revisions).toEqual([]);

    // First content change creates an `auto` revision capturing previous persisted state
    const edit1 = await agent
      .patch(`/api/v1/pages/${page.id}`)
      .set(CSRF_HEADERS)
      .send({
        contentJson: makeDoc([paragraph('First body edit')]),
        expectedVersion: version,
      })
      .expect(200);
    version = edit1.body.page.version as number;

    listRes = await agent.get(`/api/v1/pages/${page.id}/revisions`).expect(200);
    expect(listRes.body.revisions).toHaveLength(1);
    expect(listRes.body.revisions[0].reason).toBe('auto');
    expect(listRes.body.revisions[0].title).toBe('Initial Title');
    expect(listRes.body.revisions[0].contentJson).toBeUndefined();

    // Rapid subsequent title/content edits within 5 minutes do NOT create another `auto` revision
    const edit2 = await agent
      .patch(`/api/v1/pages/${page.id}`)
      .set(CSRF_HEADERS)
      .send({
        title: 'Renamed Title',
        contentJson: makeDoc([paragraph('Second rapid edit')]),
        expectedVersion: version,
      })
      .expect(200);
    version = edit2.body.page.version as number;

    listRes = await agent.get(`/api/v1/pages/${page.id}/revisions`).expect(200);
    expect(listRes.body.revisions).toHaveLength(1);

    // Backdate the auto revision by 6 minutes -> next title change creates a new auto revision
    const firstAutoId = listRes.body.revisions[0].id as string;
    await prisma.pageRevision.update({
      where: { id: firstAutoId },
      data: { createdAt: new Date(Date.now() - 6 * 60 * 1000) },
    });

    const edit3 = await agent
      .patch(`/api/v1/pages/${page.id}`)
      .set(CSRF_HEADERS)
      .send({ title: 'Title After Interval', expectedVersion: version })
      .expect(200);
    version = edit3.body.page.version as number;

    listRes = await agent.get(`/api/v1/pages/${page.id}/revisions`).expect(200);
    expect(listRes.body.revisions).toHaveLength(2);
    expect(listRes.body.revisions[0].reason).toBe('auto');
    expect(listRes.body.revisions[0].title).toBe('Renamed Title');

    // Manual checkpoint creates a revision immediately even when content is unchanged
    const cp1 = await agent
      .post(`/api/v1/pages/${page.id}/revisions`)
      .set(CSRF_HEADERS)
      .expect(201);
    const cp2 = await agent
      .post(`/api/v1/pages/${page.id}/revisions`)
      .set(CSRF_HEADERS)
      .expect(201);
    expect(cp1.body.revision.reason).toBe('manual');
    expect(cp2.body.revision.reason).toBe('manual');
    expect(cp1.body.revision.id).not.toBe(cp2.body.revision.id);

    listRes = await agent.get(`/api/v1/pages/${page.id}/revisions`).expect(200);
    expect(listRes.body.revisions).toHaveLength(4);
  });

  it('enforces the 50-revision cap by pruning oldest auto revisions before manual/pre_restore', async () => {
    const { agent } = await registerAgent('rev-cap@tavlo.local');
    const page = await createPage(agent, 'Retention Page');

    // Seed 49 auto revisions + 1 manual revision = 50 total
    const baseTime = Date.now() - 100 * 60 * 1000;
    const manualCreated = await prisma.pageRevision.create({
      data: {
        pageId: page.id,
        title: 'Oldest Manual',
        contentJson: makeDoc([paragraph('Manual snapshot')]) as Prisma.InputJsonValue,
        reason: 'manual',
        createdAt: new Date(baseTime),
      },
    });

    await prisma.pageRevision.createMany({
      data: Array.from({ length: 49 }, (_, i) => ({
        pageId: page.id,
        title: `Auto ${i + 1}`,
        contentJson: makeDoc([paragraph(`Auto body ${i + 1}`)]) as Prisma.InputJsonValue,
        reason: 'auto',
        createdAt: new Date(baseTime + (i + 1) * 1000),
      })),
    });

    // Creating a new manual checkpoint triggers pruning -> cap remains 50, oldest auto is pruned, manual survives
    await agent.post(`/api/v1/pages/${page.id}/revisions`).set(CSRF_HEADERS).expect(201);

    const listRes = await agent.get(`/api/v1/pages/${page.id}/revisions`).expect(200);
    expect(listRes.body.revisions).toHaveLength(50);

    const ids = listRes.body.revisions.map((r: { id: string }) => r.id);
    expect(ids).toContain(manualCreated.id);
    const titles = listRes.body.revisions.map((r: { title: string }) => r.title);
    expect(titles).not.toContain('Auto 1');
    expect(titles).toContain('Auto 2');
  });

  it('restores a revision atomically with pre_restore, version increment, contentText/search, links/backlinks, and conflict protection', async () => {
    const { agent } = await registerAgent('rev-restore@tavlo.local');
    const targetPage = await createPage(agent, 'Linked Target');
    const sourcePage = await createPage(agent, 'Historical Title');

    // Update sourcePage to have link + searchable historical phrase, then checkpoint it
    const v2 = await agent
      .patch(`/api/v1/pages/${sourcePage.id}`)
      .set(CSRF_HEADERS)
      .send({
        title: 'Historical Title',
        contentJson: makeDoc([
          paragraph('Unique lantern keyword in history.'),
          linkParagraph(targetPage.id, targetPage.title),
        ]),
        expectedVersion: sourcePage.version,
      })
      .expect(200);

    const checkpointRes = await agent
      .post(`/api/v1/pages/${sourcePage.id}/revisions`)
      .set(CSRF_HEADERS)
      .expect(201);
    const checkpointId = checkpointRes.body.revision.id as string;

    // Overwrite sourcePage removing the link and historical text
    const v3 = await agent
      .patch(`/api/v1/pages/${sourcePage.id}`)
      .set(CSRF_HEADERS)
      .send({
        title: 'Replaced Title',
        contentJson: makeDoc([paragraph('Completely different current content.')]),
        expectedVersion: v2.body.page.version,
      })
      .expect(200);
    const currentVersion = v3.body.page.version as number;

    // Verify backlink is currently gone and search doesn't find "lantern"
    const blBefore = await agent.get(`/api/v1/pages/${targetPage.id}/backlinks`).expect(200);
    expect(blBefore.body.backlinks).toEqual([]);
    const searchBefore = await agent.get('/api/v1/search?q=lantern').expect(200);
    expect(searchBefore.body.total).toBe(0);

    // Stale expectedVersion is rejected with 409 without creating pre_restore or mutating page
    await agent
      .post(`/api/v1/pages/${sourcePage.id}/revisions/${checkpointId}/restore`)
      .set(CSRF_HEADERS)
      .send({ expectedVersion: currentVersion - 1 })
      .expect(409);

    const afterConflictPage = await agent.get(`/api/v1/pages/${sourcePage.id}`).expect(200);
    expect(afterConflictPage.body.page.title).toBe('Replaced Title');

    // Valid restore succeeds
    const restored = await agent
      .post(`/api/v1/pages/${sourcePage.id}/revisions/${checkpointId}/restore`)
      .set(CSRF_HEADERS)
      .send({ expectedVersion: currentVersion })
      .expect(200);

    expect(restored.body.page.version).toBe(currentVersion + 1);
    expect(restored.body.page.title).toBe('Historical Title');
    expect(restored.body.page.contentText).toContain('Unique lantern keyword in history.');

    // Verify pre_restore snapshot captured 'Replaced Title'
    const revsAfter = await agent.get(`/api/v1/pages/${sourcePage.id}/revisions`).expect(200);
    const preRestore = revsAfter.body.revisions.find(
      (r: { reason: string }) => r.reason === 'pre_restore',
    );
    expect(preRestore).toBeDefined();
    expect(preRestore.title).toBe('Replaced Title');

    // Verify backlinks and PostgreSQL search reflect the restored content
    const blAfter = await agent.get(`/api/v1/pages/${targetPage.id}/backlinks`).expect(200);
    expect(blAfter.body.backlinks).toHaveLength(1);
    expect(blAfter.body.backlinks[0].sourcePageId).toBe(sourcePage.id);

    const searchAfter = await agent.get('/api/v1/search?q=lantern').expect(200);
    expect(searchAfter.body.total).toBe(1);
    expect(searchAfter.body.results[0].id).toBe(sourcePage.id);
  });

  it('rejects invalid UUIDs, cross-page, trashed, and foreign-workspace revision access', async () => {
    const { agent: agentA } = await registerAgent('rev-iso-a@tavlo.local');
    const { agent: agentB } = await registerAgent('rev-iso-b@tavlo.local');

    const pageA1 = await createPage(agentA, 'A1');
    const pageA2 = await createPage(agentA, 'A2');
    const pageB = await createPage(agentB, 'B1');

    const revA1 = (
      await agentA.post(`/api/v1/pages/${pageA1.id}/revisions`).set(CSRF_HEADERS).expect(201)
    ).body.revision.id as string;

    // Cross-page access
    await agentA.get(`/api/v1/pages/${pageA2.id}/revisions/${revA1}`).expect(404);
    await agentA
      .post(`/api/v1/pages/${pageA2.id}/revisions/${revA1}/restore`)
      .set(CSRF_HEADERS)
      .send({ expectedVersion: pageA2.version })
      .expect(404);

    // Foreign-workspace access
    await agentB.get(`/api/v1/pages/${pageA1.id}/revisions`).expect(404);
    await agentB.get(`/api/v1/pages/${pageA1.id}/revisions/${revA1}`).expect(404);
    await agentB.post(`/api/v1/pages/${pageA1.id}/revisions`).set(CSRF_HEADERS).expect(404);
    await agentB
      .post(`/api/v1/pages/${pageA1.id}/revisions/${revA1}/restore`)
      .set(CSRF_HEADERS)
      .send({ expectedVersion: 1 })
      .expect(404);

    // Invalid UUIDs
    await agentA.get('/api/v1/pages/not-a-uuid/revisions').expect(400);
    await agentA.get(`/api/v1/pages/${pageA1.id}/revisions/not-a-uuid`).expect(400);

    // Trashed page access
    await agentA.delete(`/api/v1/pages/${pageA1.id}`).set(CSRF_HEADERS).expect(204);
    await agentA.get(`/api/v1/pages/${pageA1.id}/revisions`).expect(404);
    await agentA.get(`/api/v1/pages/${pageA1.id}/revisions/${revA1}`).expect(404);
    await agentA.post(`/api/v1/pages/${pageA1.id}/revisions`).set(CSRF_HEADERS).expect(404);
    expect(pageB.id).toBeTruthy();
  });

  it('prevents concurrent autosaves from creating duplicate auto snapshots or partial revisions on conflict', async () => {
    const { agent } = await registerAgent('rev-concurrent-auto@tavlo.local');
    const page = await createPage(agent, 'Concurrent Auto');

    const [res1, res2] = await Promise.all([
      agent
        .patch(`/api/v1/pages/${page.id}`)
        .set(CSRF_HEADERS)
        .send({
          contentJson: makeDoc([paragraph('Concurrent edit A')]),
          expectedVersion: page.version,
        }),
      agent
        .patch(`/api/v1/pages/${page.id}`)
        .set(CSRF_HEADERS)
        .send({
          contentJson: makeDoc([paragraph('Concurrent edit B')]),
          expectedVersion: page.version,
        }),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const revs = await agent.get(`/api/v1/pages/${page.id}/revisions`).expect(200);
    expect(revs.body.revisions).toHaveLength(1);
    expect(revs.body.revisions[0].reason).toBe('auto');

    const current = await agent.get(`/api/v1/pages/${page.id}`).expect(200);
    expect(current.body.page.version).toBe(page.version + 1);
  });

  it('allows at most one concurrent restore with the same expectedVersion and avoids duplicate pre_restore snapshots', async () => {
    const { agent } = await registerAgent('rev-concurrent-restore@tavlo.local');
    const page = await createPage(agent, 'Concurrent Restore');

    const v2 = await agent
      .patch(`/api/v1/pages/${page.id}`)
      .set(CSRF_HEADERS)
      .send({
        title: 'Checkpoint V2',
        contentJson: makeDoc([paragraph('Restorable body')]),
        expectedVersion: page.version,
      })
      .expect(200);

    const cp = await agent.post(`/api/v1/pages/${page.id}/revisions`).set(CSRF_HEADERS).expect(201);

    const v3 = await agent
      .patch(`/api/v1/pages/${page.id}`)
      .set(CSRF_HEADERS)
      .send({
        title: 'Current V3',
        contentJson: makeDoc([paragraph('Newer body')]),
        expectedVersion: v2.body.page.version,
      })
      .expect(200);

    const [r1, r2] = await Promise.all([
      agent
        .post(`/api/v1/pages/${page.id}/revisions/${cp.body.revision.id}/restore`)
        .set(CSRF_HEADERS)
        .send({ expectedVersion: v3.body.page.version }),
      agent
        .post(`/api/v1/pages/${page.id}/revisions/${cp.body.revision.id}/restore`)
        .set(CSRF_HEADERS)
        .send({ expectedVersion: v3.body.page.version }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);

    const revs = await agent.get(`/api/v1/pages/${page.id}/revisions`).expect(200);
    const preRestores = revs.body.revisions.filter(
      (r: { reason: string }) => r.reason === 'pre_restore',
    );
    expect(preRestores).toHaveLength(1);

    const current = await agent.get(`/api/v1/pages/${page.id}`).expect(200);
    expect(current.body.page.version).toBe(v3.body.page.version + 1);
    expect(current.body.page.title).toBe('Checkpoint V2');
  });

  it('removes obsolete PageLink records and backlinks when restoring a snapshot without internal links', async () => {
    const { agent } = await registerAgent('rev-unlink-restore@tavlo.local');
    const targetPage = await createPage(agent, 'Target Page');
    const sourcePage = await createPage(agent, 'Source Page');

    // Checkpoint 1 has NO internal links
    const cpNoLinks = await agent
      .post(`/api/v1/pages/${sourcePage.id}/revisions`)
      .set(CSRF_HEADERS)
      .expect(201);

    // Update sourcePage to add an internal link to targetPage
    const linked = await agent
      .patch(`/api/v1/pages/${sourcePage.id}`)
      .set(CSRF_HEADERS)
      .send({
        contentJson: makeDoc([linkParagraph(targetPage.id, targetPage.title)]),
        expectedVersion: sourcePage.version,
      })
      .expect(200);

    const blBefore = await agent.get(`/api/v1/pages/${targetPage.id}/backlinks`).expect(200);
    expect(blBefore.body.backlinks).toHaveLength(1);

    // Restore Checkpoint 1 (no links) -> PageLink and backlink must disappear
    await agent
      .post(`/api/v1/pages/${sourcePage.id}/revisions/${cpNoLinks.body.revision.id}/restore`)
      .set(CSRF_HEADERS)
      .send({ expectedVersion: linked.body.page.version })
      .expect(200);

    const blAfter = await agent.get(`/api/v1/pages/${targetPage.id}/backlinks`).expect(200);
    expect(blAfter.body.backlinks).toEqual([]);

    const linkCount = await prisma.pageLink.count({ where: { sourcePageId: sourcePage.id } });
    expect(linkCount).toBe(0);
  });

  it('enforces the 50-revision cap across mixed types and never prunes revisions from another page', async () => {
    const { agent } = await registerAgent('rev-mixed-cap@tavlo.local');
    const pageA = await createPage(agent, 'Page A');
    const pageB = await createPage(agent, 'Page B');

    await agent.post(`/api/v1/pages/${pageB.id}/revisions`).set(CSRF_HEADERS).expect(201);

    const baseTime = Date.now() - 200 * 60 * 1000;
    // Seed 50 pre_restore revisions on pageA (no auto revisions left)
    await prisma.pageRevision.createMany({
      data: Array.from({ length: 50 }, (_, i) => ({
        pageId: pageA.id,
        title: `Pre ${i + 1}`,
        contentJson: makeDoc([paragraph(`Pre ${i + 1}`)]) as Prisma.InputJsonValue,
        reason: 'pre_restore',
        createdAt: new Date(baseTime + i * 1000),
      })),
    });

    // Adding a manual checkpoint prunes oldest pre_restore ('Pre 1') to stay at 50
    await agent.post(`/api/v1/pages/${pageA.id}/revisions`).set(CSRF_HEADERS).expect(201);

    const listA = await agent.get(`/api/v1/pages/${pageA.id}/revisions`).expect(200);
    expect(listA.body.revisions).toHaveLength(50);
    const titlesA = listA.body.revisions.map((r: { title: string }) => r.title);
    expect(titlesA).not.toContain('Pre 1');
    expect(titlesA).toContain('Pre 2');

    // Page B's revision is completely untouched
    const listB = await agent.get(`/api/v1/pages/${pageB.id}/revisions`).expect(200);
    expect(listB.body.revisions).toHaveLength(1);
  });
});
