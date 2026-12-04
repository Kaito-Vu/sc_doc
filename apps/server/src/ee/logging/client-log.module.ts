import { Module } from '@nestjs/common';
import { ClientLogController } from './client-log.controller';
import { SystemLogController } from './system-log.controller';

@Module({ controllers: [ClientLogController, SystemLogController] })
export class ClientLogModule {}
