import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MulterModule } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { diskStorage } from 'multer';
import type { Env } from '../config/env';
import { EquipeModule } from '../equipe/equipe.module';
import { CardapioConfigController } from './cardapio-config.controller';
import { CardapioConfigService } from './cardapio-config.service';
import { CONVERSOR, FfmpegConversor } from './conversor';
import { MidiaConfigController } from './midia-config.controller';
import { MidiaConfigService } from './midia-config.service';
import { OpcoesConfigService } from './opcoes-config.service';
import { VideoService } from './video.service';

/** Cadastro do cardápio pelo dono: categorias, pratos, opções e mídia. */
@Module({
  imports: [
    EquipeModule,
    // Envio de vídeo vai direto para o disco (ARQUIVOS_DIR/tmp/<pratoId>-*),
    // onde a fila o encontra mesmo depois de a API reiniciar.
    MulterModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const destino = join(
          config.get('ARQUIVOS_DIR', { infer: true }),
          'tmp',
        );
        mkdirSync(destino, { recursive: true });
        return {
          storage: diskStorage({
            destination: destino,
            filename: (req, _arquivo, pronto) => {
              const id = String(req.params.id ?? 'sem-prato');
              pronto(null, `${id}-${randomUUID()}`);
            },
          }),
        };
      },
    }),
  ],
  controllers: [CardapioConfigController, MidiaConfigController],
  providers: [
    CardapioConfigService,
    OpcoesConfigService,
    MidiaConfigService,
    VideoService,
    { provide: CONVERSOR, useClass: FfmpegConversor },
  ],
})
export class CardapioConfigModule {}
