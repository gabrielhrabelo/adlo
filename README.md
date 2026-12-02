# ADLO

Compilação e execução local com PostgreSQL no Docker.

## Requisitos

Para compilar e rodar o backend e o frontend, use Node.js 24 e pnpm
12.11.2. O pnpm baixa as dependências do registro npm na primeira
instalação.

Você pode compilar antes de subir o PostgreSQL 17. Para rodar o banco,
use Docker Engine no Linux ou Docker Desktop em modo de contêineres
Linux no Windows.

Comece na pasta que contém backend/ e frontend/. No ZIP de entrega,
ela se chama `adlo/`.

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

3. Inicie o [PostgreSQL no Docker](#banco-de-dados-com-docker). No mesmo
   terminal, volte ao backend e crie o `.env`.

   ```bash
   cd ../backend
   cp .env.example .env
   node -e "for (const k of ['JWT_SECRET','DOCUMENTOS_SECRET']) console.log(k+'='+require('node:crypto').randomBytes(32).toString('hex'))"
   nano .env
   ```

   Copie a `DATABASE_URL` indicada na seção do banco e preencha
   `JWT_SECRET` e `DOCUMENTOS_SECRET` com os valores gerados. Mantenha
   `PORT=3333` para usar a configuração padrão do frontend.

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

5. Em outro terminal, abra a pasta do código e rode o frontend compilado.

   ```bash
   cd frontend
   pnpm run preview
   ```

   No navegador, acesse o endereço que o Vite mostrar (geralmente
   `http://localhost:4173`) e entre com o e-mail e a senha que você cadastrou.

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

3. Inicie o [PostgreSQL no Docker](#banco-de-dados-com-docker). No mesmo
   PowerShell, volte ao backend e crie o `.env`.

   ```powershell
   Set-Location ..\backend
   Copy-Item .env.example .env
   node -e "for (const k of ['JWT_SECRET','DOCUMENTOS_SECRET']) console.log(k+'='+require('node:crypto').randomBytes(32).toString('hex'))"
   notepad.exe .env
   ```

   Copie a `DATABASE_URL` indicada na seção do banco e preencha
   `JWT_SECRET` e `DOCUMENTOS_SECRET` com os valores gerados. Mantenha
   `PORT=3333` para usar a configuração padrão do frontend.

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

5. Em outra janela do PowerShell, abra a pasta do código e rode o frontend compilado.

   ```powershell
   Set-Location .\frontend
   pnpm.cmd run preview
   ```

   No navegador, acesse o endereço que o Vite mostrar (geralmente
   `http://localhost:4173`) e entre com o e-mail e a senha que você cadastrou.

## Banco de dados com Docker

Com o Docker em execução, rode este comando no Bash ou no PowerShell. O
PostgreSQL cria o banco `adlo`, e o Docker publica a porta apenas no seu
computador. Os dados ficam no volume `adlo-postgres-data`.

```sh
docker run -d --name adlo-postgres -p 127.0.0.1:5432:5432 -e POSTGRES_USER=adlo -e POSTGRES_PASSWORD=adlo_local -e POSTGRES_DB=adlo -v adlo-postgres-data:/var/lib/postgresql/data postgres:17
```

Use a URL abaixo no `backend/.env`.

```dotenv
DATABASE_URL=postgresql://adlo:adlo_local@127.0.0.1:5432/adlo
```

Se a porta `5432` já estiver em uso, troque o mapeamento por
`-p 127.0.0.1:5433:5432` e use a porta `5433` em `DATABASE_URL`.
Se você já tem um PostgreSQL disponível, também pode ajustar essa URL
para usar um banco vazio e um usuário com permissão para criar tabelas.

Antes de aplicar as migrações, confirme que o banco está aceitando conexões
via TCP. Se ainda estiver inicializando, aguarde alguns segundos e repita
o comando.

```sh
docker exec adlo-postgres pg_isready -h 127.0.0.1 -U adlo -d adlo
```

Use `docker stop adlo-postgres` para parar o banco e
`docker start adlo-postgres` para usar o mesmo contêiner na próxima sessão.

Cada pasta em backend/src/prisma/migrations/ contém um arquivo
migration.sql. Na pasta backend, rode pnpm exec prisma migrate deploy
para aplicar as migrações pendentes na ordem que o Prisma registrou.
No PowerShell, use pnpm.cmd exec prisma migrate deploy.

O esquema fica em backend/src/prisma/schema.prisma e a configuração
do Prisma fica em backend/prisma.config.ts. A instalação de
dependências do backend gera o cliente Prisma a partir do esquema.
O script que cria o primeiro usuário está em
backend/src/scripts/create-user.ts.
