import {
  Controller,
  Delete,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { EquipeGuard } from '../equipe/equipe.guard';
import type { UsuarioToken } from '../equipe/equipe.types';
import { UsuarioAtual } from '../equipe/usuario-atual.decorator';
import { MidiaConfigService } from './midia-config.service';
import { TAMANHO_MAX_FOTO, TAMANHO_MAX_VIDEO } from './midia';

const idPrato = new ParseUUIDPipe({
  exceptionFactory: () =>
    new NotFoundException({ mensagem: 'Prato não encontrado' }),
});

/**
 * Foto (memória, até 10 MB) e vídeo (disco em ARQUIVOS_DIR/tmp, até 100 MB;
 * o destino vem do MulterModule do módulo). O guard roda antes do upload.
 */
@Controller('equipe/config/cardapio/pratos/:id')
@UseGuards(EquipeGuard)
export class MidiaConfigController {
  constructor(private readonly midia: MidiaConfigService) {}

  @Post('foto')
  @UseInterceptors(
    FileInterceptor('arquivo', {
      storage: memoryStorage(),
      limits: { fileSize: TAMANHO_MAX_FOTO, files: 1 },
    }),
  )
  enviarFoto(
    @Param('id', idPrato) id: string,
    @UploadedFile() arquivo: Express.Multer.File | undefined,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.midia.enviarFoto(id, arquivo?.buffer, usuario);
  }

  @Delete('foto')
  removerFoto(
    @Param('id', idPrato) id: string,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.midia.removerFoto(id, usuario);
  }

  @Post('video')
  @HttpCode(202)
  @UseInterceptors(
    FileInterceptor('arquivo', {
      limits: { fileSize: TAMANHO_MAX_VIDEO, files: 1 },
    }),
  )
  enviarVideo(
    @Param('id', idPrato) id: string,
    @UploadedFile() arquivo: Express.Multer.File | undefined,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.midia.enviarVideo(id, arquivo, usuario);
  }

  @Delete('video')
  removerVideo(
    @Param('id', idPrato) id: string,
    @UsuarioAtual() usuario: UsuarioToken,
  ) {
    return this.midia.removerVideo(id, usuario);
  }
}
