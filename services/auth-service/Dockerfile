FROM node:18-alpine

# Crear directorio de la aplicación
WORKDIR /app

# Copiar archivos de dependencias primero (optimización Docker)
COPY package*.json ./

# Instalar dependencias de producción
RUN npm install --only=production

# Copiar código fuente
COPY . .

# Exponer puerto del servicio
EXPOSE 3001

# Comando para iniciar el servicio
CMD ["npm", "start"]
