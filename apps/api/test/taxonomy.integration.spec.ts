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

describe('Taxonomy Integration (Tags & Collections)', () => {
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

  it('supports Tag CRUD, case-insensitive uniqueness, page tag replacement, trashed page exclusion, and workspace isolation', async () => {
    const { agent: agentA } = await registerAgent('tags-a@tavlo.local');
    const { agent: agentB } = await registerAgent('tags-b@tavlo.local');

    // Create tags & reject case-insensitive duplicate
    const tagDesign = (
      await agentA.post('/api/v1/tags').set(CSRF_HEADERS).send({ name: 'Design' }).expect(201)
    ).body.tag;
    const tagSystems = (
      await agentA.post('/api/v1/tags').set(CSRF_HEADERS).send({ name: 'Systems' }).expect(201)
    ).body.tag;
    await agentA.post('/api/v1/tags').set(CSRF_HEADERS).send({ name: 'design' }).expect(409);

    // Create pages in A and B
    const page1 = (
      await agentA
        .post('/api/v1/pages')
        .set(CSRF_HEADERS)
        .send({ title: 'Active Note' })
        .expect(201)
    ).body.page;
    const page2 = (
      await agentA
        .post('/api/v1/pages')
        .set(CSRF_HEADERS)
        .send({ title: 'Trashed Note' })
        .expect(201)
    ).body.page;
    const foreignPage = (
      await agentB.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'Foreign' }).expect(201)
    ).body.page;
    const foreignTag = (
      await agentB.post('/api/v1/tags').set(CSRF_HEADERS).send({ name: 'Private' }).expect(201)
    ).body.tag;

    // Assign multiple tags (including duplicate ID in array -> deduplicated)
    const assigned = await agentA
      .put(`/api/v1/pages/${page1.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [tagDesign.id, tagSystems.id, tagDesign.id] })
      .expect(200);
    expect(assigned.body.tags.map((t: { name: string }) => t.name)).toEqual(['Design', 'Systems']);

    // Assign Design to page2, then soft-delete page2 -> excluded from GET /tags/:id/pages and pageCount
    await agentA
      .put(`/api/v1/pages/${page2.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [tagDesign.id] })
      .expect(200);
    await agentA.delete(`/api/v1/pages/${page2.id}`).set(CSRF_HEADERS).expect(204);

    const tagPages = await agentA.get(`/api/v1/tags/${tagDesign.id}/pages`).expect(200);
    expect(tagPages.body.pages.map((p: { id: string }) => p.id)).toEqual([page1.id]);

    const listedTags = await agentA.get('/api/v1/tags').expect(200);
    expect(listedTags.body.tags).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: tagDesign.id, name: 'Design', pageCount: 1 }),
        expect.objectContaining({ id: tagSystems.id, name: 'Systems', pageCount: 1 }),
      ]),
    );

    // Replace tags on page1
    const replaced = await agentA
      .put(`/api/v1/pages/${page1.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [tagSystems.id] })
      .expect(200);
    expect(replaced.body.tags.map((t: { id: string }) => t.id)).toEqual([tagSystems.id]);

    // Remove all tags with empty array
    const cleared = await agentA
      .put(`/api/v1/pages/${page1.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [] })
      .expect(200);
    expect(cleared.body.tags).toEqual([]);

    // Re-assign and delete tag -> associated page remains intact
    await agentA
      .put(`/api/v1/pages/${page1.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [tagDesign.id] })
      .expect(200);
    await agentA.delete(`/api/v1/tags/${tagDesign.id}`).set(CSRF_HEADERS).expect(204);
    await agentA.get(`/api/v1/pages/${page1.id}`).expect(200);

    // Cross-workspace isolation
    await agentA
      .put(`/api/v1/pages/${page1.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [foreignTag.id] })
      .expect(404);
    await agentA
      .put(`/api/v1/pages/${foreignPage.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [tagSystems.id] })
      .expect(404);
    await agentB.get(`/api/v1/tags/${tagSystems.id}/pages`).expect(404);
    await agentB.delete(`/api/v1/tags/${tagSystems.id}`).set(CSRF_HEADERS).expect(404);
  });

  it('supports Collection CRUD, case-insensitive uniqueness, member management, and workspace isolation', async () => {
    const { agent: agentA } = await registerAgent('cols-a@tavlo.local');
    const { agent: agentB } = await registerAgent('cols-b@tavlo.local');

    // Create collections & reject case-insensitive duplicate
    const col1 = (
      await agentA
        .post('/api/v1/collections')
        .set(CSRF_HEADERS)
        .send({ name: 'Reading List', description: 'Curated notes' })
        .expect(201)
    ).body.collection;
    const col2 = (
      await agentA
        .post('/api/v1/collections')
        .set(CSRF_HEADERS)
        .send({ name: 'Archive' })
        .expect(201)
    ).body.collection;
    await agentA
      .post('/api/v1/collections')
      .set(CSRF_HEADERS)
      .send({ name: 'reading list' })
      .expect(409);

    // Rename & reject case-insensitive rename conflict
    await agentA
      .patch(`/api/v1/collections/${col2.id}`)
      .set(CSRF_HEADERS)
      .send({ name: 'READING LIST' })
      .expect(409);

    const renamed = (
      await agentA
        .patch(`/api/v1/collections/${col2.id}`)
        .set(CSRF_HEADERS)
        .send({ name: 'Projects', description: 'Active projects' })
        .expect(200)
    ).body.collection;
    expect(renamed.name).toBe('Projects');

    // Create pages and add to collection
    const page1 = (
      await agentA.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'First' }).expect(201)
    ).body.page;
    const page2 = (
      await agentA.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'Second' }).expect(201)
    ).body.page;
    const foreignPage = (
      await agentB.post('/api/v1/pages').set(CSRF_HEADERS).send({ title: 'Foreign' }).expect(201)
    ).body.page;

    await agentA
      .post(`/api/v1/collections/${col1.id}/pages`)
      .set(CSRF_HEADERS)
      .send({ pageId: page1.id })
      .expect(201);
    await agentA
      .post(`/api/v1/collections/${col1.id}/pages`)
      .set(CSRF_HEADERS)
      .send({ pageId: page2.id })
      .expect(201);

    // Prevent duplicate association
    await agentA
      .post(`/api/v1/collections/${col1.id}/pages`)
      .set(CSRF_HEADERS)
      .send({ pageId: page1.id })
      .expect(409);

    const listRes = await agentA.get('/api/v1/collections').expect(200);
    expect(listRes.body.collections).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: col1.id, name: 'Reading List', pageCount: 2 }),
        expect.objectContaining({ id: col2.id, name: 'Projects', pageCount: 0 }),
      ]),
    );

    const detailRes = await agentA.get(`/api/v1/collections/${col1.id}`).expect(200);
    expect(detailRes.body.pages.map((p: { id: string }) => p.id)).toEqual([page1.id, page2.id]);

    // Remove page1 from collection
    await agentA
      .delete(`/api/v1/collections/${col1.id}/pages/${page1.id}`)
      .set(CSRF_HEADERS)
      .expect(204);
    const afterRemove = await agentA.get(`/api/v1/collections/${col1.id}`).expect(200);
    expect(afterRemove.body.pages.map((p: { id: string }) => p.id)).toEqual([page2.id]);

    // Delete collection without deleting member page2
    await agentA.delete(`/api/v1/collections/${col1.id}`).set(CSRF_HEADERS).expect(204);
    await agentA.get(`/api/v1/pages/${page2.id}`).expect(200);

    // Cross-workspace isolation
    await agentA
      .post(`/api/v1/collections/${col2.id}/pages`)
      .set(CSRF_HEADERS)
      .send({ pageId: foreignPage.id })
      .expect(404);
    await agentB.get(`/api/v1/collections/${col2.id}`).expect(404);
    await agentB
      .patch(`/api/v1/collections/${col2.id}`)
      .set(CSRF_HEADERS)
      .send({ name: 'Hijack' })
      .expect(404);
    await agentB.delete(`/api/v1/collections/${col2.id}`).set(CSRF_HEADERS).expect(404);
  });

  it('handles trash/restore, permanent deletion cascade cleanup, trimming, empty names, and double deletes', async () => {
    const { agent } = await registerAgent('edge-tax@tavlo.local');

    // Whitespace trimming & empty/whitespace-only name rejection
    await agent.post('/api/v1/tags').set(CSRF_HEADERS).send({ name: '   ' }).expect(400);
    await agent.post('/api/v1/collections').set(CSRF_HEADERS).send({ name: '   ' }).expect(400);

    const trimmedTag = (
      await agent
        .post('/api/v1/tags')
        .set(CSRF_HEADERS)
        .send({ name: '  Trimmed Tag  ' })
        .expect(201)
    ).body.tag;
    expect(trimmedTag.name).toBe('Trimmed Tag');

    const col = (
      await agent
        .post('/api/v1/collections')
        .set(CSRF_HEADERS)
        .send({ name: '  Trimmed Col  ' })
        .expect(201)
    ).body.collection;
    expect(col.name).toBe('Trimmed Col');

    const pg = (
      await agent
        .post('/api/v1/pages')
        .set(CSRF_HEADERS)
        .send({ title: 'Lifecycle Page' })
        .expect(201)
    ).body.page;

    await agent
      .put(`/api/v1/pages/${pg.id}/tags`)
      .set(CSRF_HEADERS)
      .send({ tagIds: [trimmedTag.id] })
      .expect(200);
    await agent
      .post(`/api/v1/collections/${col.id}/pages`)
      .set(CSRF_HEADERS)
      .send({ pageId: pg.id })
      .expect(201);

    // Trash page -> excluded from tag/collection browse & counts
    await agent.delete(`/api/v1/pages/${pg.id}`).set(CSRF_HEADERS).expect(204);
    expect((await agent.get(`/api/v1/tags/${trimmedTag.id}/pages`).expect(200)).body.pages).toEqual(
      [],
    );
    expect((await agent.get(`/api/v1/collections/${col.id}`).expect(200)).body.pages).toEqual([]);
    expect((await agent.get('/api/v1/tags').expect(200)).body.tags[0].pageCount).toBe(0);
    expect((await agent.get('/api/v1/collections').expect(200)).body.collections[0].pageCount).toBe(
      0,
    );

    // Restore page -> associations & counts restored
    await agent.post(`/api/v1/pages/${pg.id}/restore`).set(CSRF_HEADERS).expect(200);
    expect(
      (await agent.get(`/api/v1/tags/${trimmedTag.id}/pages`).expect(200)).body.pages.map(
        (p: { id: string }) => p.id,
      ),
    ).toEqual([pg.id]);
    expect(
      (await agent.get(`/api/v1/collections/${col.id}`).expect(200)).body.pages.map(
        (p: { id: string }) => p.id,
      ),
    ).toEqual([pg.id]);

    // Permanent delete -> cascades PageTag & CollectionPage rows cleanly
    await agent.delete(`/api/v1/pages/${pg.id}`).set(CSRF_HEADERS).expect(204);
    await agent.delete(`/api/v1/pages/${pg.id}/permanent`).set(CSRF_HEADERS).expect(204);
    expect(await prisma.pageTag.count({ where: { pageId: pg.id } })).toBe(0);
    expect(await prisma.collectionPage.count({ where: { pageId: pg.id } })).toBe(0);

    // Deleting already deleted tag/collection returns 404
    await agent.delete(`/api/v1/tags/${trimmedTag.id}`).set(CSRF_HEADERS).expect(204);
    await agent.delete(`/api/v1/tags/${trimmedTag.id}`).set(CSRF_HEADERS).expect(404);
    await agent.delete(`/api/v1/collections/${col.id}`).set(CSRF_HEADERS).expect(204);
    await agent.delete(`/api/v1/collections/${col.id}`).set(CSRF_HEADERS).expect(404);
  });
});
