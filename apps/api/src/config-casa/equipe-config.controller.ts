import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { lerCorpo } from '../comum/ler-corpo';
import { EquipeGuard } from '../equipe/equipe.guard';
import type { UsuarioToken } from '../equipe/equipe.types';
import { UsuarioAtual } from '../equipe/usuario-atual.decorator';
import {
  EquipeConfigService,
  PESSOA_NAO_ENCONTRADA,
} from './equipe-config.service';

const papel = z.enum(['DONO', 'GARCOM', 'COZINHA']);
const senha = z.string().min(8).max(200);
const novaSchema = z.object({
  nome: z.string().trim().min(1).max(60),
  email: z.string().trim().email().max(200),
  papel,
  senha,
});
const edicaoSchema = z
  .object({ nome: z.string().trim().min(1).max(60), papel })
  .partial();
const senhaSchema = z.object({ senha });

/** Id fora do formato: 404 (igual a "não é deste restaurante"). */
const idValido = new ParseUUIDPipe({
  exceptionFactory: PESSOA_NAO_ENCONTRADA,
});

@Controller('equipe/config/equipe')
@UseGuards(EquipeGuard)
export class EquipeConfigController {
  constructor(private readonly equipe: EquipeConfigService) {}

  @Get()
  listar(@UsuarioAtual() usuario: UsuarioToken) {
    return this.equipe.listar(usuario);
  }

  @Post()
  criar(@Body() corpo: unknown, @UsuarioAtual() usuario: UsuarioToken) {
    return this.equipe.criar(lerCorpo(novaSchema, corpo), usuario);
  }

  @Patch(':id')
  editar(
    @Param('id', idValido) id: string,
    @Body() corpo: unknown,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.equipe.editar(id, lerCorpo(edicaoSchema, corpo), usuario);
  }

  @Post(':id/senha')
  @HttpCode(204)
  async senha(
    @Param('id', idValido) id: string,
    @Body() corpo: unknown,
    @UsuarioAtual() usuario: UsuarioToken,
  ): Promise<void> {
    const { senha: nova } = lerCorpo(senhaSchema, corpo, 422, {
      mensagem: 'A senha precisa de pelo menos 8 caracteres',
    });
    await this.equipe.definirSenha(id, nova, usuario);
  }

  @Post(':id/desativar')
  @HttpCode(200)
  desativar(
    @Param('id', idValido) id: string,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.equipe.mudarAtivo(id, false, usuario);
  }

  @Post(':id/reativar')
  @HttpCode(200)
  reativar(
    @Param('id', idValido) id: string,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.equipe.mudarAtivo(id, true, usuario);
  }
}
