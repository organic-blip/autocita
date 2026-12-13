FROM node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY views ./views
COPY public ./public
ENV NODE_ENV=production PORT=3000 DATABASE_URL=file:/app/data/autocita.db
VOLUME /app/data
EXPOSE 3000
CMD ["node", "--no-warnings", "src/server.js"]
