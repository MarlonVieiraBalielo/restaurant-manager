import type { PapelUsuario } from '@prisma/client';

const MAX_POR_VEZ = 100;

/**
 * Números de mesa a criar de `de` a `ate`, sem os que já existem.
 * Lança Error('INTERVALO') se o pedido for inválido.
 */
export function intervaloMesas(
  de: number,
  ate: number,
  existentes: number[],
): number[] {
  if (de < 1 || ate > 999 || de > ate || ate - de + 1 > MAX_POR_VEZ) {
    throw new Error('INTERVALO');
  }
  const ja = new Set(existentes);
  const novos: number[] = [];
  for (let n = de; n <= ate; n++) if (!ja.has(n)) novos.push(n);
  return novos;
}

type Pessoa = { id: string; papel: PapelUsuario; ativo: boolean };

/** Depois da mudança em `id`, o restaurante ainda tem ao menos um DONO ativo? */
export function sobraDono(
  equipe: Pessoa[],
  id: string,
  mudanca: { papel?: PapelUsuario; ativo?: boolean },
): boolean {
  return equipe
    .map((p) => (p.id === id ? { ...p, ...mudanca } : p))
    .some((p) => p.papel === 'DONO' && p.ativo);
}
