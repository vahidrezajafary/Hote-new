FROM node:22.16.0-bookworm-slim
WORKDIR /service
COPY link-core /usr/local/bin/link-core
RUN chmod 755 /usr/local/bin/link-core && mkdir /state && chown node:node /state
COPY *.mjs LICENSE provenance.json ./
USER node
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s CMD node -e "fetch('http://127.0.0.1:9091/control').then(r=>process.exit(r.status===401?0:1)).catch(()=>process.exit(1))"
CMD ["node","server.mjs"]
