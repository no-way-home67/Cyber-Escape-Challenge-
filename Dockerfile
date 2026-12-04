# syntax=docker/dockerfile:1

############################
# Stage 1 - install deps
############################
FROM node:20-alpine AS deps
WORKDIR /app/backend

# Only copy manifest files first -> better layer caching
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

############################
# Stage 2 - final runtime image
############################
FROM node:20-alpine AS runtime

# tini as PID 1 -> correct signal handling / no zombie processes
RUN apk add --no-cache tini

# Dedicated, unprivileged, non-login user (no root anywhere in the runtime image)
RUN addgroup -S ctf && adduser -S ctf -G ctf

WORKDIR /app

# App code
COPY --chown=ctf:ctf backend ./backend
COPY --chown=ctf:ctf frontend ./frontend

# Production node_modules from the deps stage
COPY --chown=ctf:ctf --from=deps /app/backend/node_modules ./backend/node_modules

# users.json is written at runtime by db.js -> give the app user a writable
# spot for it. Everything else stays read-only (enforced in docker-compose.yml).
RUN mkdir -p /app/backend && chown -R ctf:ctf /app/backend

ENV NODE_ENV=production \
    PORT=20023

EXPOSE 20023

USER ctf

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||20023)+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "backend/server.js"]
