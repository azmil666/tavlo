import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CollectionsController, PageTagsController, TagsController } from './taxonomy.controller';
import { TaxonomyService } from './taxonomy.service';

@Module({
  imports: [AuthModule],
  controllers: [TagsController, PageTagsController, CollectionsController],
  providers: [TaxonomyService],
  exports: [TaxonomyService],
})
export class TaxonomyModule {}
