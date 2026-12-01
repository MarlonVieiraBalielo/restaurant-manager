import type { AppTeste } from './app-teste';

/** Registra uma venda do prato (ItemRodada), com a seleção de opções dada. */
export async function venderPrato(
  t: AppTeste,
  pratoId: string,
  selecao: Record<string, string[]> = {},
): Promise<void> {
  const mesa = await t.prisma.mesa.findFirstOrThrow({
    where: { restauranteId: t.restauranteId, numero: 9 },
  });
  const sessao = await t.prisma.sessaoMesa.create({
    data: { restauranteId: t.restauranteId, mesaId: mesa.id },
  });
  const rodada = await t.prisma.rodada.create({
    data: {
      restauranteId: t.restauranteId,
      sessaoId: sessao.id,
      dispositivoId: 'teste',
      status: 'CONFIRMADA',
      totalCentavos: 0,
    },
  });
  await t.prisma.itemRodada.create({
    data: {
      restauranteId: t.restauranteId,
      rodadaId: rodada.id,
      pratoId,
      nome: 'vendido',
      resumoOpcoes: '',
      selecao,
      observacao: '',
      quantidade: 1,
      precoUnitarioCentavos: 0,
    },
  });
  await t.prisma.sessaoMesa.update({
    where: { id: sessao.id },
    data: { status: 'FECHADA', fechadaEm: new Date() },
  });
}
