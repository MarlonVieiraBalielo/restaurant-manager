import { createHash, randomBytes } from 'node:crypto';

/** Chave da câmera: mostrada uma vez ao dono; o banco guarda só o hash. */
export function gerarChave(): string {
  return `cam_${randomBytes(32).toString('base64url')}`;
}

export function hashChave(chave: string): string {
  return createHash('sha256').update(chave).digest('hex');
}
