-- ============================================================
-- BASE DE DATOS: pasarela_amc
-- Sistema de Gestión de Requerimientos - Agencia Metropolitana de Control
-- Arquitectura de Microservicios
-- ============================================================

-- Crear la base de datos
CREATE DATABASE pasarela_amc;

-- Conectarse a la base de datos
\c pasarela_amc;

-- ============================================================
-- EXTENSIONES NECESARIAS
-- ============================================================

-- Generador de UUIDs únicos para identificar registros
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- TABLA: T_INSTITUTION (Instituciones externas)
-- Almacena las instituciones que pueden presentar requerimientos
-- Ejemplo: UBA, Bomberos, Secretaría de Ambiente, etc.
-- ============================================================
CREATE TABLE t_institution (
    ins_id SERIAL PRIMARY KEY,                                    -- ID único autoincrementable
    ins_name VARCHAR(200) NOT NULL,                              -- Nombre de la institución
    ins_code VARCHAR(20) NOT NULL UNIQUE,                        -- Código único (ej: UBA-001)
    ins_description TEXT,                                        -- Descripción de la institución
    ins_contact_name VARCHAR(100),                              -- Nombre del contacto principal
    ins_contact_email VARCHAR(100),                             -- Email del contacto
    ins_contact_phone VARCHAR(20),                              -- Teléfono del contacto
    ins_address TEXT,                                           -- Dirección física
    ins_active BOOLEAN DEFAULT TRUE,                            -- Si está activa para usar el sistema
    ins_created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,         -- Fecha de creación
    ins_updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP          -- Última modificación
);

-- ============================================================
-- TABLA: T_USER (Usuarios del sistema)
-- Usuarios que representan a las instituciones
-- Cada usuario pertenece a una institución específica
-- ============================================================
CREATE TABLE t_user (
    user_id SERIAL PRIMARY KEY,                                  -- ID único autoincrementable
    user_username VARCHAR(50) NOT NULL UNIQUE,                  -- Nombre de usuario único
    user_email VARCHAR(100) NOT NULL UNIQUE,                     -- Email único del usuario
    user_password VARCHAR(255) NOT NULL,                         -- Contraseña hasheada (bcrypt)
    user_full_name VARCHAR(150) NOT NULL,                        -- Nombre completo
    user_institution_id INTEGER REFERENCES t_institution(ins_id), -- FK a institución
    user_role VARCHAR(20) DEFAULT 'user',                        -- Rol: user, admin, superadmin
    user_active BOOLEAN DEFAULT TRUE,                           -- Si el usuario está activo
    user_last_login TIMESTAMP,                                  -- Última fecha de login
    user_created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,         -- Fecha de creación
    user_updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP         -- Última modificación
);

-- ============================================================
-- TABLA: T_TRAMITE_TYPE (Tipos de trámite)
-- Define los tipos de trámite disponibles
-- Ejemplo: Denuncia, Requerimiento, Consulta, etc.
-- ============================================================
CREATE TABLE t_tramite_type (
    tra_id SERIAL PRIMARY KEY,                                   -- ID único
    tra_name VARCHAR(100) NOT NULL,                              -- Nombre del tipo de trámite
    tra_code VARCHAR(20) NOT NULL UNIQUE,                        -- Código único (ej: DENUNCIA)
    tra_description TEXT,                                       -- Descripción
    tra_active BOOLEAN DEFAULT TRUE,                            -- Si está activo
    tra_created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLA: T_MATERIA (Materias/Áreas de competencia)
-- Define las materias sobre las cuales se pueden hacer denuncias
-- Ejemplo: Construcción, Ruidos, Areas Verdes, etc.
-- ============================================================
CREATE TABLE t_materia (
    mat_id SERIAL PRIMARY KEY,                                   -- ID único
    mat_name VARCHAR(100) NOT NULL,                              -- Nombre de la materia
    mat_code VARCHAR(20) NOT NULL UNIQUE,                        -- Código único
    mat_description TEXT,                                       -- Descripción
    mat_department VARCHAR(100),                                -- Departamento responsable
    mat_active BOOLEAN DEFAULT TRUE,                            -- Si está activa
    mat_created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLA: T_PRIORITY (Prioridades de casos)
-- Define los niveles de prioridad para los casos
-- ============================================================
CREATE TABLE t_priority (
    pri_id SERIAL PRIMARY KEY,
    pri_name VARCHAR(50) NOT NULL,
    pri_code VARCHAR(20) NOT NULL UNIQUE,
    pri_level INTEGER NOT NULL,                                 -- Nivel numérico (1=alta, 3=baja)
    pri_color VARCHAR(7) DEFAULT '#000000',                     -- Color en hex para UI
    pri_active BOOLEAN DEFAULT TRUE
);

-- ============================================================
-- TABLA: T_ZONA (Zonas geográficas del DMQ)
-- Divide Quito en zonas para geolocalización
-- ============================================================
CREATE TABLE t_zona (
    zon_id SERIAL PRIMARY KEY,
    zon_name VARCHAR(100) NOT NULL,
    zon_code VARCHAR(20) NOT NULL UNIQUE,
    zon_description TEXT,
    zon_active BOOLEAN DEFAULT TRUE
);

-- ============================================================
-- TABLA: T_STATUS (Estados de casos)
-- Estados por los que puede pasar un caso
-- ============================================================
CREATE TABLE t_status (
    sta_id SERIAL PRIMARY KEY,
    sta_name VARCHAR(50) NOT NULL,
    sta_code VARCHAR(20) NOT NULL UNIQUE,
    sta_color VARCHAR(7) DEFAULT '#000000',
    sta_order INTEGER DEFAULT 0,
    sta_active BOOLEAN DEFAULT TRUE
);

-- ============================================================
-- TABLA: T_CASES (Casos/Requerimientos)
-- Tabla principal que almacena todos los casos
-- ============================================================
CREATE TABLE t_cases (
    cas_id SERIAL PRIMARY KEY,                                  -- ID único
    cas_expediente VARCHAR(20) UNIQUE,                          -- Número de expediente AMC-YYYY-NNNNNN
    cas_user_id INTEGER NOT NULL REFERENCES t_user(user_id),   -- FK a usuario que creó
    cas_tramite_id INTEGER REFERENCES t_tramite_type(tra_id),   -- FK a tipo de trámite
    cas_materia_id INTEGER REFERENCES t_materia(mat_id),        -- FK a materia
    cas_priority_id INTEGER REFERENCES t_priority(pri_id),     -- FK a prioridad
    cas_status_id INTEGER REFERENCES t_status(sta_id),          -- FK a estado
    cas_subject VARCHAR(250) NOT NULL,                         -- Asunto/delito
    cas_description TEXT,                                      -- Descripción detallada
    cas_declaration TEXT,                                      -- Declaración del denunciante
    cas_cautionary_measures TEXT,                              -- Medidas cautelares solicitadas
    cas_location_address TEXT,                                  -- Dirección del incidente
    cas_location_zone VARCHAR(100),                            -- Zona del DMQ
    cas_geo_data JSONB,                                        -- Datos de geolocalización (lat, lng)
    cas_institution_response TEXT,                             -- Respuesta de la institución AMC
    cas_admin_notes TEXT,                                      -- Notas administrativas internas
    cas_resolution_date DATE,                                  -- Fecha de resolución
    cas_created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    cas_updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    cas_closed_at TIMESTAMP                                    -- Fecha de cierre
);

-- ============================================================
-- TABLA: T_DOCUMENT (Documentos adjuntos a casos)
-- Almacena metadata de documentos subidos
-- El archivo físico se guarda en el servicio de documentos
-- ============================================================
CREATE TABLE t_document (
    doc_id SERIAL PRIMARY KEY,
    doc_case_id INTEGER REFERENCES t_cases(cas_id),            -- FK a caso
    doc_user_id INTEGER REFERENCES t_user(user_id),             -- FK a usuario que subió
    doc_original_name VARCHAR(255) NOT NULL,                    -- Nombre original del archivo
    doc_stored_name VARCHAR(255) NOT NULL,                      -- Nombre guardado en storage
    doc_mime_type VARCHAR(100),                                -- Tipo MIME (application/pdf, image/jpeg)
    doc_size INTEGER,                                          -- Tamaño en bytes
    doc_type VARCHAR(50),                                      -- Tipo: evidence, response, annex
    doc_path VARCHAR(500),                                     -- Ruta relativa en storage
    doc_created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLA: T_AUDIT_LOG (Log de auditoría)
-- Registro de todas las acciones importantes en el sistema
-- ============================================================
CREATE TABLE t_audit_log (
    aud_id SERIAL PRIMARY KEY,
    aud_user_id INTEGER REFERENCES t_user(user_id),
    aud_action VARCHAR(100) NOT NULL,                          -- Acción realizada
    aud_table_name VARCHAR(50),                               -- Tabla afectada
    aud_record_id INTEGER,                                    -- ID del registro afectado
    aud_old_values JSONB,                                     -- Valores anteriores
    aud_new_values JSONB,                                     -- Valores nuevos
    aud_ip_address VARCHAR(45),                                -- IP del cliente
    aud_user_agent TEXT,                                      -- User agent del navegador
    aud_created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- TABLA: T_NOTIFICATION (Notificaciones)
-- Almacena notificaciones para usuarios
-- ============================================================
CREATE TABLE t_notification (
    not_id SERIAL PRIMARY KEY,
    not_user_id INTEGER REFERENCES t_user(user_id),
    not_title VARCHAR(200) NOT NULL,
    not_message TEXT NOT NULL,
    not_type VARCHAR(50) DEFAULT 'info',                      -- info, warning, success, error
    not_read BOOLEAN DEFAULT FALSE,
    not_link VARCHAR(255),
    not_created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- ÍNDICES PARA MEJORAR RENDIMIENTO
-- ============================================================

-- Índice para buscar casos por usuario rápidamente
CREATE INDEX idx_cases_user_id ON t_cases(cas_user_id);

-- Índice para buscar casos por expediente
CREATE INDEX idx_cases_expediente ON t_cases(cas_expediente);

-- Índice para buscar casos por estado
CREATE INDEX idx_cases_status ON t_cases(cas_status_id);

-- Índice para buscar documentos por caso
CREATE INDEX idx_document_case_id ON t_document(doc_case_id);

-- Índice para búsqueda de usuarios por email
CREATE INDEX idx_user_email ON t_user(user_email);

-- Índice para auditoría por fecha
CREATE INDEX idx_audit_created_at ON t_audit_log(aud_created_at);

-- ============================================================
-- COMENTARIOS EN TABLAS
-- ============================================================

COMMENT ON TABLE t_institution IS 'Instituciones externas (UBA, Bomberos, Ambiente, etc.)';
COMMENT ON TABLE t_user IS 'Usuarios del sistema, cada uno asociado a una institución';
COMMENT ON TABLE t_cases IS 'Casos/requerimientos principal del sistema';
COMMENT ON TABLE t_document IS 'Documentos adjuntos a los casos';
