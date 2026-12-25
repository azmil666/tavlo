import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { seedDatabase } from '../prisma/seed';

const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://tavlo:tavlo_dev_password@localhost:5432/tavlo_test';

function assertSafeTestDatabase(url: string): void {
  const parsed = new URL(url);
  const dbName = parsed.pathname.replace(/^\//, '');
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `Refusing to run destructive DB integration tests against non-test database: "${dbName}"`,
    );
  }
}

describe('Database Schema, Migrations & Constraints (Integration)', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    assertSafeTestDatabase(TEST_DATABASE_URL);

    execSync('npx prisma migrate deploy', {
      cwd: process.cwd(),
      env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
      stdio: 'pipe',
    });

    prisma = new PrismaClient({
      datasources: { db: { url: TEST_DATABASE_URL } },
    });
    await prisma.$connect();
  });

  beforeEach(async () => {
    assertSafeTestDatabase(TEST_DATABASE_URL);
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('generates weighted search_vector on insert and updates automatically on update', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'fts@tavlo.local',
        passwordHash: 'hash',
        workspace: { create: { name: 'FTS Workspace' } },
      },
      include: { workspace: true },
    });
    const workspaceId = user.workspace!.id;

    const titleMatch = await prisma.page.create({
      data: {
        workspaceId,
        title: 'Distributed Consensus',
        contentJson: { type: 'doc', content: [] },
        contentText: 'General systems overview.',
      },
    });

    const bodyMatch = await prisma.page.create({
      data: {
        workspaceId,
        title: 'General Overview',
        contentJson: { type: 'doc', content: [] },
        contentText: 'Notes on consensus algorithms.',
      },
    });

    const ranked = await prisma.$queryRaw<Array<{ id: string; rank: number }>>`
      SELECT id, ts_rank_cd(search_vector, websearch_to_tsquery('english', 'consensus')) AS rank
      FROM pages
      WHERE workspace_id = ${workspaceId}::uuid
        AND search_vector @@ websearch_to_tsquery('english', 'consensus')
      ORDER BY rank DESC
    `;

    expect(ranked.map((r) => r.id)).toEqual([titleMatch.id, bodyMatch.id]);
    expect(ranked[0]!.rank).toBeGreaterThan(ranked[1]!.rank);

    // Update contentText and verify search_vector updates automatically
    await prisma.page.update({
      where: { id: bodyMatch.id },
      data: { contentText: 'Updated note about typography and paper.' },
    });

    const afterUpdate = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM pages
      WHERE id = ${bodyMatch.id}::uuid
        AND search_vector @@ websearch_to_tsquery('english', 'typography')
    `;
    expect(afterUpdate).toHaveLength(1);
  });

  it('enforces cascade deletes from User -> Workspace -> Pages/Tags/Collections/Links/Revisions and SetNull on parentPageId', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'cascade@tavlo.local',
        passwordHash: 'hash',
        sessions: {
          create: {
            tokenHash: 'a'.repeat(64),
            expiresAt: new Date(Date.now() + 86_400_000),
          },
        },
        workspace: { create: { name: 'Cascade Workspace' } },
      },
      include: { workspace: true },
    });
    const workspaceId = user.workspace!.id;

    const parent = await prisma.page.create({
      data: {
        workspaceId,
        title: 'Parent',
        contentJson: { type: 'doc', content: [] },
        revisions: {
          create: {
            title: 'Parent',
            contentJson: { type: 'doc', content: [] },
            reason: 'manual',
          },
        },
      },
    });

    const child = await prisma.page.create({
      data: {
        workspaceId,
        parentPageId: parent.id,
        title: 'Child',
        contentJson: { type: 'doc', content: [] },
      },
    });

    await prisma.pageLink.create({
      data: {
        workspaceId,
        sourcePageId: parent.id,
        targetPageId: child.id,
      },
    });

    // Deleting parent page sets child.parentPageId = null (ON DELETE SET NULL)
    await prisma.page.delete({ where: { id: parent.id } });
    const survivingChild = await prisma.page.findUnique({ where: { id: child.id } });
    expect(survivingChild?.parentPageId).toBeNull();
    expect(await prisma.pageRevision.count({ where: { pageId: parent.id } })).toBe(0);
    expect(await prisma.pageLink.count({ where: { workspaceId } })).toBe(0);

    // Deleting user cascades to sessions, workspace, and remaining pages
    await prisma.user.delete({ where: { id: user.id } });
    expect(await prisma.session.count({ where: { userId: user.id } })).toBe(0);
    expect(await prisma.workspace.count({ where: { id: workspaceId } })).toBe(0);
    expect(await prisma.page.count({ where: { workspaceId } })).toBe(0);
  });

  it('enforces unique user email, unique workspace owner, and unique page-link pair', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'unique@tavlo.local',
        passwordHash: 'hash',
        workspace: { create: { name: 'Primary' } },
      },
      include: { workspace: true },
    });

    await expect(
      prisma.user.create({
        data: { email: 'unique@tavlo.local', passwordHash: 'hash' },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });

    await expect(
      prisma.workspace.create({
        data: { ownerId: user.id, name: 'Second Workspace' },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });

    const workspaceId = user.workspace!.id;
    const p1 = await prisma.page.create({
      data: { workspaceId, title: 'P1', contentJson: { type: 'doc', content: [] } },
    });
    const p2 = await prisma.page.create({
      data: { workspaceId, title: 'P2', contentJson: { type: 'doc', content: [] } },
    });

    await prisma.pageLink.create({
      data: { workspaceId, sourcePageId: p1.id, targetPageId: p2.id },
    });

    await expect(
      prisma.pageLink.create({
        data: { workspaceId, sourcePageId: p1.id, targetPageId: p2.id },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('enforces case-insensitive uniqueness for tags and collections per workspace', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'taxonomy@tavlo.local',
        passwordHash: 'hash',
        workspace: { create: { name: 'Taxonomy Workspace' } },
      },
      include: { workspace: true },
    });
    const workspaceId = user.workspace!.id;

    await prisma.tag.create({ data: { workspaceId, name: 'Design' } });
    await expect(prisma.tag.create({ data: { workspaceId, name: 'design' } })).rejects.toThrow();

    await prisma.collection.create({ data: { workspaceId, name: 'Reading' } });
    await expect(
      prisma.collection.create({ data: { workspaceId, name: 'reading' } }),
    ).rejects.toThrow();
  });

  it('runs development seed idempotently without creating duplicates', async () => {
    await seedDatabase(prisma);
    await seedDatabase(prisma);

    expect(await prisma.user.count({ where: { email: 'dev@tavlo.local' } })).toBe(1);
    expect(await prisma.workspace.count()).toBe(1);
    expect(await prisma.page.count()).toBe(3);
    expect(await prisma.pageLink.count()).toBe(1);
    expect(await prisma.tag.count()).toBe(2);
    expect(await prisma.collection.count()).toBe(1);
    expect(await prisma.pageRevision.count()).toBe(1);
  });
});
