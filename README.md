# ADLO

Compilação, execução local e implantação com Docker Compose.

## Docker Compose no EC2

Use Docker com o comando `docker compose` na instância EC2. O Compose
sobe o PostgreSQL 17, o backend Fastify e o Caddy, que serve o frontend
por HTTPS. Para executar localmente, siga as instruções de Linux ou Windows abaixo.

1. Em Linux ou no WSL, compile o backend e o frontend e prepare as
   dependências de produção do backend. A imagem usa `backend/dist/` e
   `backend/.runtime/node_modules/`. O Caddy serve `frontend/dist/`.
   Siga os comandos do [guia de implantação no EC2](docs/implantacao-ec2.md)
   para gerar e transferir esses arquivos.
2. No EC2, copie o `.env.example` da raiz para `~/crm/.env`. Defina
   `CRM_HOST` com o Elastic IP, gere três valores independentes com
   `openssl rand -hex 32` para `POSTGRES_PASSWORD`, `JWT_SECRET` e
   `DOCUMENTOS_SECRET` e libere as portas TCP 80 e 443 no grupo de segurança.
3. Inicie os serviços na pasta `~/crm`.

   ```bash
   docker compose config --quiet
   docker compose up -d --build --wait
   docker compose ps
   ```

   O backend aplica as migrações na inicialização. Em uma instalação nova,
   crie o primeiro advogado conforme o guia e acesse `https://<elastic-ip>/`.

## Requisitos

Use Node.js 24 e pnpm 12.11.2. A primeira instalação precisa de acesso
ao registro npm para baixar as dependências. Para iniciar a aplicação,
use PostgreSQL 17, a versão usada pelo projeto no Docker Compose.
Você pode compilar o código antes de configurar o banco.

Execute os comandos a partir da pasta que contém backend/ e frontend/.
No ZIP de entrega, essa pasta é `adlo/`.


## Linux (Bash)

1. Instale o Node.js 24 com npm. Abra o terminal na pasta do código.

   ```bash
   npm install --global pnpm@12.11.2
   node --version
   pnpm --version
   ```

2. Instale as dependências e compile o backend e o frontend.

   ```bash
   cd backend
   pnpm ci
   pnpm run build

   cd ../frontend
   pnpm ci
   pnpm run build
   ```

   O ponto de entrada do backend é backend/dist/main.js.
   Os arquivos do frontend ficam em frontend/dist/.

3. Para rodar a aplicação, prepare o PostgreSQL conforme a seção
   "Banco de dados". No mesmo terminal, volte ao backend e crie o .env.

   ```bash
   cd ../backend
   cp .env.example .env
   node -e "for (const k of ['JWT_SECRET','DOCUMENTOS_SECRET']) console.log(k+'='+require('node:crypto').randomBytes(32).toString('hex'))"
   nano .env
   ```

   Ajuste DATABASE_URL com os dados do seu PostgreSQL e preencha
   JWT_SECRET e DOCUMENTOS_SECRET com os valores gerados. Mantenha
   PORT=3333 para usar a configuração padrão do frontend.

4. Aplique as migrações com o banco em execução. Em uma instalação nova,
   crie o primeiro usuário advogado com seu nome e e-mail.

   ```bash
   pnpm exec prisma migrate deploy
   read -rsp 'Senha do primeiro usuário: ' senha
   printf '\n'
   pnpm run user:create "Nome do advogado" "email@exemplo.com" "$senha"
   unset senha
   ```

   A senha precisa ter pelo menos oito caracteres, com letra e número.
   Depois, inicie o backend.

   ```bash
   pnpm start
   ```

5. Abra outro terminal na pasta do código para servir o frontend compilado.

   ```bash
   cd frontend
   pnpm run preview
   ```

   Abra o endereço mostrado pelo Vite, normalmente http://localhost:4173.


## Windows (PowerShell)

1. Instale o Node.js 24 com npm. Abra o PowerShell na pasta do código.

   ```powershell
   npm.cmd install --global pnpm@12.11.2
   node --version
   pnpm.cmd --version
   ```

2. Instale as dependências e compile o backend e o frontend.

   ```powershell
   Set-Location .\backend
   pnpm.cmd ci
   pnpm.cmd run build

   Set-Location ..\frontend
   pnpm.cmd ci
   pnpm.cmd run build
   ```

   O ponto de entrada do backend é backend\dist\main.js.
   Os arquivos do frontend ficam em frontend\dist\.

3. Para rodar a aplicação, prepare o PostgreSQL conforme a seção
   "Banco de dados". No mesmo PowerShell, volte ao backend e crie o .env.

   ```powershell
   Set-Location ..\backend
   Copy-Item .env.example .env
   node -e "for (const k of ['JWT_SECRET','DOCUMENTOS_SECRET']) console.log(k+'='+require('node:crypto').randomBytes(32).toString('hex'))"
   notepad.exe .env
   ```

   Ajuste DATABASE_URL com os dados do seu PostgreSQL e preencha
   JWT_SECRET e DOCUMENTOS_SECRET com os valores gerados. Mantenha
   PORT=3333 para usar a configuração padrão do frontend.

4. Aplique as migrações com o banco em execução. Em uma instalação nova,
   crie o primeiro usuário advogado. Informe o e-mail e a senha no prompt
   de credenciais e substitua "Nome do advogado" pelo nome do usuário.

   ```powershell
   pnpm.cmd exec prisma migrate deploy
   $credencial = Get-Credential -Message "Informe o e-mail e a senha do primeiro usuário"
   node dist/scripts/create-user.js "Nome do advogado" $credencial.UserName ($credencial.GetNetworkCredential().Password)
   Remove-Variable credencial
   ```

   A senha precisa ter pelo menos oito caracteres, com letra e número.
   Depois, inicie o backend.

   ```powershell
   pnpm.cmd start
   ```

5. Abra outro PowerShell na pasta do código para servir o frontend compilado.

   ```powershell
   Set-Location .\frontend
   pnpm.cmd run preview
   ```

   Abra o endereço mostrado pelo Vite, normalmente http://localhost:4173.


## Banco de dados

Se você já tem um PostgreSQL disponível, use um banco vazio e um usuário
com permissão para criar tabelas. Para uma instalação local, conecte-se ao
banco postgres como administrador pelo pgAdmin ou pelo psql e execute
cada comando separadamente. Troque TROQUE_ESTA_SENHA pela senha da conta
do banco.

```sql
CREATE ROLE adlo LOGIN PASSWORD 'TROQUE_ESTA_SENHA';
CREATE DATABASE adlo OWNER adlo;
```

Para esse exemplo, use a URL abaixo no backend/.env.

```dotenv
DATABASE_URL=postgresql://adlo:TROQUE_ESTA_SENHA@127.0.0.1:5432/adlo
```

Se a senha tiver caracteres reservados em URLs, como @, # ou %, use a
forma codificada na URL.

Os scripts SQL estão em backend/src/prisma/migrations/. Cada pasta
de migração contém um arquivo migration.sql. O comando
pnpm exec prisma migrate deploy, executado em backend, aplica as
migrações pendentes na ordem registrada pelo Prisma. No PowerShell,
use pnpm.cmd exec prisma migrate deploy.

O esquema fica em backend/src/prisma/schema.prisma e a configuração
do Prisma fica em backend/prisma.config.ts. A instalação de
dependências do backend gera o cliente Prisma a partir do esquema.
O script que cria o primeiro usuário está em
backend/src/scripts/create-user.ts.
