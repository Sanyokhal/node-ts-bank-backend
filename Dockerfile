FROM node:22
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm install -g ts-node nodemon
EXPOSE 8080
CMD ["npx", "nodemon", "--exec", "ts-node", "src/index.ts"]