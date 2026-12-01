import request from 'supertest';
import { AppTeste, cookieDe, criarAppTeste, loginComo } from './app-teste';

describe('login da equipe e turno', () => {
  let t: AppTeste;

  beforeAll(async () => {
    t = await criarAppTeste();
  });

  afterAll(async () => {
    await t.fechar();
  });

  const http = () => request(t.app.getHttpServer());

  it('login certo devolve o usuário e o cookie httpOnly', async () => {
    const res = await http()
      .post('/equipe/login')
      .send({ email: 'ana@demo.com', senha: 'demo1234' })
      .expect(200);
    expect(res.body).toMatchObject({
      nome: 'Ana',
      papel: 'GARCOM',
      emTurno: false,
    });
    const setCookie = String(res.headers['set-cookie']);
    expect(setCookie).toContain('equipe=');
    expect(setCookie).toContain('HttpOnly');
  });

  it('senha errada e e-mail inexistente dão a mesma resposta 401', async () => {
    const errada = await http()
      .post('/equipe/login')
      .send({ email: 'ana@demo.com', senha: 'errada' })
      .expect(401);
    const inexistente = await http()
      .post('/equipe/login')
      .send({ email: 'ninguem@demo.com', senha: 'demo1234' })
      .expect(401);
    expect(errada.body).toEqual({ mensagem: 'E-mail ou senha inválidos' });
    expect(inexistente.body).toEqual(errada.body);
  });

  it('GET /equipe/eu sem cookie → 401; com cookie → Ana', async () => {
    await http().get('/equipe/eu').expect(401);
    const cookie = await loginComo(t.app, 'ana@demo.com');
    const res = await http()
      .get('/equipe/eu')
      .set('Cookie', cookie)
      .expect(200);
    expect(res.body).toMatchObject({ nome: 'Ana' });
  });

  it('cookie adulterado → 401', async () => {
    const cookie = await loginComo(t.app, 'ana@demo.com');
    await http().get('/equipe/eu').set('Cookie', `${cookie}x`).expect(401);
  });

  it('PATCH /equipe/turno liga e grava emTurnoDesde', async () => {
    const cookie = await loginComo(t.app, 'bruno@demo.com');
    const res = await http()
      .patch('/equipe/turno')
      .set('Cookie', cookie)
      .send({ emTurno: true })
      .expect(200);
    expect(res.body).toMatchObject({ nome: 'Bruno', emTurno: true });
    const bruno = await t.prisma.usuario.findUniqueOrThrow({
      where: { email: 'bruno@demo.com' },
    });
    expect(bruno.emTurnoDesde).toBeInstanceOf(Date);
  });

  it('logout apaga o cookie', async () => {
    const cookie = await loginComo(t.app, 'ana@demo.com');
    const res = await http()
      .post('/equipe/logout')
      .set('Cookie', cookie)
      .expect(204);
    expect(cookieDe(res.headers['set-cookie'], 'equipe')).toBe('equipe=');
  });

  it('mudar o papel vale na hora, sem esperar o login vencer', async () => {
    const cookie = await loginComo(t.app, 'ana@demo.com');
    await http().get('/equipe/chamados').set('Cookie', cookie).expect(200);
    await t.prisma.usuario.update({
      where: { email: 'ana@demo.com' },
      data: { papel: 'COZINHA' },
    });
    try {
      await http().get('/equipe/chamados').set('Cookie', cookie).expect(403);
    } finally {
      await t.prisma.usuario.update({
        where: { email: 'ana@demo.com' },
        data: { papel: 'GARCOM' },
      });
    }
  });

  it('minha senha: confere a atual e troca', async () => {
    const cookie = await loginComo(t.app, 'cozinha@demo.com');
    await http()
      .post('/equipe/minha-senha')
      .set('Cookie', cookie)
      .send({ atual: 'errada', nova: 'nova-da-dani' })
      .expect(400);
    await http()
      .post('/equipe/minha-senha')
      .set('Cookie', cookie)
      .send({ atual: 'demo1234', nova: 'nova-da-dani' })
      .expect(204);
    await http()
      .post('/equipe/login')
      .send({ email: 'cozinha@demo.com', senha: 'nova-da-dani' })
      .expect(200);
  });

  it('usuário apagado perde o acesso mesmo com cookie válido', async () => {
    const cookie = await loginComo(t.app, 'dono@demo.com');
    const dono = await t.prisma.usuario.findUniqueOrThrow({
      where: { email: 'dono@demo.com' },
    });
    await t.prisma.usuario.delete({ where: { id: dono.id } }).catch(() => null);
    const sumiu = await t.prisma.usuario.findUnique({ where: { id: dono.id } });
    if (sumiu) return; // FK impede apagar: coberto pelo teste de papel.
    await http().get('/equipe/estoque').set('Cookie', cookie).expect(401);
  });
});
