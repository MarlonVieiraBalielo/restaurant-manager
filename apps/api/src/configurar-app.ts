import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { Response } from 'express';
import { resolve } from 'node:path';
import type { Env } from './config/env';

/** Configuração comum ao main.ts e aos testes e2e. */
export function configurarApp(app: INestApplication): void {
  app.use(cookieParser());
  // Arquivos enviados (logo). Em produção o nginx serve o volume antes de
  // chegar aqui; em dev e nos testes, a própria API serve a pasta.
  const pasta = app.get(ConfigService<Env, true>).get('ARQUIVOS_DIR', {
    infer: true,
  });
  (app as NestExpressApplication).useStaticAssets(resolve(pasta), {
    prefix: '/arquivos/',
    index: false,
    immutable: true,
    maxAge: '365d',
    setHeaders: (res: Response) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  });
}
