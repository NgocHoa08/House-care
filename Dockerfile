FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server.mjs seed.mjs ./
COPY lib/ ./lib/
COPY public/ ./public/
RUN mkdir /data && chown node:node /data
USER node
ENV HOST=0.0.0.0 PORT=3010 DATA_DIR=/data SECURE_COOKIE=1
EXPOSE 3010
VOLUME ["/data"]
CMD ["node", "server.mjs"]
