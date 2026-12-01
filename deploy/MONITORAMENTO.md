# Monitoramento de produção

O serviço `monitor` verifica a API, a web interna, a URL pública opcional, a idade do último dump `cardapio-*.dump` concluído e o uso do sistema de arquivos montado em `/backups`. Cada item gera um alerta após duas falhas consecutivas e um aviso na primeira verificação bem-sucedida após o alerta. O monitor roda no servidor do cardápio. Uma queda do servidor ou da sua conexão com o Telegram impede o envio enquanto a conexão estiver indisponível.

## Criar o bot e descobrir o ID do chat

1. Abra o `@BotFather` no Telegram, envie `/newbot` e siga as instruções. Guarde o token recebido como uma senha. [Tutorial oficial do Telegram](https://core.telegram.org/bots/tutorial#obtain-your-bot-token).
2. Na conta do Marlon, abra uma conversa privada com o novo bot, toque em **Iniciar** e envie uma mensagem.
3. Em um terminal Bash privado, consulte `getUpdates` e copie o valor numérico de `result[].message.chat.id` da mensagem que você enviou. Se a lista estiver vazia, envie outra mensagem e consulte novamente. [Referência de getUpdates](https://core.telegram.org/bots/api#getupdates).

   ```bash
   read -rs -p 'Token do bot: ' token
   printf '\n'
   curl -fs "https://api.telegram.org/bot${token}/getUpdates"
   unset token
   ```

## Configurar no servidor

No `.env` ao lado do `docker-compose.yml`, preencha `MONITOR_TELEGRAM_TOKEN` com o token e `MONITOR_TELEGRAM_CHAT` com o ID do chat. `MONITOR_URL_PUBLICA` é opcional e pode apontar para `https://cardapio.devyank.com.br`. Se faltar o token ou o ID, os avisos ficam no log.

Na pasta do Compose de produção, com a imagem da API atualizada, aplique a configuração e acompanhe o log.

```sh
docker compose up -d
docker compose logs -f monitor
```

## Testar queda e recuperação

Faça o teste em uma janela de manutenção, pois parar a API afeta o cardápio. Com o monitor em execução e a API saudável, rode `docker compose stop api` e aguarde o alerta da API no Telegram e no log. As duas verificações levam cerca de dois minutos. Em seguida, execute `docker compose start api` e aguarde o aviso de normalização na próxima verificação bem-sucedida. Para consultar avisos anteriores, use `docker compose logs --tail=100 monitor`.
