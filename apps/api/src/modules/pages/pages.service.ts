import { Injectable, NotFoundException } from '@nestjs/common';
import type { Page } from '@prisma/client';
import type { PageDetailResponse, PageSummaryDto, PageTreeNodeDto } from '@tavlo/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { buildPageTree } from './page-tree.utils';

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
    });

    if (!page) {
      throw new NotFoundException('Page not found');
    }

    return {
      page: this.toPageSummary(page),
      tags: [],
      collections: [],
    };
  }
}
