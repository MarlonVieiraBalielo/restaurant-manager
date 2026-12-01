client_max_body_size 10m;
include /etc/nginx/conf.d/seguranca.inc;

# Envio de vídeo do prato: até 100 MB (o resto continua com 10 MB).
location ~ ^/api/equipe/config/cardapio/pratos/[^/]+/video$ {
  client_max_body_size 110m;
  proxy_read_timeout 5m;
  rewrite ^/api/(.*)$ /$1 break;
  proxy_pass http://api;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto https;
  proxy_set_header X-Real-IP $ip_cliente;
}

location /api/ {
  proxy_pass http://api/;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto https;
  # IP real do cliente para o limite de tentativas da API (ver $ip_cliente).
  proxy_set_header X-Real-IP $ip_cliente;
}

location /socket.io/ {
  proxy_pass http://api;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection $connection_upgrade;
  proxy_set_header Host $host;
  proxy_set_header X-Real-IP $ip_cliente;
  proxy_read_timeout 1h;
}

# Arquivos enviados (logo, fotos): nome com hash, cache eterno, sem listagem.
location /arquivos/ {
  alias /srv/arquivos/;
  autoindex off;
  expires 1y;
  include /etc/nginx/conf.d/seguranca.inc;
  add_header Cache-Control "public, immutable";
}

# Arquivos com hash no nome: cache longo.
location /assets/ {
  expires 1y;
  include /etc/nginx/conf.d/seguranca.inc;
  add_header Cache-Control "public, immutable";
  try_files $uri =404;
}

# Service worker e manifest: sempre a versão nova.
location ~ ^/(sw\.js|manifest\.webmanifest)$ {
  include /etc/nginx/conf.d/seguranca.inc;
  add_header Cache-Control "no-cache";
  try_files $uri =404;
}

# SPA: rota desconhecida cai no index.html.
location / {
  include /etc/nginx/conf.d/seguranca.inc;
  add_header Cache-Control "no-cache";
  try_files $uri $uri/ /index.html;
}
