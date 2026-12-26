import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { json } from 'express';
import helmet from 'helmet';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { parseAllowedOrigins } from './common/guards/csrf-origin.guard';

export function parseTrustProxyHops(raw = process.env.TRUST_PROXY_HOPS): number {
  if (raw === undefined) {
    return 0;
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return 0;
  }

  if (!/^\d+$/.test(trimmed)) {
    throw new Error(
      `Invalid TRUST_PROXY_HOPS configuration: expected a non-negative integer, received "${raw}"`,
    );
  }

  const hops = Number(trimmed);
  if (!Number.isSafeInteger(hops) || hops < 0) {
    throw new Error(
      `Invalid TRUST_PROXY_HOPS configuration: expected a non-negative integer, received "${raw}"`,
    );
  }

  return hops;
}

export function configureApp(app: INestApplication): void {
  const trustProxyHops = parseTrustProxyHops();
  const expressInstance = app.getHttpAdapter().getInstance() as {
    set?: (setting: string, val: unknown) => void;
  };
  if (typeof expressInstance?.set === 'function') {
    expressInstance.set('trust proxy', trustProxyHops > 0 ? trustProxyHops : false);
  }

  app.enableShutdownHooks();
  app.use(json({ limit: '1mb' }));
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      frameguard: { action: 'deny' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  app.use(cookieParser());
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());

  const allowedOrigins = parseAllowedOrigins();
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (err: Error | null, allow?: boolean) => void,
    ) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
  });
}
