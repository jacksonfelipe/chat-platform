# Multi-stage Dockerfile: build with dev deps, produce minimal runtime image

# Builder stage
FROM node:20-alpine AS builder
WORKDIR /usr/src/app
COPY package*.json ./
# install all deps (including dev) for build
RUN npm ci
COPY . .
RUN npm run build

# Production stage
FROM node:20-alpine
WORKDIR /usr/src/app
COPY package*.json ./
# install only production deps
RUN npm ci --omit=dev --no-audit --no-fund
# copy built files
COPY --from=builder /usr/src/app/dist ./dist
# runtime
CMD ["node", "dist/index.js"]