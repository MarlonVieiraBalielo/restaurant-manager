import { createHash } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

export const TAMANHO_MAX_FOTO = 10 * 1024 * 1024;
export const TAMANHO_MAX_VIDEO = 100 * 1024 * 1024;
const FORMATOS_FOTO = new Set(['png', 'jpeg', 'webp']);
const URL_PRATO = /^\/arquivos\/pratos\/([\w-]+\.(?:webp|mp4))$/;

/** Nome curto e estável a partir do conteúdo (muda a cada arquivo novo). */
export const hashDe = (dados: Buffer) =>
  createHash('sha256').update(dados).digest('hex').slice(0, 12);

/**
 * Foto do prato: conferida pelo conteúdo, lado maior 1080 px (sem ampliar),
 * WebP com hash no nome. Devolve a URL pública; null = não é imagem aceita.
 */
export async function salvarFoto(
  pasta: string,
  pratoId: string,
  entrada: Buffer,
): Promise<string | null> {
  let formato: string | undefined;
  try {
    formato = (await sharp(entrada).metadata()).format;
  } catch {
    return null;
  }
  if (!formato || !FORMATOS_FOTO.has(formato)) return null;
  const webp = await sharp(entrada)
    .rotate()
    .resize(1080, 1080, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  return gravar(pasta, `${pratoId}-${hashDe(webp)}.webp`, webp);
}

export async function gravar(
  pasta: string,
  nome: string,
  dados: Buffer,
): Promise<string> {
  await mkdir(join(pasta, 'pratos'), { recursive: true });
  await writeFile(join(pasta, 'pratos', nome), dados);
  return `/arquivos/pratos/${nome}`;
}

/** Apaga arquivos de prato que ficaram sem uso (ignora os que não são nossos). */
export async function apagarArquivos(
  pasta: string,
  urls: (string | null | undefined)[],
): Promise<void> {
  for (const url of urls) {
    const nome = url?.match(URL_PRATO)?.[1];
    if (nome) await rm(join(pasta, 'pratos', nome), { force: true });
  }
}
