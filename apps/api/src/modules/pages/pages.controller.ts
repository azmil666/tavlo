import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import type { PageDetailResponse, PageTreeNodeDto } from '@tavlo/shared';
import type { ValidatedSessionContext } from '../auth/auth.service';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard';
import { GetPageQueryDto, GetPageTreeQueryDto } from './dto/pages.dto';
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

  @Get(':id')
  getPage(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) pageId: string,
    @Query() query: GetPageQueryDto,
  ): Promise<PageDetailResponse> {
    return this.pagesService.getPageById(ctx.workspace.id, pageId, query.includeDeleted ?? false);
  }
}
