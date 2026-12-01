FROM node:24.22.3-bookworm@sha256:49f7adaf9f1574bc45c20ea317139b39a59d7e758d0e93745e112fd85cb42623 AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN openssl version && npm ci --workspace @liquiverde/api --include-workspace-root --no-audit --no-fund
COPY apps/api/tsconfig.json apps/api/prisma.config.ts ./apps/api/
COPY apps/api/prisma ./apps/api/prisma
COPY apps/api/src ./apps/api/src
RUN npm run generate && npm run build --workspace @liquiverde/api \
    && mkdir /native-libsql && cp -a node_modules/@libsql/linux-*-gnu* /native-libsql/

FROM node:24.22.3-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS patched-node
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends --only-upgrade \
        libpam-modules libpam-modules-bin libpam-runtime libpam0g libzstd1 zlib1g \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -o node -g node -m 0750 /app/storage \
    && install -o node -g node -m 0640 /dev/null /app/storage/.volume

FROM patched-node AS initialize
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*
COPY --from=build /app ./
COPY data/products.json ./data/products.json
ENV CHECKPOINT_DISABLE=1 PRISMA_HIDE_UPDATE_MESSAGE=1
USER node
CMD ["sh", "-ec", "npm run migrate && exec npm run seed --workspace @liquiverde/api -- --initialize"]

FROM node:24.22.3-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS runtime-dependencies
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm ci --workspace @liquiverde/api --omit=dev --omit=optional --omit=peer --ignore-scripts --no-audit --no-fund

FROM patched-node AS runtime
ENV NODE_ENV=production
RUN rm -rf /usr/local/lib/node_modules/npm \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx
COPY --from=runtime-dependencies /app/node_modules ./node_modules
COPY --from=build /native-libsql/ ./node_modules/@libsql/
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
USER node
RUN node -e "require('@prisma/client'); require('libsql')" \
    && test ! -e node_modules/prisma && test ! -e node_modules/@prisma/config && test ! -e node_modules/effect
EXPOSE 3000
CMD ["node", "apps/api/dist/main.js"]
