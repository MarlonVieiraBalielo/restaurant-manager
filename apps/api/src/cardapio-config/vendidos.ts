import type { Prisma } from '@prisma/client';

type Db = Prisma.TransactionClient;

/** Prato com algum pedido (ItemRodada) não é apagado: é arquivado. */
export async function pratoVendido(db: Db, pratoId: string): Promise<boolean> {
  return (await db.itemRodada.count({ where: { pratoId } })) > 0;
}

/** Ids das opções que já apareceram em pedidos do prato (o estoque usa). */
export async function opcoesVendidas(
  db: Db,
  pratoId: string,
): Promise<Set<string>> {
  const itens = await db.itemRodada.findMany({
    where: { pratoId },
    select: { selecao: true },
  });
  const ids = new Set<string>();
  for (const { selecao } of itens) {
    const porGrupo = (selecao ?? {}) as Record<string, string[]>;
    for (const lista of Object.values(porGrupo)) {
      for (const id of lista) ids.add(id);
    }
  }
  return ids;
}
