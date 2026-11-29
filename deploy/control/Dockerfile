FROM node:22.16.0-bookworm-slim
WORKDIR /control
COPY server.mjs ./server.mjs
USER node
EXPOSE 9090
CMD ["node", "server.mjs"]
