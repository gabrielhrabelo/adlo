# Implantação no EC2

Compile no WSL, com a mesma arquitetura Linux do EC2. Execute a partir da raiz do repositório.

```bash
(cd frontend && pnpm ci && npm run build)
(cd backend && pnpm ci && npm run build)

runtime=$(mktemp -d)
cp backend/{package.json,pnpm-lock.yaml,pnpm-workspace.yaml,prisma.config.ts} "$runtime/"
mkdir -p "$runtime/src/prisma"
cp backend/src/prisma/schema.prisma "$runtime/src/prisma/"
(cd "$runtime" && pnpm ci --prod)
mkdir -p backend/.runtime
rsync -a --delete "$runtime/node_modules/" backend/.runtime/node_modules/
```

Envie `docker-compose.yml`, `Caddyfile`, `frontend/dist/` e os arquivos listados em `backend/.dockerignore` para os caminhos correspondentes em `~/crm` no EC2. O Dockerfile empacota os artefatos já compilados.

No EC2, crie `~/crm/.env` a partir do exemplo e restrinja a leitura com `chmod 600 .env`. Defina o Elastic IP em `CRM_HOST` e libere TCP 80 e 443 no grupo de segurança da instância. O Caddy valida o Elastic IP pela porta 80, renova o certificado Let's Encrypt e redireciona os acessos para HTTPS. O PostgreSQL e o Fastify usam a rede interna do Compose.

```bash
cd ~/crm
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
```

O backend aplica as migrações do Prisma na inicialização. `https://<elastic-ip>/api/healthz` verifica a conexão com o PostgreSQL. O Compose mantém os dados do banco, os documentos e os certificados em volumes nomeados.

Para transferir uma instalação existente, suba apenas o banco com `docker compose up -d --wait database` e restaure o dump do Neon em um banco vazio antes de iniciar o backend. Transfira também os arquivos do volume de documentos usado no Render, se houver. Preserve a chave de criptografia original em `DOCUMENTOS_SECRET`. Se o ambiente antigo usava `JWT_SECRET` para cifrar documentos, use o valor antigo de `JWT_SECRET` como `DOCUMENTOS_SECRET` no EC2. Confirme a migração e o acesso aos dados antes de trocar o endereço de produção.

Em uma instalação nova, crie o primeiro usuário advogado no EC2.

```bash
read -rsp 'Senha inicial: ' senha
printf '\n'
docker compose exec backend node dist/scripts/create-user.js 'Nome do advogado' 'email@exemplo.com' "$senha"
unset senha
```
