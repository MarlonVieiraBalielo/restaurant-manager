import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { lerCorpo } from '../comum/ler-corpo';
import type { Env } from '../config/env';
import { EquipeGuard } from '../equipe/equipe.guard';
import type { UsuarioToken } from '../equipe/equipe.types';
import { UsuarioAtual } from '../equipe/usuario-atual.decorator';
import { CardapioConfigService } from './cardapio-config.service';
import { OpcoesConfigService } from './opcoes-config.service';
import { apagarArquivos } from './midia';

const centavos = z.number().int().min(0).max(1_000_000);
const categoriaSchema = z.object({
  nome: z.string().trim().min(1).max(40),
  estacao: z.string().trim().min(1).max(30),
  tempoPreparoMin: z.number().int().min(1).max(240).nullable().default(null),
});
const pratoSchema = z.object({
  categoriaId: z.string().uuid(),
  nome: z.string().trim().min(1).max(60),
  descricao: z.string().trim().max(300).default(''),
  precoCentavos: centavos,
  precoPromocionalCentavos: centavos.nullable().default(null),
  destaque: z.boolean().default(false),
  esgotado: z.boolean().default(false),
  exigeConfirmacao: z.boolean().default(false),
});
const edicaoPratoSchema = z.object({
  categoriaId: z.string().uuid(),
  nome: z.string().trim().min(1).max(60),
  descricao: z.string().trim().max(300),
  precoCentavos: centavos,
  precoPromocionalCentavos: centavos.nullable(),
  destaque: z.boolean(),
  esgotado: z.boolean(),
  exigeConfirmacao: z.boolean(),
});
const moverSchema = z.object({ direcao: z.enum(['cima', 'baixo']) });
const opcaoSchema = z.object({
  id: z.string().uuid().optional(),
  nome: z.string().max(40),
  precoCentavos: centavos,
  precoPromocionalCentavos: centavos.nullable().default(null),
});
const gruposSchema = z
  .array(
    z.object({
      id: z.string().uuid().optional(),
      nome: z.string().max(40),
      tipo: z.enum(['UNICA', 'MULTIPLA', 'SABORES']),
      obrigatorio: z.boolean(),
      min: z.number().int().min(0).max(50),
      max: z.number().int().min(1).max(50),
      opcoes: z.array(opcaoSchema).max(50),
    }),
  )
  .max(20);

const idPrato = new ParseUUIDPipe({
  exceptionFactory: () =>
    new NotFoundException({ mensagem: 'Prato não encontrado' }),
});
const idCategoria = new ParseUUIDPipe({
  exceptionFactory: () =>
    new NotFoundException({ mensagem: 'Categoria não encontrada' }),
});

@Controller('equipe/config/cardapio')
@UseGuards(EquipeGuard)
export class CardapioConfigController {
  private readonly pasta: string;

  constructor(
    private readonly cardapio: CardapioConfigService,
    private readonly opcoes: OpcoesConfigService,
    config: ConfigService<Env, true>,
  ) {
    this.pasta = config.get('ARQUIVOS_DIR', { infer: true });
  }

  @Get()
  listar(
    @UsuarioAtual() usuario: UsuarioToken,
    @Query('arquivados') arquivados?: string,
  ) {
    return this.cardapio.listar(usuario, arquivados === '1');
  }

  // ---------- Categorias ----------

  @Post('categorias')
  criarCategoria(
    @Body() corpo: unknown,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.cardapio.criarCategoria(
      lerCorpo(categoriaSchema, corpo),
      usuario,
    );
  }

  @Patch('categorias/:id')
  editarCategoria(
    @Param('id', idCategoria) id: string,
    @Body() corpo: unknown,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.cardapio.editarCategoria(
      id,
      lerCorpo(categoriaSchema.partial(), corpo),
      usuario,
    );
  }

  @Post('categorias/:id/mover')
  @HttpCode(200)
  moverCategoria(
    @Param('id', idCategoria) id: string,
    @Body() corpo: unknown,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    const { direcao } = lerCorpo(moverSchema, corpo);
    return this.cardapio.moverCategoria(id, direcao, usuario);
  }

  @Delete('categorias/:id')
  removerCategoria(
    @Param('id', idCategoria) id: string,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.cardapio.removerCategoria(id, usuario);
  }

  // ---------- Pratos ----------

  @Get('pratos/:id')
  prato(
    @Param('id', idPrato) id: string,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.cardapio.prato(id, usuario);
  }

  @Post('pratos')
  criarPrato(@Body() corpo: unknown, @UsuarioAtual() usuario: UsuarioToken) {
    return this.cardapio.criarPrato(lerCorpo(pratoSchema, corpo), usuario);
  }

  @Patch('pratos/:id')
  editarPrato(
    @Param('id', idPrato) id: string,
    @Body() corpo: unknown,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.cardapio.editarPrato(
      id,
      lerCorpo(edicaoPratoSchema.partial(), corpo),
      usuario,
    );
  }

  @Put('pratos/:id/opcoes')
  salvarOpcoes(
    @Param('id', idPrato) id: string,
    @Body() corpo: unknown,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.opcoes.salvar(id, lerCorpo(gruposSchema, corpo), usuario);
  }

  @Post('pratos/:id/mover')
  @HttpCode(200)
  moverPrato(
    @Param('id', idPrato) id: string,
    @Body() corpo: unknown,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    const { direcao } = lerCorpo(moverSchema, corpo);
    return this.cardapio.moverPrato(id, direcao, usuario);
  }

  @Delete('pratos/:id')
  async removerPrato(
    @Param('id', idPrato) id: string,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    const { apagado, midias } = await this.cardapio.removerPrato(id, usuario);
    await apagarArquivos(this.pasta, midias);
    return { apagado };
  }

  @Post('pratos/:id/restaurar')
  @HttpCode(200)
  restaurarPrato(
    @Param('id', idPrato) id: string,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.cardapio.restaurarPrato(id, usuario);
  }
}
