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
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  BacklinksResponse,
  PageDetailResponse,
  PageGraphResponse,
  PageSummaryDto,
  PageTreeNodeDto,
  TrashedPageDto,
} from '@tavlo/shared';
import type { ValidatedSessionContext } from '../auth/auth.service';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard';
import {
  CreatePageDto,
  GetPageGraphQueryDto,
  GetPageQueryDto,
  GetPageTreeQueryDto,
  MovePageDto,
  UpdatePageDto,
} from './dto/pages.dto';
import { PagesService } from './pages.service';

@Controller('pages')
@UseGuards(SessionAuthGuard)
export class PagesController {
  constructor(private readonly pagesService: PagesService) {}

  @Get('tree')
  getTree(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Query() query: GetPageTreeQueryDto,
  ): Promise<{ pages: PageTreeNodeDto[] }> {
    return this.pagesService.getTree(ctx.workspace.id, query.includeArchived ?? false);
  }

  @Get('trash')
  getTrash(@CurrentAuth() ctx: ValidatedSessionContext): Promise<{ pages: TrashedPageDto[] }> {
    return this.pagesService.getTrash(ctx.workspace.id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  createPage(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Body() dto: CreatePageDto,
  ): Promise<{ page: PageSummaryDto }> {
    return this.pagesService.createPage(ctx.workspace.id, dto);
  }

  @Get(':id')
  getPage(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) pageId: string,
    @Query() query: GetPageQueryDto,
  ): Promise<PageDetailResponse> {
    return this.pagesService.getPageById(ctx.workspace.id, pageId, query.includeDeleted ?? false);
  }

  @Get(':id/backlinks')
  getBacklinks(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) pageId: string,
  ): Promise<BacklinksResponse> {
    return this.pagesService.getBacklinks(ctx.workspace.id, pageId);
  }

  @Get(':id/graph')
  getGraph(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) pageId: string,
    @Query() query: GetPageGraphQueryDto,
  ): Promise<PageGraphResponse> {
    return this.pagesService.getGraph(ctx.workspace.id, pageId, query.depth ?? 1);
  }

  @Patch(':id')
  updatePage(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) pageId: string,
    @Body() dto: UpdatePageDto,
  ): Promise<{ page: PageSummaryDto }> {
    return this.pagesService.updatePage(ctx.workspace.id, pageId, dto);
  }

  @Post(':id/move')
  @HttpCode(HttpStatus.OK)
  movePage(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) pageId: string,
    @Body() dto: MovePageDto,
  ): Promise<{ page: PageSummaryDto }> {
    return this.pagesService.movePage(ctx.workspace.id, pageId, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  softDeletePage(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) pageId: string,
  ): Promise<void> {
    return this.pagesService.softDeletePage(ctx.workspace.id, pageId);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  restorePage(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) pageId: string,
  ): Promise<{ page: PageSummaryDto }> {
    return this.pagesService.restorePage(ctx.workspace.id, pageId);
  }

  @Delete(':id/permanent')
  @HttpCode(HttpStatus.NO_CONTENT)
  permanentDeletePage(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) pageId: string,
  ): Promise<void> {
    return this.pagesService.permanentDeletePage(ctx.workspace.id, pageId);
  }
}
