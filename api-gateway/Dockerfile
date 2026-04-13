FROM nginx:alpine

# Copiar configuración de nginx
COPY nginx/nginx.conf /etc/nginx/nginx.conf

# Crear directorio de logs
RUN mkdir -p /var/log/nginx

# Exponer puerto 3000 (API Gateway)
EXPOSE 3000

# Comando para iniciar nginx
CMD ["nginx", "-g", "daemon off;"]
