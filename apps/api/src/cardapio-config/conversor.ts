import { Injectable } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { readFile, rm } from 'node:fs/promises';
import { promisify } from 'node:util';
import sharp from 'sharp';

const executar = promisify(execFile);

/** Converte o vídeo enviado para o formato do story e tira o poster. */
export interface Conversor {
  disponivel(): Promise<boolean>;
  converter(
    entrada: string,
    saidaVideo: string,
    saidaPoster: string,
  ): Promise<void>;
}

export const CONVERSOR = Symbol('CONVERSOR');

const LIMITE_MS = 3 * 60 * 1000;

// Mesmos parâmetros de apps/cliente/scripts/preparar-videos.mjs: vertical
// 720x1280, 30 fps, H.264 leve (~1 MB por 10 s), início rápido. Sem áudio: o
// story abre mudo e o arquivo fica menor.
const ARGS_VIDEO = [
  '-t',
  '10',
  '-vf',
  'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,fps=30',
  '-c:v',
  'libx264',
  '-profile:v',
  'main',
  '-crf',
  '30',
  '-preset',
  'medium',
  '-maxrate',
  '1200k',
  '-bufsize',
  '2400k',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
  '-an',
];

@Injectable()
export class FfmpegConversor implements Conversor {
  private existe: Promise<boolean> | null = null;

  disponivel(): Promise<boolean> {
    this.existe ??= executar('ffmpeg', ['-version'], { timeout: 10_000 }).then(
      () => true,
      () => false,
    );
    return this.existe;
  }

  async converter(
    entrada: string,
    saidaVideo: string,
    saidaPoster: string,
  ): Promise<void> {
    const opcoes = { timeout: LIMITE_MS, maxBuffer: 1024 * 1024 };
    await executar(
      'ffmpeg',
      ['-y', '-v', 'error', '-i', entrada, ...ARGS_VIDEO, saidaVideo],
      opcoes,
    );
    // Poster: um quadro de 1 s (ou o primeiro, se o vídeo for mais curto).
    const quadro = `${saidaPoster}.jpg`;
    try {
      await executar(
        'ffmpeg',
        [
          '-y',
          '-v',
          'error',
          '-i',
          saidaVideo,
          '-ss',
          '1',
          '-frames:v',
          '1',
          '-update',
          '1',
          quadro,
        ],
        opcoes,
      ).catch(() =>
        executar(
          'ffmpeg',
          ['-y', '-v', 'error', '-i', saidaVideo, '-frames:v', '1', quadro],
          opcoes,
        ),
      );
      await sharp(await readFile(quadro))
        .resize(720)
        .webp({ quality: 80 })
        .toFile(saidaPoster);
    } finally {
      await rm(quadro, { force: true });
    }
  }
}
