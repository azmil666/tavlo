import { PrismaClient } from '@prisma/client';

export const SEED_IDS = {
  userId: '11111111-1111-4111-8111-111111111111',
  workspaceId: '22222222-2222-4222-8222-222222222222',
  welcomePageId: '33333333-3333-4333-8333-333333333301',
  architecturePageId: '33333333-3333-4333-8333-333333333302',
  readingPageId: '33333333-3333-4333-8333-333333333303',
  linkId: '44444444-4444-4444-8444-444444444401',
  tagArchitectureId: '55555555-5555-4555-8555-555555555501',
  tagNotesId: '55555555-5555-4555-8555-555555555502',
  collectionFoundationsId: '66666666-6666-4666-8666-666666666601',
  revisionWelcomeId: '77777777-7777-4777-8777-777777777701',
} as const;

export async function seedDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.user.upsert({
    where: { email: 'dev@tavlo.local' },
    update: { displayName: 'Tavlo Developer' },
    create: {
      id: SEED_IDS.userId,
      email: 'dev@tavlo.local',
      passwordHash: 'dev-placeholder-hash-not-for-auth',
      displayName: 'Tavlo Developer',
    },
  });

  await prisma.workspace.upsert({
    where: { ownerId: SEED_IDS.userId },
    update: { name: 'Personal Workspace' },
    create: {
      id: SEED_IDS.workspaceId,
      ownerId: SEED_IDS.userId,
      name: 'Personal Workspace',
    },
  });

  const welcomeJson = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: 'Welcome to Tavlo. Explore ' },
          {
            type: 'internalLink',
            attrs: {
              targetPageId: SEED_IDS.architecturePageId,
              labelFallback: 'Architecture Notes',
            },
          },
          { type: 'text', text: ' to see how stable links work.' },
        ],
      },
    ],
  };

  await prisma.page.upsert({
    where: { id: SEED_IDS.welcomePageId },
    update: {
      title: 'Welcome to Tavlo',
      contentJson: welcomeJson,
      contentText: 'Welcome to Tavlo. Explore Architecture Notes to see how stable links work.',
      sortOrder: 0,
    },
    create: {
      id: SEED_IDS.welcomePageId,
      workspaceId: SEED_IDS.workspaceId,
      parentPageId: null,
      sortOrder: 0,
      title: 'Welcome to Tavlo',
      contentJson: welcomeJson,
      contentText: 'Welcome to Tavlo. Explore Architecture Notes to see how stable links work.',
    },
  });

  const architectureJson = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Tavlo stores canonical TipTap JSON and derives PostgreSQL full-text search vectors and page links.',
          },
        ],
      },
    ],
  };

  await prisma.page.upsert({
    where: { id: SEED_IDS.architecturePageId },
    update: {
      parentPageId: SEED_IDS.welcomePageId,
      title: 'Architecture Notes',
      contentJson: architectureJson,
      contentText:
        'Tavlo stores canonical TipTap JSON and derives PostgreSQL full-text search vectors and page links.',
      sortOrder: 0,
    },
    create: {
      id: SEED_IDS.architecturePageId,
      workspaceId: SEED_IDS.workspaceId,
      parentPageId: SEED_IDS.welcomePageId,
      sortOrder: 0,
      title: 'Architecture Notes',
      contentJson: architectureJson,
      contentText:
        'Tavlo stores canonical TipTap JSON and derives PostgreSQL full-text search vectors and page links.',
    },
  });

  const readingJson = {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Books and essays on knowledge craft and typography.' }],
      },
    ],
  };

  await prisma.page.upsert({
    where: { id: SEED_IDS.readingPageId },
    update: {
      title: 'Reading List',
      contentJson: readingJson,
      contentText: 'Books and essays on knowledge craft and typography.',
      sortOrder: 1,
    },
    create: {
      id: SEED_IDS.readingPageId,
      workspaceId: SEED_IDS.workspaceId,
      parentPageId: null,
      sortOrder: 1,
      title: 'Reading List',
      contentJson: readingJson,
      contentText: 'Books and essays on knowledge craft and typography.',
    },
  });

  await prisma.pageLink.upsert({
    where: {
      sourcePageId_targetPageId: {
        sourcePageId: SEED_IDS.welcomePageId,
        targetPageId: SEED_IDS.architecturePageId,
      },
    },
    update: {
      contextSnippet: 'Explore Architecture Notes to see how stable links work.',
    },
    create: {
      id: SEED_IDS.linkId,
      workspaceId: SEED_IDS.workspaceId,
      sourcePageId: SEED_IDS.welcomePageId,
      targetPageId: SEED_IDS.architecturePageId,
      contextSnippet: 'Explore Architecture Notes to see how stable links work.',
    },
  });

  await prisma.tag.upsert({
    where: { id: SEED_IDS.tagArchitectureId },
    update: { name: 'architecture' },
    create: {
      id: SEED_IDS.tagArchitectureId,
      workspaceId: SEED_IDS.workspaceId,
      name: 'architecture',
    },
  });

  await prisma.tag.upsert({
    where: { id: SEED_IDS.tagNotesId },
    update: { name: 'notes' },
    create: {
      id: SEED_IDS.tagNotesId,
      workspaceId: SEED_IDS.workspaceId,
      name: 'notes',
    },
  });

  await prisma.pageTag.upsert({
    where: {
      pageId_tagId: {
        pageId: SEED_IDS.architecturePageId,
        tagId: SEED_IDS.tagArchitectureId,
      },
    },
    update: {},
    create: {
      pageId: SEED_IDS.architecturePageId,
      tagId: SEED_IDS.tagArchitectureId,
    },
  });

  await prisma.pageTag.upsert({
    where: {
      pageId_tagId: {
        pageId: SEED_IDS.readingPageId,
        tagId: SEED_IDS.tagNotesId,
      },
    },
    update: {},
    create: {
      pageId: SEED_IDS.readingPageId,
      tagId: SEED_IDS.tagNotesId,
    },
  });

  await prisma.collection.upsert({
    where: { id: SEED_IDS.collectionFoundationsId },
    update: {
      name: 'Foundations',
      description: 'Core notes and architectural references.',
    },
    create: {
      id: SEED_IDS.collectionFoundationsId,
      workspaceId: SEED_IDS.workspaceId,
      name: 'Foundations',
      description: 'Core notes and architectural references.',
    },
  });

  await prisma.collectionPage.upsert({
    where: {
      collectionId_pageId: {
        collectionId: SEED_IDS.collectionFoundationsId,
        pageId: SEED_IDS.architecturePageId,
      },
    },
    update: { sortOrder: 0 },
    create: {
      collectionId: SEED_IDS.collectionFoundationsId,
      pageId: SEED_IDS.architecturePageId,
      sortOrder: 0,
    },
  });

  await prisma.pageRevision.upsert({
    where: { id: SEED_IDS.revisionWelcomeId },
    update: {
      title: 'Welcome to Tavlo',
      contentJson: welcomeJson,
      reason: 'manual',
    },
    create: {
      id: SEED_IDS.revisionWelcomeId,
      pageId: SEED_IDS.welcomePageId,
      title: 'Welcome to Tavlo',
      contentJson: welcomeJson,
      reason: 'manual',
    },
  });
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    await seedDatabase(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
}
