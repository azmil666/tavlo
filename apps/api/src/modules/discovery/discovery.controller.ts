import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import type { SearchResponse } from '@tavlo/shared';
import type { ValidatedSessionContext } from '../auth/auth.service';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard';
import { DiscoveryService } from './discovery.service';
import { SearchQueryDto } from './dto/discovery.dto';

@Controller('search')
@UseGuards(SessionAuthGuard)
export class DiscoveryController {
  constructor(private readonly discoveryService: DiscoveryService) {}

  @Get()
  search(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Query() query: SearchQueryDto,
  ): Promise<SearchResponse> {
    return this.discoveryService.search(ctx.workspace.id, query);
  }
}
