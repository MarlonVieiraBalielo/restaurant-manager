import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { z } from 'zod';
import { lerCorpo } from '../comum/ler-corpo';
import { EquipeGuard } from '../equipe/equipe.guard';
import type { UsuarioToken } from '../equipe/equipe.types';
import { UsuarioAtual } from '../equipe/usuario-atual.decorator';
import { TAMANHO_MAX_LOGO } from './logo';
import { RestauranteConfigService } from './restaurante-config.service';

/** Texto vazio vira null (apaga o campo). */
const vazioEhNulo = (v: unknown) =>
  typeof v === 'string' && v.trim() === '' ? null : v;

const textoOuNulo = (max: number) =>
  z.preprocess(vazioEhNulo, z.string().trim().max(max).nullable());

const restauranteSchema = z
  .object({
    nome: z.string().trim().min(1).max(80),
    wifiSsid: textoOuNulo(64),
    wifiSenha: textoOuNulo(64),
    googleAvaliacaoUrl: z.preprocess(
      vazioEhNulo,
      z.string().trim().max(300).url().startsWith('https://').nullable(),
    ),
    servicoHabilitado: z.boolean(),
    servicoPadrao: z.boolean(),
    couvertHabilitado: z.boolean(),
    couvertPadrao: z.boolean(),
    couvertCentavos: z.number().int().min(0).max(100000),
  })
  .partial();

@Controller('equipe/config/restaurante')
@UseGuards(EquipeGuard)
export class RestauranteConfigController {
  constructor(private readonly restaurante: RestauranteConfigService) {}

  @Get()
  ler(@UsuarioAtual() usuario: UsuarioToken) {
    return this.restaurante.ler(usuario);
  }

  @Patch()
  salvar(@Body() corpo: unknown, @UsuarioAtual() usuario: UsuarioToken) {
    return this.restaurante.salvar(lerCorpo(restauranteSchema, corpo), usuario);
  }
}

/**
 * Logo: multipart, campo `arquivo`. Acima de 5 MB o multer responde 413; o
 * conteúdo (não a extensão) é conferido no service.
 */
@Controller('equipe/config/logo')
@UseGuards(EquipeGuard)
export class LogoConfigController {
  constructor(private readonly restaurante: RestauranteConfigService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('arquivo', {
      limits: { fileSize: TAMANHO_MAX_LOGO, files: 1 },
    }),
  )
  enviar(
    @UploadedFile() arquivo: Express.Multer.File | undefined,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.restaurante.trocarLogo(arquivo?.buffer, usuario);
  }

  @Delete()
  remover(@UsuarioAtual() usuario: UsuarioToken) {
    return this.restaurante.removerLogo(usuario);
  }
}
