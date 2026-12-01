import request from 'supertest';
import { AppTeste, criarAppTeste, loginComo } from './app-teste';

type MesaConfig = {
  numero: number;
  token: string;
  ativa: boolean;
  temHistorico: boolean;
  contaAberta: boolean;
};

describe('config: mesas', () => {
  let t: AppTeste;
  let dono: string;
  const http = () => request(t.app.getHttpServer());
  const listar = async () =>
    (await http().get('/equipe/config/mesas').set('Cookie', dono).expect(200))
      .body as MesaConfig[];

  beforeAll(async () => {
    t = await criarAppTeste();
    dono = await loginComo(t.app, 'dono@demo.com');
  });

  afterAll(async () => {
    await t.fechar();
  });

  it('cozinha não acessa (403)', async () => {
    const c = await loginComo(t.app, 'cozinha@demo.com');
    await http().get('/equipe/config/mesas').set('Cookie', c).expect(403);
  });

  it('cria intervalo pulando as que existem', async () => {
    const res = await http()
      .post('/equipe/config/mesas')
      .set('Cookie', dono)
      .send({ de: 9, ate: 12 })
      .expect(201);
    expect(res.body).toEqual({ criadas: 2 });
    expect((await listar()).map((m) => m.numero)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
  });

  it('intervalo inválido dá 422', async () => {
    await http()
      .post('/equipe/config/mesas')
      .set('Cookie', dono)
      .send({ de: 5, ate: 1 })
      .expect(422);
  });

  it('mesa sem histórico é apagada', async () => {
    await http()
      .delete('/equipe/config/mesas/12')
      .set('Cookie', dono)
      .expect(200);
    expect((await listar()).map((m) => m.numero)).not.toContain(12);
  });

  it('mesa com conta aberta: não remove nem troca link (409)', async () => {
    const mesa = (await listar()).find((m) => m.numero === 1)!;
    await http().post(`/publico/mesas/${mesa.token}/entrar`).expect(200);
    await http()
      .delete('/equipe/config/mesas/1')
      .set('Cookie', dono)
      .expect(409);
    await http()
      .post('/equipe/config/mesas/1/trocar-link')
      .set('Cookie', dono)
      .expect(409);
  });

  it('mesa com histórico é desativada e pode voltar', async () => {
    const mesa = await t.prisma.mesa.findFirstOrThrow({
      where: { restauranteId: t.restauranteId, numero: 1 },
    });
    await t.prisma.sessaoMesa.updateMany({
      where: { mesaId: mesa.id },
      data: { status: 'FECHADA', fechadaEm: new Date() },
    });
    await http()
      .delete('/equipe/config/mesas/1')
      .set('Cookie', dono)
      .expect(200);
    const um = (await listar()).find((m) => m.numero === 1)!;
    expect(um).toMatchObject({ ativa: false, temHistorico: true });
    await http()
      .post('/equipe/config/mesas/1/reativar')
      .set('Cookie', dono)
      .expect(200);
  });

  it('trocar link invalida o antigo', async () => {
    const antes = (await listar()).find((m) => m.numero === 2)!;
    const res = await http()
      .post('/equipe/config/mesas/2/trocar-link')
      .set('Cookie', dono)
      .expect(200);
    const depois = res.body as MesaConfig;
    expect(depois.token).not.toBe(antes.token);
    await http().get(`/publico/mesas/${antes.token}/cardapio`).expect(404);
    await http().get(`/publico/mesas/${depois.token}/cardapio`).expect(200);
  });

  it('número que não existe dá 404', async () => {
    await http()
      .post('/equipe/config/mesas/500/reativar')
      .set('Cookie', dono)
      .expect(404);
  });
});
