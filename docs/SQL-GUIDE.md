# ============================================================
# COMANDOS SQL ÚTILES - PASARELA AMC
# Base de datos PostgreSQL
# ============================================================

-- ============================================================
# CONECTARSE A LA BASE DE DATOS
# ============================================================

-- Desde Docker
docker exec -it amc-postgres psql -U postgres -d pasarela_amc

-- Desde terminal local (si PostgreSQL está instalado)
psql -h localhost -p 5433 -U postgres -d pasarela_amc

-- ============================================================
# CONSULTAS DE USUARIOS
# ============================================================

-- Ver todos los usuarios
SELECT 
    user_id,
    user_username,
    user_email,
    user_full_name,
    user_role,
    user_active,
    user_last_login
FROM t_user
ORDER BY user_created_at DESC;

-- Ver usuarios con sus instituciones
SELECT 
    u.user_id,
    u.user_username,
    u.user_full_name,
    i.ins_name AS institution
FROM t_user u
LEFT JOIN t_institution i ON u.user_institution_id = i.ins_id
ORDER BY u.user_created_at DESC;

-- Contar usuarios por institución
SELECT 
    i.ins_name,
    COUNT(u.user_id) AS user_count
FROM t_institution i
LEFT JOIN t_user u ON i.ins_id = u.user_institution_id
GROUP BY i.ins_id, i.ins_name
ORDER BY user_count DESC;

-- Cambiar contraseña de un usuario
UPDATE t_user 
SET user_password = 'password' 
WHERE user_email = 'admin@amc.gob.ec';

-- Crear nuevo usuario manualmente
INSERT INTO t_user (
    user_username,
    user_email,
    user_password,
    user_full_name,
    user_institution_id,
    user_role,
    user_active
) VALUES (
    'nuevo_usuario',
    'nuevo@ejemplo.com',
    'password',
    'Nombre Completo',
    6,  -- ID de institución
    'user',
    TRUE
);

-- Desactivar usuario
UPDATE t_user SET user_active = FALSE WHERE user_id = 1;

-- ============================================================
# CONSULTAS DE CASOS
# ============================================================

-- Ver todos los casos
SELECT 
    c.cas_id,
    c.cas_expediente,
    c.cas_subject,
    s.sta_name AS status,
    p.pri_name AS priority,
    c.cas_created_at
FROM t_cases c
LEFT JOIN t_status s ON c.cas_status_id = s.sta_id
LEFT JOIN t_priority p ON c.cas_priority_id = p.pri_id
ORDER BY c.cas_created_at DESC
LIMIT 50;

-- Casos por estado
SELECT 
    s.sta_name,
    COUNT(c.cas_id) AS case_count
FROM t_status s
LEFT JOIN t_cases c ON s.sta_id = c.cas_status_id
GROUP BY s.sta_id, s.sta_name, s.sta_order
ORDER BY s.sta_order;

-- Casos por prioridad
SELECT 
    p.pri_name,
    p.pri_color,
    COUNT(c.cas_id) AS case_count
FROM t_priority p
LEFT JOIN t_cases c ON p.pri_id = c.cas_priority_id
GROUP BY p.pri_id, p.pri_name, p.pri_color
ORDER BY p.pri_level;

-- Casos de un usuario específico
SELECT 
    c.cas_id,
    c.cas_expediente,
    c.cas_subject,
    s.sta_name AS status
FROM t_cases c
LEFT JOIN t_status s ON c.cas_status_id = s.sta_id
WHERE c.cas_user_id = 1
ORDER BY c.cas_created_at DESC;

-- Buscar caso por expediente
SELECT * FROM t_cases WHERE cas_expediente = 'AMC-2026-000001';

-- Ver casos sin expediente (problema)
SELECT cas_id, cas_subject FROM t_cases WHERE cas_expediente IS NULL;

-- Actualizar estado de un caso
UPDATE t_cases SET cas_status_id = 3 WHERE cas_id = 1;

-- Eliminar caso
DELETE FROM t_cases WHERE cas_id = 1;

-- ============================================================
# CONSULTAS DE INSTITUCIONES
# ============================================================

-- Ver todas las instituciones
SELECT * FROM t_institution ORDER BY ins_name;

-- Agregar nueva institución
INSERT INTO t_institution (
    ins_name,
    ins_code,
    ins_description,
    ins_contact_name,
    ins_contact_email,
    ins_active
) VALUES (
    'Nombre de la Institución',
    'COD-001',
    'Descripción',
    'Contacto',
    'email@institucion.com',
    TRUE
);

-- Desactivar institución
UPDATE t_institution SET ins_active = FALSE WHERE ins_id = 1;

-- ============================================================
# CONSULTAS DE DOCUMENTOS
# ============================================================

-- Ver todos los documentos
SELECT 
    d.doc_id,
    d.doc_original_name,
    d.doc_mime_type,
    d.doc_size,
    c.cas_expediente,
    d.doc_created_at
FROM t_document d
LEFT JOIN t_cases c ON d.doc_case_id = c.cas_id
ORDER BY d.doc_created_at DESC
LIMIT 50;

-- Documentos de un caso específico
SELECT * FROM t_document WHERE doc_case_id = 1;

-- Tamaño total de documentos
SELECT 
    SUM(doc_size) AS total_bytes,
    ROUND(SUM(doc_size) / 1024 / 1024, 2) AS total_mb
FROM t_document;

-- Eliminar documentos huérfanos (sin caso)
DELETE FROM t_document WHERE doc_case_id IS NULL;

-- ============================================================
# CONSULTAS DE NOTIFICACIONES
# ============================================================

-- Ver notificaciones de un usuario
SELECT 
    not_id,
    not_title,
    not_message,
    not_type,
    not_read,
    not_created_at
FROM t_notification
WHERE not_user_id = 1
ORDER BY not_created_at DESC
LIMIT 20;

-- Marcar todas como leídas
UPDATE t_notification SET not_read = TRUE WHERE not_user_id = 1;

-- Contar no leídas
SELECT COUNT(*) FROM t_notification WHERE not_user_id = 1 AND not_read = FALSE;

-- Limpiar notificaciones antiguas (más de 30 días)
DELETE FROM t_notification 
WHERE not_read = TRUE 
AND not_created_at < NOW() - INTERVAL '30 days';

-- ============================================================
# CONSULTAS DE AUDITORÍA
# ============================================================

-- Ver log de auditoría reciente
SELECT 
    aud_id,
    aud_action,
    aud_table_name,
    aud_record_id,
    aud_created_at
FROM t_audit_log
ORDER BY aud_created_at DESC
LIMIT 50;

-- Acciones en una tabla específica
SELECT * FROM t_audit_log 
WHERE aud_table_name = 't_cases'
ORDER BY aud_created_at DESC
LIMIT 20;

-- Cambios en un registro específico
SELECT * FROM t_audit_log 
WHERE aud_table_name = 't_cases' 
AND aud_record_id = 1
ORDER BY aud_created_at DESC;

-- ============================================================
# FUNCIONES ÚTILES
# ============================================================

-- Verificar salud de la base de datos
SELECT fn_health_check();

-- Obtener estadísticas de casos
SELECT * FROM fn_get_case_stats(NULL);  -- NULL = todos los usuarios

-- Obtener último caso de un usuario
SELECT * FROM fn_get_user_last_case(1);

-- Limpiar notificaciones antiguas
SELECT fn_cleanup_old_notifications();

-- ============================================================
# MANTENIMIENTO
# ============================================================

-- Ver tamaño de tablas
SELECT 
    table_name,
    pg_size_pretty(pg_total_relation_size(quote_ident(table_name)))
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'
ORDER BY pg_total_relation_size(quote_ident(table_name)) DESC;

-- Reindexar tabla (mejora rendimiento)
REINDEX TABLE t_cases;
REINDEX TABLE t_user;

-- Analizar tabla (actualiza estadísticas)
ANALYZE t_cases;
ANALYZE t_user;

-- Ver consultas lentas (requiere pg_stat_statements)
-- SELECT * FROM pg_stat_statements ORDER BY mean_exec_time DESC LIMIT 10;

-- ============================================================
# BACKUP Y RESTORE
# ============================================================

-- Crear backup (desde host)
docker exec amc-postgres pg_dump -U postgres pasarela_amc > backup.sql

-- Restaurar backup (desde host)
cat backup.sql | docker exec -i amc-postgres psql -U postgres -d pasarela_amc

-- Backup con fecha
docker exec amc-postgres pg_dump -U postgres pasarela_amc > backup_$(date +%Y%m%d_%H%M%S).sql

-- Restaurar a un punto específico
docker exec -i amc-postgres psql -U postgres -d pasarela_amc < backup_20260410.sql

-- ============================================================
# EJEMPLOS DE BÚSQUEDA AVANZADA
# ============================================================

-- Casos con geolocalización
SELECT cas_id, cas_expediente, cas_geo_data 
FROM t_cases 
WHERE cas_geo_data IS NOT NULL;

-- Casos en una zona específica
SELECT * FROM t_cases WHERE cas_location_zone = 'Norte';

-- Casos creados en el último mes
SELECT * FROM t_cases 
WHERE cas_created_at >= DATE_TRUNC('month', CURRENT_DATE);

-- Casos con documentos adjuntos
SELECT DISTINCT c.* 
FROM t_cases c
JOIN t_document d ON c.cas_id = d.doc_case_id;

-- Usuarios que nunca han iniciado sesión
SELECT * FROM t_user WHERE user_last_login IS NULL;

-- ============================================================
# DEBUG Y TROUBLESHOOTING
# ============================================================

-- Ver secuencias
SELECT * FROM t_sequences;

-- Resetear secuencia de expedientes
UPDATE t_sequences 
SET seq_value = 0 
WHERE seq_name LIKE 'expediente_%';

-- Ver triggers activos
SELECT 
    tgname,
    tgtype,
    tgenabled
FROM pg_trigger
WHERE tgname LIKE 'trg_%';

-- Deshabilitar trigger temporalmente
ALTER TABLE t_cases DISABLE TRIGGER trg_generate_expediente;

-- Habilitar trigger
ALTER TABLE t_cases ENABLE TRIGGER trg_generate_expediente;

-- Ver conexiones activas
SELECT 
    pid,
    usename,
    application_name,
    client_addr,
    state,
    query_start
FROM pg_stat_activity
WHERE datname = 'pasarela_amc';

-- Matar conexión específica
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE pid = 12345;
