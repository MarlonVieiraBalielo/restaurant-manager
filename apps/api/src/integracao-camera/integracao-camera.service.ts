import { Injectable } from '@nestjs/common';
import { ChamadosService } from '../chamados/chamados.service';
import type { ChamadoComMesa } from '../chamados/chamados.service';
import { exigirDono } from '../equipe/papel';
import type { UsuarioToken } from '../equipe/equipe.types';
import {
  OcupacaoService,
  type OcupacaoInformada,
} from '../ocupacao/ocupacao.service';
import { PrismaService } from '../prisma/prisma.service';
import { travarMesa } from '../sessao-mesa/trava';
import { TempoRealService } from '../tempo-real/tempo-real.service';
import { gerarChave, hashChave } from './chave';

/** Minutos com gente na mesa e sem pedido até avisar o garçom (igual ao app). */
export const MINUTOS_SEM_PEDIDO = 10;

export type EventoCamera = {
  mesa: number;
  tipo: 'alerta' | 'atendida' | 'livre';
  esperaSeg?: number;
};

@Injectable()
export class IntegracaoCameraService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chamados: ChamadosService,
    private readonly tempoReal: TempoRealService,
    private readonly ocupacao: OcupacaoService,
  ) {}

  // ---------- Configuração (dono) ----------

  async estado(usuario: UsuarioToken) {
    exigirDono(usuario);
    const r = await this.prisma.restaurante.findUniqueOrThrow({
      where: { id: usuario.restauranteId },
      select: { cameraChaveHash: true, cameraVistaEm: true },
    });
    return { ligada: r.cameraChaveHash !== null, vistaEm: r.cameraVistaEm };
  }

  /** Chave nova (a anterior deixa de valer). Só aparece nesta resposta. */
  async gerarChave(usuario: UsuarioToken): Promise<{ chave: string }> {
    exigirDono(usuario);
    const chave = gerarChave();
    await this.prisma.restaurante.update({
      where: { id: usuario.restauranteId },
      data: { cameraChaveHash: hashChave(chave), cameraVistaEm: null },
    });
    return { chave };
  }

  // ---------- Sincronia (câmera) ----------

  /**
   * Aplica os eventos da câmera, em ordem, e devolve as mesas cujo chamado
   * da câmera foi resolvido no app desde a última sincronia.
   */
  async sincronizar(
    restauranteId: string,
    eventos: EventoCamera[],
    ocupacao?: OcupacaoInformada[],
  ): Promise<{ atendidas: number[] }> {
    if (ocupacao && this.ocupacao.gravar(restauranteId, ocupacao)) {
      this.tempoReal.paraEquipe(restauranteId, 'mesa-mudou', {});
    }
    if (ocupacao) await this.avisarSemPedido(restauranteId, ocupacao);
    await this.prisma.restaurante.update({
      where: { id: restauranteId },
      data: { cameraVistaEm: new Date() },
    });
    const numeros = [...new Set(eventos.map((e) => e.mesa))];
    const mesas = await this.prisma.mesa.findMany({
      where: { restauranteId, numero: { in: numeros }, ativa: true },
      select: { id: true, numero: true },
    });
    const porNumero = new Map(mesas.map((m) => [m.numero, m.id]));
    let mudou = false;
    for (const evento of eventos) {
      const mesaId = porNumero.get(evento.mesa);
      if (!mesaId) continue; // mesa que não existe no cardápio: ignora
      mudou = (await this.aplicar(restauranteId, mesaId, evento)) || mudou;
    }
    if (mudou) this.tempoReal.paraEquipe(restauranteId, 'chamados-mudaram', {});
    return { atendidas: await this.coletarAtendidas(restauranteId) };
  }

  private async aplicar(
    restauranteId: string,
    mesaId: string,
    evento: EventoCamera,
  ): Promise<boolean> {
    if (evento.tipo === 'alerta') return this.alertar(restauranteId, mesaId);
    const resolvidos = await this.resolverDaCamera(mesaId);
    if (evento.tipo === 'livre') await this.fecharSeVazia(mesaId);
    return resolvidos > 0;
  }

  /** Conta aberta (cria se preciso) + chamado CAMERA, sem duplicar. */
  private async alertar(restauranteId: string, mesaId: string) {
    const criado: ChamadoComMesa | null = await this.prisma.$transaction(
      async (tx) => {
        await travarMesa(tx, mesaId);
        const sessao =
          (await tx.sessaoMesa.findFirst({
            where: { mesaId, status: 'ABERTA' },
          })) ??
          (await tx.sessaoMesa.create({ data: { restauranteId, mesaId } }));
        const aberto = await tx.chamado.findFirst({
          where: {
            sessaoId: sessao.id,
            tipo: 'CAMERA',
            status: { not: 'RESOLVIDO' },
          },
        });
        if (aberto) return null;
        return this.chamados.criar(tx, {
          restauranteId,
          mesaId,
          sessaoId: sessao.id,
          tipo: 'CAMERA',
        });
      },
    );
    if (criado) await this.chamados.depoisDeAbrir(criado);
    return criado !== null;
  }

  /**
   * Gente na mesa há MINUTOS_SEM_PEDIDO e nenhuma rodada: abre um chamado
   * SEM_PEDIDO (que notifica o celular). Um por conta, mesmo depois de atendido.
   */
  private async avisarSemPedido(
    restauranteId: string,
    ocupacao: OcupacaoInformada[],
  ): Promise<void> {
    const numeros = ocupacao
      .filter((o) => o.pessoas > 0 && o.tempoSeg >= MINUTOS_SEM_PEDIDO * 60)
      .map((o) => o.mesa);
    if (numeros.length === 0) return;
    const mesas = await this.prisma.mesa.findMany({
      where: { restauranteId, numero: { in: numeros }, ativa: true },
      select: { id: true },
    });
    for (const { id: mesaId } of mesas) {
      const criado = await this.prisma.$transaction(async (tx) => {
        await travarMesa(tx, mesaId);
        const sessao =
          (await tx.sessaoMesa.findFirst({
            where: { mesaId, status: 'ABERTA' },
            include: { _count: { select: { rodadas: true } } },
          })) ??
          (await tx.sessaoMesa.create({
            data: { restauranteId, mesaId },
            include: { _count: { select: { rodadas: true } } },
          }));
        if (sessao._count.rodadas > 0) return null;
        const jaAvisou = await tx.chamado.findFirst({
          where: { sessaoId: sessao.id, tipo: 'SEM_PEDIDO' },
        });
        if (jaAvisou) return null;
        return this.chamados.criar(tx, {
          restauranteId,
          mesaId,
          sessaoId: sessao.id,
          tipo: 'SEM_PEDIDO',
        });
      });
      if (criado) await this.chamados.depoisDeAbrir(criado);
    }
  }

  /** Resolvido pela própria câmera: não volta para ela (cameraAvisada fica true). */
  private async resolverDaCamera(mesaId: string): Promise<number> {
    const { count } = await this.prisma.chamado.updateMany({
      where: { mesaId, tipo: 'CAMERA', status: { not: 'RESOLVIDO' } },
      data: { status: 'RESOLVIDO', resolvidoEm: new Date() },
    });
    return count;
  }

  /** Mesa vazia: fecha a conta aberta só se ninguém pediu nada. */
  private async fecharSeVazia(mesaId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await travarMesa(tx, mesaId);
      const sessao = await tx.sessaoMesa.findFirst({
        where: { mesaId, status: 'ABERTA' },
        include: { _count: { select: { rodadas: true, itensCarrinho: true } } },
      });
      if (!sessao) return;
      if (sessao._count.rodadas > 0 || sessao._count.itensCarrinho > 0) return;
      await tx.sessaoMesa.update({
        where: { id: sessao.id },
        data: { status: 'FECHADA', fechadaEm: new Date() },
      });
    });
  }

  private async coletarAtendidas(restauranteId: string): Promise<number[]> {
    const pendentes = await this.prisma.chamado.findMany({
      where: { restauranteId, tipo: 'CAMERA', cameraAvisada: false },
      select: { id: true, mesa: { select: { numero: true } } },
    });
    if (pendentes.length === 0) return [];
    await this.prisma.chamado.updateMany({
      where: { id: { in: pendentes.map((c) => c.id) } },
      data: { cameraAvisada: true },
    });
    return [...new Set(pendentes.map((c) => c.mesa.numero))].sort(
      (a, b) => a - b,
    );
  }
}
