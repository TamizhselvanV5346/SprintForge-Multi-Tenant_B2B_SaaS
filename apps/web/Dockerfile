FROM node:22-alpine AS builder

WORKDIR /repo
COPY package.json ./
COPY packages/api-client ./packages/api-client
COPY apps/web/package.json ./apps/web/package.json

RUN npm install --workspace=@sprintforge/web --workspace=@sprintforge/api-client || npm install

COPY apps/web ./apps/web
RUN npm --workspace=@sprintforge/api-client run build
RUN npm --workspace=@sprintforge/web run build

FROM node:22-alpine AS runner
WORKDIR /app
COPY --from=builder /repo/node_modules ./node_modules
COPY --from=builder /repo/apps/web ./apps/web

EXPOSE 5173
CMD ["npm", "--prefix", "apps/web", "run", "preview"]
