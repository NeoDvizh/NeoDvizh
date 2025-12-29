#!/bin/bash

# MoyAI PM2 Deployment Script
# Run this script on your VPS after setting up the environment

set -e

echo "🚀 MoyAI PM2 Deployment"
echo "========================="

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Check if .env exists
if [ ! -f .env ]; then
    echo -e "${RED}❌ .env file not found!${NC}"
    echo "Copy .env.example to .env and configure it first."
    exit 1
fi

# Create logs directory
mkdir -p logs
mkdir -p frontend/logs

# Check if bun is installed
if ! command -v bun &> /dev/null; then
    echo -e "${YELLOW}📦 Installing Bun...${NC}"
    curl -fsSL https://bun.sh/install | bash
    source ~/.bashrc
fi

# Check if pm2 is installed
if ! command -v pm2 &> /dev/null; then
    echo -e "${YELLOW}📦 Installing PM2...${NC}"
    bun install -g pm2
fi

# Install dependencies
echo -e "${GREEN}📦 Installing backend dependencies...${NC}"
bun install

echo -e "${GREEN}📦 Installing frontend dependencies...${NC}"
cd frontend && bun install && cd ..

# Build frontend
echo -e "${GREEN}🔨 Building frontend...${NC}"
cd frontend && bun run build && cd ..

# Run database migrations
echo -e "${GREEN}🗃️ Running database migrations...${NC}"
bunx drizzle-kit push --force

# Stop existing processes
echo -e "${YELLOW}🛑 Stopping existing PM2 processes...${NC}"
pm2 delete all 2>/dev/null || true

# Start all services
echo -e "${GREEN}🚀 Starting services with PM2...${NC}"
pm2 start ecosystem.config.cjs

# Save PM2 process list
pm2 save

# Setup PM2 startup script
echo -e "${GREEN}⚙️ Setting up PM2 startup...${NC}"
pm2 startup

echo ""
echo -e "${GREEN}✅ Deployment complete!${NC}"
echo ""
echo "Commands:"
echo "  pm2 status        - View process status"
echo "  pm2 logs          - View all logs"
echo "  pm2 logs api      - View API logs"
echo "  pm2 logs worker   - View worker logs"
echo "  pm2 restart all   - Restart all services"
echo "  pm2 monit         - Real-time monitoring"
echo ""
echo "Services running on:"
echo "  API:      http://localhost:3000"
echo "  Frontend: http://localhost:3001"
