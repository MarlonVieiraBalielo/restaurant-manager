import request from 'supertest';
import { AppTeste, criarAppTeste, loginComo } from './app-teste';

type Chamado = { id: string; tipo: string; mesa: { numero: number } };

describe('integração câmera', () => {
  let t: AppTeste;
  let dono: string;
  let ana: string;
  let chave: string;
  const http = () => request(t.app.getHttpServer());
  const sincronizar = (eventos: unknown[], comChave = chave) =>
    http()
      .post('/integracao/camera/sincronizar')
      .set('Authorization', `Bearer ${comChave}`)
      .send({ eventos });
  const chamadosAna = async () =>
    (await http().get('/equipe/chamados').set('Cookie', ana).expect(200))
      .body as Chamado[];

  beforeAll(async () => {
    t = await criarAppTeste();
    dono = await loginComo(t.app, 'dono@demo.com');
    ana = await loginComo(t.app, 'ana@demo.com');
    await http()
      .patch('/equipe/turno')
      .set('Cookie', ana)
      .send({ emTurno: true })
      .expect(200);
  });

  afterAll(async () => {
    await t.fechar();
  });

  it('só o dono gera a chave; o estado começa desligado', async () => {
    await http()
      .post('/equipe/config/camera/chave')
      .set('Cookie', ana)
      .expect(403);
    const antes = await http()
      .get('/equipe/config/camera')
      .set('Cookie', dono)
      .expect(200);
    expect(antes.body).toEqual({ ligada: false, vistaEm: null });
    const res = await http()
      .post('/equipe/config/camera/chave')
      .set('Cookie', dono)
      .expect(201);
    chave = (res.body as { chave: string }).chave;
    expect(chave).toMatch(/^cam_[A-Za-z0-9_-]{32,}$/);
    const r = await t.prisma.restaurante.findUniqueOrThrow({
      where: { id: t.restauranteId },
    });
    expect(r.cameraChaveHash).not.toBe(chave); // guarda só o hash
  });

  it('sem chave ou com chave errada dá 401', async () => {
    await http()
      .post('/integracao/camera/sincronizar')
      .send({ eventos: [] })
      .expect(401);
    await sincronizar([], 'cam_errada').expect(401);
  });

  it('sincronia vazia responde e marca "conectada"', async () => {
    const res = await sincronizar([]).expect(200);
    expect(res.body).toEqual({ atendidas: [] });
    const estado = await http()
      .get('/equipe/config/camera')
      .set('Cookie', dono)
      .expect(200);
    expect(estado.body).toMatchObject({ ligada: true });
    expect((estado.body as { vistaEm: string }).vistaEm).toEqual(
      expect.any(String),
    );
  });

  it('alerta abre conta e chamado CAMERA (sem duplicar); mesa inexistente é ignorada', async () => {
    await sincronizar([
      { mesa: 6, tipo: 'alerta', esperaSeg: 200 },
      { mesa: 6, tipo: 'alerta', esperaSeg: 300 },
      { mesa: 999, tipo: 'alerta' },
    ]).expect(200);
    const camera = (await chamadosAna()).filter((c) => c.tipo === 'CAMERA');
    expect(camera.map((c) => c.mesa.numero)).toEqual([6]);
    const mesa = await t.prisma.mesa.findFirstOrThrow({
      where: { restauranteId: t.restauranteId, numero: 6 },
      include: { sessoes: { where: { status: 'ABERTA' } } },
    });
    expect(mesa.sessoes).toHaveLength(1);
  });

  it('"Atendido" no app volta para a câmera uma vez só', async () => {
    const camera = (await chamadosAna()).find((c) => c.tipo === 'CAMERA')!;
    await http()
      .post(`/equipe/chamados/${camera.id}/resolver`)
      .set('Cookie', ana)
      .expect(200);
    expect((await sincronizar([]).expect(200)).body).toEqual({
      atendidas: [6],
    });
    expect((await sincronizar([]).expect(200)).body).toEqual({ atendidas: [] });
  });

  it('ATENDI na câmera resolve o chamado; livre sem pedido fecha a conta', async () => {
    await sincronizar([{ mesa: 7, tipo: 'alerta', esperaSeg: 120 }]).expect(
      200,
    );
    expect((await chamadosAna()).some((c) => c.mesa.numero === 7)).toBe(true);
    await sincronizar([{ mesa: 7, tipo: 'atendida' }]).expect(200);
    expect((await chamadosAna()).some((c) => c.mesa.numero === 7)).toBe(false);
    await sincronizar([{ mesa: 7, tipo: 'livre' }]).expect(200);
    const sessoes = await t.prisma.sessaoMesa.findMany({
      where: { mesa: { restauranteId: t.restauranteId, numero: 7 } },
    });
    expect(sessoes.every((s) => s.status === 'FECHADA')).toBe(true);
    // "Atendido" pela câmera não volta para a própria câmera.
    expect((await sincronizar([]).expect(200)).body).toEqual({ atendidas: [] });
  });

  it('livre não fecha conta com pedido', async () => {
    await sincronizar([{ mesa: 8, tipo: 'alerta' }]).expect(200);
    const sessao = await t.prisma.sessaoMesa.findFirstOrThrow({
      where: {
        status: 'ABERTA',
        mesa: { restauranteId: t.restauranteId, numero: 8 },
      },
    });
    await t.prisma.rodada.create({
      data: {
        restauranteId: t.restauranteId,
        sessaoId: sessao.id,
        dispositivoId: 'x',
        status: 'CONFIRMADA',
        totalCentavos: 1000,
      },
    });
    await sincronizar([{ mesa: 8, tipo: 'livre' }]).expect(200);
    const depois = await t.prisma.sessaoMesa.findUniqueOrThrow({
      where: { id: sessao.id },
    });
    expect(depois.status).toBe('ABERTA');
  });

  it('gerar chave nova invalida a antiga', async () => {
    const res = await http()
      .post('/equipe/config/camera/chave')
      .set('Cookie', dono)
      .expect(201);
    await sincronizar([], chave).expect(401);
    chave = (res.body as { chave: string }).chave;
    await sincronizar([]).expect(200);
  });

  it('corpo inválido dá 422', async () => {
    await sincronizar([{ mesa: 'x', tipo: 'alerta' }]).expect(422);
    await sincronizar([{ mesa: 1, tipo: 'qualquer' }]).expect(422);
  });

  it('ocupação da câmera aparece em Todas as mesas', async () => {
    await http()
      .post('/integracao/camera/sincronizar')
      .set('Authorization', `Bearer ${chave}`)
      .send({
        eventos: [],
        ocupacao: [
          { mesa: 5, pessoas: 3, tempoSeg: 600 },
          { mesa: 6, pessoas: 0, tempoSeg: 0 },
        ],
      })
      .expect(200);
    const mesas = (await http().get('/equipe/mesas').set('Cookie', ana).expect(200))
      .body as { numero: number; camera: { pessoas: number; desde: string } | null; semPedido: boolean }[];
    const m5 = mesas.find((m) => m.numero === 5)!;
    expect(m5.camera?.pessoas).toBe(3);
    const minutos = (Date.now() - Date.parse(m5.camera!.desde)) / 60_000;
    expect(minutos).toBeGreaterThan(9.9);
    expect(minutos).toBeLessThan(10.5);
    expect(m5.semPedido).toBe(true);
    expect(mesas.find((m) => m.numero === 6)!.camera).toBeNull();
  });

  it('gente há 10 min sem pedido abre um chamado SEM_PEDIDO, uma vez só', async () => {
    const enviar = (tempoSeg: number) =>
      http()
        .post('/integracao/camera/sincronizar')
        .set('Authorization', `Bearer ${chave}`)
        .send({ eventos: [], ocupacao: [{ mesa: 9, pessoas: 2, tempoSeg }, { mesa: 10, pessoas: 1, tempoSeg: 120 }] })
        .expect(200);
    await enviar(300);
    expect((await chamadosAna()).filter((c) => c.tipo === 'SEM_PEDIDO' && c.mesa.numero >= 9)).toEqual([]);
    await enviar(610);
    await enviar(640);
    const avisos = (await chamadosAna()).filter((c) => c.tipo === 'SEM_PEDIDO' && c.mesa.numero >= 9);
    expect(avisos.map((c) => c.mesa.numero)).toEqual([9]);
    // Atendido não volta a avisar na mesma conta.
    await http().post(`/equipe/chamados/${avisos[0].id}/resolver`).set('Cookie', ana).expect(200);
    await enviar(700);
    expect((await chamadosAna()).filter((c) => c.tipo === 'SEM_PEDIDO' && c.mesa.numero >= 9)).toEqual([]);
  });

  it('ocupação inválida dá 422', async () => {
    await http()
      .post('/integracao/camera/sincronizar')
      .set('Authorization', `Bearer ${chave}`)
      .send({ eventos: [], ocupacao: [{ mesa: 5, pessoas: -1, tempoSeg: 0 }] })
      .expect(422);
  });
});
