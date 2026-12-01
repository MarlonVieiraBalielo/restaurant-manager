import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Usuario } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UsuarioEquipe, UsuarioToken } from './equipe.types';
import { conferirSenha, hashSenha } from './senha';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { TURNO_MUDOU, type TurnoMudou } from '../paineis/paineis.types';

type PayloadJwt = { sub: string; restauranteId: string; papel: string };

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly emissor: EventEmitter2,
  ) {}

  /** null quando e-mail ou senha não conferem (sem dizer qual). */
  async entrar(
    email: string,
    senha: string,
  ): Promise<{ usuario: UsuarioEquipe; token: string } | null> {
    const usuario = await this.prisma.usuario.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (
      !usuario ||
      !usuario.ativo ||
      !(await conferirSenha(senha, usuario.senhaHash))
    ) {
      return null;
    }
    const payload: PayloadJwt = {
      sub: usuario.id,
      restauranteId: usuario.restauranteId,
      papel: usuario.papel,
    };
    return {
      usuario: paraUsuarioEquipe(usuario),
      token: await this.jwt.signAsync(payload),
    };
  }

  /**
   * Valida o JWT e confere a pessoa no banco: null se o token for inválido,
   * expirado ou malformado, ou se o usuário não existir mais. O papel vem do
   * banco, então trocar o papel (ou apagar alguém) vale na hora, sem esperar
   * as 12 h do login.
   */
  async lerToken(token: string | undefined): Promise<UsuarioToken | null> {
    if (!token) return null;
    let payload: PayloadJwt;
    try {
      payload = await this.jwt.verifyAsync<PayloadJwt>(token);
    } catch {
      return null;
    }
    return this.prisma.usuario.findFirst({
      where: {
        id: payload.sub,
        restauranteId: payload.restauranteId,
        ativo: true,
      },
      select: { id: true, restauranteId: true, papel: true },
    });
  }

  /** false quando a senha atual não confere. */
  async trocarSenha(id: string, atual: string, nova: string): Promise<boolean> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    if (!usuario || !(await conferirSenha(atual, usuario.senhaHash))) {
      return false;
    }
    await this.prisma.usuario.update({
      where: { id },
      data: { senhaHash: await hashSenha(nova) },
    });
    return true;
  }

  async buscar(id: string): Promise<UsuarioEquipe | null> {
    const usuario = await this.prisma.usuario.findUnique({ where: { id } });
    return usuario && paraUsuarioEquipe(usuario);
  }

  /** Liga/desliga "Em turno" e registra o turno (pausa = desligar e ligar). */
  async mudarTurno(id: string, emTurno: boolean): Promise<UsuarioEquipe> {
    const agora = new Date();
    const usuario = await this.prisma.$transaction(async (tx) => {
      const aberto = emTurno
        ? await tx.turnoEquipe.findFirst({
            where: { usuarioId: id, fim: null },
          })
        : null;
      // Já em turno: ligar de novo não zera o "desde" (o aviso de pausa conta dele).
      const u = await tx.usuario.update({
        where: { id },
        data: {
          emTurno,
          emTurnoDesde: emTurno ? (aberto?.inicio ?? agora) : null,
        },
      });
      if (emTurno) {
        if (!aberto) {
          await tx.turnoEquipe.create({
            data: {
              restauranteId: u.restauranteId,
              usuarioId: id,
              inicio: agora,
            },
          });
        }
      } else {
        await tx.turnoEquipe.updateMany({
          where: { usuarioId: id, fim: null },
          data: { fim: agora },
        });
      }
      return u;
    });
    const aviso: TurnoMudou = { restauranteId: usuario.restauranteId };
    this.emissor.emit(TURNO_MUDOU, aviso);
    return paraUsuarioEquipe(usuario);
  }
}

function paraUsuarioEquipe(usuario: Usuario): UsuarioEquipe {
  return {
    id: usuario.id,
    nome: usuario.nome,
    papel: usuario.papel,
    emTurno: usuario.emTurno,
  };
}
