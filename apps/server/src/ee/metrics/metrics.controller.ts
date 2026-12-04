import {
  Controller,
  Get,
  Header,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'crypto';
import { register } from './metrics';

// If METRICS_TOKEN is set, `Authorization: Bearer <token>` is required.
// If unset, behavior is unchanged: unauthenticated, and the gateway (nginx)
// MUST block /api/metrics so only Prometheus on the internal network reaches it.
@Controller('metrics')
export class MetricsController {
  @Get()
  @Header('Content-Type', register.contentType)
  metrics(@Headers('authorization') authorization?: string) {
    const token = process.env.METRICS_TOKEN;
    if (token) {
      const a = Buffer.from(authorization ?? '');
      const b = Buffer.from(`Bearer ${token}`);
      if (a.length !== b.length || !timingSafeEqual(a, b)) {
        throw new UnauthorizedException();
      }
    }
    return register.metrics();
  }
}
