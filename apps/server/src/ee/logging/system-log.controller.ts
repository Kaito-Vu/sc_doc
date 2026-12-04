import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { RequireSessionAuth } from '../../common/decorators/require-session-auth.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { User } from '@docmost/db/types/entity.types';
import { UserRole } from '../../common/helpers/types/permission';
import { EnvironmentService } from '../../integrations/environment/environment.service';
import { readLogs } from './log-buffer';

class SystemLogQueryDto {
  @IsOptional() @IsInt() @Min(0) after?: number;
  @IsOptional() @IsInt() @Min(1) @Max(2000) limit?: number;
}

// Server-wide logs (all workspaces), so: self-hosted only, workspace owner only.
@UseGuards(JwtAuthGuard)
@RequireSessionAuth()
@Controller('system-logs')
export class SystemLogController {
  constructor(private readonly environmentService: EnvironmentService) {}

  @HttpCode(HttpStatus.OK)
  @Post()
  list(@Body() dto: SystemLogQueryDto, @AuthUser() user: User) {
    if (this.environmentService.isCloud() || user.role !== UserRole.OWNER) {
      throw new ForbiddenException();
    }
    return readLogs(dto.after ?? 0, dto.limit ?? 500);
  }
}
