FROM node:24-alpine AS frontend
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM golang:1.27.5-alpine AS backend
WORKDIR /src/backend
COPY backend/ ./
RUN CGO_ENABLED=0 go build -o /server ./cmd/server

FROM alpine:3.25
RUN adduser -D -H app
COPY --from=backend /server /server
COPY --from=frontend /src/frontend/dist /app/public
ENV STATIC_DIR=/app/public PORT=8080
EXPOSE 8080
USER app
HEALTHCHECK CMD wget -qO- http://localhost:8080/healthz || exit 1
ENTRYPOINT ["/server"]
