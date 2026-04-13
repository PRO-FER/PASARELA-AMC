FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --only=production

COPY . .

# Crear directorio de uploads
RUN mkdir -p /app/uploads/documents /app/uploads/images /app/uploads/videos /app/uploads/audio

EXPOSE 3004

CMD ["npm", "start"]
