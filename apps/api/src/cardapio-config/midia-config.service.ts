import {
  Injectable,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { rm } from 'node:fs/promises';
import type { Env } from '../config/env';
import { exigirDono } from '../equipe/papel';
import type { UsuarioToken } from '../equipe/equipe.types';
import { PrismaService } from '../prisma/prisma.service';
import type { PratoConfig } from './cardapio-config.types';
import {
  CardapioConfigService,
  paraPratoConfig,
  PRATO_COMPLETO,
} from './cardapio-config.service';
import { apagarArquivos, salvarFoto } from './midia';
import { VideoService } from './video.service';

@Injectable()
export class MidiaConfigService {
  private readonly pasta: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cardapio: CardapioConfigService,
    private readonly video: VideoService,
    config: ConfigService<Env, true>,
  ) {
    this.pasta = config.get('ARQUIVOS_DIR', { infer: true });
  }

  async enviarFoto(
    pratoId: string,
    arquivo: Buffer | undefined,
    usuario: UsuarioToken,
  ): Promise<PratoConfig> {
    exigirDono(usuario);
    const antes = await this.cardapio.acharPrato(pratoId, usuario);
    const url = arquivo ? await salvarFoto(this.pasta, pratoId, arquivo) : null;
    if (!url) {
      throw new UnprocessableEntityException({
        mensagem: 'Envie uma imagem PNG, JPG ou WebP de até 10 MB',
      });
    }
    const depois = await this.gravar(pratoId, { posterUrl: url }, usuario);
    if (antes.posterUrl !== url) {
      await apagarArquivos(this.pasta, [antes.posterUrl]);
    }
    return depois;
  }

  async removerFoto(pratoId: string, usuario: UsuarioToken) {
    exigirDono(usuario);
    const antes = await this.cardapio.acharPrato(pratoId, usuario);
    // Com vídeo, o quadro do vídeo volta a ser o poster.
    const posterVideo = this.video.posterDe(antes.videoUrl);
    const depois = await this.gravar(
      pratoId,
      { posterUrl: posterVideo },
      usuario,
    );
    if (antes.posterUrl !== posterVideo) {
      await apagarArquivos(this.pasta, [antes.posterUrl]);
    }
    return depois;
  }

  /** O arquivo já está em ARQUIVOS_DIR/tmp (multer). 202: entra na fila. */
  async enviarVideo(
    pratoId: string,
    arquivo: { path: string; size: number } | undefined,
    usuario: UsuarioToken,
  ): Promise<PratoConfig> {
    try {
      exigirDono(usuario);
      await this.cardapio.acharPrato(pratoId, usuario);
      if (!(await this.video.disponivel())) {
        throw new ServiceUnavailableException({
          mensagem: 'Conversão de vídeo indisponível neste servidor',
        });
      }
      if (!arquivo || arquivo.size === 0) {
        throw new UnprocessableEntityException({
          mensagem: 'Envie um vídeo MP4, MOV ou WebM de até 100 MB',
        });
      }
    } catch (erro) {
      if (arquivo) await rm(arquivo.path, { force: true });
      throw erro;
    }
    const depois = await this.gravar(
      pratoId,
      { midiaStatus: 'PROCESSANDO' },
      usuario,
    );
    this.video.enfileirar(pratoId, arquivo.path);
    return depois;
  }

  async removerVideo(pratoId: string, usuario: UsuarioToken) {
    exigirDono(usuario);
    const antes = await this.cardapio.acharPrato(pratoId, usuario);
    const posterVideo = this.video.posterDe(antes.videoUrl);
    const posterEraDoVideo = antes.posterUrl === posterVideo;
    const depois = await this.gravar(
      pratoId,
      {
        videoUrl: null,
        midiaStatus: 'PRONTO',
        ...(posterEraDoVideo ? { posterUrl: null } : {}),
      },
      usuario,
    );
    await apagarArquivos(this.pasta, [antes.videoUrl, posterVideo]);
    return depois;
  }

  private async gravar(
    pratoId: string,
    dados: {
      posterUrl?: string | null;
      videoUrl?: string | null;
      midiaStatus?: 'PRONTO' | 'PROCESSANDO';
    },
    usuario: UsuarioToken,
  ): Promise<PratoConfig> {
    const prato = await this.prisma.prato.update({
      where: { id: pratoId },
      data: dados,
      include: PRATO_COMPLETO,
    });
    this.cardapio.avisar(usuario.restauranteId);
    return paraPratoConfig(prato);
  }
}
