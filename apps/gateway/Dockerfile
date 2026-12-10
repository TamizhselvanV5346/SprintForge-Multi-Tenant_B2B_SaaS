FROM node:22-alpine AS builder

WORKDIR /repo
COPY package.json ./
COPY packages/api-client/package.json packages/api-client/package.json
COPY apps/gateway/package.json apps/gateway/package.json

RUN npm install --workspace=@sprintforge/gateway --include-workspace-root=false || npm install

COPY apps/gateway apps/gateway
RUN npm --workspace=@sprintforge/gateway run prisma:generate
RUN npm --workspace=@sprintforge/gateway run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /repo/node_modules ./node_modules
COPY --from=builder /repo/apps/gateway/package.json ./package.json
COPY --from=builder /repo/apps/gateway/dist ./dist
COPY --from=builder /repo/apps/gateway/prisma ./prisma

EXPOSE 4000
CMD ["node", "dist/server.js"]
