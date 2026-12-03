import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { httpDuration } from './metrics';

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<any> {
    if (ctx.getType() !== 'http') return next.handle();
    const http = ctx.switchToHttp();
    const req = http.getRequest();
    const res = http.getResponse();
    const end = httpDuration.startTimer();
    // Fires on success and on error alike (Fastify raw response 'finish').
    res.raw.once('close', () => {
      // route pattern (/api/pages/:id), never the raw URL: keeps cardinality low
      end({
        method: req.method,
        route: req.routeOptions?.url ?? 'unknown',
        status: res.statusCode,
      });
    });
    return next.handle();
  }
}
