FROM node:20-alpine

# OpenSSL é exigido pelo Prisma no Alpine
RUN apk add --no-cache openssl

WORKDIR /app

ENV PRISMA_HIDE_UPDATE_MESSAGE=1

# Instala dependências primeiro (aproveita cache de camadas).
# As devDependencies ficam na imagem para permitir rodar os testes
# com: docker compose exec backend npm test
COPY package.json package-lock.json ./
RUN npm ci

# Gera o Prisma Client a partir do schema
COPY prisma ./prisma
RUN npx prisma generate

COPY . .

EXPOSE 8080

# Na inicialização: aplica as migrations -> roda o seed (idempotente) -> sobe a API
CMD ["npm", "run", "start:docker"]
