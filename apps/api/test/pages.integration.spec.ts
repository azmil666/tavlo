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

describe('Pages & Tree Management (Integration)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  beforeAll(async () => {
    assertSafeTestDatabase(TEST_DATABASE_URL);
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
    process.env.AUTH_RATE_LIMIT_MAX = '200';

    prisma = new PrismaClient({
      datasources: { db: { url: TEST_DATABASE_URL } },
    });
    await prisma.$connect();

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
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

  async function registerAgent(email: string) {
    const agent = request.agent(app.getHttpServer());
    const res = await agent
      .post('/api/v1/auth/register')
      .set(CSRF_HEADERS)
      .send({ email, password: 'strong-password-10' })
      .expect(201);
    return { agent, user: res.body.user, workspace: res.body.workspace };
  }

  it('creates nested pages, renames with optimistic concurrency, and builds hierarchical tree', async () => {
    const { agent } = await registerAgent('tree@tavlo.local');

    const rootRes = await agent
      .post('/api/v1/pages')
      .set(CSRF_HEADERS)
      .send({ title: '  Projects  ' })
      .expect(201);
    const rootId = rootRes.body.page.id as string;
    expect(rootRes.body.page.title).toBe('Projects');

    const childRes = await agent
      .post('/api/v1/pages')
      .set(CSRF_HEADERS)
      .send({ title: 'Tavlo Roadmap', parentPageId: rootId })
      .expect(201);
    const childId = childRes.body.page.id as string;

    // Rename child
    const renamed = await agent
      .patch(`/api/v1/pages/${childId}`)
      .set(CSRF_HEADERS)
      .send({ title: 'Tavlo MVP', expectedVersion: 1 })
      .expect(200);
    expect(renamed.body.page.title).toBe('Tavlo MVP');
    expect(renamed.body.page.version).toBe(2);

    // Stale version conflict
    await agent
      .patch(`/api/v1/pages/${childId}`)
      .set(CSRF_HEADERS)
      .send({ title: 'Stale', expectedVersion: 1 })
      .expect(409);

    const treeRes = await agent.get('/api/v1/pages/tree').expect(200);
    const projectsNode = treeRes.body.pages.find((p: { id: string }) => p.id === rootId);
    expect(projectsNode).toBeDefined();
    expect(projectsNode.children).toHaveLength(1);
    expect(projectsNode.children[0].title).toBe('Tavlo MVP');
  });

  it('prevents self-cycles, descendant cycles, and enforces 10-level max nesting depth', async () => {
    const { agent } = await registerAgent('depth@tavlo.local');

    // Create a chain of 10 pages (depth 1..10)
    let parentId: string | null = null;
    const chainIds: string[] = [];
    for (let i = 1; i <= 10; i += 1) {
      const res = await agent
        .post('/api/v1/pages')
        .set(CSRF_HEADERS)
        .send({ title: `Level ${i}`, parentPageId: parentId })
        .expect(201);
      parentId = res.body.page.id as string;
      chainIds.push(parentId);
    }

    // Creating an 11th level fails
    const eleventh = await agent
      .post('/api/v1/pages')
      .set(CSRF_HEADERS)
      .send({ title: 'Level 11', parentPageId: chainIds[9] })
      .expect(400);
    expect(eleventh.body.error.code).toBe('VALIDATION_ERROR');

    // Self-cycle fails
    await agent
      .post(`/api/v1/pages/${chainIds[0]}/move`)
      .set(CSRF_HEADERS)
      .send({ parentPageId: chainIds[0], sortOrder: 0 })
      .expect(400);

    // Descendant cycle fails (move root under its grandchild)
    await agent
      .post(`/api/v1/pages/${chainIds[0]}/move`)
      .set(CSRF_HEADERS)
      .send({ parentPageId: chainIds[2], sortOrder: 0 })
      .expect(400);

    // Create a 2-level subtree (subRoot -> subChild) and try moving under Level 9 (9 + 2 = 11 -> rejected)
    const subRoot = await agent
      .post('/api/v1/pages')
      .set(CSRF_HEADERS)
      .send({ title: 'SubRoot' })
      .expect(201);
    await agent
      .post('/api/v1/pages')
      .set(CSRF_HEADERS)
      .send({ title: 'SubChild', parentPageId: subRoot.body.page.id })
      .expect(201);

    await agent
      .post(`/api/v1/pages/${subRoot.body.page.id}/move`)
      .set(CSRF_HEADERS)
      .send({ parentPageId: chainIds[8], sortOrder: 0 })
      .expect(400);

    // Moving subRoot (height 2) under Level 8 (8 + 2 = 10 -> allowed)
    await agent
      .post(`/api/v1/pages/${subRoot.body.page.id}/move`)
      .set(CSRF_HEADERS)
      .send({ parentPageId: chainIds[7], sortOrder: 0 })
      .expect(200);
  });

  it('recursively soft-deletes subtree, restores subtree preserving hierarchy, excludes previously trashed descendants, and promotes to root when parent stays deleted', async () => {
    const { agent } = await registerAgent('restore@tavlo.local');

    const parent = (
      await agent.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'Parent' }).expect(201)
    ).body.page;
    const childA = (
      await agent
        .post('/api/v1/pages')
        .set(CSRF_HEADERS)
        .send({ title: 'Child A', parentPageId: parent.id })
        .expect(201)
    ).body.page;
    const grandchildA = (
      await agent
        .post('/api/v1/pages')
        .set(CSRF_HEADERS)
        .send({ title: 'Grandchild A', parentPageId: childA.id })
        .expect(201)
    ).body.page;
    const preTrashedChild = (
      await agent
        .post('/api/v1/pages')
        .set(CSRF_HEADERS)
        .send({ title: 'Pre-Trashed Child', parentPageId: parent.id })
        .expect(201)
    ).body.page;

    // Soft-delete preTrashedChild earlier
    await agent.delete(`/api/v1/pages/${preTrashedChild.id}`).set(CSRF_HEADERS).expect(204);
    await new Promise((resolve) => setTimeout(resolve, 15));

    // Recursively soft-delete parent -> cascades to childA & grandchildA with shared deletedAt
    await agent.delete(`/api/v1/pages/${parent.id}`).set(CSRF_HEADERS).expect(204);

    // Active tree has only starter Welcome page
    const treeAfterDelete = await agent.get('/api/v1/pages/tree').expect(200);
    expect(treeAfterDelete.body.pages.map((p: { title: string }) => p.title)).toEqual([
      'Welcome to Tavlo',
    ]);

    // Trash contains all 4 deleted pages
    const trashRes = await agent.get('/api/v1/pages/trash').expect(200);
    expect(trashRes.body.pages).toHaveLength(4);

    // Restore parent -> restores parent, childA, grandchildA with preserved hierarchy,
    // while leaving preTrashedChild in Trash
    await agent.post(`/api/v1/pages/${parent.id}/restore`).set(CSRF_HEADERS).expect(200);

    const treeAfterRestore = await agent.get('/api/v1/pages/tree').expect(200);
    const restoredParent = treeAfterRestore.body.pages.find(
      (p: { id: string }) => p.id === parent.id,
    );
    expect(restoredParent).toBeDefined();
    expect(restoredParent.children).toHaveLength(1);
    expect(restoredParent.children[0].id).toBe(childA.id);
    expect(restoredParent.children[0].children[0].id).toBe(grandchildA.id);

    const trashAfterRestore = await agent.get('/api/v1/pages/trash').expect(200);
    expect(trashAfterRestore.body.pages.map((p: { id: string }) => p.id)).toEqual([
      preTrashedChild.id,
    ]);

    // Restore preTrashedChild while its parent is active -> keeps parent,
    // then delete parent again and restore childA alone -> promotes childA to root
    await agent.delete(`/api/v1/pages/${parent.id}`).set(CSRF_HEADERS).expect(204);
    const restoredChildAlone = await agent
      .post(`/api/v1/pages/${childA.id}/restore`)
      .set(CSRF_HEADERS)
      .expect(200);
    expect(restoredChildAlone.body.page.parentPageId).toBeNull();
  });

  it('enforces recursive permanent deletion rules, dependent cleanup, and cross-user IDOR isolation', async () => {
    const { agent: agentA, workspace: wsA } = await registerAgent('ownera@tavlo.local');
    const { agent: agentB } = await registerAgent('ownerb@tavlo.local');

    const leaf = (
      await agentA.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'Leaf' }).expect(201)
    ).body.page;
    await agentA.delete(`/api/v1/pages/${leaf.id}`).set(CSRF_HEADERS).expect(204);
    await agentA.delete(`/api/v1/pages/${leaf.id}/permanent`).set(CSRF_HEADERS).expect(204);
    expect(await prisma.page.findUnique({ where: { id: leaf.id } })).toBeNull();

    // Subtree permanent deletion & active-descendant rejection
    const parent = (
      await agentA.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'Parent' }).expect(201)
    ).body.page;
    const child = (
      await agentA
        .post('/api/v1/pages')
        .set(CSRF_HEADERS)
        .send({ title: 'Child', parentPageId: parent.id })
        .expect(201)
    ).body.page;

    // Add dependent revision & link to verify cascade cleanup
    await prisma.pageRevision.create({
      data: {
        pageId: child.id,
        title: 'Child',
        contentJson: { type: 'doc', content: [] },
        reason: 'manual',
      },
    });
    await prisma.pageLink.create({
      data: {
        workspaceId: wsA.id,
        sourcePageId: parent.id,
        targetPageId: child.id,
      },
    });

    // Cannot permanently delete an active page
    await agentA.delete(`/api/v1/pages/${parent.id}/permanent`).set(CSRF_HEADERS).expect(400);

    // Soft-delete parent + child, then restore child so parent is trashed while child is active
    await agentA.delete(`/api/v1/pages/${parent.id}`).set(CSRF_HEADERS).expect(204);
    await agentA.post(`/api/v1/pages/${child.id}/restore`).set(CSRF_HEADERS).expect(200);
    // Re-attach child under parent in DB to simulate trashed parent with active child
    await prisma.page.update({ where: { id: child.id }, data: { parentPageId: parent.id } });
    await agentA.delete(`/api/v1/pages/${parent.id}/permanent`).set(CSRF_HEADERS).expect(400);

    // Cross-user IDOR isolation
    await agentB.get(`/api/v1/pages/${parent.id}`).expect(404);
    await agentB
      .patch(`/api/v1/pages/${child.id}`)
      .set(CSRF_HEADERS)
      .send({ title: 'Hijack', expectedVersion: 1 })
      .expect(404);
    await agentB.delete(`/api/v1/pages/${parent.id}/permanent`).set(CSRF_HEADERS).expect(404);

    // Now soft-delete child as well and permanently delete entire subtree
    await agentA.delete(`/api/v1/pages/${child.id}`).set(CSRF_HEADERS).expect(204);
    await agentA.delete(`/api/v1/pages/${parent.id}/permanent`).set(CSRF_HEADERS).expect(204);

    expect(await prisma.page.findUnique({ where: { id: parent.id } })).toBeNull();
    expect(await prisma.page.findUnique({ where: { id: child.id } })).toBeNull();
    expect(await prisma.pageRevision.count({ where: { pageId: child.id } })).toBe(0);
    expect(await prisma.pageLink.count({ where: { workspaceId: wsA.id } })).toBe(0);
  });

  it('persists formatted TipTap contentJson, derives contentText server-side, and enforces 512 KB limit and version conflicts', async () => {
    const { agent } = await registerAgent('editor@tavlo.local');

    const created = (
      await agent.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'Editor Note' }).expect(201)
    ).body.page;

    const doc = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Overview' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Structured ' },
            { type: 'text', text: 'editor', marks: [{ type: 'bold' }] },
          ],
        },
      ],
    };

    const updated = await agent
      .patch(`/api/v1/pages/${created.id}`)
      .set(CSRF_HEADERS)
      .send({ contentJson: doc, expectedVersion: 1 })
      .expect(200);

    expect(updated.body.page.version).toBe(2);
    expect(updated.body.page.contentText).toBe('Overview\nStructured editor');
    expect(updated.body.page.contentJson).toEqual(doc);

    // Client-supplied contentText is rejected by strict DTO validation
    await agent
      .patch(`/api/v1/pages/${created.id}`)
      .set(CSRF_HEADERS)
      .send({ contentText: 'Injected', expectedVersion: 2 })
      .expect(400);

    // Stale version returns 409 CONFLICT
    const conflict = await agent
      .patch(`/api/v1/pages/${created.id}`)
      .set(CSRF_HEADERS)
      .send({ contentJson: doc, expectedVersion: 1 })
      .expect(409);
    expect(conflict.body.error.code).toBe('CONFLICT');

    // Oversized > 512 KB document rejected with 400 VALIDATION_ERROR
    const oversizedDoc = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'x'.repeat(513 * 1024) }] }],
    };
    const oversized = await agent
      .patch(`/api/v1/pages/${created.id}`)
      .set(CSRF_HEADERS)
      .send({ contentJson: oversizedDoc, expectedVersion: 2 })
      .expect(400);
    expect(oversized.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('synchronises PageLink records transactionally, handles duplicates, and rejects cross-workspace or nonexistent targets', async () => {
    const { agent: agentA } = await registerAgent('links-a@tavlo.local');
    const { agent: agentB } = await registerAgent('links-b@tavlo.local');

    const source = (
      await agentA.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'Source' }).expect(201)
    ).body.page;
    const targetOne = (
      await agentA.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'Target One' }).expect(201)
    ).body.page;
    const targetTwo = (
      await agentA.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'Target Two' }).expect(201)
    ).body.page;
    const foreignPage = (
      await agentB.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'Foreign' }).expect(201)
    ).body.page;

    // Save with duplicate reference to targetOne and one reference to targetTwo
    const withLinksDoc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'First mention ' },
            {
              type: 'internalLink',
              attrs: { targetPageId: targetOne.id, labelFallback: 'Target One' },
            },
            { type: 'text', text: ' and repeat ' },
            {
              type: 'internalLink',
              attrs: { targetPageId: targetOne.id, labelFallback: 'Target One' },
            },
          ],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Second mention ' },
            {
              type: 'internalLink',
              attrs: { targetPageId: targetTwo.id, labelFallback: 'Target Two' },
            },
          ],
        },
      ],
    };

    await agentA
      .patch(`/api/v1/pages/${source.id}`)
      .set(CSRF_HEADERS)
      .send({ contentJson: withLinksDoc, expectedVersion: 1 })
      .expect(200);

    const createdLinks = await prisma.pageLink.findMany({
      where: { sourcePageId: source.id },
      orderBy: { targetPageId: 'asc' },
    });
    expect(createdLinks).toHaveLength(2);
    const linkOne = createdLinks.find((l) => l.targetPageId === targetOne.id);
    expect(linkOne?.contextSnippet).toContain('First mention [[Target One]]');

    // Update content removing targetTwo -> removes targetTwo PageLink
    const removedTwoDoc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'internalLink',
              attrs: { targetPageId: targetOne.id, labelFallback: 'Target One' },
            },
          ],
        },
      ],
    };

    await agentA
      .patch(`/api/v1/pages/${source.id}`)
      .set(CSRF_HEADERS)
      .send({ contentJson: removedTwoDoc, expectedVersion: 2 })
      .expect(200);

    const remainingLinks = await prisma.pageLink.findMany({
      where: { sourcePageId: source.id },
    });
    expect(remainingLinks.map((l) => l.targetPageId)).toEqual([targetOne.id]);

    // Cross-workspace target is rejected and rolls back content + version + links
    const crossWorkspaceDoc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Should roll back ' },
            {
              type: 'internalLink',
              attrs: { targetPageId: foreignPage.id, labelFallback: 'Foreign' },
            },
          ],
        },
      ],
    };
    await agentA
      .patch(`/api/v1/pages/${source.id}`)
      .set(CSRF_HEADERS)
      .send({ contentJson: crossWorkspaceDoc, expectedVersion: 3 })
      .expect(400);

    // Nonexistent target UUID is rejected and rolls back
    const nonexistentDoc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'internalLink',
              attrs: {
                targetPageId: '99999999-9999-4999-8999-999999999999',
                labelFallback: 'Ghost',
              },
            },
          ],
        },
      ],
    };
    await agentA
      .patch(`/api/v1/pages/${source.id}`)
      .set(CSRF_HEADERS)
      .send({ contentJson: nonexistentDoc, expectedVersion: 3 })
      .expect(400);

    const afterFailures = await prisma.page.findUniqueOrThrow({ where: { id: source.id } });
    expect(afterFailures.version).toBe(3);
    expect(afterFailures.contentJson).toEqual(removedTwoDoc);
    const linksAfterFailures = await prisma.pageLink.findMany({
      where: { sourcePageId: source.id },
    });
    expect(linksAfterFailures.map((l) => l.targetPageId)).toEqual([targetOne.id]);
  });

  it('returns active backlinks, excludes soft-deleted sources, and enforces workspace isolation', async () => {
    const { agent: agentA } = await registerAgent('backlinks-a@tavlo.local');
    const { agent: agentB } = await registerAgent('backlinks-b@tavlo.local');

    const target = (
      await agentA.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'Target Hub' }).expect(201)
    ).body.page;
    const sourceActive = (
      await agentA
        .post('/api/v1/pages')
        .set(CSRF_HEADERS)
        .send({ title: 'Active Source' })
        .expect(201)
    ).body.page;
    const sourceTrashed = (
      await agentA
        .post('/api/v1/pages')
        .set(CSRF_HEADERS)
        .send({ title: 'Trashed Source' })
        .expect(201)
    ).body.page;

    const linkDoc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'References ' },
            {
              type: 'internalLink',
              attrs: { targetPageId: target.id, labelFallback: 'Target Hub' },
            },
          ],
        },
      ],
    };

    await agentA
      .patch(`/api/v1/pages/${sourceActive.id}`)
      .set(CSRF_HEADERS)
      .send({ contentJson: linkDoc, expectedVersion: 1 })
      .expect(200);
    await agentA
      .patch(`/api/v1/pages/${sourceTrashed.id}`)
      .set(CSRF_HEADERS)
      .send({ contentJson: linkDoc, expectedVersion: 1 })
      .expect(200);

    // Soft-delete one source page
    await agentA.delete(`/api/v1/pages/${sourceTrashed.id}`).set(CSRF_HEADERS).expect(204);

    const backlinksRes = await agentA.get(`/api/v1/pages/${target.id}/backlinks`).expect(200);
    expect(backlinksRes.body.backlinks).toHaveLength(1);
    expect(backlinksRes.body.backlinks[0]).toMatchObject({
      sourcePageId: sourceActive.id,
      sourceTitle: 'Active Source',
      contextSnippet: 'References [[Target Hub]]',
    });

    // Restoring trashed source brings its backlink back
    await agentA.post(`/api/v1/pages/${sourceTrashed.id}/restore`).set(CSRF_HEADERS).expect(200);
    const restoredBacklinks = await agentA.get(`/api/v1/pages/${target.id}/backlinks`).expect(200);
    expect(restoredBacklinks.body.backlinks).toHaveLength(2);

    // Cross-workspace and nonexistent backlink queries return 404
    await agentB.get(`/api/v1/pages/${target.id}/backlinks`).expect(404);
    await agentA.get('/api/v1/pages/99999999-9999-4999-8999-999999999999/backlinks').expect(404);
  });

  it('returns depth 1 and depth 2 local graph, excludes deleted pages, enforces isolation, and caps at 100 nodes', async () => {
    const { agent: agentA, workspace: wsA } = await registerAgent('graph-a@tavlo.local');
    const { agent: agentB } = await registerAgent('graph-b@tavlo.local');

    const createPg = async (title: string) =>
      (await agentA.post('/api/v1/pages').set(CSRF_HEADERS).send({ title }).expect(201)).body.page;

    const center = await createPg('Center');
    const out1 = await createPg('Out 1');
    const in1 = await createPg('In 1');
    const hop2 = await createPg('Hop 2');
    const hop3 = await createPg('Hop 3');
    const deletedTarget = await createPg('Deleted Target');
    const deletedSource = await createPg('Deleted Source');

    await prisma.pageLink.createMany({
      data: [
        { workspaceId: wsA.id, sourcePageId: center.id, targetPageId: out1.id },
        { workspaceId: wsA.id, sourcePageId: in1.id, targetPageId: center.id },
        { workspaceId: wsA.id, sourcePageId: out1.id, targetPageId: hop2.id },
        { workspaceId: wsA.id, sourcePageId: hop2.id, targetPageId: hop3.id },
        { workspaceId: wsA.id, sourcePageId: center.id, targetPageId: deletedTarget.id },
        { workspaceId: wsA.id, sourcePageId: deletedSource.id, targetPageId: center.id },
      ],
    });

    await agentA.delete(`/api/v1/pages/${deletedTarget.id}`).set(CSRF_HEADERS).expect(204);
    await agentA.delete(`/api/v1/pages/${deletedSource.id}`).set(CSRF_HEADERS).expect(204);

    // Depth 1
    const d1 = await agentA.get(`/api/v1/pages/${center.id}/graph?depth=1`).expect(200);
    expect(d1.body.centerPageId).toBe(center.id);
    expect(d1.body.depth).toBe(1);
    expect(d1.body.truncated).toBe(false);
    expect(d1.body.nodes.map((n: { id: string }) => n.id).sort()).toEqual(
      [center.id, in1.id, out1.id].sort(),
    );
    expect(d1.body.edges).toEqual(
      expect.arrayContaining([
        { source: center.id, target: out1.id },
        { source: in1.id, target: center.id },
      ]),
    );
    expect(d1.body.edges).toHaveLength(2);

    // Depth 2
    const d2 = await agentA.get(`/api/v1/pages/${center.id}/graph?depth=2`).expect(200);
    expect(d2.body.depth).toBe(2);
    expect(d2.body.truncated).toBe(false);
    const d2Ids = d2.body.nodes.map((n: { id: string }) => n.id);
    expect(d2Ids).toContain(hop2.id);
    expect(d2Ids).not.toContain(hop3.id);
    expect(d2Ids).not.toContain(deletedTarget.id);
    expect(d2Ids).not.toContain(deletedSource.id);

    // Invalid depth values rejected with 400
    await agentA.get(`/api/v1/pages/${center.id}/graph?depth=0`).expect(400);
    await agentA.get(`/api/v1/pages/${center.id}/graph?depth=3`).expect(400);
    await agentA.get(`/api/v1/pages/${center.id}/graph?depth=abc`).expect(400);

    // Cross-workspace and missing page return 404
    await agentB.get(`/api/v1/pages/${center.id}/graph?depth=1`).expect(404);
    await agentA
      .get('/api/v1/pages/99999999-9999-4999-8999-999999999999/graph?depth=1')
      .expect(404);

    // Dense 100-node cap check (seed 110 Hop-2 nodes in PostgreSQL)
    const densePages = await Promise.all(
      Array.from({ length: 110 }, (_, i) =>
        prisma.page.create({
          data: {
            workspaceId: wsA.id,
            title: `Dense ${i}`,
            contentJson: { type: 'doc', content: [] },
          },
        }),
      ),
    );
    await prisma.pageLink.createMany({
      data: densePages.map((p) => ({
        workspaceId: wsA.id,
        sourcePageId: out1.id,
        targetPageId: p.id,
      })),
    });

    const denseGraph = await agentA.get(`/api/v1/pages/${center.id}/graph?depth=2`).expect(200);
    expect(denseGraph.body.truncated).toBe(true);
    expect(denseGraph.body.nodes).toHaveLength(100);
    expect(denseGraph.body.nodes.some((n: { id: string }) => n.id === center.id)).toBe(true);
    expect(denseGraph.body.nodes.some((n: { id: string }) => n.id === out1.id)).toBe(true);
  });

  it('enforces cross-user IDOR isolation across create, update, move, soft-delete, and restore without leaking or mutating foreign data', async () => {
    const { agent: agentA, workspace: wsA } = await registerAgent('idor-a@tavlo.local');
    const { agent: agentB, workspace: wsB } = await registerAgent('idor-b@tavlo.local');

    const ownPageA = (
      await agentA.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'A Own Page' }).expect(201)
    ).body.page;

    const foreignPageB = (
      await agentB
        .post('/api/v1/pages')
        .set(CSRF_HEADERS)
        .send({ title: 'B Secret Page' })
        .expect(201)
    ).body.page;

    // 1. POST /pages with foreign parentPageId -> 400 without revealing foreign workspace details
    const createUnderForeign = await agentA
      .post('/api/v1/pages')
      .set(CSRF_HEADERS)
      .send({ title: 'Child Under Foreign', parentPageId: foreignPageB.id })
      .expect(400);
    expect(JSON.stringify(createUnderForeign.body)).not.toContain('B Secret Page');
    expect(JSON.stringify(createUnderForeign.body)).not.toContain(wsB.id);

    // Client-supplied workspaceId in POST /pages is rejected by ValidationPipe (400)
    await agentA
      .post('/api/v1/pages')
      .set(CSRF_HEADERS)
      .send({ title: 'Spoofed WS', workspaceId: wsB.id })
      .expect(400);

    // 2. PATCH /pages/:id targeting foreign page -> 404
    const patchForeign = await agentA
      .patch(`/api/v1/pages/${foreignPageB.id}`)
      .set(CSRF_HEADERS)
      .send({ title: 'Overwritten By A', expectedVersion: foreignPageB.version })
      .expect(404);
    expect(JSON.stringify(patchForeign.body)).not.toContain('B Secret Page');

    // 3. POST /pages/:id/move targeting foreign page -> 404, and moving own page under foreign parent -> 400
    await agentA
      .post(`/api/v1/pages/${foreignPageB.id}/move`)
      .set(CSRF_HEADERS)
      .send({ parentPageId: null, sortOrder: 0 })
      .expect(404);

    await agentA
      .post(`/api/v1/pages/${ownPageA.id}/move`)
      .set(CSRF_HEADERS)
      .send({ parentPageId: foreignPageB.id, sortOrder: 0 })
      .expect(400);

    // 4. DELETE /pages/:id targeting foreign page -> 404
    await agentA.delete(`/api/v1/pages/${foreignPageB.id}`).set(CSRF_HEADERS).expect(404);

    // 5. POST /pages/:id/restore targeting foreign page (both active and trashed by B) -> 404
    await agentA.post(`/api/v1/pages/${foreignPageB.id}/restore`).set(CSRF_HEADERS).expect(404);
    await agentB.delete(`/api/v1/pages/${foreignPageB.id}`).set(CSRF_HEADERS).expect(204);
    await agentA.post(`/api/v1/pages/${foreignPageB.id}/restore`).set(CSRF_HEADERS).expect(404);

    // Verify User B's page & workspace remain intact (only soft-deleted by B itself, never mutated by A)
    const dbPageB = await prisma.page.findUniqueOrThrow({ where: { id: foreignPageB.id } });
    expect(dbPageB.workspaceId).toBe(wsB.id);
    expect(dbPageB.title).toBe('B Secret Page');
    expect(dbPageB.version).toBe(foreignPageB.version);
    expect(dbPageB.parentPageId).toBeNull();
    expect(wsA.id).not.toBe(wsB.id);
  });
});
