FROM node:24.22.1-bookworm-slim AS base

WORKDIR /app
RUN npm install --global pnpm@12.11.2 \
    && chown node:node /app

FROM base AS backend

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -o node -g node /app/storage

COPY backend/package.json backend/pnpm-lock.yaml backend/pnpm-workspace.yaml backend/prisma.config.ts ./
COPY backend/tsconfig.json backend/tsconfig.build.json ./
COPY --chown=node:node backend/src ./src
USER node
RUN pnpm ci && pnpm run build

CMD ["sh", "-ec", "node node_modules/prisma/build/index.js migrate deploy && exec node dist/main.js"]

FROM base AS frontend

COPY frontend/package.json frontend/pnpm-lock.yaml ./
USER node
RUN pnpm ci

COPY frontend/index.html frontend/tsconfig.json frontend/vite.config.ts ./
COPY frontend/public ./public
COPY frontend/src ./src
RUN pnpm run build

CMD ["pnpm", "run", "preview", "--host", "0.0.0.0", "--strictPort"]
