# ============================================================
# PASARELA AMC - SISTEMA DE REQUERIMIENTOS
# Arquitectura de Microservicios
# Agencia Metropolitana de Control - Quito, Ecuador
# ============================================================

```
╔═══════════════════════════════════════════════════════════════╗
║     PASARELA DE REQUERIMIENTOS - AGENCIA METROPOLITANA         ║
║                  DE CONTROL - QUITO                            ║
║                  ARQUITECTURA MICROSERVICIOS                   ║
╚═══════════════════════════════════════════════════════════════╝
```

## 📋 ÍNDICE

1. [Descripción del Proyecto](#descripción)
2. [Arquitectura del Sistema](#arquitectura)
3. [Requisitos Previos](#requisitos)
4. [Guía de Instalación Rápida](#instalación-rápida)
5. [Guía de Desarrollo](#desarrollo)
6. [Servicios del Sistema](#servicios)
7. [API Endpoints](#endpoints)
8. [Base de Datos](#base-de-datos)
9. [Docker](#docker)
10. [Solución de Problemas](#problemas)
11. [Guía de Mantenimiento](#mantenimiento)

---

## 📝 DESCRIPCIÓN DEL PROYECTO

Sistema de gestión de requerimientos para la **Agencia Metropolitana de Control** que permite a instituciones externas (UBA, Bomberos, Secretaría de Ambiente, etc.) presentar denuncias y requerimientos de manera digital.

### Características Principales

- ✅ Registro e inicio de sesión con JWT
- ✅ Gestión de casos con número de expediente automático
- ✅ Subida de archivos (PDF, imágenes, video, audio)
- ✅ Geolocalización de incidentes
- ✅ Sistema de notificaciones
- ✅ Dashboard con estadísticas
- ✅ Arquitectura de microservicios escalable

---

## 🏗️ ARQUITECTURA DEL SISTEMA

```
┌─────────────────────────────────────────────────────────────────┐
│                         CLIENTES                                │
│                    (Navegador Web)                              │
└───────────────────────────┬─────────────────────────────────────┘
                            │ HTTP/HTTPS
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                      API GATEWAY (Nginx)                        │
│                   Puerto: 3000                                   │
│     ┌─────────────────────────────────────────────────┐         │
│     │ Routing de peticiones a microservicios         │         │
│     │ Rate limiting y protección DDoS                 │         │
│     │ Balanceo de carga                               │         │
│     └─────────────────────────────────────────────────┘         │
└───────┬───────────┬───────────┬───────────┬───────────────────┘
        │           │           │           │
        ▼           ▼           ▼           ▼
┌───────────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐
│   AUTH    │ │   USERS   │ │   CASES   │ │ DOCUMENTS │
│ SERVICE   │ │ SERVICE   │ │ SERVICE   │ │ SERVICE   │
│ Puerto:   │ │ Puerto:   │ │ Puerto:   │ │ Puerto:   │
│   3001    │ │   3002    │ │   3003    │ │   3004    │
└─────┬─────┘ └─────┬─────┘ └─────┬─────┘ └─────┬─────┘
      │             │             │             │
      └─────────────┴──────┬──────┴─────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│                    BASE DE DATOS                                │
│                  PostgreSQL 15                                   │
│                 Puerto: 5432                                     │
│                                                                 │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐         │
│  │t_user    │ │t_cases   │ │t_document│ │t_audit   │         │
│  │t_institu │ │t_tramite │ │t_notif   │ │t_sequences         │
│  │t_materia │ │t_status  │ │          │ │          │         │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘         │
└─────────────────────────────────────────────────────────────────┘
```

### Diagrama de Microservicios

| Servicio | Descripción | Puerto | Tecnología |
|----------|-------------|--------|------------|
| **API Gateway** | Punto de entrada, routing, seguridad | 3000 | Nginx |
| **Auth Service** | Autenticación, JWT, login, registro | 3001 | Node.js + Express |
| **Users Service** | Usuarios, instituciones, perfiles | 3002 | Node.js + Express |
| **Cases Service** | Casos, trámites, catalogos | 3003 | Node.js + Express |
| **Documents Service** | Gestión de archivos | 3004 | Node.js + Express |
| **Frontend** | Interfaz de usuario | 5173 | React + Vite |
| **PostgreSQL** | Base de datos | 5432 | PostgreSQL 15 |

---

## 📦 REQUISITOS PREVIOS

### Software Necesario

1. **Docker Desktop** (versión 4.0 o superior)
   - Descargar: https://www.docker.com/products/docker-desktop
   
2. **Git** (para clonar el repositorio)
   - Descargar: https://git-scm.com/download

### Recomendaciones del Sistema

- **RAM**: Mínimo 8GB (12GB recomendado)
- **Espacio en disco**: 10GB libre
- **Sistema operativo**: Windows 10/11, macOS 10.15+, Linux

---

## 🚀 GUÍA DE INSTALACIÓN RÁPIDA

### Paso 1: Clonar o Copiar el Proyecto

```bash
# Si usas Git
git clone <url-del-repositorio> pasarela-micro-amc
cd pasarela-micro-amc

# O copia la carpeta directamente
```

### Paso 2: Verificar la Estructura

```
pasarela-micro-amc/
├── api-gateway/           # Configuración Nginx
├── database/              # Scripts SQL
│   ├── 01-schema.sql
│   ├── 02-functions.sql
│   ├── 03-seeders.sql
│   └── 04-triggers.sql
├── services/             # Microservicios
│   ├── auth-service/
│   ├── users-service/
│   ├── cases-service/
│   └── documents-service/
├── frontend/             # Aplicación React
├── uploads/              # Archivos subidos
├── docker-compose.yml    # Orquestación Docker
└── README.md
```

### Paso 3: Iniciar con Docker

```bash
# Construir e iniciar todos los servicios
docker-compose up --build -d

# Ver logs de todos los servicios
docker-compose logs -f

# Ver estado de los servicios
docker-compose ps
```

### Paso 4: Esperar la Inicialización

```bash
# La primera vez, PostgreSQL puede tardar 1-2 minutos en inicializar
# Verifica que todos los servicios estén corriendo
docker-compose ps
```

**Resultado esperado:**
```
NAME                    STATUS          PORTS
amc-postgres            healthy         0.0.0.0:5433->5432/tcp
amc-api-gateway         running         0.0.0.0:3000->3000/tcp
amc-auth-service        running         3001/tcp
amc-users-service       running         3002/tcp
amc-cases-service       running         3003/tcp
amc-documents-service   running         3004/tcp
amc-frontend            running         0.0.0.0:5173->5173/tcp
```

### Paso 5: Acceder a la Aplicación

Abre tu navegador y visita:
- **Frontend**: http://localhost:5173
- **API Gateway**: http://localhost:3000
- **Health Check**: http://localhost:3000/health

### Credenciales de Prueba

```
Email:    admin@amc.gob.ec
Password: password
```

---

## 💻 GUÍA DE DESARROLLO

### Desarrollo Local (Sin Docker)

#### 1. Configurar PostgreSQL

```bash
# Crear base de datos (usando psql o pgAdmin)
CREATE DATABASE pasarela_amc;

# Ejecutar scripts en orden
psql -U postgres -d pasarela_amc -f database/01-schema.sql
psql -U postgres -d pasarela_amc -f database/02-functions.sql
psql -U postgres -d pasarela_amc -f database/03-seeders.sql
psql -U postgres -d pasarela_amc -f database/04-triggers.sql
```

#### 2. Instalar Dependencias

```bash
# Backend - Cada servicio
cd services/auth-service && npm install
cd services/users-service && npm install
cd services/cases-service && npm install
cd services/documents-service && npm install

# Frontend
cd frontend && npm install
```

#### 3. Configurar Variables de Entorno

Crea archivos `.env` en cada servicio:

```env
# services/auth-service/.env
PORT=3001
DB_HOST=localhost
DB_PORT=5433
DB_NAME=pasarela_amc
DB_USER=postgres
DB_PASSWORD=1234
JWT_SECRET=tu-clave-secreta-aqui
```

#### 4. Iniciar Servicios

```bash
# Terminal 1 - Auth Service
cd services/auth-service && npm run dev

# Terminal 2 - Users Service
cd services/users-service && npm run dev

# Terminal 3 - Cases Service
cd services/cases-service && npm run dev

# Terminal 4 - Documents Service
cd services/documents-service && npm run dev

# Terminal 5 - Frontend
cd frontend && npm run dev
```

### Estructura de un Microservicio

```
service-name/
├── package.json        # Dependencias y scripts
├── server.js          # Código principal del servicio
├── Dockerfile         # Imagen Docker
├── .env.example       # Variables de entorno de ejemplo
└── README.md          # Documentación del servicio
```

---

## 🔧 SERVICIOS DEL SISTEMA

### 1. Auth Service (Puerto 3001)

**Responsabilidades:**
- Registro de nuevos usuarios
- Inicio de sesión
- Generación y verificación de tokens JWT
- Cambio de contraseña

**Rutas principales:**
- `POST /api/auth/register` - Registrar usuario
- `POST /api/auth/login` - Iniciar sesión
- `GET /api/auth/verify` - Verificar token
- `POST /api/auth/change-password` - Cambiar contraseña

### 2. Users Service (Puerto 3002)

**Responsabilidades:**
- Gestión de instituciones
- Perfiles de usuarios
- Listado de usuarios (admin)

**Rutas principales:**
- `GET /api/institutions` - Listar instituciones
- `GET /api/users/profile` - Perfil del usuario
- `PUT /api/users/profile` - Actualizar perfil

### 3. Cases Service (Puerto 3003)

**Responsabilidades:**
- CRUD de casos/requerimientos
- Generación automática de expediente
- Catálogos (tipos de trámite, materias, prioridades, estados, zonas)
- Notificaciones
- Estadísticas

**Rutas principales:**
- `GET /api/cases` - Listar casos
- `POST /api/cases` - Crear caso
- `GET /api/cases/:id` - Detalle de caso
- `PUT /api/cases/:id` - Actualizar caso
- `GET /api/cases/stats` - Estadísticas
- `GET /api/catalogs/*` - Catálogos de datos

### 4. Documents Service (Puerto 3004)

**Responsabilidades:**
- Subida de archivos
- Descarga de archivos
- Eliminación de archivos
- Tipos permitidos: PDF, imágenes, video, audio, documentos

**Rutas principales:**
- `POST /api/documents` - Subir archivo
- `GET /api/documents` - Listar archivos
- `GET /api/documents/:id/download` - Descargar archivo
- `DELETE /api/documents/:id` - Eliminar archivo

### 5. API Gateway (Puerto 3000)

**Responsabilidades:**
- Routing de peticiones
- Rate limiting
- Headers de seguridad
- Balanceo de carga

---

## 📡 ENDPOINTS DE LA API

### Autenticación

```bash
# Registro
POST /api/auth/register
Content-Type: application/json

{
  "username": "jperez",
  "email": "jperez@ejemplo.com",
  "password": "password123",
  "fullName": "Juan Pérez",
  "institutionId": 1
}

# Login
POST /api/auth/login
Content-Type: application/json

{
  "email": "admin@amc.gob.ec",
  "password": "password"
}

# Respuesta exitosa:
{
  "message": "Login exitoso",
  "user": {
    "id": 1,
    "username": "admin_amc",
    "email": "admin@amc.gob.ec",
    "fullName": "Administrador del Sistema AMC",
    "role": "superadmin",
    "institution": "Municipio del DMQ"
  },
  "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

### Casos

```bash
# Crear caso
POST /api/cases
Authorization: Bearer <token>
Content-Type: application/json

{
  "tramiteId": 1,
  "materiaId": 2,
  "priorityId": 2,
  "subject": "Construcción ilegal en zona residencial",
  "description": "Se ha construido...",
  "declaration": "Declaro bajo juramento...",
  "locationAddress": "Av. Amazonas N45-12",
  "locationZone": "Norte",
  "geoData": {
    "latitude": -0.180653,
    "longitude": -78.467834
  }
}

# Listar casos
GET /api/cases?statusId=1&search=construcción&limit=20&offset=0
Authorization: Bearer <token>

# Detalle de caso
GET /api/cases/:id
Authorization: Bearer <token>

# Estadísticas
GET /api/cases/stats
Authorization: Bearer <token>
```

### Documentos

```bash
# Subir archivo
POST /api/documents
Authorization: Bearer <token>
Content-Type: multipart/form-data

caseId: 1
type: evidence
file: <archivo>

# Descargar archivo
GET /api/documents/:id/download
Authorization: Bearer <token>
```

---

## 💾 BASE DE DATOS

### Esquema Principal

```
┌─────────────────┐     ┌─────────────────┐
│ t_institution   │     │     t_user      │
├─────────────────┤     ├─────────────────┤
│ ins_id (PK)     │◄────│ user_inst_id(FK)│
│ ins_name        │     │ user_id (PK)    │
│ ins_code        │     │ user_email      │
│ ins_description │     │ user_password    │
│ ins_contact_*   │     │ user_full_name   │
└─────────────────┘     │ user_role        │
                        └─────────────────┘
                               │
                               │
                               ▼
┌─────────────────────────────────────────┐
│              t_cases                    │
├─────────────────────────────────────────┤
│ cas_id (PK)                             │
│ cas_expediente (AMC-YYYY-NNNNNN)       │
│ cas_user_id (FK)                        │
│ cas_tramite_id (FK)                     │
│ cas_materia_id (FK)                     │
│ cas_priority_id (FK)                    │
│ cas_status_id (FK)                      │
│ cas_subject, cas_description            │
│ cas_geo_data (JSONB)                   │
│ cas_created_at, cas_updated_at          │
└───────────────────────┬─────────────────┘
                        │
                        ▼
┌───────────────────────┴─────────────────┐
│           t_document                   │
├─────────────────────────────────────────┤
│ doc_id (PK)                             │
│ doc_case_id (FK)                       │
│ doc_original_name                      │
│ doc_stored_name                        │
│ doc_mime_type, doc_size                │
│ doc_path                               │
└─────────────────────────────────────────┘
```

### Índices Creados

- `idx_cases_user_id` - Búsqueda por usuario
- `idx_cases_expediente` - Búsqueda por expediente
- `idx_cases_status` - Filtro por estado
- `idx_document_case_id` - Documentos por caso
- `idx_user_email` - Login por email
- `idx_audit_created_at` - Auditoría por fecha

### Funciones Principales

- `fn_generate_expediente()` - Genera número de expediente automático
- `fn_update_timestamp()` - Actualiza timestamps
- `fn_audit_log()` - Registra cambios
- `fn_get_case_stats()` - Estadísticas de casos
- `fn_search_cases()` - Búsqueda avanzada

---

## 🐳 DOCKER

### Comandos Útiles

```bash
# Iniciar todos los servicios
docker-compose up -d

# Detener todos los servicios
docker-compose down

# Detener y eliminar volúmenes (¡PÉRDIDA DE DATOS!)
docker-compose down -v

# Reconstruir un servicio específico
docker-compose build auth-service
docker-compose up -d auth-service

# Ver logs de un servicio
docker-compose logs -f auth-service

# Ver logs de todos
docker-compose logs -f

# Reiniciar un servicio
docker-compose restart cases-service

# Entrar al contenedor
docker exec -it amc-postgres psql -U postgres -d pasarela_amc

# Ver uso de recursos
docker stats
```

### Configuración de Puertos

| Servicio | Puerto Docker | Puerto Host | Uso |
|----------|---------------|-------------|-----|
| PostgreSQL | 5432 | 5433 | Base de datos |
| API Gateway | 3000 | 3000 | Punto de entrada |
| Frontend | 5173 | 5173 | Interfaz web |

### Persistencia de Datos

Los datos se guardan en volúmenes Docker:
- `postgres_data` - Datos de PostgreSQL
- `uploads_data` - Archivos subidos

Para hacer backup:
```bash
# Backup de PostgreSQL
docker exec amc-postgres pg_dump -U postgres pasarela_amc > backup.sql

# Restaurar backup
docker exec -i amc-postgres psql -U postgres pasarela_amc < backup.sql
```

---

## ❓ SOLUCIÓN DE PROBLEMAS

### Problema: "PostgreSQL connection refused"

```bash
# Verificar que PostgreSQL esté corriendo
docker-compose ps postgres

# Esperar a que esté healthy
docker-compose logs postgres

# Reiniciar si es necesario
docker-compose restart postgres
```

### Problema: "Port is already allocated"

```bash
# Ver qué está usando el puerto
netstat -ano | findstr :3000
netstat -ano | findstr :5173
netstat -ano | findstr :5433

# Detener el proceso o cambiar el puerto en docker-compose.yml
```

### Problema: "Cannot connect to the Docker daemon"

```bash
# Iniciar Docker Desktop
# En Windows, buscar "Docker Desktop" en el menú inicio
```

### Problema: "JWT Token expired"

```bash
# El token expira después de 24 horas
# Cerrar sesión y volver a iniciar
# Si el problema persiste, verificar la fecha/hora del sistema
```

### Problema: "Build failed - npm error"

```bash
# Limpiar caché de Docker
docker system prune -a

# Reconstruir
docker-compose build --no-cache
docker-compose up -d
```

### Verificar Estado del Sistema

```bash
# Health check de cada servicio
curl http://localhost:3000/health           # API Gateway
curl http://localhost:3001/health           # Auth
curl http://localhost:3002/health           # Users
curl http://localhost:3003/health           # Cases
curl http://localhost:3004/health           # Documents
```

---

## 🔒 MANTENIMIENTO

### Actualizaciones de Seguridad

```bash
# Actualizar imágenes base
docker-compose pull
docker-compose up -d
```

### Backup Regular

```bash
# Script de backup automático
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
docker exec amc-postgres pg_dump -U postgres pasarela_amc > "backup_$DATE.sql"
```

### Monitoreo

```bash
# Ver uso de recursos
docker stats

# Ver logs de errores
docker-compose logs --tail=100 | grep -i error
```

### Limpieza

```bash
# Limpiar imágenes no usadas
docker image prune -a

# Limpiar volúmenes huérfanos
docker volume prune
```

---

## 📞 SOPORTE

Para soporte técnico:
- Email: soporte@amc.gob.ec
- Teléfono: (02) 123-4567

---

## 📄 LICENCIA

Propiedad de la Agencia Metropolitana de Control - Quito, Ecuador © 2026

---

**Versión:** 1.0.0  
**Última actualización:** Abril 2026
