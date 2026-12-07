import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { lerCorpo } from '../comum/ler-corpo';
import { Limite } from '../comum/limite.guard';
import { EquipeGuard } from '../equipe/equipe.guard';
import type { UsuarioToken } from '../equipe/equipe.types';
import { UsuarioAtual } from '../equipe/usuario-atual.decorator';
import { CameraGuard, type RequisicaoCamera } from './camera.guard';
import { IntegracaoCameraService } from './integracao-camera.service';

const sincroniaSchema = z.object({
  eventos: z
    .array(
      z.object({
        mesa: z.number().int().min(1).max(999),
        tipo: z.enum(['alerta', 'atendida', 'livre']),
        esperaSeg: z.number().min(0).max(86400).optional(),
      }),
    )
    .max(200),
  /** Foto atual: pessoas em cada mesa e há quanto tempo (mais antiga). */
  ocupacao: z
    .array(
      z.object({
        mesa: z.number().int().min(1).max(999),
        pessoas: z.number().int().min(0).max(100),
        tempoSeg: z.number().min(0).max(86400),
      }),
    )
    .max(200)
    .optional(),
});

/** Chamado pelo PC da câmera (ai-cam-map) a cada poucos segundos. */
@Controller('integracao/camera')
@Limite('publico')
@UseGuards(CameraGuard)
export class IntegracaoCameraController {
  constructor(private readonly integracao: IntegracaoCameraService) {}

  @Post('sincronizar')
  @HttpCode(200)
  sincronizar(@Req() req: RequisicaoCamera, @Body() corpo: unknown) {
    const { eventos, ocupacao } = lerCorpo(sincroniaSchema, corpo);
    return this.integracao.sincronizar(req.restauranteId, eventos, ocupacao);
  }
}

/** Configurações → Câmera (só o dono). */
@Controller('equipe/config/camera')
@UseGuards(EquipeGuard)
export class CameraConfigController {
  constructor(private readonly integracao: IntegracaoCameraService) {}

  @Get()
  estado(@UsuarioAtual() usuario: UsuarioToken) {
    return this.integracao.estado(usuario);
  }

  @Post('chave')
  gerarChave(@UsuarioAtual() usuario: UsuarioToken) {
    return this.integracao.gerarChave(usuario);
  }
}
