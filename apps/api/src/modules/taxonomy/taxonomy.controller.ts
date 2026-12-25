import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import type {
  CollectionDetailResponse,
  CollectionDto,
  TagDto,
  TagPagesResponse,
} from '@tavlo/shared';
import type { ValidatedSessionContext } from '../auth/auth.service';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard';
import {
  AddCollectionPageDto,
  CreateCollectionDto,
  CreateTagDto,
  ReplacePageTagsDto,
  UpdateCollectionDto,
} from './dto/taxonomy.dto';
import { TaxonomyService } from './taxonomy.service';

@Controller('tags')
@UseGuards(SessionAuthGuard)
export class TagsController {
  constructor(private readonly taxonomyService: TaxonomyService) {}

  @Get()
  listTags(@CurrentAuth() ctx: ValidatedSessionContext): Promise<{ tags: TagDto[] }> {
    return this.taxonomyService.listTags(ctx.workspace.id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createTag(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Body() dto: CreateTagDto,
  ): Promise<{ tag: TagDto }> {
    return this.taxonomyService.createTag(ctx.workspace.id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteTag(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) tagId: string,
  ): Promise<void> {
    return this.taxonomyService.deleteTag(ctx.workspace.id, tagId);
  }

  @Get(':id/pages')
  getTagPages(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) tagId: string,
  ): Promise<TagPagesResponse> {
    return this.taxonomyService.getTagPages(ctx.workspace.id, tagId);
  }
}

@Controller('pages')
@UseGuards(SessionAuthGuard)
export class PageTagsController {
  constructor(private readonly taxonomyService: TaxonomyService) {}

  @Put(':id/tags')
  replacePageTags(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) pageId: string,
    @Body() dto: ReplacePageTagsDto,
  ): Promise<{ tags: Array<{ id: string; name: string }> }> {
    return this.taxonomyService.replacePageTags(ctx.workspace.id, pageId, dto);
  }
}

@Controller('collections')
@UseGuards(SessionAuthGuard)
export class CollectionsController {
  constructor(private readonly taxonomyService: TaxonomyService) {}

  @Get()
  listCollections(
    @CurrentAuth() ctx: ValidatedSessionContext,
  ): Promise<{ collections: CollectionDto[] }> {
    return this.taxonomyService.listCollections(ctx.workspace.id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createCollection(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Body() dto: CreateCollectionDto,
  ): Promise<{ collection: CollectionDto }> {
    return this.taxonomyService.createCollection(ctx.workspace.id, dto);
  }

  @Get(':id')
  getCollection(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) collectionId: string,
  ): Promise<CollectionDetailResponse> {
    return this.taxonomyService.getCollectionById(ctx.workspace.id, collectionId);
  }

  @Patch(':id')
  updateCollection(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) collectionId: string,
    @Body() dto: UpdateCollectionDto,
  ): Promise<{ collection: CollectionDto }> {
    return this.taxonomyService.updateCollection(ctx.workspace.id, collectionId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteCollection(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) collectionId: string,
  ): Promise<void> {
    return this.taxonomyService.deleteCollection(ctx.workspace.id, collectionId);
  }

  @Post(':id/pages')
  @HttpCode(HttpStatus.CREATED)
  addPageToCollection(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) collectionId: string,
    @Body() dto: AddCollectionPageDto,
  ): Promise<{ collectionId: string; pageId: string; sortOrder: number }> {
    return this.taxonomyService.addPageToCollection(ctx.workspace.id, collectionId, dto);
  }

  @Delete(':id/pages/:pageId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removePageFromCollection(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) collectionId: string,
    @Param('pageId', new ParseUUIDPipe()) pageId: string,
  ): Promise<void> {
    return this.taxonomyService.removePageFromCollection(ctx.workspace.id, collectionId, pageId);
  }
}
