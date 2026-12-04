import {
  Body,
  Controller,
  HttpCode,
  HttpException,
  HttpStatus,
  Logger,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthUser } from '../../common/decorators/auth-user.decorator';
import { User } from '@docmost/db/types/entity.types';
import { ClientLogDto } from './dto/client-log.dto';

// Receives warnings/errors from the browser so they land in the server logs
// (stdout + rotating files) instead of only in the user's DevTools console.
// ponytail: in-memory per-process limiter (named throttlers live in core
// integrations/throttle); use a shared throttler if multi-instance matters.
const LIMIT = 20;
const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();
function allow(userId: string): boolean {
  const now = Date.now();
  const recent = (hits.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  const ok = recent.length < LIMIT;
  if (ok) recent.push(now);
  hits.set(userId, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) {
      if (!v.length || now - v[v.length - 1] >= WINDOW_MS) hits.delete(k);
    }
  }
  return ok;
}

// Strip newlines so a client cannot forge extra log lines.
const flat = (s: string) => s.replace(/[\r\n]+/g, ' ');

@UseGuards(JwtAuthGuard)
@Controller('client-logs')
export class ClientLogController {
  private readonly logger = new Logger('ClientLog');

  @HttpCode(HttpStatus.NO_CONTENT)
  @Post()
  report(@Body() dto: ClientLogDto, @AuthUser() user: User) {
    if (!allow(user.id)) {
      throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    }
    const line = `[client] [${flat(dto.context)}] ${flat(dto.message)} (user=${user.id}, url=${flat(dto.url ?? '-')})`;
    if (dto.level === 'error') this.logger.error(line, dto.stack?.slice(0, 2048));
    else this.logger.warn(line);
  }
}
