import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import type { AuthWorkspaceDto } from '@tavlo/shared';
import type { ValidatedSessionContext } from '../auth/auth.service';
import { CurrentAuth } from '../auth/decorators/current-auth.decorator';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard';
import { UpdateWorkspaceDto } from './dto/workspace.dto';
import { WorkspaceService } from './workspace.service';

@Controller('workspace')
@UseGuards(SessionAuthGuard)
export class WorkspaceController {
  constructor(private readonly workspaceService: WorkspaceService) {}

  @Get()
  getWorkspace(@CurrentAuth() ctx: ValidatedSessionContext): Promise<AuthWorkspaceDto> {
    return this.workspaceService.getWorkspace(ctx);
  }

  @Patch()
  updateWorkspace(
    @CurrentAuth() ctx: ValidatedSessionContext,
    @Body() dto: UpdateWorkspaceDto,
  ): Promise<AuthWorkspaceDto> {
    return this.workspaceService.updateWorkspace(ctx, dto);
  }
}
