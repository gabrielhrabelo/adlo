# ADLO

Compilação e execução local.

## Requisitos para compilação manual

O ADLO não vem com instaladores. A instalação do Node.js e do pnpm,
a compilação e a execução abaixo são feitas pelo terminal.

Para compilar e rodar o backend e o frontend, use Node.js 24 e pnpm
12.11.2. O pnpm baixa as dependências do registro npm na primeira
instalação.

Você pode compilar antes de subir o PostgreSQL 17. Para rodar o banco,
use Docker Engine no Linux ou Docker Desktop em modo de contêineres
Linux no Windows.

Comece na pasta que contém backend/ e frontend/. No ZIP de entrega,
ela se chama `adlo/`.

## Linux (Bash)

1. Abra o Bash na pasta do código. Use o `curl` para instalar o nvm e,
   com ele, o Node.js 24. O Node.js já vem com o npm, que instala o pnpm.

   ```bash
   export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
   mkdir -p "$NVM_DIR"
   curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh | bash
   source "$NVM_DIR/nvm.sh"
   nvm install 24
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
   nano .env
   ```

   Na `DATABASE_URL`, use a senha que você escolheu para o banco.
   Preencha `JWT_SECRET` conforme a seção [Segredos do backend](#segredos-do-backend).
   Mantenha `PORT=3333` para usar a configuração padrão do frontend.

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
   nvm use 24
   cd frontend
   pnpm run preview
   ```

   No navegador, acesse o endereço que o Vite mostrar (geralmente
   `http://localhost:4173`) e entre com o e-mail e a senha que você cadastrou.

## Windows (PowerShell)

1. Abra o PowerShell e instale o fnm pelo WinGet.

   ```powershell
   winget install --id Schniz.fnm --exact --source winget
   ```

   Feche o terminal e abra um novo PowerShell na pasta do código. Ative
   o fnm, instale o Node.js 24 e use o npm para instalar o pnpm.

   ```powershell
   fnm env --shell powershell | Out-String | Invoke-Expression
   fnm install 24
   fnm use 24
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
   notepad.exe .env
   ```

   Na `DATABASE_URL`, use a senha que você escolheu para o banco.
   Preencha `JWT_SECRET` conforme a seção [Segredos do backend](#segredos-do-backend).
   Mantenha `PORT=3333` para usar a configuração padrão do frontend.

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
   fnm env --shell powershell | Out-String | Invoke-Expression
   fnm use 24
   Set-Location .\frontend
   pnpm.cmd run preview
   ```

   No navegador, acesse o endereço que o Vite mostrar (geralmente
   `http://localhost:4173`) e entre com o e-mail e a senha que você cadastrou.

## Segredos do backend

Gere um valor aleatório de pelo menos 32 caracteres no seu gerenciador de
senhas e cole em `JWT_SECRET` no `.env`. Se tiver OpenSSL, você também pode
gerar esse valor com `openssl rand -hex 32`.

`DOCUMENTOS_SECRET` é opcional no uso local. Para preenchê-lo, gere outro
valor aleatório. Se deixar o campo vazio, o backend deriva a chave dos
documentos a partir de `JWT_SECRET`.

## Banco de dados com Docker

Com o Docker em execução, rode este comando no Bash ou no PowerShell. O
PostgreSQL cria o banco `adlo`, e o Docker publica a porta apenas no seu
computador. Os dados ficam no volume `adlo-postgres-data`.
Troque `SUA_SENHA` pela senha que você escolheu para o banco.

```sh
docker run -d --name adlo-postgres -p 127.0.0.1:5432:5432 -e POSTGRES_USER=adlo -e 'POSTGRES_PASSWORD=SUA_SENHA' -e POSTGRES_DB=adlo -v adlo-postgres-data:/var/lib/postgresql/data postgres:17
```

No `backend/.env`, preencha a URL com a mesma senha. Se ela tiver
caracteres reservados, como `@`, `#` ou `%`, use a forma codificada na URL.

```dotenv
DATABASE_URL=postgresql://adlo:SUA_SENHA@127.0.0.1:5432/adlo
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

## Alternativa com Docker Compose

1. Instale o Docker com Compose. No Windows, use o Docker Desktop em
   modo de contêineres Linux.
2. Na pasta do projeto, entre em `docker/local` e copie `.env.example`
   para `.env`.

   ```bash
   cd docker/local
   cp .env.example .env
   ```

   No PowerShell, use `Copy-Item .env.example .env` para fazer a cópia.
3. Abra o `.env` e preencha `POSTGRES_PASSWORD` com uma senha sua, usando
   letras e números para que funcione também na URL do banco. Preencha
   `JWT_SECRET` conforme a seção [Segredos do backend](#segredos-do-backend).
4. Ainda em `docker/local`, suba a aplicação.

   ```sh
   docker compose up --build -d --wait
   ```

   O Compose compila o backend e o frontend, inicia o PostgreSQL e
   espera os serviços ficarem prontos. O backend aplica as migrações na
   inicialização. Você só precisa do Docker na máquina para esse fluxo.
5. No primeiro uso, troque o nome, o e-mail e a senha do exemplo para
   criar sua conta de advogado. Use uma senha com pelo menos oito
   caracteres, incluindo letra e número.

   ```sh
   docker compose exec backend node dist/scripts/create-user.js 'Nome do advogado' 'email@exemplo.com' 'SUA_SENHA_DE_ACESSO'
   ```

   Abra `http://localhost:4173` e entre com o e-mail e a senha que cadastrou.

Use `docker compose down` na pasta `docker/local` para parar a aplicação.
Os volumes do banco e dos documentos são reaproveitados na próxima execução.
