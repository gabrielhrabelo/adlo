FROM node:24.22.1-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -o node -g node /app/storage

COPY package.json prisma.config.ts ./
COPY src/prisma/schema.prisma ./src/prisma/
COPY src/prisma/migrations ./src/prisma/migrations
COPY .runtime/node_modules ./node_modules
COPY dist ./dist

USER node

CMD ["sh", "-ec", "node node_modules/prisma/build/index.js migrate deploy && exec node dist/main.js"]
