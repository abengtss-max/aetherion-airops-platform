# Aetherion AirOps multi-role service image
ARG NODE_IMAGE=docker.io/library/node:24-alpine@sha256:116b800c3754b440ee0aa3ed2f20f5bf3d99a554bfd9adeea09ea8017f6e85f5
FROM ${NODE_IMAGE}

WORKDIR /usr/src/app

# Install dependencies first for better layer caching
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy application source
COPY src ./src
COPY web ./web

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

# Basic container healthcheck hitting the liveness probe
HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health/live || exit 1

CMD ["node", "src/server.js"]
