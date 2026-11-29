# Etapa 1: instala las dependencias exactas del lockfile y compila el frontend con Vite.
FROM node:24-alpine AS compilacion
WORKDIR /web

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# Etapa 2: nginx sirve lo compilado y reenvía /api al servicio api del docker-compose.yml.
FROM nginx:1.28-alpine AS ejecucion

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=compilacion /web/dist /usr/share/nginx/html

EXPOSE 80
