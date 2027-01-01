# syntax=docker/dockerfile:1
# Multi-stage build for the party-games monorepo.
# Targets: `realtime` (Colyseus server, port 2567; the default/last stage) and `web` (Next.js, port 3000).

FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    NEXT_TELEMETRY_DISABLED=1 \
    TURBO_TELEMETRY_DISABLED=1
RUN npm install -g pnpm@12.31.0
WORKDIR /app

# ---------- Dependencies (cached while manifests don't change) ----------
FROM base AS deps
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/web/package.json apps/web/
COPY apps/realtime/package.json apps/realtime/
COPY packages/protocol/package.json packages/protocol/
COPY packages/game-sdk/package.json packages/game-sdk/
COPY packages/ui/package.json packages/ui/
COPY packages/characters/package.json packages/characters/
COPY packages/dice/package.json packages/dice/
COPY games/bowling/package.json games/bowling/
COPY games/caleidoscopio/package.json games/caleidoscopio/
COPY games/dobradinha/package.json games/dobradinha/
COPY games/dungeon-brawl/package.json games/dungeon-brawl/
COPY games/rei-das-lendas/package.json games/rei-das-lendas/
COPY games/table-tennis/package.json games/table-tennis/
COPY games/bingo/package.json games/bingo/
COPY games/tijolinhos/package.json games/tijolinhos/
COPY games/trivia/package.json games/trivia/
COPY games/ventania/package.json games/ventania/
COPY games/elemental-cards/package.json games/elemental-cards/
COPY games/last-one/package.json games/last-one/
COPY games/andarilhos/package.json games/andarilhos/
COPY games/porto-sino/package.json games/porto-sino/
COPY games/poker/package.json games/poker/
COPY games/truco/package.json games/truco/
COPY games/rota-estelar/package.json games/rota-estelar/
COPY games/magnatas/package.json games/magnatas/
COPY games/ultima-sirene/package.json games/ultima-sirene/
COPY games/most-likely/package.json games/most-likely/
COPY games/symbol-match/package.json games/symbol-match/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm config set store-dir /pnpm/store && pnpm install --frozen-lockfile

# ---------- Build ----------
FROM deps AS build
COPY . .
# Public env vars are inlined in the browser bundle at build time.
# Leave them empty for LAN play: the browser derives ws://<host>:2567 from the page URL.
ARG NEXT_PUBLIC_REALTIME_URL=""
ARG NEXT_PUBLIC_PUBLIC_URL=""
ENV NEXT_PUBLIC_REALTIME_URL=$NEXT_PUBLIC_REALTIME_URL \
    NEXT_PUBLIC_PUBLIC_URL=$NEXT_PUBLIC_PUBLIC_URL
RUN pnpm turbo run build --filter=web --filter=realtime

# ---------- Build (realtime only: lighter, used by Render's free plan) ----------
FROM deps AS build-realtime
COPY . .
RUN pnpm turbo run build --filter=realtime

# ---------- Web app ----------
FROM build AS web
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
WORKDIR /app/apps/web
CMD ["pnpm", "exec", "next", "start", "--hostname", "0.0.0.0", "--port", "3000"]

# ---------- Realtime server (LAST stage = default target, e.g. on Render) ----------
FROM build-realtime AS realtime
ENV NODE_ENV=production PORT=2567
EXPOSE 2567
WORKDIR /app/apps/realtime
CMD ["node", "dist/index.js"]
