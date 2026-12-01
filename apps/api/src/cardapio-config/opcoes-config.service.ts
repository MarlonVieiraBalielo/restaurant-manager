import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { exigirDono } from '../equipe/papel';
import type { UsuarioToken } from '../equipe/equipe.types';
import { PrismaService } from '../prisma/prisma.service';
import type { PratoConfig } from './cardapio-config.types';
import {
  CardapioConfigService,
  paraPratoConfig,
  PRATO_COMPLETO,
} from './cardapio-config.service';
import { validarGrupos, type GrupoEnviado } from './regras';
import { opcoesVendidas } from './vendidos';

const OPCAO_INVALIDA = () =>
  new UnprocessableEntityException({ mensagem: 'Opção inválida' });

@Injectable()
export class OpcoesConfigService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cardapio: CardapioConfigService,
  ) {}

  /**
   * Grava a lista inteira de grupos do prato numa transação: atualiza os que
   * vêm com id, cria os novos e tira os que sumiram (arquiva o que já foi
   * vendido, apaga o resto). A ordem é a da lista.
   */
  async salvar(
    pratoId: string,
    grupos: GrupoEnviado[],
    usuario: UsuarioToken,
  ): Promise<PratoConfig> {
    exigirDono(usuario);
    const prato = await this.cardapio.acharPrato(pratoId, usuario);
    const erros = validarGrupos(grupos);
    if (erros.length > 0) {
      throw new UnprocessableEntityException({ mensagem: erros[0] });
    }
    const r = usuario.restauranteId;

    const salvo = await this.prisma.$transaction(async (tx) => {
      const atuais = await tx.grupoOpcao.findMany({
        where: { pratoId, arquivado: false },
        include: { opcoes: { where: { arquivada: false } } },
      });
      const gruposPorId = new Map(atuais.map((g) => [g.id, g]));
      const opcoesPorId = new Map(
        atuais.flatMap((g) => g.opcoes.map((o) => [o.id, o] as const)),
      );
      // Id que não é deste prato (ou de outro grupo dele): corpo adulterado.
      for (const g of grupos) {
        if (g.id && !gruposPorId.has(g.id)) throw OPCAO_INVALIDA();
        for (const o of g.opcoes) {
          if (o.id && opcoesPorId.get(o.id)?.grupoId !== g.id) {
            throw OPCAO_INVALIDA();
          }
        }
      }
      const vendidas = await opcoesVendidas(tx, pratoId);
      const ficam = new Set<string>();

      for (const [ordem, g] of grupos.entries()) {
        const dados = {
          nome: g.nome.trim(),
          tipo: g.tipo,
          obrigatorio: g.obrigatorio,
          min: g.min,
          max: g.max,
          ordem,
        };
        const grupoId = g.id
          ? (await tx.grupoOpcao.update({ where: { id: g.id }, data: dados }))
              .id
          : (
              await tx.grupoOpcao.create({
                data: { ...dados, restauranteId: r, pratoId },
              })
            ).id;
        ficam.add(grupoId);
        for (const [ordemOpcao, o] of g.opcoes.entries()) {
          const dadosOpcao = {
            nome: o.nome.trim(),
            precoCentavos: o.precoCentavos,
            precoPromocionalCentavos: o.precoPromocionalCentavos,
            ordem: ordemOpcao,
          };
          const opcaoId = o.id
            ? (await tx.opcao.update({ where: { id: o.id }, data: dadosOpcao }))
                .id
            : (
                await tx.opcao.create({
                  data: { ...dadosOpcao, restauranteId: r, grupoId },
                })
              ).id;
          ficam.add(opcaoId);
        }
      }

      // O que sumiu da lista: vendido arquiva, nunca vendido apaga.
      for (const grupo of atuais) {
        const saem = grupo.opcoes.filter((o) => !ficam.has(o.id));
        const grupoSai = !ficam.has(grupo.id);
        const vendidasSaindo = saem.filter((o) => vendidas.has(o.id));
        const apagar = saem.filter((o) => !vendidas.has(o.id));
        if (vendidasSaindo.length > 0) {
          await tx.opcao.updateMany({
            where: { id: { in: vendidasSaindo.map((o) => o.id) } },
            data: { arquivada: true },
          });
        }
        if (apagar.length > 0) {
          await tx.opcao.deleteMany({
            where: { id: { in: apagar.map((o) => o.id) } },
          });
        }
        if (grupoSai) {
          const algumaVendida = grupo.opcoes.some((o) => vendidas.has(o.id));
          if (algumaVendida) {
            await tx.grupoOpcao.update({
              where: { id: grupo.id },
              data: { arquivado: true },
            });
          } else {
            await tx.grupoOpcao.delete({ where: { id: grupo.id } });
          }
        }
      }

      return tx.prato.findUniqueOrThrow({
        where: { id: prato.id },
        include: PRATO_COMPLETO,
      });
    });

    this.cardapio.avisar(r);
    return paraPratoConfig(salvo);
  }
}
