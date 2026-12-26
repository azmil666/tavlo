import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { RelatedPagesResponse } from '@tavlo/shared';
import { PrismaService } from '../../prisma/prisma.service';
import {
  rankRelatedCandidates,
  RELATED_DEFAULT_LIMIT,
  type RelatedCandidateInput,
} from './related-pages.utils';

interface RawTagRow {
  pageId: string;
  title: string;
  updatedAt: Date;
  tagName: string;
}

interface RawCollectionRow {
  pageId: string;
  title: string;
  updatedAt: Date;
  collectionName: string;
}

interface RawBridgeRow {
  pageId: string;
  title: string;
  updatedAt: Date;
  bridgeId: string;
  bridgeTitle: string;
}

interface RawLexicalRow {
  pageId: string;
  title: string;
  updatedAt: Date;
  rank: number;
}

@Injectable()
export class RelatedPagesService {
  constructor(private readonly prisma: PrismaService) {}

  async getRelatedPages(
    workspaceId: string,
    pageId: string,
    limit = RELATED_DEFAULT_LIMIT,
  ): Promise<RelatedPagesResponse> {
    const currentPage = await this.prisma.page.findFirst({
      where: { id: pageId, workspaceId, deletedAt: null },
      select: { id: true, title: true },
    });

    if (!currentPage) {
      throw new NotFoundException('Page not found');
    }

    const directLinkExclusion = Prisma.sql`
      AND NOT EXISTS (
        SELECT 1
        FROM "page_links" dl
        WHERE dl."workspace_id" = ${workspaceId}::uuid
          AND (
            (dl."source_page_id" = ${pageId}::uuid AND dl."target_page_id" = c."id")
            OR
            (dl."source_page_id" = c."id" AND dl."target_page_id" = ${pageId}::uuid)
          )
      )
    `;

    const trimmedTitle = currentPage.title.trim();
    const shouldRunLexical = trimmedTitle.length > 0 && trimmedTitle.toLowerCase() !== 'untitled';

    const [tagRows, collectionRows, bridgeRows, lexicalRows] = await Promise.all([
      this.prisma.$queryRaw<RawTagRow[]>(Prisma.sql`
        SELECT
          c."id" AS "pageId",
          c."title",
          c."updated_at" AS "updatedAt",
          t."name" AS "tagName"
        FROM "page_tags" pt_self
        JOIN "tags" t
          ON t."id" = pt_self."tag_id"
          AND t."workspace_id" = ${workspaceId}::uuid
        JOIN "page_tags" pt_cand
          ON pt_cand."tag_id" = t."id"
          AND pt_cand."page_id" <> ${pageId}::uuid
        JOIN "pages" c
          ON c."id" = pt_cand."page_id"
        WHERE pt_self."page_id" = ${pageId}::uuid
          AND c."workspace_id" = ${workspaceId}::uuid
          AND c."deleted_at" IS NULL
          ${directLinkExclusion}
      `),

      this.prisma.$queryRaw<RawCollectionRow[]>(Prisma.sql`
        SELECT
          c."id" AS "pageId",
          c."title",
          c."updated_at" AS "updatedAt",
          col."name" AS "collectionName"
        FROM "collection_pages" cp_self
        JOIN "collections" col
          ON col."id" = cp_self."collection_id"
          AND col."workspace_id" = ${workspaceId}::uuid
        JOIN "collection_pages" cp_cand
          ON cp_cand."collection_id" = col."id"
          AND cp_cand."page_id" <> ${pageId}::uuid
        JOIN "pages" c
          ON c."id" = cp_cand."page_id"
        WHERE cp_self."page_id" = ${pageId}::uuid
          AND c."workspace_id" = ${workspaceId}::uuid
          AND c."deleted_at" IS NULL
          ${directLinkExclusion}
      `),

      this.prisma.$queryRaw<RawBridgeRow[]>(Prisma.sql`
        SELECT DISTINCT
          c."id" AS "pageId",
          c."title",
          c."updated_at" AS "updatedAt",
          b."id" AS "bridgeId",
          b."title" AS "bridgeTitle"
        FROM "page_links" pl1
        JOIN "pages" b
          ON b."id" = CASE
            WHEN pl1."source_page_id" = ${pageId}::uuid THEN pl1."target_page_id"
            ELSE pl1."source_page_id"
          END
        JOIN "page_links" pl2
          ON pl2."workspace_id" = ${workspaceId}::uuid
          AND (
            (pl2."source_page_id" = b."id" AND pl2."target_page_id" <> ${pageId}::uuid)
            OR
            (pl2."target_page_id" = b."id" AND pl2."source_page_id" <> ${pageId}::uuid)
          )
        JOIN "pages" c
          ON c."id" = CASE
            WHEN pl2."source_page_id" = b."id" THEN pl2."target_page_id"
            ELSE pl2."source_page_id"
          END
        WHERE pl1."workspace_id" = ${workspaceId}::uuid
          AND (pl1."source_page_id" = ${pageId}::uuid OR pl1."target_page_id" = ${pageId}::uuid)
          AND b."workspace_id" = ${workspaceId}::uuid
          AND b."deleted_at" IS NULL
          AND b."id" <> ${pageId}::uuid
          AND c."workspace_id" = ${workspaceId}::uuid
          AND c."deleted_at" IS NULL
          AND c."id" <> ${pageId}::uuid
          AND c."id" <> b."id"
          ${directLinkExclusion}
      `),

      shouldRunLexical
        ? this.prisma.$queryRaw<RawLexicalRow[]>(Prisma.sql`
            WITH parsed_query AS (
              SELECT plainto_tsquery('english', ${trimmedTitle}) AS tsq
            )
            SELECT
              c."id" AS "pageId",
              c."title",
              c."updated_at" AS "updatedAt",
              ts_rank_cd(c."search_vector", pq.tsq)::double precision AS rank
            FROM "pages" c
            CROSS JOIN parsed_query pq
            WHERE c."workspace_id" = ${workspaceId}::uuid
              AND c."deleted_at" IS NULL
              AND c."id" <> ${pageId}::uuid
              AND pq.tsq <> ''::tsquery
              AND c."search_vector" @@ pq.tsq
              ${directLinkExclusion}
            ORDER BY rank DESC, c."updated_at" DESC, c."id" ASC
            LIMIT 50
          `)
        : Promise.resolve<RawLexicalRow[]>([]),
    ]);

    const candidateMap = new Map<string, RelatedCandidateInput>();
    const ensureCandidate = (pageIdKey: string, title: string, updatedAt: Date) => {
      let existing = candidateMap.get(pageIdKey);
      if (!existing) {
        existing = {
          pageId: pageIdKey,
          title,
          updatedAt: updatedAt instanceof Date ? updatedAt : new Date(updatedAt),
          sharedTagNames: [],
          sharedCollectionNames: [],
          bridges: [],
          lexicalRank: 0,
        };
        candidateMap.set(pageIdKey, existing);
      }
      return existing;
    };

    for (const row of tagRows) {
      ensureCandidate(row.pageId, row.title, row.updatedAt).sharedTagNames.push(row.tagName);
    }

    for (const row of collectionRows) {
      ensureCandidate(row.pageId, row.title, row.updatedAt).sharedCollectionNames.push(
        row.collectionName,
      );
    }

    for (const row of bridgeRows) {
      ensureCandidate(row.pageId, row.title, row.updatedAt).bridges.push({
        id: row.bridgeId,
        title: row.bridgeTitle,
      });
    }

    for (const row of lexicalRows) {
      const candidate = ensureCandidate(row.pageId, row.title, row.updatedAt);
      candidate.lexicalRank = Math.max(candidate.lexicalRank, Number(row.rank ?? 0));
    }

    return {
      suggestions: rankRelatedCandidates(Array.from(candidateMap.values()), limit),
    };
  }
}
