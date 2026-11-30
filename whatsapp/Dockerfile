# Canal WhatsApp (Node + Baileys). Se construye desde la carpeta whatsapp/.
FROM node:22-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY src ./src
RUN mkdir -p /datos && chown node:node /datos
USER node
ENV WHATSAPP_DATOS=/datos
EXPOSE 8091
CMD ["node", "src/index.js"]
