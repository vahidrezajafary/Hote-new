FROM oven/bun:1.3.3 AS build
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile
COPY . .
ARG PUBLIC_AUTH_KEY=runtime-configured
ENV VITE_STANDALONE=true NITRO_PRESET=node-server VITE_SUPABASE_URL=/supabase VITE_SUPABASE_PUBLISHABLE_KEY=$PUBLIC_AUTH_KEY
RUN bun run build && mkdir -p .output/server/node_modules && cp -R -L node_modules/ws .output/server/node_modules/ws

FROM node:22.16.0-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.output ./.output
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
