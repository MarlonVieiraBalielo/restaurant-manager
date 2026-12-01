import request from 'supertest';
import { AppTeste, criarAppTeste, loginComo } from './app-teste';

describe('mesa e usuário desativados', () => {
  let t: AppTeste;
  const http = () => request(t.app.getHttpServer());

  beforeAll(async () => {
    t = await criarAppTeste();
  });

  afterAll(async () => {
    await t.fechar();
  });

  it('usuário desativado não entra', async () => {
    await t.prisma.usuario.update({
      where: { email: 'bruno@demo.com' },
      data: { ativo: false },
    });
    await http()
      .post('/equipe/login')
      .send({ email: 'bruno@demo.com', senha: 'demo1234' })
      .expect(401);
    await t.prisma.usuario.update({
      where: { email: 'bruno@demo.com' },
      data: { ativo: true },
    });
  });

  it('usuário desativado perde o acesso na hora', async () => {
    const cookie = await loginComo(t.app, 'ana@demo.com');
    await t.prisma.usuario.update({
      where: { email: 'ana@demo.com' },
      data: { ativo: false },
    });
    await http().get('/equipe/eu').set('Cookie', cookie).expect(401);
    await t.prisma.usuario.update({
      where: { email: 'ana@demo.com' },
      data: { ativo: true },
    });
  });

  it('mesa desativada: público 404 e some da lista da equipe', async () => {
    const mesa = await t.prisma.mesa.findFirstOrThrow({
      where: { restauranteId: t.restauranteId, numero: 10 },
    });
    await t.prisma.mesa.update({
      where: { id: mesa.id },
      data: { ativa: false },
    });
    await http().get(`/publico/mesas/${mesa.token}/cardapio`).expect(404);
    await http().post(`/publico/mesas/${mesa.token}/entrar`).expect(404);
    const ana = await loginComo(t.app, 'ana@demo.com');
    const res = await http()
      .get('/equipe/mesas')
      .set('Cookie', ana)
      .expect(200);
    const numeros = (res.body as { numero: number }[]).map((m) => m.numero);
    expect(numeros).not.toContain(10);
    await t.prisma.mesa.update({
      where: { id: mesa.id },
      data: { ativa: true },
    });
  });
});
