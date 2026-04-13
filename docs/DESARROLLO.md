# ============================================================
# GUÍA RÁPIDA DE DESARROLLO
# Pasarela AMC - Microservicios
# ============================================================

# ============================================================
# 1. ESTRUCTURA DEL PROYECTO
# ============================================================

/pasarela-micro-amc
├── /api-gateway          # Nginx reverse proxy
│   └── /nginx
│       └── nginx.conf     # Configuración de routing
├── /database             # Scripts PostgreSQL
│   ├── 01-schema.sql     # Tablas
│   ├── 02-functions.sql  # Funciones PL/pgSQL
│   ├── 03-seeders.sql     # Datos iniciales
│   └── 04-triggers.sql    # Triggers automáticos
├── /services              # Microservicios Node.js
│   ├── /auth-service     # Puerto 3001
│   ├── /users-service    # Puerto 3002
│   ├── /cases-service    # Puerto 3003
│   └── /documents-service # Puerto 3004
├── /frontend             # React + Vite
│   ├── /src
│   │   ├── /pages        # Páginas
│   │   ├── /components   # Componentes
│   │   └── /context      # Contextos React
│   └── package.json
├── /uploads              # Archivos subidos
├── docker-compose.yml    # Orquestación
└── README.md             # Documentación completa

# ============================================================
# 2. COMANDOS DOCKER MÁS USADOS
# ============================================================

# Iniciar todo el sistema
docker-compose up -d

# Ver estado de servicios
docker-compose ps

# Ver logs en tiempo real
docker-compose logs -f

# Ver logs de un servicio específico
docker-compose logs -f auth-service

# Reiniciar un servicio
docker-compose restart cases-service

# Detener todo
docker-compose down

# Reconstruir todo desde cero
docker-compose down -v
docker-compose up --build -d

# Entrar al contenedor PostgreSQL
docker exec -it amc-postgres psql -U postgres -d pasarela_amc

# Ver uso de recursos
docker stats

# ============================================================
# 3. ACCESO A LA APLICACIÓN
# ============================================================

# Frontend (Interfaz de usuario)
http://localhost:5173

# API Gateway (Punto de entrada)
http://localhost:3000

# Health Check
http://localhost:3000/health

# Base de datos (desde host)
localhost:5433

# ============================================================
# 4. CREAR UN NUEVO MICROSERVICIO
# ============================================================

# 1. Crear directorio
mkdir services/nuevo-servicio

# 2. Crear package.json
cat > services/nuevo-servicio/package.json << 'EOF'
{
  "name": "nuevo-servicio",
  "version": "1.0.0",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "dev": "nodemon server.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "pg": "^8.11.3",
    "cors": "^2.8.5",
    "dotenv": "^16.3.1"
  }
}
EOF

# 3. Crear Dockerfile
cat > services/nuevo-servicio/Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --only=production
COPY . .
EXPOSE 3005
CMD ["npm", "start"]
EOF

# 4. Agregar al docker-compose.yml

# 5. Agregar upstream al nginx.conf

# 6. Agregar ruta en nginx.conf

# ============================================================
# 5. AGREGAR NUEVA RUTA EN API GATEWAY
# ============================================================

# Editar api-gateway/nginx/nginx.conf

# Agregar upstream:
upstream nuevo_service {
    server nuevo-servicio:3005;
}

# Agregar location:
location /api/nuevo {
    proxy_pass http://nuevo_service;
    # ... otros headers
}

# ============================================================
# 6. AGREGAR NUEVA TABLA A LA BASE DE DATOS
# ============================================================

# Editar database/01-schema.sql

# Agregar tabla:
CREATE TABLE t_ejemplo (
    ejm_id SERIAL PRIMARY KEY,
    ejm_nombre VARCHAR(100) NOT NULL,
    ejm_descripcion TEXT,
    ejm_created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

# Agregar índice:
CREATE INDEX idx_ejemplo_nombre ON t_ejemplo(ejm_nombre);

# Reconstruir base de datos:
docker-compose down -v
docker-compose up -d

# ============================================================
# 7. COMANDOS ÚTILES DE POSTGRESQL
# ============================================================

# Conectar a la base de datos
docker exec -it amc-postgres psql -U postgres -d pasarela_amc

# Ver tablas
\dt

# Ver estructura de tabla
\d t_cases

# Ver usuarios
SELECT * FROM t_user;

# Ver casos
SELECT cas_id, cas_expediente, cas_subject FROM t_cases LIMIT 10;

# Ver instituciones
SELECT ins_name, ins_code FROM t_institution;

# Contar registros
SELECT COUNT(*) FROM t_cases;

# Ver notificaciones
SELECT * FROM t_notification;

# ============================================================
# 8. VARIABLES DE ENTORNO
# ============================================================

# Las variables se configuran en docker-compose.yml

# Principales:
DB_HOST=postgres
DB_PORT=5432
DB_NAME=pasarela_amc
DB_USER=postgres
DB_PASSWORD=1234
JWT_SECRET=amc-super-secret-key
PORT=3001

# ============================================================
# 9. VERIFICAR QUE TODO FUNCIONA
# ============================================================

# 1. Ver estado de contenedores
docker-compose ps

# 2. Ver health de servicios
curl http://localhost:3000/health
curl http://localhost:3001/health
curl http://localhost:3002/health
curl http://localhost:3003/health
curl http://localhost:3004/health

# 3. Probar login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@amc.gob.ec","password":"password"}'

# 4. Verificar base de datos
docker exec -it amc-postgres psql -U postgres -d pasarela_amc -c "SELECT COUNT(*) FROM t_user;"

# ============================================================
# 10. LIMPIEZA Y MANTENIMIENTO
# ============================================================

# Limpiar imágenes no usadas
docker system prune -a

# Limpiar volúmenes no usados
docker volume prune

# Ver tamaño de volúmenes
docker system df

# Backup de base de datos
docker exec amc-postgres pg_dump -U postgres pasarela_amc > backup_$(date +%Y%m%d).sql

# Restaurar backup
cat backup.sql | docker exec -i amc-postgres psql -U postgres -d pasarela_amc

# ============================================================
# 11. TROUBLESHOOTING COMÚN
# ============================================================

# Error: port is already allocated
netstat -ano | findstr :3000
# Matar proceso o cambiar puerto en docker-compose.yml

# Error: cannot connect to docker daemon
# Iniciar Docker Desktop

# Error: service unhealthy
docker-compose logs postgres
docker-compose restart [service]

# Error: connection refused
# Verificar que todos los servicios están corriendo
docker-compose ps

# ============================================================
# 12. AGREGAR NUEVA PÁGINA AL FRONTEND
# ============================================================

# 1. Crear archivo en frontend/src/pages/
touch frontend/src/pages/NuevaPagina.jsx

# 2. Contenido básico:
import { useState } from 'react'

export default function NuevaPagina() {
  return (
    <div className="card">
      <h1>Nuevo Componente</h1>
    </div>
  )
}

# 3. Agregar ruta en App.jsx:
import NuevaPagina from './pages/NuevaPagina'

<Route path="/nueva-pagina" element={<NuevaPagina />} />

# 4. Agregar al menú en Layout.jsx:
<Link to="/nueva-pagina">Nueva Página</Link>

# ============================================================
# 13. CAMBIAR COLORES DE LA MARCA AMC
# ============================================================

# Editar frontend/tailwind.config.js

module.exports = {
  theme: {
    extend: {
      colors: {
        'amc': {
          'primary': '#COLOR-PRIMARIO',
          'secondary': '#COLOR-SECUNDARIO',
          // etc...
        }
      }
    }
  }
}

# Editar frontend/src/index.css para estilos base
