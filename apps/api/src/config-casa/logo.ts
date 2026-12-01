import { createHash } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

export const TAMANHO_MAX_LOGO = 5 * 1024 * 1024;
const FORMATOS = new Set(['png', 'jpeg', 'webp']);
const URL_LOGO = /^\/arquivos\/logos\/([\w-]+\.webp)$/;

/**
 * Confere pelo conteúdo (não pela extensão), recorta quadrado de 512 px e grava
 * WebP com hash no nome. Devolve a URL pública; null = não é imagem aceita.
 */
export async function salvarLogo(
  pasta: string,
  restauranteId: string,
  entrada: Buffer,
): Promise<string | null> {
  let formato: string | undefined;
  try {
    formato = (await sharp(entrada).metadata()).format;
  } catch {
    return null;
  }
  if (!formato || !FORMATOS.has(formato)) return null;
  const webp = await sharp(entrada)
    .rotate()
    .resize(512, 512, { fit: 'cover' })
    .webp({ quality: 85 })
    .toBuffer();
  const hash = createHash('sha256').update(webp).digest('hex').slice(0, 12);
  const nome = `${restauranteId}-${hash}.webp`;
  await mkdir(join(pasta, 'logos'), { recursive: true });
  await writeFile(join(pasta, 'logos', nome), webp);
  return `/arquivos/logos/${nome}`;
}

/** Apaga o arquivo de um logo antigo (ignora se já não existe). */
export async function apagarLogo(
  pasta: string,
  url: string | null,
): Promise<void> {
  const nome = url?.match(URL_LOGO)?.[1];
  if (nome) await rm(join(pasta, 'logos', nome), { force: true });
}
