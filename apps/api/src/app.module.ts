import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { WorkspaceModule } from './modules/workspace/workspace.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [PrismaModule, AuthModule, WorkspaceModule],
  controllers: [HealthController],
  providers: [],
})
export class AppModule {}
