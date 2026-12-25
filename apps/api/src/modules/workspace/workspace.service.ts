import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthWorkspaceDto } from '@tavlo/shared';
import { PrismaService } from '../../prisma/prisma.service';
import type { ValidatedSessionContext } from '../auth/auth.service';
import type { UpdateWorkspaceDto } from './dto/workspace.dto';

@Injectable()
export class WorkspaceService {
  constructor(private readonly prisma: PrismaService) {}

  async getWorkspace(ctx: ValidatedSessionContext): Promise<AuthWorkspaceDto> {
    const workspace = await this.prisma.workspace.findFirst({
      where: {
        id: ctx.workspace.id,
        ownerId: ctx.user.id,
      },
    });

    if (!workspace) {
      throw new NotFoundException('Workspace not found');
    }

    return {
      id: workspace.id,
      name: workspace.name,
      createdAt: workspace.createdAt.toISOString(),
      updatedAt: workspace.updatedAt.toISOString(),
    };
  }

  async updateWorkspace(
    ctx: ValidatedSessionContext,
    dto: UpdateWorkspaceDto,
  ): Promise<AuthWorkspaceDto> {
    const updated = await this.prisma.workspace.update({
      where: {
        id: ctx.workspace.id,
        ownerId: ctx.user.id,
      },
      data: {
        name: dto.name,
      },
    });

    return {
      id: updated.id,
      name: updated.name,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }
}
