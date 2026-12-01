import request from 'supertest';
import { AppTeste, criarAppTeste, loginComo } from './app-teste';
import { venderPrato } from './vendas';

type PratoPublico = {
  id: string;
  nome: string;
  grupos: { id: string; opcoes: { id: string }[] }[];
};
type Cardapio = { categorias: { nome: string; pratos: PratoPublico[] }[] };

describe('cardápio: arquivados', () => {
  let t: AppTeste;
  let token: string;
  const http = () => request(t.app.getHttpServer());

  beforeAll(async () => {
    t = await criarAppTeste();
    token = (
      await t.prisma.mesa.findFirstOrThrow({
        where: { restauranteId: t.restauranteId, numero: 3 },
      })
    ).token;
  });

  afterAll(async () => {
    await t.fechar();
  });

  const publico = async () =>
    (await http().get(`/publico/mesas/${token}/cardapio`).expect(200))
      .body as Cardapio;

  it('prato, opção e categoria arquivados somem do público e do carrinho', async () => {
    const marg = await t.prisma.prato.findFirstOrThrow({
      where: { nome: 'Pizza Margherita' },
      include: { grupos: { include: { opcoes: true } } },
    });
    const g = marg.grupos
      .find((x) => x.nome === 'Tamanho')!
      .opcoes.find((o) => o.nome === 'G')!;
    const mix = await t.prisma.prato.findFirstOrThrow({
      where: { nome: 'Mix da Casa' },
    });
    await t.prisma.opcao.update({
      where: { id: g.id },
      data: { arquivada: true },
    });
    await t.prisma.prato.update({
      where: { id: mix.id },
      data: { arquivado: true },
    });
    const sobremesas = await t.prisma.categoria.findFirstOrThrow({
      where: { restauranteId: t.restauranteId, nome: 'Sobremesas' },
    });
    await t.prisma.categoria.update({
      where: { id: sobremesas.id },
      data: { arquivada: true },
    });

    const pub = await publico();
    expect(pub.categorias.map((c) => c.nome)).not.toContain('Sobremesas');
    const pratos = pub.categorias.flatMap((c) => c.pratos);
    expect(pratos.map((p) => p.nome)).not.toContain('Mix da Casa');
    const pm = pratos.find((p) => p.nome === 'Pizza Margherita')!;
    expect(pm.grupos.flatMap((x) => x.opcoes).map((o) => o.id)).not.toContain(
      g.id,
    );

    const celular = request.agent(t.app.getHttpServer());
    await celular.post(`/publico/mesas/${token}/entrar`).expect(200);
    const recusa = await celular
      .post(`/publico/mesas/${token}/carrinho/itens`)
      .send({ pratoId: mix.id, quantidade: 1 })
      .expect(422);
    expect(recusa.body).toEqual({ mensagem: 'Prato não encontrado' });
  });
});

type PratoLista = {
  id: string;
  nome: string;
  precoCentavos: number;
  precoPromocionalCentavos: number | null;
  arquivado: boolean;
  midiaStatus: string;
};
type CategoriaLista = {
  id: string;
  nome: string;
  estacao: string;
  arquivada: boolean;
  pratos: PratoLista[];
};

describe('cardápio: categorias e pratos', () => {
  let t: AppTeste;
  let dono: string;
  let token: string;
  const http = () => request(t.app.getHttpServer());
  const C = '/equipe/config/cardapio';
  const lista = async (arquivados = false) =>
    (
      await http()
        .get(`${C}${arquivados ? '?arquivados=1' : ''}`)
        .set('Cookie', dono)
        .expect(200)
    ).body as CategoriaLista[];
  const publicoNomes = async () =>
    (
      (await http().get(`/publico/mesas/${token}/cardapio`).expect(200))
        .body as Cardapio
    ).categorias.flatMap((c) => c.pratos.map((p) => p.nome));

  beforeAll(async () => {
    t = await criarAppTeste();
    dono = await loginComo(t.app, 'dono@demo.com');
    token = (
      await t.prisma.mesa.findFirstOrThrow({
        where: { restauranteId: t.restauranteId, numero: 4 },
      })
    ).token;
  });

  afterAll(async () => {
    await t.fechar();
  });

  it('garçom não acessa (403)', async () => {
    const ana = await loginComo(t.app, 'ana@demo.com');
    await http().get(C).set('Cookie', ana).expect(403);
  });

  it('lista categorias em ordem com os pratos', async () => {
    const cats = await lista();
    expect(cats.map((c) => c.nome)).toEqual([
      'Entradas',
      'Pizzas',
      'Pratos',
      'Bebidas',
      'Sobremesas',
    ]);
    expect(cats[0].pratos[0]).toMatchObject({
      midiaStatus: 'PRONTO',
      arquivado: false,
    });
  });

  it('cria categoria no fim e move para cima', async () => {
    const nova = await http()
      .post(`${C}/categorias`)
      .set('Cookie', dono)
      .send({ nome: 'Porções', estacao: 'Cozinha', tempoPreparoMin: 20 })
      .expect(201);
    const id = (nova.body as { id: string }).id;
    expect((await lista()).at(-1)?.nome).toBe('Porções');
    await http()
      .post(`${C}/categorias/${id}/mover`)
      .set('Cookie', dono)
      .send({ direcao: 'cima' })
      .expect(200);
    expect((await lista()).map((c) => c.nome).slice(-2)).toEqual([
      'Porções',
      'Sobremesas',
    ]);
  });

  it('cria prato, edita, troca de categoria e valida promoção', async () => {
    const cats = await lista();
    const porcoes = cats.find((c) => c.nome === 'Porções')!;
    const bebidas = cats.find((c) => c.nome === 'Bebidas')!;
    await http()
      .post(`${C}/pratos`)
      .set('Cookie', dono)
      .send({
        categoriaId: porcoes.id,
        nome: 'Batata',
        descricao: '',
        precoCentavos: 2000,
        precoPromocionalCentavos: 2000,
      })
      .expect(422);
    const criado = await http()
      .post(`${C}/pratos`)
      .set('Cookie', dono)
      .send({
        categoriaId: porcoes.id,
        nome: 'Batata frita',
        descricao: 'Porção grande',
        precoCentavos: 3200,
        precoPromocionalCentavos: 2900,
        destaque: true,
      })
      .expect(201);
    const id = (criado.body as { id: string }).id;
    expect(await publicoNomes()).toContain('Batata frita');
    await http()
      .patch(`${C}/pratos/${id}`)
      .set('Cookie', dono)
      .send({ nome: 'Batata rústica', categoriaId: bebidas.id })
      .expect(200);
    const depois = (await lista()).find((c) => c.nome === 'Bebidas')!;
    expect(depois.pratos.at(-1)?.nome).toBe('Batata rústica');
  });

  it('move prato dentro da categoria', async () => {
    const pizzas = (await lista()).find((c) => c.nome === 'Entradas')!;
    const [primeiro, segundo] = pizzas.pratos;
    await http()
      .post(`${C}/pratos/${segundo.id}/mover`)
      .set('Cookie', dono)
      .send({ direcao: 'cima' })
      .expect(200);
    const agora = (await lista()).find((c) => c.nome === 'Entradas')!;
    expect(agora.pratos.slice(0, 2).map((p) => p.id)).toEqual([
      segundo.id,
      primeiro.id,
    ]);
  });

  it('prato nunca vendido é apagado; vendido é arquivado e pode voltar', async () => {
    const porcoes = (await lista()).find((c) => c.nome === 'Porções')!;
    const novo = await http()
      .post(`${C}/pratos`)
      .set('Cookie', dono)
      .send({
        categoriaId: porcoes.id,
        nome: 'Mandioca',
        descricao: '',
        precoCentavos: 2500,
      })
      .expect(201);
    const novoId = (novo.body as { id: string }).id;
    await http()
      .delete(`${C}/pratos/${novoId}`)
      .set('Cookie', dono)
      .expect(200);
    expect(
      await t.prisma.prato.findUnique({ where: { id: novoId } }),
    ).toBeNull();

    const chopp = await t.prisma.prato.findFirstOrThrow({
      where: { nome: 'Chopp 500ml' },
    });
    await venderPrato(t, chopp.id);
    await http()
      .delete(`${C}/pratos/${chopp.id}`)
      .set('Cookie', dono)
      .expect(200);
    const arquivado = await t.prisma.prato.findUniqueOrThrow({
      where: { id: chopp.id },
    });
    expect(arquivado.arquivado).toBe(true);
    expect(await publicoNomes()).not.toContain('Chopp 500ml');
    const comArquivados = (await lista(true)).flatMap((c) => c.pratos);
    expect(comArquivados.find((p) => p.id === chopp.id)?.arquivado).toBe(true);
    const ativos = (await lista()).flatMap((c) => c.pratos).map((p) => p.id);
    expect(ativos).not.toContain(chopp.id);
    await http()
      .post(`${C}/pratos/${chopp.id}/restaurar`)
      .set('Cookie', dono)
      .expect(200);
    expect(await publicoNomes()).toContain('Chopp 500ml');
  });

  it('categoria com prato ativo não sai (409); vazia é apagada', async () => {
    const pizzas = (await lista()).find((c) => c.nome === 'Pizzas')!;
    await http()
      .delete(`${C}/categorias/${pizzas.id}`)
      .set('Cookie', dono)
      .expect(409);
    const vazia = await http()
      .post(`${C}/categorias`)
      .set('Cookie', dono)
      .send({ nome: 'Temporária', estacao: 'Bar' })
      .expect(201);
    const id = (vazia.body as { id: string }).id;
    await http()
      .delete(`${C}/categorias/${id}`)
      .set('Cookie', dono)
      .expect(200);
    expect(await t.prisma.categoria.findUnique({ where: { id } })).toBeNull();
  });

  it('id de outro restaurante ou malformado dá 404', async () => {
    await http()
      .patch(`${C}/pratos/00000000-0000-0000-0000-000000000000`)
      .set('Cookie', dono)
      .send({ nome: 'X' })
      .expect(404);
    await http()
      .delete(`${C}/categorias/nao-e-id`)
      .set('Cookie', dono)
      .expect(404);
  });
});
