import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { ConfigService } from '@nestjs/config';
import { opcoesCookie } from '../comum/cookies';
import type { Env } from '../config/env';
import { lerCorpo } from '../comum/ler-corpo';
import { Limite } from '../comum/limite.guard';
import { AuthService } from './auth.service';
import { EquipeGuard } from './equipe.guard';
import { COOKIE_EQUIPE, DURACAO_SESSAO_MS } from './equipe.types';
import type { UsuarioEquipe, UsuarioToken } from './equipe.types';
import { UsuarioAtual } from './usuario-atual.decorator';

const loginSchema = z.object({
  email: z.string().max(200),
  senha: z.string().max(200),
});
const turnoSchema = z.object({ emTurno: z.boolean() });
const minhaSenhaSchema = z.object({
  atual: z.string().max(200),
  nova: z.string().min(8).max(200),
});

@Controller('equipe')
export class AuthController {
  private readonly opcoesCookie: ReturnType<typeof opcoesCookie>;

  constructor(
    private readonly auth: AuthService,
    config: ConfigService<Env, true>,
  ) {
    this.opcoesCookie = opcoesCookie(
      config.get('COOKIE_SEGURO', { infer: true }),
    );
  }

  @Post('login')
  @Limite('login')
  @HttpCode(200)
  async login(
    @Body() corpo: unknown,
    @Res({ passthrough: true }) res: Response,
  ): Promise<UsuarioEquipe> {
    const { email, senha } = lerCorpo(loginSchema, corpo, 401, {
      mensagem: 'E-mail ou senha inválidos',
    });
    const resultado = await this.auth.entrar(email, senha);
    if (!resultado) {
      throw new UnauthorizedException({
        mensagem: 'E-mail ou senha inválidos',
      });
    }
    res.cookie(COOKIE_EQUIPE, resultado.token, {
      ...this.opcoesCookie,
      maxAge: DURACAO_SESSAO_MS,
    });
    return resultado.usuario;
  }

  @Post('minha-senha')
  @HttpCode(204)
  @Limite('login')
  @UseGuards(EquipeGuard)
  async minhaSenha(
    @UsuarioAtual() usuario: UsuarioToken,
    @Body() corpo: unknown,
  ): Promise<void> {
    const { atual, nova } = lerCorpo(minhaSenhaSchema, corpo, 422, {
      mensagem: 'A senha nova precisa de pelo menos 8 caracteres',
    });
    if (!(await this.auth.trocarSenha(usuario.id, atual, nova))) {
      throw new BadRequestException({ mensagem: 'Senha atual incorreta' });
    }
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(COOKIE_EQUIPE, this.opcoesCookie);
  }

  @Get('eu')
  @UseGuards(EquipeGuard)
  async eu(@UsuarioAtual() usuario: UsuarioToken): Promise<UsuarioEquipe> {
    const atual = await this.auth.buscar(usuario.id);
    // Usuário apagado (ex.: seed refeito) com cookie antigo.
    if (!atual) {
      throw new UnauthorizedException({ mensagem: 'Faça login novamente' });
    }
    return atual;
  }

  @Patch('turno')
  @UseGuards(EquipeGuard)
  turno(
    @UsuarioAtual() usuario: UsuarioToken,
    @Body() corpo: unknown,
  ): Promise<UsuarioEquipe> {
    const { emTurno } = lerCorpo(turnoSchema, corpo);
    return this.auth.mudarTurno(usuario.id, emTurno);
  }
}
