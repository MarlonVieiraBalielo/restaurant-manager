# Cabeçalhos de segurança. Incluído no server E em cada location que tem
# add_header próprio (no nginx, um add_header no location anula os de cima).
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
# Câmera/microfone/localização: ninguém. NFC (ler etiqueta da mesa): só o próprio site.
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), nfc=(self)" always;
# Só recursos do próprio site; vídeos/imagens podem vir de https (CDN futura).
# connect-src inclui wss: para o socket.io. 'unsafe-inline' só em estilos
# (React usa style={{...}}); scripts nunca inline.
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' blob: https:; font-src 'self' data:; connect-src 'self' wss:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" always;
