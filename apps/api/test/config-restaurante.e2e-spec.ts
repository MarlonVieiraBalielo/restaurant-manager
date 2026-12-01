import request from 'supertest';
import sharp from 'sharp';
import { AppTeste, criarAppTeste, loginComo } from './app-teste';

describe('config: restaurante', () => {
  let t: AppTeste;
  let dono: string;
  const http = () => request(t.app.getHttpServer());

  beforeAll(async () => {
    t = await criarAppTeste();
    dono = await loginComo(t.app, 'dono@demo.com');
  });

  afterAll(async () => {
    await t.fechar();
  });

  it('garçom não acessa (403)', async () => {
    const ana = await loginComo(t.app, 'ana@demo.com');
    await http()
      .get('/equipe/config/restaurante')
      .set('Cookie', ana)
      .expect(403);
  });

  it('lê e salva; o cardápio público reflete', async () => {
    const atual = await http()
      .get('/equipe/config/restaurante')
      .set('Cookie', dono)
      .expect(200);
    expect(atual.body).toMatchObject({ nome: 'Cantina Demo' });
    await http()
      .patch('/equipe/config/restaurante')
      .set('Cookie', dono)
      .send({
        nome: 'Cantina Nova',
        wifiSsid: 'Cantina',
        wifiSenha: 'pizza123',
        couvertHabilitado: true,
        couvertCentavos: 1500,
      })
      .expect(200);
    const mesa = await t.prisma.mesa.findFirstOrThrow({
      where: { restauranteId: t.restauranteId },
    });
    const pub = await http().get(`/publico/mesas/${mesa.token}/cardapio`);
    expect(pub.body).toMatchObject({
      restaurante: { nome: 'Cantina Nova', wifi: { ssid: 'Cantina' } },
    });
  });

  it('Wi-Fi vazio remove; link do Google precisa ser https', async () => {
    await http()
      .patch('/equipe/config/restaurante')
      .set('Cookie', dono)
      .send({ wifiSsid: '' })
      .expect(200);
    const r = await t.prisma.restaurante.findUniqueOrThrow({
      where: { id: t.restauranteId },
    });
    expect(r.wifiSsid).toBeNull();
    await http()
      .patch('/equipe/config/restaurante')
      .set('Cookie', dono)
      .send({ googleAvaliacaoUrl: 'http://inseguro.com' })
      .expect(422);
  });

  it('logo: aceita PNG, devolve /arquivos/logos/*.webp e serve o arquivo', async () => {
    const png = await sharp({
      create: { width: 800, height: 600, channels: 3, background: '#8c2f2b' },
    })
      .png()
      .toBuffer();
    const res = await http()
      .post('/equipe/config/logo')
      .set('Cookie', dono)
      .attach('arquivo', png, 'logo.png')
      .expect(201);
    const { logoUrl } = res.body as { logoUrl: string };
    expect(logoUrl).toMatch(/^\/arquivos\/logos\/[\w-]+\.webp$/);
    const arquivo = await http()
      .get(logoUrl)
      .buffer(true)
      .parse((r, pronto) => {
        const partes: Buffer[] = [];
        r.on('data', (p: Buffer) => partes.push(p));
        r.on('end', () => pronto(null, Buffer.concat(partes)));
      })
      .expect(200);
    expect(arquivo.headers['x-content-type-options']).toBe('nosniff');
    const meta = await sharp(arquivo.body as Buffer).metadata();
    expect(meta).toMatchObject({ format: 'webp', width: 512, height: 512 });
  });

  it('logo: arquivo que não é imagem dá 422; garçom não envia (403)', async () => {
    await http()
      .post('/equipe/config/logo')
      .set('Cookie', dono)
      .attach('arquivo', Buffer.from('não sou imagem'), 'logo.png')
      .expect(422);
    const ana = await loginComo(t.app, 'ana@demo.com');
    await http()
      .post('/equipe/config/logo')
      .set('Cookie', ana)
      .attach('arquivo', Buffer.from('x'), 'logo.png')
      .expect(403);
  });

  it('remover logo volta para null', async () => {
    await http().delete('/equipe/config/logo').set('Cookie', dono).expect(200);
    const r = await t.prisma.restaurante.findUniqueOrThrow({
      where: { id: t.restauranteId },
    });
    expect(r.logoUrl).toBeNull();
  });
});
