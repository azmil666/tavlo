import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ApiRateLimitGuard } from './common/guards/api-rate-limit.guard';
import { CsrfOriginGuard } from './common/guards/csrf-origin.guard';
import { HealthController } from './health/health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { DiscoveryModule } from './modules/discovery/discovery.module';
import { PagesModule } from './modules/pages/pages.module';
import { TaxonomyModule } from './modules/taxonomy/taxonomy.module';
import { WorkspaceModule } from './modules/workspace/workspace.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    WorkspaceModule,
    PagesModule,
    TaxonomyModule,
    DiscoveryModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: CsrfOriginGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ApiRateLimitGuard,
    },
  ],
})
export class AppModule {}
