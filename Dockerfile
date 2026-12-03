
# ==========================================
# Stage 1: Build production dependencies
# ==========================================
FROM node:22-bookworm-slim AS build

WORKDIR /app

# Install tools required to compile better-sqlite3
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Copy dependency files
COPY package*.json ./

# Install production dependencies
RUN npm ci --omit=dev

# ==========================================
# Stage 2: Production runtime
# ==========================================
FROM node:22-bookworm-slim AS production

WORKDIR /app

# Copy production dependencies from build stage
COPY --from=build --chown=node:node /app/node_modules ./node_modules

# Copy application source
COPY --chown=node:node src ./src

# Create persistent database directory
RUN mkdir -p /app/data && chown -R node:node /app/data

# Application configuration
ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/app/data/washbook.db

# Expose API port
EXPOSE 3000

# Run as non-root user
USER node

# Start API
CMD ["node", "src/server.js"]
