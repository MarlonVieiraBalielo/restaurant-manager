// O Reflector lê o metadado do próprio método: passar a referência é proposital.
/* eslint-disable @typescript-eslint/unbound-method */
import { ExecutionContext, HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Env } from '../config/env';
import { ipDe, Limite, LimiteGuard } from './limite.guard';

class LoginFalso {
  @Limite('login')
  entrar() {}

  livre() {}
}

function contexto(
  handler: () => void,
  headers: Record<string, string> = {},
  remoto = '10.0.0.1',
) {
  const cabecalhos: Record<string, string> = {};
  const req = { headers, socket: { remoteAddress: remoto } };
  const res = { setHeader: (k: string, v: string) => (cabecalhos[k] = v) };
  const ctx = {
    getType: () => 'http',
    getHandler: () => handler,
    getClass: () => LoginFalso,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }),
  } as unknown as ExecutionContext;
  return { ctx, cabecalhos };
}

function guard(login: number) {
  const config = {
    get: (k: keyof Env) =>
      k === 'LIMITE_LOGIN_POR_MIN'
        ? login
        : k === 'LIMITE_PUBLICO_POR_MIN'
          ? 0
          : undefined,
  } as unknown as ConfigService<Env, true>;
  return new LimiteGuard(new Reflector(), config);
}

describe('LimiteGuard', () => {
  it('barra com 429 e Retry-After depois do máximo no login', () => {
    const g = guard(2);
    const { ctx, cabecalhos } = contexto(LoginFalso.prototype.entrar);
    expect(g.canActivate(ctx)).toBe(true);
    expect(g.canActivate(ctx)).toBe(true);
    let erro: unknown;
    try {
      g.canActivate(ctx);
    } catch (e) {
      erro = e;
    }
    expect(erro).toBeInstanceOf(HttpException);
    expect((erro as HttpException).getStatus()).toBe(429);
    expect(Number(cabecalhos['Retry-After'])).toBeGreaterThan(0);
  });

  it('rota sem @Limite não conta', () => {
    const g = guard(1);
    const { ctx } = contexto(LoginFalso.prototype.livre);
    for (let i = 0; i < 5; i++) expect(g.canActivate(ctx)).toBe(true);
  });

  it('IPs diferentes têm contas separadas', () => {
    const g = guard(1);
    const a = contexto(LoginFalso.prototype.entrar, { 'x-real-ip': '1.1.1.1' });
    const b = contexto(LoginFalso.prototype.entrar, { 'x-real-ip': '2.2.2.2' });
    expect(g.canActivate(a.ctx)).toBe(true);
    expect(g.canActivate(b.ctx)).toBe(true);
    expect(() => g.canActivate(a.ctx)).toThrow(HttpException);
  });

  it('ipDe usa X-Real-IP do nginx e cai no IP da conexão sem ele', () => {
    const comNginx = { headers: { 'x-real-ip': '8.8.8.8' }, socket: {} };
    const semNginx = { headers: {}, socket: { remoteAddress: '127.0.0.1' } };
    expect(ipDe(comNginx as never)).toBe('8.8.8.8');
    expect(ipDe(semNginx as never)).toBe('127.0.0.1');
  });
});
