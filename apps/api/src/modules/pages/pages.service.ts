import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Page } from '@prisma/client';
import type {
  BacklinksResponse,
  PageDetailResponse,
  PageGraphResponse,
  PageRevisionDetailResponse,
  PageRevisionReason,
  PageRevisionsListResponse,
  PageRevisionSummaryDto,
  PageSummaryDto,
  PageTreeNodeDto,
  TrashedPageDto,
} from '@tavlo/shared';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  CreatePageDto,
  MovePageDto,
  RestorePageRevisionDto,
  UpdatePageDto,
} from './dto/pages.dto';
import { MAX_GRAPH_NODES, buildLocalGraph } from './page-graph.utils';
import {
  MAX_REVISIONS_PER_PAGE,
  hasPageContentChanged,
  selectRevisionIdsToPrune,
  shouldCreateAutoRevision,
} from './page-revisions.utils';
import {
  MAX_PAGE_DEPTH,
  buildChildrenMap,
  buildPageTree,
  collectDescendantIds,
  getPageDepth,
  validateMoveDepth,
  wouldCreateCycle,
} from './page-tree.utils';
import {
  extractInternalLinks,
  extractPlainText,
  validateTipTapDocument,
} from './tiptap-content.utils';

@Injectable()
export class PagesService {
  constructor(private readonly prisma: PrismaService) {}

  toPageSummary(page: Page): PageSummaryDto {
    return {
      id: page.id,
      workspaceId: page.workspaceId,
      parentPageId: page.parentPageId,
      sortOrder: page.sortOrder,
      title: page.title,
      contentJson: page.contentJson as Record<string, unknown>,
      contentText: page.contentText,
      version: page.version,
      isArchived: page.isArchived,
      deletedAt: page.deletedAt ? page.deletedAt.toISOString() : null,
      createdAt: page.createdAt.toISOString(),
      updatedAt: page.updatedAt.toISOString(),
    };
  }

  async getTree(
    workspaceId: string,
    includeArchived = false,
  ): Promise<{ pages: PageTreeNodeDto[] }> {
    const rows = await this.prisma.page.findMany({
      where: {
        workspaceId,
        deletedAt: null,
        ...(includeArchived ? {} : { isArchived: false }),
      },
      select: {
        id: true,
        parentPageId: true,
        sortOrder: true,
        title: true,
        isArchived: true,
        deletedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return { pages: buildPageTree(rows) };
  }

  async getTrash(workspaceId: string): Promise<{ pages: TrashedPageDto[] }> {
    const rows = await this.prisma.page.findMany({
      where: {
        workspaceId,
        deletedAt: { not: null },
      },
      orderBy: { deletedAt: 'desc' },
      select: {
        id: true,
        parentPageId: true,
        title: true,
        deletedAt: true,
      },
    });

    return {
      pages: rows.map((row) => ({
        id: row.id,
        parentPageId: row.parentPageId,
        title: row.title,
        deletedAt: row.deletedAt!.toISOString(),
      })),
    };
  }

  async getPageById(
    workspaceId: string,
    pageId: string,
    includeDeleted = false,
  ): Promise<PageDetailResponse> {
    const page = await this.prisma.page.findFirst({
      where: {
        id: pageId,
        workspaceId,
        ...(includeDeleted ? {} : { deletedAt: null }),
      },
      include: {
        pageTags: {
          orderBy: { tag: { name: 'asc' } },
          select: { tag: { select: { id: true, name: true } } },
        },
        collectionPages: {
          orderBy: { collection: { name: 'asc' } },
          select: { collection: { select: { id: true, name: true } } },
        },
      },
    });

    if (!page) {
      throw new NotFoundException('Page not found');
    }

    return {
      page: this.toPageSummary(page),
      tags: page.pageTags.map((pt) => pt.tag),
      collections: page.collectionPages.map((cp) => cp.collection),
    };
  }

  async getBacklinks(workspaceId: string, pageId: string): Promise<BacklinksResponse> {
    const target = await this.prisma.page.findFirst({
      where: { id: pageId, workspaceId, deletedAt: null },
      select: { id: true },
    });

    if (!target) {
      throw new NotFoundException('Page not found');
    }

    const links = await this.prisma.pageLink.findMany({
      where: {
        workspaceId,
        targetPageId: target.id,
        sourcePage: {
          workspaceId,
          deletedAt: null,
        },
      },
      select: {
        contextSnippet: true,
        sourcePage: {
          select: {
            id: true,
            title: true,
            updatedAt: true,
          },
        },
      },
      orderBy: {
        sourcePage: {
          updatedAt: 'desc',
        },
      },
    });

    return {
      backlinks: links.map((link) => ({
        sourcePageId: link.sourcePage.id,
        sourceTitle: link.sourcePage.title,
        contextSnippet: link.contextSnippet,
        updatedAt: link.sourcePage.updatedAt.toISOString(),
      })),
    };
  }

  async getGraph(
    workspaceId: string,
    pageId: string,
    depth: 1 | 2 = 1,
  ): Promise<PageGraphResponse> {
    const center = await this.prisma.page.findFirst({
      where: { id: pageId, workspaceId, deletedAt: null },
      select: { id: true, title: true },
    });

    if (!center) {
      throw new NotFoundException('Page not found');
    }

    const linkSelect = {
      sourcePageId: true,
      targetPageId: true,
      sourcePage: {
        select: { id: true, title: true, updatedAt: true },
      },
      targetPage: {
        select: { id: true, title: true, updatedAt: true },
      },
    } as const;

    const hop1Links = await this.prisma.pageLink.findMany({
      where: {
        workspaceId,
        OR: [{ sourcePageId: center.id }, { targetPageId: center.id }],
        sourcePage: { workspaceId, deletedAt: null },
        targetPage: { workspaceId, deletedAt: null },
      },
      select: linkSelect,
    });

    if (depth === 1) {
      return buildLocalGraph(center, 1, hop1Links);
    }

    const hop1IdSet = new Set<string>();
    for (const link of hop1Links) {
      if (link.sourcePageId !== center.id) hop1IdSet.add(link.sourcePageId);
      if (link.targetPageId !== center.id) hop1IdSet.add(link.targetPageId);
    }

    const hop1Ids = Array.from(hop1IdSet);
    if (hop1Ids.length === 0 || 1 + hop1Ids.length >= MAX_GRAPH_NODES) {
      return buildLocalGraph(center, 2, hop1Links);
    }

    const hop2Links = await this.prisma.pageLink.findMany({
      where: {
        workspaceId,
        OR: [{ sourcePageId: { in: hop1Ids } }, { targetPageId: { in: hop1Ids } }],
        sourcePage: { workspaceId, deletedAt: null },
        targetPage: { workspaceId, deletedAt: null },
      },
      select: linkSelect,
    });

    return buildLocalGraph(center, 2, [...hop1Links, ...hop2Links]);
  }

  async createPage(workspaceId: string, dto: CreatePageDto): Promise<{ page: PageSummaryDto }> {
    const title = dto.title ?? 'Untitled';
    const parentPageId = dto.parentPageId ?? null;
    const rawContent = dto.contentJson ?? { type: 'doc', content: [] };
    const validatedDoc = validateTipTapDocument(rawContent);
    const contentText = extractPlainText(validatedDoc);
    const contentJson = validatedDoc as unknown as Prisma.InputJsonValue;

    const created = await this.prisma.$transaction(async (tx) => {
      if (parentPageId) {
        const activePages = await tx.page.findMany({
          where: { workspaceId, deletedAt: null },
          select: { id: true, parentPageId: true },
        });
        const pagesById = new Map(activePages.map((p) => [p.id, p]));
        if (!pagesById.has(parentPageId)) {
          throw new BadRequestException('Parent page does not exist in this workspace');
        }
        const parentDepth = getPageDepth(pagesById, parentPageId);
        if (parentDepth + 1 > MAX_PAGE_DEPTH) {
          throw new BadRequestException(
            `Maximum page nesting depth of ${MAX_PAGE_DEPTH} levels exceeded`,
          );
        }
      }

      const maxSort = await tx.page.aggregate({
        where: { workspaceId, parentPageId, deletedAt: null },
        _max: { sortOrder: true },
      });
      const sortOrder = (maxSort._max.sortOrder ?? -1) + 1;

      return tx.page.create({
        data: {
          workspaceId,
          parentPageId,
          sortOrder,
          title,
          contentJson,
          contentText,
        },
      });
    });

    return { page: this.toPageSummary(created) };
  }

  async updatePage(
    workspaceId: string,
    pageId: string,
    dto: UpdatePageDto,
  ): Promise<{ page: PageSummaryDto }> {
    let contentJsonUpdate: Prisma.InputJsonValue | undefined;
    let contentTextUpdate: string | undefined;
    let extractedLinks: ReturnType<typeof extractInternalLinks> | undefined;

    if (dto.contentJson !== undefined) {
      const validatedDoc = validateTipTapDocument(dto.contentJson);
      contentJsonUpdate = validatedDoc as unknown as Prisma.InputJsonValue;
      contentTextUpdate = extractPlainText(validatedDoc);
      extractedLinks = extractInternalLinks(validatedDoc);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "pages" WHERE "id" = ${pageId}::uuid AND "workspace_id" = ${workspaceId}::uuid AND "deleted_at" IS NULL FOR UPDATE`,
      );

      const existing = await tx.page.findFirst({
        where: { id: pageId, workspaceId, deletedAt: null },
      });

      if (!existing) {
        throw new NotFoundException('Page not found');
      }

      if (existing.version !== dto.expectedVersion) {
        throw new ConflictException('Page has been modified by another session');
      }

      if (extractedLinks !== undefined) {
        const targetIds = extractedLinks.map((l) => l.targetPageId);
        if (targetIds.length > 0) {
          const validTargets = await tx.page.findMany({
            where: {
              id: { in: targetIds },
              workspaceId,
            },
            select: { id: true },
          });

          if (validTargets.length !== targetIds.length) {
            throw new BadRequestException(
              'One or more linked target pages do not exist in this workspace',
            );
          }
        }

        await tx.pageLink.deleteMany({
          where: { sourcePageId: existing.id },
        });

        if (extractedLinks.length > 0) {
          await tx.pageLink.createMany({
            data: extractedLinks.map((link) => ({
              workspaceId,
              sourcePageId: existing.id,
              targetPageId: link.targetPageId,
              contextSnippet: link.contextSnippet,
            })),
          });
        }
      }

      if (hasPageContentChanged(existing, { title: dto.title, contentJson: contentJsonUpdate })) {
        const latestAuto = await tx.pageRevision.findFirst({
          where: { pageId: existing.id, reason: 'auto' },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          select: { createdAt: true },
        });

        if (shouldCreateAutoRevision(latestAuto?.createdAt ?? null, new Date())) {
          await tx.pageRevision.create({
            data: {
              pageId: existing.id,
              title: existing.title,
              contentJson: existing.contentJson as Prisma.InputJsonValue,
              reason: 'auto',
            },
          });
          await this.prunePageRevisions(tx, existing.id);
        }
      }

      return tx.page.update({
        where: { id: existing.id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(contentJsonUpdate !== undefined ? { contentJson: contentJsonUpdate } : {}),
          ...(contentTextUpdate !== undefined ? { contentText: contentTextUpdate } : {}),
          ...(dto.isArchived !== undefined ? { isArchived: dto.isArchived } : {}),
          version: { increment: 1 },
        },
      });
    });

    return { page: this.toPageSummary(updated) };
  }

  async movePage(
    workspaceId: string,
    pageId: string,
    dto: MovePageDto,
  ): Promise<{ page: PageSummaryDto }> {
    const moved = await this.prisma.$transaction(async (tx) => {
      const activePages = await tx.page.findMany({
        where: { workspaceId, deletedAt: null },
        select: { id: true, parentPageId: true, sortOrder: true, createdAt: true },
      });

      const pagesById = new Map(activePages.map((p) => [p.id, p]));
      const targetPage = pagesById.get(pageId);
      if (!targetPage) {
        throw new NotFoundException('Page not found');
      }

      if (dto.parentPageId !== null && !pagesById.has(dto.parentPageId)) {
        throw new BadRequestException('Target parent page does not exist in this workspace');
      }

      if (wouldCreateCycle(pagesById, pageId, dto.parentPageId)) {
        throw new BadRequestException('Cannot move a page into itself or one of its descendants');
      }

      const childrenMap = buildChildrenMap(activePages);
      const depthCheck = validateMoveDepth(
        pagesById,
        childrenMap,
        pageId,
        dto.parentPageId,
        MAX_PAGE_DEPTH,
      );
      if (!depthCheck.valid) {
        throw new BadRequestException(
          `Move would exceed maximum page nesting depth of ${MAX_PAGE_DEPTH} levels`,
        );
      }

      // Re-index siblings in the destination parent so sortOrder stays clean and deterministic
      const destinationSiblings = activePages
        .filter((p) => p.parentPageId === dto.parentPageId && p.id !== pageId)
        .sort((a, b) => {
          if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
          return a.createdAt.getTime() - b.createdAt.getTime();
        });

      const clampedIndex = Math.min(Math.max(dto.sortOrder, 0), destinationSiblings.length);
      const reorderedIds = destinationSiblings.map((s) => s.id);
      reorderedIds.splice(clampedIndex, 0, pageId);

      for (let i = 0; i < reorderedIds.length; i += 1) {
        const siblingId = reorderedIds[i]!;
        if (siblingId === pageId) continue;
        await tx.page.update({
          where: { id: siblingId },
          data: { sortOrder: i },
        });
      }

      return tx.page.update({
        where: { id: pageId },
        data: {
          parentPageId: dto.parentPageId,
          sortOrder: clampedIndex,
        },
      });
    });

    return { page: this.toPageSummary(moved) };
  }

  async softDeletePage(workspaceId: string, pageId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const activePages = await tx.page.findMany({
        where: { workspaceId, deletedAt: null },
        select: { id: true, parentPageId: true },
      });

      const target = activePages.find((p) => p.id === pageId);
      if (!target) {
        throw new NotFoundException('Page not found');
      }

      const activeChildrenMap = buildChildrenMap(activePages);
      const activeDescendantIds = collectDescendantIds(activeChildrenMap, pageId);
      const deletedAt = new Date();

      await tx.page.updateMany({
        where: {
          workspaceId,
          id: { in: [pageId, ...activeDescendantIds] },
          deletedAt: null,
        },
        data: { deletedAt },
      });
    });
  }

  async restorePage(workspaceId: string, pageId: string): Promise<{ page: PageSummaryDto }> {
    const restored = await this.prisma.$transaction(async (tx) => {
      const allPages = await tx.page.findMany({
        where: { workspaceId },
        select: { id: true, parentPageId: true, deletedAt: true },
      });

      const pagesById = new Map(allPages.map((p) => [p.id, p]));
      const target = pagesById.get(pageId);
      if (!target) {
        throw new NotFoundException('Page not found');
      }
      if (!target.deletedAt) {
        throw new BadRequestException('Page is not in Trash');
      }

      const targetDeletedAtMs = target.deletedAt.getTime();
      const childrenMap = buildChildrenMap(allPages);

      // Restore target + only descendants that share the exact recursive deletion timestamp
      const idsToRestore: string[] = [pageId];
      const queue: string[] = [...(childrenMap.get(pageId) ?? [])];
      const visited = new Set<string>([pageId]);

      while (queue.length > 0) {
        const childId = queue.shift()!;
        if (visited.has(childId)) continue;
        visited.add(childId);

        const child = pagesById.get(childId);
        if (child?.deletedAt && child.deletedAt.getTime() === targetDeletedAtMs) {
          idsToRestore.push(childId);
          for (const grandChildId of childrenMap.get(childId) ?? []) {
            if (!visited.has(grandChildId)) {
              queue.push(grandChildId);
            }
          }
        }
      }

      // If original parent is deleted or unavailable, promote restored page to root
      const parent = target.parentPageId ? pagesById.get(target.parentPageId) : null;
      const shouldPromoteToRoot = !parent || parent.deletedAt !== null;

      await tx.page.updateMany({
        where: {
          workspaceId,
          id: { in: idsToRestore },
        },
        data: { deletedAt: null },
      });

      if (shouldPromoteToRoot && target.parentPageId !== null) {
        return tx.page.update({
          where: { id: pageId },
          data: { parentPageId: null },
        });
      }

      return tx.page.findUniqueOrThrow({ where: { id: pageId } });
    });

    return { page: this.toPageSummary(restored) };
  }

  async permanentDeletePage(workspaceId: string, pageId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const allPages = await tx.page.findMany({
        where: { workspaceId },
        select: { id: true, parentPageId: true, deletedAt: true },
      });

      const pagesById = new Map(allPages.map((p) => [p.id, p]));
      const target = pagesById.get(pageId);
      if (!target) {
        throw new NotFoundException('Page not found');
      }
      if (!target.deletedAt) {
        throw new BadRequestException('Page must be moved to Trash before permanent deletion');
      }

      const childrenMap = buildChildrenMap(allPages);
      const descendantIds = collectDescendantIds(childrenMap, pageId);

      for (const descId of descendantIds) {
        const desc = pagesById.get(descId);
        if (desc && desc.deletedAt === null) {
          throw new BadRequestException(
            'Cannot permanently delete a page while any descendant is still active',
          );
        }
      }

      await tx.page.deleteMany({
        where: {
          workspaceId,
          id: { in: [pageId, ...descendantIds] },
        },
      });
    });
  }

  private async prunePageRevisions(tx: Prisma.TransactionClient, pageId: string): Promise<void> {
    const allRevisions = await tx.pageRevision.findMany({
      where: { pageId },
      select: { id: true, reason: true, createdAt: true },
    });

    const idsToDelete = selectRevisionIdsToPrune(allRevisions, MAX_REVISIONS_PER_PAGE);
    if (idsToDelete.length > 0) {
      await tx.pageRevision.deleteMany({
        where: {
          pageId,
          id: { in: idsToDelete },
        },
      });
    }
  }

  async listRevisions(workspaceId: string, pageId: string): Promise<PageRevisionsListResponse> {
    const page = await this.prisma.page.findFirst({
      where: { id: pageId, workspaceId, deletedAt: null },
      select: { id: true },
    });
    if (!page) {
      throw new NotFoundException('Page not found');
    }

    const revisions = await this.prisma.pageRevision.findMany({
      where: { pageId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: {
        id: true,
        title: true,
        reason: true,
        createdAt: true,
      },
    });

    return {
      revisions: revisions.map((rev) => ({
        id: rev.id,
        title: rev.title,
        reason: rev.reason as PageRevisionReason,
        createdAt: rev.createdAt.toISOString(),
      })),
    };
  }

  async getRevisionById(
    workspaceId: string,
    pageId: string,
    revisionId: string,
  ): Promise<PageRevisionDetailResponse> {
    const page = await this.prisma.page.findFirst({
      where: { id: pageId, workspaceId, deletedAt: null },
      select: { id: true },
    });
    if (!page) {
      throw new NotFoundException('Page not found');
    }

    const revision = await this.prisma.pageRevision.findFirst({
      where: { id: revisionId, pageId },
    });
    if (!revision) {
      throw new NotFoundException('Revision not found');
    }

    return {
      revision: {
        id: revision.id,
        title: revision.title,
        contentJson: revision.contentJson as Record<string, unknown>,
        reason: revision.reason as PageRevisionReason,
        createdAt: revision.createdAt.toISOString(),
      },
    };
  }

  async createManualRevision(
    workspaceId: string,
    pageId: string,
  ): Promise<{ revision: PageRevisionSummaryDto }> {
    const created = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "pages" WHERE "id" = ${pageId}::uuid AND "workspace_id" = ${workspaceId}::uuid AND "deleted_at" IS NULL FOR UPDATE`,
      );

      const existing = await tx.page.findFirst({
        where: { id: pageId, workspaceId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('Page not found');
      }

      const revision = await tx.pageRevision.create({
        data: {
          pageId: existing.id,
          title: existing.title,
          contentJson: existing.contentJson as Prisma.InputJsonValue,
          reason: 'manual',
        },
        select: {
          id: true,
          title: true,
          reason: true,
          createdAt: true,
        },
      });

      await this.prunePageRevisions(tx, existing.id);
      return revision;
    });

    return {
      revision: {
        id: created.id,
        title: created.title,
        reason: created.reason as PageRevisionReason,
        createdAt: created.createdAt.toISOString(),
      },
    };
  }

  async restoreRevision(
    workspaceId: string,
    pageId: string,
    revisionId: string,
    dto: RestorePageRevisionDto,
  ): Promise<{ page: PageSummaryDto }> {
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "pages" WHERE "id" = ${pageId}::uuid AND "workspace_id" = ${workspaceId}::uuid AND "deleted_at" IS NULL FOR UPDATE`,
      );

      const existing = await tx.page.findFirst({
        where: { id: pageId, workspaceId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('Page not found');
      }

      if (existing.version !== dto.expectedVersion) {
        throw new ConflictException('Page has been modified by another session');
      }

      const revision = await tx.pageRevision.findFirst({
        where: { id: revisionId, pageId: existing.id },
      });
      if (!revision) {
        throw new NotFoundException('Revision not found');
      }

      const validatedDoc = validateTipTapDocument(revision.contentJson);
      const contentText = extractPlainText(validatedDoc);
      const extractedLinks = extractInternalLinks(validatedDoc);

      await tx.pageLink.deleteMany({
        where: { sourcePageId: existing.id },
      });

      if (extractedLinks.length > 0) {
        const targetIds = extractedLinks.map((l) => l.targetPageId);
        const validTargets = await tx.page.findMany({
          where: {
            id: { in: targetIds },
            workspaceId,
          },
          select: { id: true },
        });
        const validTargetSet = new Set(validTargets.map((t) => t.id));
        const linkRows = extractedLinks
          .filter((link) => validTargetSet.has(link.targetPageId))
          .map((link) => ({
            workspaceId,
            sourcePageId: existing.id,
            targetPageId: link.targetPageId,
            contextSnippet: link.contextSnippet,
          }));

        if (linkRows.length > 0) {
          await tx.pageLink.createMany({ data: linkRows });
        }
      }

      await tx.pageRevision.create({
        data: {
          pageId: existing.id,
          title: existing.title,
          contentJson: existing.contentJson as Prisma.InputJsonValue,
          reason: 'pre_restore',
        },
      });

      await this.prunePageRevisions(tx, existing.id);

      return tx.page.update({
        where: { id: existing.id },
        data: {
          title: revision.title,
          contentJson: validatedDoc as unknown as Prisma.InputJsonValue,
          contentText,
          version: { increment: 1 },
        },
      });
    });

    return { page: this.toPageSummary(updated) };
  }
}
