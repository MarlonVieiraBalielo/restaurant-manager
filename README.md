# Cardápio Digital

O cliente abre o cardápio pela etiqueta da mesa, envia pedidos e acompanha o preparo. A equipe usa outro app para atender o salão, tocar a fila da cozinha e do bar, fechar contas e cuidar do estoque.

## Primeira execução

Rode os comandos na raiz do projeto.

1. Instale as dependências com `pnpm install`.
2. Suba o Postgres com `pnpm db:up`. Ele atende em `localhost:5433`, com os bancos `cardapio` e `cardapio_test`.
3. Copie `.env.example` para `apps/api/.env` e `apps/api/.env.test.example` para `apps/api/.env.test`.
4. Prepare o banco com `pnpm --filter api exec prisma migrate dev && pnpm --filter api db:seed`. O seed troca os tokens das mesas. Use os comandos de demonstração abaixo para acrescentar cenários a um banco de desenvolvimento existente.
5. Inicie com `pnpm --filter api start:dev` e confira `http://localhost:3000/health`.

## Cardápio e equipe

Em terminais separados, rode `pnpm dev:api` (se a API estiver parada), `pnpm dev:cliente` e `pnpm dev:equipe`.

Para pegar o token de uma mesa:

```sh
docker compose exec postgres psql -U cardapio -d cardapio -c 'select numero, token from "Mesa" order by numero'
```

- No computador, abra `http://localhost:5173/m/<token>`. No celular, use `http://<ip-do-computador>:5173/m/<token>` na mesma rede Wi-Fi. O endereço aparece como “Network” no terminal do cliente.
- No app da equipe (`http://localhost:5174`), entre como `ana@demo.com` ou `bruno@demo.com` para atender o salão, ou como `dono@demo.com` para gerenciar a casa. A senha da demo é `demo1234`.
- Ligue “Em turno” para receber chamados. Sem ninguém em turno, o chamado vai para todos. Abra a mesa pela etiqueta, pelo chamado ou por “Todas as mesas”.
- Pelo terminal, use `pnpm garcom chamados` e `pnpm garcom confirmar 7` para simular o atendimento.

## Cozinha e bar

No banco de desenvolvimento, rode `pnpm --filter api dev:etapa3`. O comando cria o acesso `cozinha@demo.com` (senha `demo1234`) e encaminha Bebidas para o Bar.

Abra o app da equipe no tablet ou na TV. Escolha a estação e toque em “Ativar som”. O aparelho lembra a estação. Toque nos itens para avançar de “Na fila” a “Preparando” e “Pronto”, ou use as ações no cartão. Confirme os pedidos cancelados com “Ok”. O gerente acessa a mesma fila pelo atalho “Produção”.

O garçom confirma o primeiro pedido da mesa e o primeiro de cada celular novo. Os demais vão direto para a produção e podem ser cancelados pelo garçom nos primeiros dois minutos. Quando a estação termina, o salão recebe o aviso de pedido pronto.

## Conta

Rode `pnpm --filter api dev:conta` no banco de desenvolvimento para habilitar serviço de 10% e couvert de R$ 15 por pessoa. O serviço vem marcado. O couvert é opcional.

Na mesa, toque em “Fechar conta”, confira os itens e selecione Cartão, Pix ou Dinheiro. Faça a cobrança e a divisão na maquininha. O fechamento no app dá baixa e libera a mesa. Confirme ou recuse pedidos pendentes antes de fechar. Se um pedido entrar durante a conferência, confira o total atualizado. No celular do cliente, “Voltar ao cardápio” abre uma nova conta.

```sh
pnpm garcom fechar 7 pix
pnpm garcom fechar 7 cartao --couvert 2
pnpm garcom fechar 7 dinheiro --sem-servico
```

## Estoque

`pnpm --filter api dev:estoque` prepara fornecedores, itens e receitas de exemplo sem sobrescrever as quantidades já contadas.

- Venda e perda entram no histórico do item. A cozinha lança quebras e descartes em “Avisar perda” e tem 10 minutos para desfazer o último lançamento.
- Em Estoque, gere a lista de compras, ajuste as quantidades e salve. Baixe a planilha ou envie pelo WhatsApp. Ao receber a entrega, confira as quantidades em “Chegou compra”.
- Quando um ingrediente acaba, o gerente vê os pratos afetados e decide quais marcar como esgotados.

## Metas e alertas

- `pnpm --filter api dev:paineis` preenche metas e tempos que ainda estão em branco. O painel usa os pedidos reais do ambiente. Alterne entre “Hoje” e “Semana” para acompanhar o salão. Na produção, “Hoje” abre o resumo da estação.
- Na Central, acompanhe mesas paradas, chamados sem resposta, pedidos atrasados, filas e estoque. O alerta entra após um minuto com a condição ativa e sai quando ela passa. Em “Limites”, escolha quais alertas receber e ajuste os que têm limite configurável.
- `pnpm --filter api dev:central` monta um cenário com mesas, chamados e pedidos parados. Os alertas aparecem em cerca de um minuto. `pnpm --filter api dev:central --limpar` remove o cenário e restaura os turnos e o estoque que ele alterou.

## Vídeos dos pratos

Salve os arquivos em `apps/cliente/videos-brutos/<slug>.mp4`. Exemplos de slug: `mix-da-casa`, `pizza-margherita`, `parmegiana-da-casa`, `picanha-na-chapa`, `chopp-500ml` e `petit-gateau`.

Com FFmpeg instalado, rode `node apps/cliente/scripts/preparar-videos.mjs` para gerar vídeos verticais de até 12 segundos e suas capas. Para a demo sem gravações, rode `node apps/cliente/scripts/preparar-videos.mjs --placeholder`.

## Celular com HTTPS

Push, instalação e leitura de etiquetas por Web NFC usam HTTPS. No painel do Tailscale, habilite MagicDNS e HTTPS Certificates. Com `pnpm dev:cliente` e `pnpm dev:equipe` rodando, publique os apps na tailnet:

```sh
tailscale serve --bg --https=443 http://localhost:5173
tailscale serve --bg --https=8443 http://localhost:5174
```

- Cliente: `https://<máquina>.<tailnet>.ts.net/m/<token>`.
- Equipe: `https://<máquina>.<tailnet>.ts.net:8443`. O cardápio encaminha quem já entrou como equipe.
- Para ativar push, rode `pnpm --filter api vapid`, copie as três linhas `VAPID_*` para `apps/api/.env` e reinicie a API. Entre no app da equipe e toque em “Ativar notificações”. No iPhone, instale primeiro com “Adicionar à Tela de Início”.

Para gerar o ícone do app:

```sh
ffmpeg -f lavfi -i "color=c=0xff5a1f:s=512x512" -frames:v 1 -vf "drawtext=text='E':fontcolor=white:fontsize=307:x=(w-text_w)/2:y=(h-text_h)/2:fontfile='C\:/Windows/Fonts/arialbd.ttf'" apps/equipe/public/icone-512.png
```

## Servidor marnessa

Monte as imagens no PC e envie por SSH:

```sh
docker build -f deploy/Dockerfile --target api -t cardapio-api .
docker build -f deploy/Dockerfile --target web -t cardapio-web --build-arg VITE_EQUIPE_URL=https://cardapio-garcom.devyank.com.br .
docker save cardapio-api cardapio-web | gzip -1 | ssh marnessa@100.105.122.90 "gunzip | docker load"
ssh marnessa@100.105.122.90 "cd ~/cardapio && docker compose up -d"
```

O servidor usa `~/cardapio/docker-compose.yml` (cópia de `deploy/docker-compose.yml`) e guarda as chaves em `~/cardapio/.env`. A API aplica as migrações ao subir. O banco de produção usa o contêiner `cardapio-db-1` e o volume `cardapio_dados`.

O túnel da Cloudflare aponta para `http://localhost:8160`. Em `devyank.com.br`, o cardápio usa o subdomínio `cardapio`. O app da equipe responde em `cardapio-garcom`, `cardapio-cozinha`, `cardapio-gerente` e `cardapio-equipe`, com login por endereço.
