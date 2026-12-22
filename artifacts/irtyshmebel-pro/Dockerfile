FROM node:24-slim AS build

WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.26.1 --activate

COPY . .
RUN pnpm install --frozen-lockfile \
    --filter @workspace/api-server... \
    --filter @workspace/irtyshmebel-pro...
RUN pnpm --filter @workspace/api-server run build
RUN PORT=8080 BASE_PATH=/ pnpm --filter @workspace/irtyshmebel-pro run build

FROM node:24-slim AS runtime
ENV NODE_ENV=production \
    PORT=8080 \
    FURNITURE_WEB_DIR=/app/artifacts/irtyshmebel-pro/dist/public
WORKDIR /app
COPY --from=build /app /app
EXPOSE 8080
CMD ["node", "--enable-source-maps", "artifacts/api-server/dist/index.mjs"]
