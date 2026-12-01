import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { lerCorpo } from '../comum/ler-corpo';
import { EquipeGuard } from '../equipe/equipe.guard';
import type { UsuarioToken } from '../equipe/equipe.types';
import { UsuarioAtual } from '../equipe/usuario-atual.decorator';
import { MesasConfigService } from './mesas-config.service';

const intervaloSchema = z.object({
  de: z.number().int(),
  ate: z.number().int(),
});

/** Número fora do formato: 404, como uma mesa que não existe. */
const numeroValido = new ParseIntPipe({
  exceptionFactory: () =>
    new NotFoundException({ mensagem: 'Mesa não encontrada' }),
});

@Controller('equipe/config/mesas')
@UseGuards(EquipeGuard)
export class MesasConfigController {
  constructor(private readonly mesas: MesasConfigService) {}

  @Get()
  listar(@UsuarioAtual() usuario: UsuarioToken) {
    return this.mesas.listar(usuario);
  }

  @Post()
  criar(@Body() corpo: unknown, @UsuarioAtual() usuario: UsuarioToken) {
    const { de, ate } = lerCorpo(intervaloSchema, corpo);
    return this.mesas.criar(de, ate, usuario);
  }

  @Delete(':numero')
  remover(
    @Param('numero', numeroValido) numero: number,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.mesas.remover(numero, usuario);
  }

  @Post(':numero/reativar')
  @HttpCode(200)
  reativar(
    @Param('numero', numeroValido) numero: number,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.mesas.reativar(numero, usuario);
  }

  @Post(':numero/trocar-link')
  @HttpCode(200)
  trocarLink(
    @Param('numero', numeroValido) numero: number,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.mesas.trocarLink(numero, usuario);
  }
}
