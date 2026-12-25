FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/server ./server
COPY --from=build --chown=node:node /app/shared ./shared
USER node
EXPOSE 3000
HEALTHCHECK CMD wget -qO- "http://localhost:${PORT:-3000}/api/health" || exit 1
# Fits a 512 MB server with room to spare: the largest library peaks near 300 MB.
CMD ["node", "--max-old-space-size=384", "server/index.ts"]
