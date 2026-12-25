import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CsrfOriginGuard } from './common/guards/csrf-origin.guard';
import { HealthController } from './health/health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { WorkspaceModule } from './modules/workspace/workspace.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [PrismaModule, AuthModule, WorkspaceModule],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: CsrfOriginGuard,
    },
  ],
})
export class AppModule {}
