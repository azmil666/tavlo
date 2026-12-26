import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import type { RelatedPagesResponse } from '@tavlo/shared';
import type { ValidatedSessionContext } from '../auth/auth.service';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard';
import { RelatedPagesQueryDto } from './dto/discovery.dto';
import { RelatedPagesService } from './related-pages.service';

@Controller('pages')
@UseGuards(SessionAuthGuard)
export class RelatedPagesController {
  constructor(private readonly relatedPagesService: RelatedPagesService) {}

  @Get(':id/related')
  getRelatedPages(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Param('id', new ParseUUIDPipe()) pageId: string,
    @Query() query: RelatedPagesQueryDto,
  ): Promise<RelatedPagesResponse> {
    return this.relatedPagesService.getRelatedPages(ctx.workspace.id, pageId, query.limit);
  }
}
