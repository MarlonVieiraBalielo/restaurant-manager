import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import type { Env } from '../config/env';
import { Limitador } from './limitador';

export type TipoLimite = 'login' | 'publico';
const CHAVE_LIMITE = 'limite';

/** Marca a rota (ou o controller) com o limite por minuto que vale para ela. */
export const Limite = (tipo: TipoLimite) => SetMetadata(CHAVE_LIMITE, tipo);

const UM_MINUTO = 60_000;

/**
 * IP de quem chamou. Em produção a API só é alcançada pelo nginx, que grava
 * `X-Real-IP` com o IP que a Cloudflare informa (o cliente não consegue forjar).
 * Em dev, sem nginx, vale o IP da conexão.
 */
export function ipDe(req: Request): string {
  const real = req.headers['x-real-ip'];
  if (typeof real === 'string' && real) return real;
  return req.socket.remoteAddress ?? 'desconhecido';
}

@Injectable()
export class LimiteGuard implements CanActivate {
  private readonly limitadores: Record<TipoLimite, Limitador>;

  constructor(
    private readonly reflector: Reflector,
    config: ConfigService<Env, true>,
  ) {
    this.limitadores = {
      login: new Limitador(
        config.get('LIMITE_LOGIN_POR_MIN', { infer: true }),
        UM_MINUTO,
      ),
      publico: new Limitador(
        config.get('LIMITE_PUBLICO_POR_MIN', { infer: true }),
        UM_MINUTO,
      ),
    };
  }

  canActivate(contexto: ExecutionContext): boolean {
    if (contexto.getType() !== 'http') return true;
    const tipo = this.reflector.getAllAndOverride<TipoLimite | undefined>(
      CHAVE_LIMITE,
      [contexto.getHandler(), contexto.getClass()],
    );
    if (!tipo) return true;
    const http = contexto.switchToHttp();
    const chave = ipDe(http.getRequest<Request>());
    const limitador = this.limitadores[tipo];
    if (limitador.permitir(chave)) return true;
    const espera = limitador.segundosParaLiberar(chave);
    http.getResponse<Response>().setHeader('Retry-After', String(espera));
    throw new HttpException(
      { mensagem: 'Muitas tentativas. Espere um pouco e tente de novo.' },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
