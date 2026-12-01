import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { exigirDono } from '../equipe/papel';
import type { UsuarioToken } from '../equipe/equipe.types';
import { gerarTokenMesa } from '../mesas/token';
import { PrismaService } from '../prisma/prisma.service';
import { intervaloMesas } from './regras';

export type MesaConfig = {
  numero: number;
  token: string;
  ativa: boolean;
  temHistorico: boolean;
  contaAberta: boolean;
};

const CONTA_ABERTA = () =>
  new ConflictException({ mensagem: 'A mesa está com a conta aberta' });

/** Quantas sessões a mesa já teve e se alguma está aberta agora. */
const COM_SESSOES = {
  _count: { select: { sessoes: true } },
  sessoes: {
    where: { status: 'ABERTA' as const },
    select: { id: true },
    take: 1,
  },
};

@Injectable()
export class MesasConfigService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(usuario: UsuarioToken): Promise<MesaConfig[]> {
    exigirDono(usuario);
    const mesas = await this.prisma.mesa.findMany({
      where: { restauranteId: usuario.restauranteId },
      orderBy: { numero: 'asc' },
      include: COM_SESSOES,
    });
    return mesas.map((m) =>
      paraConfig(m, m._count.sessoes, m.sessoes.length > 0),
    );
  }

  async criar(
    de: number,
    ate: number,
    usuario: UsuarioToken,
  ): Promise<{ criadas: number }> {
    exigirDono(usuario);
    const existentes = await this.prisma.mesa.findMany({
      where: { restauranteId: usuario.restauranteId },
      select: { numero: true },
    });
    let numeros: number[];
    try {
      numeros = intervaloMesas(
        de,
        ate,
        existentes.map((m) => m.numero),
      );
    } catch {
      throw new UnprocessableEntityException({
        mensagem: 'Intervalo inválido (de 1 a 999, até 100 mesas por vez)',
      });
    }
    await this.prisma.mesa.createMany({
      data: numeros.map((numero) => ({
        restauranteId: usuario.restauranteId,
        numero,
        token: gerarTokenMesa(),
      })),
    });
    return { criadas: numeros.length };
  }

  /** Sem histórico apaga; com histórico desativa (preserva pedidos e chamados). */
  async remover(numero: number, usuario: UsuarioToken): Promise<{ ok: true }> {
    exigirDono(usuario);
    const mesa = await this.achar(numero, usuario);
    if (mesa.contaAberta) throw CONTA_ABERTA();
    if (mesa.historico === 0) {
      await this.prisma.mesa.delete({ where: { id: mesa.id } });
    } else {
      await this.prisma.mesa.update({
        where: { id: mesa.id },
        data: { ativa: false },
      });
    }
    return { ok: true };
  }

  async reativar(numero: number, usuario: UsuarioToken): Promise<MesaConfig> {
    exigirDono(usuario);
    const mesa = await this.achar(numero, usuario);
    const nova = await this.prisma.mesa.update({
      where: { id: mesa.id },
      data: { ativa: true },
    });
    return paraConfig(nova, mesa.historico, false);
  }

  /** Token novo: o QR antigo para de funcionar. Não mexe com conta aberta. */
  async trocarLink(numero: number, usuario: UsuarioToken): Promise<MesaConfig> {
    exigirDono(usuario);
    const mesa = await this.achar(numero, usuario);
    if (mesa.contaAberta) throw CONTA_ABERTA();
    const nova = await this.prisma.mesa.update({
      where: { id: mesa.id },
      data: { token: gerarTokenMesa() },
    });
    return paraConfig(nova, mesa.historico, false);
  }

  private async achar(numero: number, usuario: UsuarioToken) {
    const mesa = await this.prisma.mesa.findFirst({
      where: { restauranteId: usuario.restauranteId, numero },
      include: COM_SESSOES,
    });
    if (!mesa) {
      throw new NotFoundException({ mensagem: 'Mesa não encontrada' });
    }
    return {
      id: mesa.id,
      historico: mesa._count.sessoes,
      contaAberta: mesa.sessoes.length > 0,
    };
  }
}

function paraConfig(
  m: { numero: number; token: string; ativa: boolean },
  historico: number,
  contaAberta: boolean,
): MesaConfig {
  return {
    numero: m.numero,
    token: m.token,
    ativa: m.ativa,
    temHistorico: historico > 0,
    contaAberta,
  };
}
