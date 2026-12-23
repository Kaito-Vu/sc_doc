import { Module } from '@nestjs/common';
import { CaslModule } from '../../core/casl/casl.module';
import { AccessOverviewController } from './access-overview.controller';

@Module({
  imports: [CaslModule],
  controllers: [AccessOverviewController],
})
export class AccessOverviewModule {}
