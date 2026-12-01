import request from 'supertest';
import { AppTeste, criarAppTeste, loginComo } from './app-teste';

type Pessoa = {
  id: string;
  nome: string;
  email: string;
  papel: string;
  ativo: boolean;
};

describe('config: equipe', () => {
  let t: AppTeste;
  let dono: string;
  const http = () => request(t.app.getHttpServer());
  const listar = async () =>
    (await http().get('/equipe/config/equipe').set('Cookie', dono).expect(200))
      .body as Pessoa[];

  beforeAll(async () => {
    t = await criarAppTeste();
    dono = await loginComo(t.app, 'dono@demo.com');
  });

  afterAll(async () => {
    await t.fechar();
  });

  it('garçom não acessa (403)', async () => {
    const ana = await loginComo(t.app, 'ana@demo.com');
    await http().get('/equipe/config/equipe').set('Cookie', ana).expect(403);
  });

  it('dono adiciona pessoa e ela entra com a senha definida', async () => {
    const res = await http()
      .post('/equipe/config/equipe')
      .set('Cookie', dono)
      .send({
        nome: 'Duda',
        email: 'Duda@Demo.com',
        papel: 'GARCOM',
        senha: 'senha-da-duda',
      })
      .expect(201);
    expect(res.body).toMatchObject({
      nome: 'Duda',
      email: 'duda@demo.com',
      papel: 'GARCOM',
      ativo: true,
    });
    await http()
      .post('/equipe/login')
      .send({ email: 'duda@demo.com', senha: 'senha-da-duda' })
      .expect(200);
  });

  it('e-mail repetido dá 409', async () => {
    await http()
      .post('/equipe/config/equipe')
      .set('Cookie', dono)
      .send({
        nome: 'X',
        email: 'ana@demo.com',
        papel: 'GARCOM',
        senha: '12345678',
      })
      .expect(409);
  });

  it('senha curta dá 422', async () => {
    await http()
      .post('/equipe/config/equipe')
      .set('Cookie', dono)
      .send({ nome: 'X', email: 'x@demo.com', papel: 'GARCOM', senha: '123' })
      .expect(422);
  });

  it('edita nome e papel; define nova senha', async () => {
    const bruno = (await listar()).find((p) => p.nome === 'Bruno')!;
    await http()
      .patch(`/equipe/config/equipe/${bruno.id}`)
      .set('Cookie', dono)
      .send({ nome: 'Bruno S.', papel: 'COZINHA' })
      .expect(200);
    await http()
      .post(`/equipe/config/equipe/${bruno.id}/senha`)
      .set('Cookie', dono)
      .send({ senha: 'nova-do-bruno' })
      .expect(204);
    const login = await http()
      .post('/equipe/login')
      .send({ email: 'bruno@demo.com', senha: 'nova-do-bruno' })
      .expect(200);
    expect(login.body).toMatchObject({ nome: 'Bruno S.', papel: 'COZINHA' });
  });

  it('desativar tira do turno e corta o acesso; reativar volta', async () => {
    const ana = await loginComo(t.app, 'ana@demo.com');
    await http()
      .patch('/equipe/turno')
      .set('Cookie', ana)
      .send({ emTurno: true })
      .expect(200);
    const id = (await listar()).find((p) => p.nome === 'Ana')!.id;
    await http()
      .post(`/equipe/config/equipe/${id}/desativar`)
      .set('Cookie', dono)
      .expect(200);
    await http().get('/equipe/eu').set('Cookie', ana).expect(401);
    const a = await t.prisma.usuario.findUniqueOrThrow({ where: { id } });
    expect(a.emTurno).toBe(false);
    await http()
      .post(`/equipe/config/equipe/${id}/reativar`)
      .set('Cookie', dono)
      .expect(200);
  });

  it('não deixa o restaurante sem dono ativo (409)', async () => {
    const eu = (await listar()).find((p) => p.papel === 'DONO')!;
    await http()
      .post(`/equipe/config/equipe/${eu.id}/desativar`)
      .set('Cookie', dono)
      .expect(409);
    await http()
      .patch(`/equipe/config/equipe/${eu.id}`)
      .set('Cookie', dono)
      .send({ papel: 'GARCOM' })
      .expect(409);
  });

  it('id de outro restaurante ou malformado dá 404', async () => {
    await http()
      .post(
        '/equipe/config/equipe/00000000-0000-0000-0000-000000000000/desativar',
      )
      .set('Cookie', dono)
      .expect(404);
    await http()
      .post('/equipe/config/equipe/nao-e-id/desativar')
      .set('Cookie', dono)
      .expect(404);
  });
});
