FROM node:22-alpine AS builder

WORKDIR /app
ARG VITE_API=http://localhost:3001
ENV VITE_API=${VITE_API}

COPY package.json ./
COPY packages/ui/package.json ./packages/ui/
COPY apps/web/package.json ./apps/web/

RUN npm install --workspace=apps/web --workspace=packages/ui --include-workspace-root=false

COPY packages/ui ./packages/ui
COPY apps/web ./apps/web

WORKDIR /app/apps/web
RUN npm run build

FROM node:22-alpine
WORKDIR /app/apps/web
RUN npm install -g serve@14
COPY --from=builder /app/apps/web/dist ./dist
EXPOSE 5173
CMD ["serve", "-s", "dist", "-l", "5173"]
