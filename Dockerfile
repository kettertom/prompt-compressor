# MCP server for prompt-compressor (stdio transport).
# Used by Glama to run and inspect the server; also works locally:
#   docker build -t prompt-compressor-mcp . && docker run -i --rm prompt-compressor-mcp
FROM node:22-alpine

WORKDIR /app
COPY src/mcp-package/package.json src/mcp-package/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY src/mcp-package/index.js src/mcp-package/bin.js ./

USER node
ENTRYPOINT ["node", "bin.js"]
