import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, readdir, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { TempoRealService } from '../tempo-real/tempo-real.service';
import { CONVERSOR, type Conversor } from './conversor';
import { apagarArquivos, hashDe } from './midia';

type Tarefa = { pratoId: string; temporario: string };

/**
 * Fila de conversão de vídeo em memória, um por vez (o servidor é pequeno).
 * O temporário fica em ARQUIVOS_DIR/tmp/<pratoId>-*: se a API reiniciar, o
 * que estava PROCESSANDO volta para a fila ao subir.
 */
@Injectable()
export class VideoService implements OnModuleInit {
  private readonly logger = new Logger(VideoService.name);
  private readonly pasta: string;
  private readonly fila: Tarefa[] = [];
  private rodando = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tempoReal: TempoRealService,
    @Inject(CONVERSOR) private readonly conversor: Conversor,
    config: ConfigService<Env, true>,
  ) {
    this.pasta = config.get('ARQUIVOS_DIR', { infer: true });
  }

  get pastaTemporaria(): string {
    return join(this.pasta, 'tmp');
  }

  disponivel(): Promise<boolean> {
    return this.conversor.disponivel();
  }

  async onModuleInit(): Promise<void> {
    await mkdir(this.pastaTemporaria, { recursive: true });
    await mkdir(join(this.pasta, 'pratos'), { recursive: true });
    const pendentes = await this.prisma.prato.findMany({
      where: { midiaStatus: 'PROCESSANDO' },
      select: { id: true },
    });
    if (pendentes.length === 0) return;
    const arquivos = await readdir(this.pastaTemporaria);
    for (const { id } of pendentes) {
      const achado = arquivos.find((a) => a.startsWith(`${id}-`));
      if (achado) {
        this.enfileirar(id, join(this.pastaTemporaria, achado));
      } else {
        await this.prisma.prato.update({
          where: { id },
          data: { midiaStatus: 'ERRO' },
        });
      }
    }
  }

  /** Marca o prato como PROCESSANDO (feito pelo chamador) e põe na fila. */
  enfileirar(pratoId: string, temporario: string): void {
    // Envio novo do mesmo prato substitui o que ainda esperava na fila.
    const anterior = this.fila.findIndex((t) => t.pratoId === pratoId);
    if (anterior >= 0) {
      const [velha] = this.fila.splice(anterior, 1);
      void rm(velha.temporario, { force: true });
    }
    this.fila.push({ pratoId, temporario });
    void this.processar();
  }

  private async processar(): Promise<void> {
    if (this.rodando) return;
    this.rodando = true;
    try {
      for (let tarefa = this.fila.shift(); tarefa; tarefa = this.fila.shift()) {
        await this.converter(tarefa);
      }
    } finally {
      this.rodando = false;
    }
  }

  private async converter({ pratoId, temporario }: Tarefa): Promise<void> {
    const base = join(this.pasta, 'pratos', `${pratoId}-tmp`);
    const video = `${base}.mp4`;
    const poster = `${base}.webp`;
    try {
      await this.conversor.converter(temporario, video, poster);
      const hash = hashDe(await readFile(video));
      const nomeVideo = `${pratoId}-${hash}.mp4`;
      const nomePoster = `${pratoId}-${hash}.webp`;
      await rename(video, join(this.pasta, 'pratos', nomeVideo));
      await rename(poster, join(this.pasta, 'pratos', nomePoster));
      const antes = await this.prisma.prato.findUnique({
        where: { id: pratoId },
      });
      if (!antes) {
        await apagarArquivos(this.pasta, [
          `/arquivos/pratos/${nomeVideo}`,
          `/arquivos/pratos/${nomePoster}`,
        ]);
        return;
      }
      // A foto enviada pelo dono vale mais que o quadro do vídeo.
      const usarPoster =
        !antes.posterUrl || antes.posterUrl === this.posterDe(antes.videoUrl);
      const depois = await this.prisma.prato.update({
        where: { id: pratoId },
        data: {
          videoUrl: `/arquivos/pratos/${nomeVideo}`,
          ...(usarPoster
            ? { posterUrl: `/arquivos/pratos/${nomePoster}` }
            : {}),
          midiaStatus: 'PRONTO',
        },
      });
      await apagarArquivos(this.pasta, [
        antes.videoUrl,
        usarPoster ? antes.posterUrl : `/arquivos/pratos/${nomePoster}`,
      ]);
      this.tempoReal.paraEquipe(depois.restauranteId, 'cardapio-mudou', {});
    } catch (erro) {
      this.logger.warn(`Vídeo do prato ${pratoId} falhou: ${String(erro)}`);
      await rm(video, { force: true });
      await rm(poster, { force: true });
      const prato = await this.prisma.prato
        .update({ where: { id: pratoId }, data: { midiaStatus: 'ERRO' } })
        .catch(() => null);
      if (prato) {
        this.tempoReal.paraEquipe(prato.restauranteId, 'cardapio-mudou', {});
      }
    } finally {
      await rm(temporario, { force: true });
    }
  }

  /** Poster que acompanha um vídeo (mesmo nome, extensão .webp). */
  posterDe(videoUrl: string | null): string | null {
    return videoUrl ? videoUrl.replace(/\.mp4$/, '.webp') : null;
  }
}
