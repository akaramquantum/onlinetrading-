import { Module } from '@nestjs/common';
import { DisclosuresService } from './disclosures.service';
import { DisclosuresController } from './disclosures.controller';

@Module({
  providers: [DisclosuresService],
  controllers: [DisclosuresController],
  exports: [DisclosuresService],
})
export class DisclosuresModule {}
