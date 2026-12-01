# Backup

O serviço `backup` do `docker-compose.yml` faz, todo dia às 03:30 (horário de Brasília):

- `backups/cardapio-AAAA-MM-DD_HHMM.dump` — o banco inteiro (`pg_dump`, formato custom).
- `backups/arquivos-AAAA-MM-DD_HHMM.tar.gz` — logo, fotos e vídeos enviados.

Guarda os últimos 14 dias e apaga os mais velhos. Hora e dias mudam no `.env` com `BACKUP_HORA=03:30` e `BACKUP_DIAS=14`.

## Primeira vez no servidor

Copie `deploy/backup.sh` para `~/cardapio/backup.sh` (ao lado do `docker-compose.yml`) e suba:

```sh
cd ~/cardapio && docker compose up -d backup
docker compose exec backup sh /backup.sh agora   # testa na hora
ls -lh backups/
```

## Tire uma cópia de fora do servidor

Backup que fica só no servidor some junto com ele. Copie a pasta para outro lugar com frequência, por exemplo do seu PC:

```sh
scp -r marnessa@100.105.122.90:~/cardapio/backups ./backups-cardapio
```

## Restaurar

Banco (apaga o que está lá e volta para o dia do arquivo):

```sh
cd ~/cardapio
docker compose stop api
docker compose exec -T db pg_restore -U cardapio -d cardapio --clean --if-exists < backups/cardapio-AAAA-MM-DD_HHMM.dump
docker compose start api
```

Arquivos enviados:

```sh
docker run --rm -v cardapio_arquivos:/arquivos -v "$PWD/backups:/b" alpine \
  sh -c "tar xzf /b/arquivos-AAAA-MM-DD_HHMM.tar.gz -C /arquivos"
```

Antes de confiar no backup, teste a restauração uma vez num banco de teste (`createdb restauro_teste` + `pg_restore -d restauro_teste`).
