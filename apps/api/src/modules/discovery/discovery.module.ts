import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DiscoveryController } from './discovery.controller';
import { DiscoveryService } from './discovery.service';
import { RelatedPagesController } from './related-pages.controller';
import { RelatedPagesService } from './related-pages.service';

@Module({
  imports: [AuthModule],
  controllers: [DiscoveryController, RelatedPagesController],
  providers: [DiscoveryService, RelatedPagesService],
  exports: [DiscoveryService, RelatedPagesService],
})
export class DiscoveryModule {}
