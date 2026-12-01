import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { exigirDono } from '../equipe/papel';
import type { UsuarioToken } from '../equipe/equipe.types';
import { PrismaService } from '../prisma/prisma.service';
import { TempoRealService } from '../tempo-real/tempo-real.service';
import type {
  CategoriaConfig,
  DadosCategoria,
  DadosPrato,
  PratoConfig,
} from './cardapio-config.types';
import { trocarOrdem } from './regras';
import { pratoVendido } from './vendidos';

export const PRATO_NAO_ENCONTRADO = () =>
  new NotFoundException({ mensagem: 'Prato não encontrado' });
export const CATEGORIA_NAO_ENCONTRADA = () =>
  new NotFoundException({ mensagem: 'Categoria não encontrada' });

const RESUMO = {
  id: true,
  nome: true,
  precoCentavos: true,
  precoPromocionalCentavos: true,
  destaque: true,
  esgotado: true,
  arquivado: true,
  posterUrl: true,
  midiaStatus: true,
} as const;

/** Prato completo para o editor (grupos e opções não arquivados, em ordem). */
export const PRATO_COMPLETO = {
  grupos: {
    where: { arquivado: false },
    orderBy: { ordem: 'asc' },
    include: {
      opcoes: { where: { arquivada: false }, orderBy: { ordem: 'asc' } },
    },
  },
} satisfies Prisma.PratoInclude;

type PratoComGrupos = Prisma.PratoGetPayload<{
  include: typeof PRATO_COMPLETO;
}>;

export function paraPratoConfig(p: PratoComGrupos): PratoConfig {
  return {
    id: p.id,
    categoriaId: p.categoriaId,
    nome: p.nome,
    descricao: p.descricao,
    precoCentavos: p.precoCentavos,
    precoPromocionalCentavos: p.precoPromocionalCentavos,
    destaque: p.destaque,
    esgotado: p.esgotado,
    exigeConfirmacao: p.exigeConfirmacao,
    arquivado: p.arquivado,
    posterUrl: p.posterUrl,
    videoUrl: p.videoUrl,
    midiaStatus: p.midiaStatus,
    grupos: p.grupos.map((g) => ({
      id: g.id,
      nome: g.nome,
      tipo: g.tipo,
      obrigatorio: g.obrigatorio,
      min: g.min,
      max: g.max,
      opcoes: g.opcoes.map((o) => ({
        id: o.id,
        nome: o.nome,
        precoCentavos: o.precoCentavos,
        precoPromocionalCentavos: o.precoPromocionalCentavos,
      })),
    })),
  };
}

/** Promoção, se houver, tem que baixar o preço. */
function conferirPromocao(preco: number, promo: number | null | undefined) {
  if (promo !== null && promo !== undefined && promo >= preco) {
    throw new UnprocessableEntityException({
      mensagem: 'O preço promocional precisa ser menor que o preço',
    });
  }
}

@Injectable()
export class CardapioConfigService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tempoReal: TempoRealService,
  ) {}

  /** Avisa as telas da equipe (e o editor) que o cardápio mudou. */
  avisar(restauranteId: string): void {
    this.tempoReal.paraEquipe(restauranteId, 'cardapio-mudou', {});
  }

  async listar(
    usuario: UsuarioToken,
    arquivados: boolean,
  ): Promise<CategoriaConfig[]> {
    exigirDono(usuario);
    const categorias = await this.prisma.categoria.findMany({
      where: {
        restauranteId: usuario.restauranteId,
        ...(arquivados ? {} : { arquivada: false }),
      },
      orderBy: { ordem: 'asc' },
      include: {
        pratos: {
          where: arquivados ? {} : { arquivado: false },
          orderBy: { ordem: 'asc' },
          select: RESUMO,
        },
      },
    });
    return categorias.map((c) => ({
      id: c.id,
      nome: c.nome,
      estacao: c.estacao,
      tempoPreparoMin: c.tempoPreparoMin,
      arquivada: c.arquivada,
      pratos: c.pratos,
    }));
  }

  async prato(id: string, usuario: UsuarioToken): Promise<PratoConfig> {
    exigirDono(usuario);
    const prato = await this.prisma.prato.findFirst({
      where: { id, restauranteId: usuario.restauranteId },
      include: PRATO_COMPLETO,
    });
    if (!prato) throw PRATO_NAO_ENCONTRADO();
    return paraPratoConfig(prato);
  }

  // ---------- Categorias ----------

  async criarCategoria(dados: DadosCategoria, usuario: UsuarioToken) {
    exigirDono(usuario);
    const r = usuario.restauranteId;
    const ultima = await this.prisma.categoria.aggregate({
      where: { restauranteId: r },
      _max: { ordem: true },
    });
    const criada = await this.prisma.categoria.create({
      data: {
        ...dados,
        restauranteId: r,
        ordem: (ultima._max.ordem ?? -1) + 1,
      },
    });
    this.avisar(r);
    return { id: criada.id };
  }

  async editarCategoria(
    id: string,
    dados: Partial<DadosCategoria>,
    usuario: UsuarioToken,
  ) {
    exigirDono(usuario);
    await this.acharCategoria(id, usuario);
    await this.prisma.categoria.update({ where: { id }, data: dados });
    this.avisar(usuario.restauranteId);
    return { ok: true };
  }

  async moverCategoria(
    id: string,
    direcao: 'cima' | 'baixo',
    usuario: UsuarioToken,
  ) {
    exigirDono(usuario);
    await this.acharCategoria(id, usuario);
    const irmas = await this.prisma.categoria.findMany({
      where: { restauranteId: usuario.restauranteId, arquivada: false },
      select: { id: true, ordem: true },
    });
    await this.gravarOrdem(trocarOrdem(irmas, id, direcao), 'categoria');
    this.avisar(usuario.restauranteId);
    return { ok: true };
  }

  /** 409 com prato ativo; com só arquivados, arquiva; vazia, apaga. */
  async removerCategoria(id: string, usuario: UsuarioToken) {
    exigirDono(usuario);
    await this.acharCategoria(id, usuario);
    const [ativos, total] = await Promise.all([
      this.prisma.prato.count({ where: { categoriaId: id, arquivado: false } }),
      this.prisma.prato.count({ where: { categoriaId: id } }),
    ]);
    if (ativos > 0) {
      throw new ConflictException({
        mensagem: 'Tire ou mova os pratos da categoria antes de removê-la',
      });
    }
    if (total > 0) {
      await this.prisma.categoria.update({
        where: { id },
        data: { arquivada: true },
      });
    } else {
      await this.prisma.categoria.delete({ where: { id } });
    }
    this.avisar(usuario.restauranteId);
    return { ok: true };
  }

  // ---------- Pratos ----------

  async criarPrato(dados: DadosPrato, usuario: UsuarioToken) {
    exigirDono(usuario);
    conferirPromocao(dados.precoCentavos, dados.precoPromocionalCentavos);
    await this.acharCategoria(dados.categoriaId, usuario);
    const ordem = await this.proximaOrdemPrato(dados.categoriaId);
    const criado = await this.prisma.prato.create({
      data: { ...dados, restauranteId: usuario.restauranteId, ordem },
    });
    this.avisar(usuario.restauranteId);
    return { id: criado.id };
  }

  async editarPrato(
    id: string,
    dados: Partial<DadosPrato>,
    usuario: UsuarioToken,
  ): Promise<PratoConfig> {
    exigirDono(usuario);
    const atual = await this.acharPrato(id, usuario);
    conferirPromocao(
      dados.precoCentavos ?? atual.precoCentavos,
      dados.precoPromocionalCentavos === undefined
        ? atual.precoPromocionalCentavos
        : dados.precoPromocionalCentavos,
    );
    let ordem: number | undefined;
    if (dados.categoriaId && dados.categoriaId !== atual.categoriaId) {
      await this.acharCategoria(dados.categoriaId, usuario);
      ordem = await this.proximaOrdemPrato(dados.categoriaId);
    }
    const prato = await this.prisma.prato.update({
      where: { id },
      data: { ...dados, ...(ordem === undefined ? {} : { ordem }) },
      include: PRATO_COMPLETO,
    });
    this.avisar(usuario.restauranteId);
    return paraPratoConfig(prato);
  }

  async moverPrato(
    id: string,
    direcao: 'cima' | 'baixo',
    usuario: UsuarioToken,
  ) {
    exigirDono(usuario);
    const prato = await this.acharPrato(id, usuario);
    const irmaos = await this.prisma.prato.findMany({
      where: { categoriaId: prato.categoriaId, arquivado: false },
      select: { id: true, ordem: true },
    });
    await this.gravarOrdem(trocarOrdem(irmaos, id, direcao), 'prato');
    this.avisar(usuario.restauranteId);
    return { ok: true };
  }

  /**
   * Já vendido: arquiva (o histórico e o estoque dependem dele). Nunca
   * vendido: apaga. Devolve as URLs de mídia que ficaram sem dono, para o
   * controller apagar do disco.
   */
  async removerPrato(
    id: string,
    usuario: UsuarioToken,
  ): Promise<{ apagado: boolean; midias: (string | null)[] }> {
    exigirDono(usuario);
    const prato = await this.acharPrato(id, usuario);
    const vendido = await pratoVendido(this.prisma, id);
    if (vendido) {
      await this.prisma.prato.update({
        where: { id },
        data: { arquivado: true },
      });
    } else {
      await this.prisma.prato.delete({ where: { id } });
    }
    this.avisar(usuario.restauranteId);
    return {
      apagado: !vendido,
      midias: vendido ? [] : [prato.posterUrl, prato.videoUrl],
    };
  }

  async restaurarPrato(id: string, usuario: UsuarioToken) {
    exigirDono(usuario);
    const prato = await this.acharPrato(id, usuario);
    const categoria = await this.prisma.categoria.findUniqueOrThrow({
      where: { id: prato.categoriaId },
    });
    await this.prisma.$transaction([
      // Categoria arquivada volta junto, senão o prato restaurado não aparece.
      ...(categoria.arquivada
        ? [
            this.prisma.categoria.update({
              where: { id: categoria.id },
              data: { arquivada: false },
            }),
          ]
        : []),
      this.prisma.prato.update({
        where: { id },
        data: {
          arquivado: false,
          ordem: await this.proximaOrdemPrato(prato.categoriaId),
        },
      }),
    ]);
    this.avisar(usuario.restauranteId);
    return { ok: true };
  }

  // ---------- Apoio ----------

  async acharPrato(id: string, usuario: UsuarioToken) {
    const prato = await this.prisma.prato.findFirst({
      where: { id, restauranteId: usuario.restauranteId },
    });
    if (!prato) throw PRATO_NAO_ENCONTRADO();
    return prato;
  }

  private async acharCategoria(id: string, usuario: UsuarioToken) {
    const categoria = await this.prisma.categoria.findFirst({
      where: { id, restauranteId: usuario.restauranteId },
    });
    if (!categoria) throw CATEGORIA_NAO_ENCONTRADA();
    return categoria;
  }

  private async proximaOrdemPrato(categoriaId: string): Promise<number> {
    const ultima = await this.prisma.prato.aggregate({
      where: { categoriaId },
      _max: { ordem: true },
    });
    return (ultima._max.ordem ?? -1) + 1;
  }

  private async gravarOrdem(
    mudancas: { id: string; ordem: number }[],
    tabela: 'categoria' | 'prato',
  ): Promise<void> {
    await this.prisma.$transaction(
      mudancas.map(({ id, ordem }) =>
        tabela === 'categoria'
          ? this.prisma.categoria.update({ where: { id }, data: { ordem } })
          : this.prisma.prato.update({ where: { id }, data: { ordem } }),
      ),
    );
  }
}
