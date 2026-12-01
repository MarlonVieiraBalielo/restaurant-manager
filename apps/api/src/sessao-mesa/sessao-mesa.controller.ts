import { Limite } from '../comum/limite.guard';
import { Controller, HttpCode, Param, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { opcoesCookie } from '../comum/cookies';
import type { Env } from '../config/env';
import { COOKIE_DISPOSITIVO, DURACAO_DISPOSITIVO_MS } from './participante';
import { SessaoMesaService } from './sessao-mesa.service';

@Limite('publico')
@Controller('publico/mesas/:token')
export class SessaoMesaController {
  private readonly seguro: boolean;

  constructor(
    private readonly sessoes: SessaoMesaService,
    config: ConfigService<Env, true>,
  ) {
    this.seguro = config.get('COOKIE_SEGURO', { infer: true });
  }

  @Post('entrar')
  @HttpCode(200)
  async entrar(
    @Param('token') token: string,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ dispositivoConfirmado: boolean }> {
    const cookies = req.cookies as Record<string, string> | undefined;
    const resultado = await this.sessoes.entrar(
      token,
      cookies?.[COOKIE_DISPOSITIVO],
    );
    if (resultado.novo) {
      res.cookie(COOKIE_DISPOSITIVO, resultado.dispositivoId, {
        ...opcoesCookie(this.seguro),
        maxAge: DURACAO_DISPOSITIVO_MS,
      });
    }
    return { dispositivoConfirmado: resultado.confirmado };
  }
}
