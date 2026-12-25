import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { SearchResponse, SearchResultDto, SearchResultTagDto } from '@tavlo/shared';
import { PrismaService } from '../../prisma/prisma.service';
import type { SearchQueryDto } from './dto/discovery.dto';

const DEFAULT_SEARCH_LIMIT = 20;

interface RawSearchRow {
  total: number;
  id: string | null;
  title: string | null;
  rank: number | null;
  updatedAt: Date | string | null;
  snippet: string | null;
  tags: SearchResultTagDto[] | null;
}

@Injectable()
export class DiscoveryService {
  constructor(private readonly prisma: PrismaService) {}

  async search(workspaceId: string, query: SearchQueryDto): Promise<SearchResponse> {
    await this.assertFilterOwnership(workspaceId, query.tagId, query.collectionId);

    const limit = query.limit ?? DEFAULT_SEARCH_LIMIT;
    const offset = query.offset ?? 0;
    const q = query.q ?? '';

    if (q.length === 0) {
      return this.searchRecentPages(workspaceId, query.tagId, query.collectionId, limit, offset);
    }

    return this.searchFullText(workspaceId, q, query.tagId, query.collectionId, limit, offset);
  }

  private async assertFilterOwnership(
    workspaceId: string,
    tagId?: string,
    collectionId?: string,
  ): Promise<void> {
    if (tagId) {
      const tag = await this.prisma.tag.findFirst({
        where: { id: tagId, workspaceId },
        select: { id: true },
      });
      if (!tag) {
        throw new NotFoundException('Tag not found');
      }
    }

    if (collectionId) {
      const collection = await this.prisma.collection.findFirst({
        where: { id: collectionId, workspaceId },
        select: { id: true },
      });
      if (!collection) {
        throw new NotFoundException('Collection not found');
      }
    }
  }

  private async searchRecentPages(
    workspaceId: string,
    tagId: string | undefined,
    collectionId: string | undefined,
    limit: number,
    offset: number,
  ): Promise<SearchResponse> {
    const where: Prisma.PageWhereInput = {
      workspaceId,
      deletedAt: null,
      ...(tagId ? { pageTags: { some: { tagId } } } : {}),
      ...(collectionId ? { collectionPages: { some: { collectionId } } } : {}),
    };

    const [total, pages] = await Promise.all([
      this.prisma.page.count({ where }),
      this.prisma.page.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        take: limit,
        skip: offset,
        select: {
          id: true,
          title: true,
          updatedAt: true,
          pageTags: {
            select: {
              tag: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
            orderBy: {
              tag: {
                name: 'asc',
              },
            },
          },
        },
      }),
    ]);

    return {
      results: pages.map((page) => ({
        id: page.id,
        title: page.title,
        snippet: '',
        rank: 0,
        updatedAt: page.updatedAt.toISOString(),
        tags: page.pageTags.map((pt) => ({
          id: pt.tag.id,
          name: pt.tag.name,
        })),
      })),
      total,
      limit,
      offset,
    };
  }

  private async searchFullText(
    workspaceId: string,
    q: string,
    tagId: string | undefined,
    collectionId: string | undefined,
    limit: number,
    offset: number,
  ): Promise<SearchResponse> {
    const tagFilter = tagId
      ? Prisma.sql`AND EXISTS (
          SELECT 1
          FROM "page_tags" pt
          WHERE pt."page_id" = p."id"
            AND pt."tag_id" = ${tagId}::uuid
        )`
      : Prisma.empty;

    const collectionFilter = collectionId
      ? Prisma.sql`AND EXISTS (
          SELECT 1
          FROM "collection_pages" cp
          WHERE cp."page_id" = p."id"
            AND cp."collection_id" = ${collectionId}::uuid
        )`
      : Prisma.empty;

    const rows = await this.prisma.$queryRaw<RawSearchRow[]>(Prisma.sql`
      WITH parsed_query AS (
        SELECT websearch_to_tsquery('english', ${q}) AS tsq
      ),
      filtered AS (
        SELECT
          p."id",
          p."title",
          p."content_text",
          p."updated_at",
          ts_rank_cd(p."search_vector", pq.tsq)::double precision AS rank
        FROM "pages" p
        CROSS JOIN parsed_query pq
        WHERE p."workspace_id" = ${workspaceId}::uuid
          AND p."deleted_at" IS NULL
          AND pq.tsq <> ''::tsquery
          AND p."search_vector" @@ pq.tsq
          ${tagFilter}
          ${collectionFilter}
      ),
      counted AS (
        SELECT COUNT(*)::int AS total FROM filtered
      ),
      paged AS (
        SELECT id, title, content_text, updated_at, rank
        FROM filtered
        ORDER BY rank DESC, updated_at DESC, id ASC
        LIMIT ${limit}
        OFFSET ${offset}
      )
      SELECT
        c.total,
        p.id,
        p.title,
        p.rank,
        p.updated_at AS "updatedAt",
        CASE
          WHEN p.id IS NOT NULL THEN ts_headline(
            'english',
            translate(p.content_text, chr(1) || chr(2), ''),
            pq.tsq,
            'MaxFragments=2, MaxWords=22, MinWords=8, StartSel=' || chr(1) || ', StopSel=' || chr(2)
          )
          ELSE NULL
        END AS snippet,
        CASE
          WHEN p.id IS NOT NULL THEN COALESCE(
            (
              SELECT json_agg(
                json_build_object('id', t."id", 'name', t."name")
                ORDER BY t."name" ASC
              )
              FROM "page_tags" pt
              JOIN "tags" t ON t."id" = pt."tag_id"
              WHERE pt."page_id" = p.id
            ),
            '[]'::json
          )
          ELSE '[]'::json
        END AS tags
      FROM counted c
      LEFT JOIN paged p ON true
      CROSS JOIN parsed_query pq
      ORDER BY p.rank DESC NULLS LAST, p.updated_at DESC NULLS LAST, p.id ASC NULLS LAST
    `);

    const total = rows[0]?.total ?? 0;
    const results: SearchResultDto[] = rows
      .filter((row): row is RawSearchRow & { id: string } => row.id !== null)
      .map((row) => ({
        id: row.id,
        title: row.title ?? 'Untitled',
        snippet: row.snippet ?? '',
        rank: Number(row.rank ?? 0),
        updatedAt:
          row.updatedAt instanceof Date
            ? row.updatedAt.toISOString()
            : new Date(row.updatedAt ?? 0).toISOString(),
        tags: Array.isArray(row.tags) ? row.tags : [],
      }));

    return {
      results,
      total,
      limit,
      offset,
    };
  }
}
