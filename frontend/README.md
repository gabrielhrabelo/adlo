# ADLO Web

Frontend do ADLO, feito com React, TypeScript e Vite.

## Desenvolvimento

Inicie o backend conforme o README da raiz. As chamadas do navegador usam `/api`. O Vite encaminha esse prefixo para `http://127.0.0.1:3333` durante desenvolvimento e preview. Caso o backend rode em outro endereço, defina `API_PROXY_TARGET` no ambiente do Vite ou em `frontend/.env.local`.

```bash
cd frontend
pnpm ci
pnpm dev
```

## Build

```bash
npm run build
pnpm preview
```
