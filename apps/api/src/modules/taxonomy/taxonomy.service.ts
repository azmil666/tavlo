import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  CollectionDetailResponse,
  CollectionDto,
  TagDto,
  TagPagesResponse,
} from '@tavlo/shared';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  AddCollectionPageDto,
  CreateCollectionDto,
  CreateTagDto,
  ReplacePageTagsDto,
  UpdateCollectionDto,
} from './dto/taxonomy.dto';

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

@Injectable()
export class TaxonomyService {
  constructor(private readonly prisma: PrismaService) {}

  async listTags(workspaceId: string): Promise<{ tags: TagDto[] }> {
    const tags = await this.prisma.tag.findMany({
      where: { workspaceId },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            pageTags: {
              where: { page: { deletedAt: null } },
            },
          },
        },
      },
    });

    return {
      tags: tags.map((tag) => ({
        id: tag.id,
        name: tag.name,
        pageCount: tag._count.pageTags,
        createdAt: tag.createdAt.toISOString(),
      })),
    };
  }

  async createTag(workspaceId: string, dto: CreateTagDto): Promise<{ tag: TagDto }> {
    const existing = await this.prisma.tag.findFirst({
      where: {
        workspaceId,
        name: { equals: dto.name, mode: 'insensitive' },
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('A tag with this name already exists in this workspace');
    }

    try {
      const created = await this.prisma.tag.create({
        data: {
          workspaceId,
          name: dto.name,
        },
      });

      return {
        tag: {
          id: created.id,
          name: created.name,
          pageCount: 0,
          createdAt: created.createdAt.toISOString(),
        },
      };
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('A tag with this name already exists in this workspace');
      }
      throw error;
    }
  }

  async deleteTag(workspaceId: string, tagId: string): Promise<void> {
    const existing = await this.prisma.tag.findFirst({
      where: { id: tagId, workspaceId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Tag not found');
    }

    await this.prisma.tag.delete({
      where: { id: existing.id },
    });
  }

  async replacePageTags(
    workspaceId: string,
    pageId: string,
    dto: ReplacePageTagsDto,
  ): Promise<{ tags: Array<{ id: string; name: string }> }> {
    const uniqueTagIds = Array.from(new Set(dto.tagIds));

    const tags = await this.prisma.$transaction(async (tx) => {
      const page = await tx.page.findFirst({
        where: { id: pageId, workspaceId, deletedAt: null },
        select: { id: true },
      });

      if (!page) {
        throw new NotFoundException('Page not found');
      }

      if (uniqueTagIds.length > 0) {
        const workspaceTags = await tx.tag.findMany({
          where: { id: { in: uniqueTagIds }, workspaceId },
          select: { id: true },
        });

        if (workspaceTags.length !== uniqueTagIds.length) {
          throw new NotFoundException('One or more tags were not found in this workspace');
        }
      }

      await tx.pageTag.deleteMany({
        where: { pageId: page.id },
      });

      if (uniqueTagIds.length > 0) {
        await tx.pageTag.createMany({
          data: uniqueTagIds.map((tagId) => ({
            pageId: page.id,
            tagId,
          })),
        });
      }

      const assigned = await tx.pageTag.findMany({
        where: { pageId: page.id },
        select: {
          tag: { select: { id: true, name: true } },
        },
        orderBy: { tag: { name: 'asc' } },
      });

      return assigned.map((pt) => pt.tag);
    });

    return { tags };
  }

  async getTagPages(workspaceId: string, tagId: string): Promise<TagPagesResponse> {
    const tag = await this.prisma.tag.findFirst({
      where: { id: tagId, workspaceId },
      select: { id: true, name: true },
    });

    if (!tag) {
      throw new NotFoundException('Tag not found');
    }

    const pageTags = await this.prisma.pageTag.findMany({
      where: {
        tagId: tag.id,
        page: {
          workspaceId,
          deletedAt: null,
        },
      },
      select: {
        page: {
          select: { id: true, title: true, updatedAt: true },
        },
      },
      orderBy: {
        page: { updatedAt: 'desc' },
      },
    });

    return {
      tag,
      pages: pageTags.map((pt) => ({
        id: pt.page.id,
        title: pt.page.title,
        updatedAt: pt.page.updatedAt.toISOString(),
      })),
    };
  }

  async listCollections(workspaceId: string): Promise<{ collections: CollectionDto[] }> {
    const collections = await this.prisma.collection.findMany({
      where: { workspaceId },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            collectionPages: {
              where: { page: { deletedAt: null } },
            },
          },
        },
      },
    });

    return {
      collections: collections.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        pageCount: c._count.collectionPages,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      })),
    };
  }

  async getCollectionById(
    workspaceId: string,
    collectionId: string,
  ): Promise<CollectionDetailResponse> {
    const collection = await this.prisma.collection.findFirst({
      where: { id: collectionId, workspaceId },
      include: {
        collectionPages: {
          where: { page: { workspaceId, deletedAt: null } },
          orderBy: [{ sortOrder: 'asc' }, { addedAt: 'asc' }],
          select: {
            sortOrder: true,
            page: {
              select: { id: true, title: true, updatedAt: true },
            },
          },
        },
      },
    });

    if (!collection) {
      throw new NotFoundException('Collection not found');
    }

    return {
      collection: {
        id: collection.id,
        name: collection.name,
        description: collection.description,
        pageCount: collection.collectionPages.length,
        createdAt: collection.createdAt.toISOString(),
        updatedAt: collection.updatedAt.toISOString(),
      },
      pages: collection.collectionPages.map((cp) => ({
        id: cp.page.id,
        title: cp.page.title,
        sortOrder: cp.sortOrder,
        updatedAt: cp.page.updatedAt.toISOString(),
      })),
    };
  }

  async createCollection(
    workspaceId: string,
    dto: CreateCollectionDto,
  ): Promise<{ collection: CollectionDto }> {
    const existing = await this.prisma.collection.findFirst({
      where: {
        workspaceId,
        name: { equals: dto.name, mode: 'insensitive' },
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('A collection with this name already exists in this workspace');
    }

    try {
      const created = await this.prisma.collection.create({
        data: {
          workspaceId,
          name: dto.name,
          description: dto.description ?? null,
        },
      });

      return {
        collection: {
          id: created.id,
          name: created.name,
          description: created.description,
          pageCount: 0,
          createdAt: created.createdAt.toISOString(),
          updatedAt: created.updatedAt.toISOString(),
        },
      };
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('A collection with this name already exists in this workspace');
      }
      throw error;
    }
  }

  async updateCollection(
    workspaceId: string,
    collectionId: string,
    dto: UpdateCollectionDto,
  ): Promise<{ collection: CollectionDto }> {
    const existing = await this.prisma.collection.findFirst({
      where: { id: collectionId, workspaceId },
    });

    if (!existing) {
      throw new NotFoundException('Collection not found');
    }

    if (dto.name !== undefined) {
      const duplicate = await this.prisma.collection.findFirst({
        where: {
          workspaceId,
          id: { not: existing.id },
          name: { equals: dto.name, mode: 'insensitive' },
        },
        select: { id: true },
      });

      if (duplicate) {
        throw new ConflictException('A collection with this name already exists in this workspace');
      }
    }

    try {
      const updated = await this.prisma.collection.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
        },
        include: {
          _count: {
            select: {
              collectionPages: {
                where: { page: { deletedAt: null } },
              },
            },
          },
        },
      });

      return {
        collection: {
          id: updated.id,
          name: updated.name,
          description: updated.description,
          pageCount: updated._count.collectionPages,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        },
      };
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('A collection with this name already exists in this workspace');
      }
      throw error;
    }
  }

  async deleteCollection(workspaceId: string, collectionId: string): Promise<void> {
    const existing = await this.prisma.collection.findFirst({
      where: { id: collectionId, workspaceId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Collection not found');
    }

    await this.prisma.collection.delete({
      where: { id: existing.id },
    });
  }

  async addPageToCollection(
    workspaceId: string,
    collectionId: string,
    dto: AddCollectionPageDto,
  ): Promise<{ collectionId: string; pageId: string; sortOrder: number }> {
    return this.prisma.$transaction(async (tx) => {
      const collection = await tx.collection.findFirst({
        where: { id: collectionId, workspaceId },
        select: { id: true },
      });

      if (!collection) {
        throw new NotFoundException('Collection not found');
      }

      const page = await tx.page.findFirst({
        where: { id: dto.pageId, workspaceId, deletedAt: null },
        select: { id: true },
      });

      if (!page) {
        throw new NotFoundException('Page not found');
      }

      const existingLink = await tx.collectionPage.findUnique({
        where: {
          collectionId_pageId: {
            collectionId: collection.id,
            pageId: page.id,
          },
        },
      });

      if (existingLink) {
        throw new ConflictException('Page is already in this collection');
      }

      const maxSort = await tx.collectionPage.aggregate({
        where: { collectionId: collection.id },
        _max: { sortOrder: true },
      });
      const sortOrder = (maxSort._max.sortOrder ?? -1) + 1;

      await tx.collectionPage.create({
        data: {
          collectionId: collection.id,
          pageId: page.id,
          sortOrder,
        },
      });

      return {
        collectionId: collection.id,
        pageId: page.id,
        sortOrder,
      };
    });
  }

  async removePageFromCollection(
    workspaceId: string,
    collectionId: string,
    pageId: string,
  ): Promise<void> {
    const collection = await this.prisma.collection.findFirst({
      where: { id: collectionId, workspaceId },
      select: { id: true },
    });

    if (!collection) {
      throw new NotFoundException('Collection not found');
    }

    const result = await this.prisma.collectionPage.deleteMany({
      where: {
        collectionId: collection.id,
        pageId,
      },
    });

    if (result.count === 0) {
      throw new NotFoundException('Page is not in this collection');
    }
  }
}
