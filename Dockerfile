# Build stage
FROM oven/bun:1 AS builder

WORKDIR /app

# Copy package files
COPY package.json bun.lockb* ./

# Install dependencies
RUN bun install

# Copy source code
COPY . .

# Build (if needed for your setup)
RUN bun run build || true

# Production stage - use full image which has curl
FROM oven/bun:1 AS production

WORKDIR /app

# Copy package files
COPY package.json bun.lockb* ./

# Install all dependencies (including drizzle-kit for migrations)
RUN bun install

# Copy built application
COPY --from=builder /app/src ./src
COPY --from=builder /app/drizzle.config.ts ./

# Create non-root user with home directory
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --home /home/appuser appuser && \
    chown -R appuser:nodejs /app

USER appuser

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3000/health/live || exit 1

# Start command
CMD ["bun", "run", "start"]
