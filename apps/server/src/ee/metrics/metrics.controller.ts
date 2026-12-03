import { Controller, Get, Header } from '@nestjs/common';
import { register } from './metrics';

// Unauthenticated: the gateway (nginx) MUST block /api/metrics; only Prometheus
// on the internal compose network may reach it.
@Controller('metrics')
export class MetricsController {
  @Get()
  @Header('Content-Type', register.contentType)
  metrics() {
    return register.metrics();
  }
}
