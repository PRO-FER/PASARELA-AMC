# Pasarela AMC - Estado del Proyecto

## Ultima actualizacion: 2026-04-10

## Arquitectura
- **API Gateway (nginx)**: Puerto 3000
- **Auth Service**: Puerto 3001
- **Users Service**: Puerto 3002
- **Cases Service**: Puerto 3003
- **Documents Service**: Puerto 3004
- **Frontend (React/Vite)**: Puerto 5173
- **PostgreSQL**: Puerto 5433

## Credenciales
- Admin: admin@amc.gob.ec / password

## Configuracion Importante

### JWT_SECRET
Todos los servicios deben usar el mismo JWT_SECRET:
```
JWT_SECRET=amc-super-secret-key-change-in-production-2026
```
Definido en docker-compose.yml para todos los servicios.

### Rate Limiting
- nginx (API Gateway): Sin rate limiting (eliminado)
- express-rate-limit en services: max: 10000

### Orden de Rutas en Cases Service
El archivo `services/cases-service/server.js` debe tener:
1. `/api/cases/stats` (linea ~265)
2. `/api/cases/:id` (linea ~329)

## Prioridades (tabla t_priority)
1. Alta (pri_id=1, pri_level=1, color=#F97316)
2. Media (pri_id=2, pri_level=2, color=#EAB308)
3. Baja (pri_id=5, pri_level=3, color=#22C55E)

## Zonas de Quito
La Delicia, Calderon, Eugenio Espejo, La Mariscal, Manuela Saenz, Eloy Alfaro, Quitumbe, Los Chillos, Tumbaco, Choco Andino

## Catalgos Disponibles
- /api/catalogs/tramites
- /api/catalogs/materias
- /api/catalogs/priorities
- /api/catalogs/zonas

## Archivos Clave
- `api-gateway/nginx/nginx.conf` - Configuracion nginx (CORS, proxy)
- `services/cases-service/server.js` - Logica de casos
- `frontend/src/components/Layout.jsx` - Navbar y notificaciones
- `frontend/src/pages/Dashboard.jsx` - Panel principal
- `frontend/src/pages/NewCase.jsx` - Formulario de nuevo caso

## Notificaciones
El componente Layout.jsx tiene logica para marcar notificaciones como leidas:
- markAsRead() se llama al hacer clic en una notificacion
- fetchNotifications() actualiza la lista despues

## Instrucciones para Rebuild
- API Gateway: `docker-compose build api-gateway && docker-compose up -d api-gateway`
- Cases Service: `docker-compose build cases-service && docker-compose up -d cases-service`
- Frontend: `docker-compose restart frontend` (usa volumen, no necesita rebuild)
- Full restart: `docker-compose restart`

## Problemas Conocidos y Soluciones

### Token 401 Invalid Signature
- Causa: JWT_SECRET diferente entre auth-service y otros servicios
- Solucion: Verificar que todos los servicios tengan la misma variable de entorno en docker-compose.yml

### Route Order en Express
- Causa: `/api/cases/:id` antes de `/api/cases/stats`
- Solucion: Verificar orden de rutas en server.js del cases-service

### Rate Limiting 429
- Causa: express-rate-limit o nginx limit_req
- Solucion: Eliminar limit_req de nginx.conf, aumentar max en express-rate-limit

### Frontend no actualiza cambios
- Causa: Docker volumes caching
- Solucion: `docker-compose restart frontend`
