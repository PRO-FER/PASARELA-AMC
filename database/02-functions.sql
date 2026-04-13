-- ============================================================
-- FUNCIONES PL/pgSQL PARA LA BASE DE DATOS
-- Sistema Pasarela AMC - Microservicios
-- ============================================================

-- ============================================================
-- FUNCIÓN: Generar número de expediente automático
-- Formato: AMC-YYYY-NNNNNN
-- Ejemplo: AMC-2026-000001
-- ============================================================
CREATE OR REPLACE FUNCTION fn_generate_expediente()
RETURNS TRIGGER AS $$
DECLARE
    v_year INTEGER;                        -- Año actual
    v_sequence INTEGER;                   -- Número de secuencia
    v_expediente VARCHAR(20);             -- Expediente generado
    v_prefix VARCHAR(10);                  -- Prefijo AMC-AAAA-
BEGIN
    -- Obtener el año actual
    v_year := EXTRACT(YEAR FROM CURRENT_DATE);
    
    -- Crear el prefijo con el año
    v_prefix := 'AMC-' || v_year || '-';
    
    -- Bloquear la fila de secuencia para evitar race conditions
    -- Usamos una subconsulta para incrementar atómicamente
    UPDATE t_sequences 
    SET seq_value = seq_value + 1 
    WHERE seq_name = 'expediente_' || v_year
    RETURNING seq_value INTO v_sequence;
    
    -- Si no existe la secuencia para este año, crearla
    IF NOT FOUND THEN
        INSERT INTO t_sequences (seq_name, seq_value) 
        VALUES ('expediente_' || v_year, 1)
        RETURNING seq_value INTO v_sequence;
    END IF;
    
    -- Generar el expediente con ceros a la izquierda (6 dígitos)
    v_expediente := v_prefix || LPAD(v_sequence::TEXT, 6, '0');
    
    -- Asignar el expediente al nuevo caso
    NEW.cas_expediente := v_expediente;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- TABLA DE SECUENCIAS PARA EXPEDIENTES
-- Permite reiniciar la numeración por año
-- ============================================================
CREATE TABLE IF NOT EXISTS t_sequences (
    seq_id SERIAL PRIMARY KEY,
    seq_name VARCHAR(50) NOT NULL UNIQUE,
    seq_value INTEGER NOT NULL DEFAULT 0
);

-- ============================================================
-- FUNCIÓN: Actualizar timestamp automáticamente para t_user
-- Se ejecuta antes de cada UPDATE para mantener user_updated_at
-- ============================================================
CREATE OR REPLACE FUNCTION fn_update_user_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.user_updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- TRIGGER: Actualizar timestamp en tabla t_user
-- Se dispara antes de cada UPDATE
-- ============================================================
DROP TRIGGER IF EXISTS trg_user_updated_at ON t_user;
CREATE TRIGGER trg_user_updated_at
    BEFORE UPDATE ON t_user
    FOR EACH ROW
    EXECUTE FUNCTION fn_update_user_timestamp();

-- ============================================================
-- TRIGGER: Actualizar timestamp en tabla t_cases
-- ============================================================
CREATE TRIGGER trg_cases_updated_at
    BEFORE UPDATE ON t_cases
    FOR EACH ROW
    EXECUTE FUNCTION fn_update_timestamp();

-- ============================================================
-- TRIGGER: Actualizar timestamp en tabla t_institution
-- ============================================================
CREATE TRIGGER trg_institution_updated_at
    BEFORE UPDATE ON t_institution
    FOR EACH ROW
    EXECUTE FUNCTION fn_update_timestamp();

-- ============================================================
-- FUNCIÓN: Registrar en log de auditoría
-- Inserta un registro cada vez que hay cambios en tablas
-- ============================================================
CREATE OR REPLACE FUNCTION fn_audit_log()
RETURNS TRIGGER AS $$
DECLARE
    v_audit_data JSONB;              -- Datos para el log
BEGIN
    -- Crear objeto JSON con los datos del registro
    v_audit_data := jsonb_build_object(
        'table', TG_TABLE_NAME,
        'operation', TG_OP,
        'record_id', NEW.id
    );
    
    -- Insertar en el log de auditoría
    INSERT INTO t_audit_log (
        aud_action,
        aud_table_name,
        aud_record_id,
        aud_new_values
    ) VALUES (
        TG_OP,                                    -- INSERT, UPDATE, DELETE
        TG_TABLE_NAME,
        COALESCE(NEW.id, OLD.id),
        CASE WHEN TG_OP IN ('INSERT', 'UPDATE') 
             THEN to_jsonb(NEW) 
             ELSE NULL 
        END
    );
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FUNCIÓN: Obtener estadísticas de casos
-- Retorna conteo de casos por estado y prioridad
-- ============================================================
CREATE OR REPLACE FUNCTION fn_get_case_stats(p_user_id INTEGER DEFAULT NULL)
RETURNS TABLE (
    total_cases BIGINT,
    pending_cases BIGINT,
    in_progress_cases BIGINT,
    resolved_cases BIGINT,
    closed_cases BIGINT,
    cases_this_month BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        -- Total de casos
        COUNT(*)::BIGINT AS total_cases,
        
        -- Casos pendientes (estado = 1)
        COUNT(*) FILTER (WHERE c.cas_status_id = 1)::BIGINT AS pending_cases,
        
        -- Casos en proceso (estado = 2)
        COUNT(*) FILTER (WHERE c.cas_status_id = 2)::BIGINT AS in_progress_cases,
        
        -- Casos resueltos (estado = 3)
        COUNT(*) FILTER (WHERE c.cas_status_id = 3)::BIGINT AS resolved_cases,
        
        -- Casos cerrados (estado = 4)
        COUNT(*) FILTER (WHERE c.cas_status_id = 4)::BIGINT AS closed_cases,
        
        -- Casos de este mes
        COUNT(*) FILTER (WHERE c.cas_created_at >= DATE_TRUNC('month', CURRENT_DATE))::BIGINT AS cases_this_month
    FROM t_cases c
    WHERE 
        -- Filtrar por usuario si se proporciona
        (p_user_id IS NULL OR c.cas_user_id = p_user_id);
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FUNCIÓN: Obtener último caso de un usuario
-- Retorna el caso más reciente creado
-- ============================================================
CREATE OR REPLACE FUNCTION fn_get_last_case(p_user_id INTEGER)
RETURNS TABLE (
    cas_id INTEGER,
    cas_expediente VARCHAR(20),
    cas_subject VARCHAR(250),
    cas_status_name VARCHAR(50),
    cas_created_at TIMESTAMP
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.cas_id,
        c.cas_expediente,
        c.cas_subject,
        s.sta_name,
        c.cas_created_at
    FROM t_cases c
    LEFT JOIN t_status s ON c.cas_status_id = s.sta_id
    WHERE c.cas_user_id = p_user_id
    ORDER BY c.cas_created_at DESC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FUNCIÓN: Buscar casos con filtros
-- Permite búsqueda flexible por múltiples criterios
-- ============================================================
CREATE OR REPLACE FUNCTION fn_search_cases(
    p_user_id INTEGER DEFAULT NULL,
    p_status_id INTEGER DEFAULT NULL,
    p_materia_id INTEGER DEFAULT NULL,
    p_priority_id INTEGER DEFAULT NULL,
    p_search_text VARCHAR DEFAULT NULL,
    p_limit INTEGER DEFAULT 50,
    p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
    cas_id INTEGER,
    cas_expediente VARCHAR(20),
    cas_subject VARCHAR(250),
    cas_description TEXT,
    cas_status_name VARCHAR(50),
    cas_priority_name VARCHAR(50),
    cas_materia_name VARCHAR(100),
    cas_created_at TIMESTAMP,
    cas_updated_at TIMESTAMP,
    doc_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.cas_id,
        c.cas_expediente,
        c.cas_subject,
        c.cas_description,
        s.sta_name,
        p.pri_name,
        m.mat_name,
        c.cas_created_at,
        c.cas_updated_at,
        COUNT(d.doc_id)::BIGINT AS doc_count
    FROM t_cases c
    LEFT JOIN t_status s ON c.cas_status_id = s.sta_id
    LEFT JOIN t_priority p ON c.cas_priority_id = p.pri_id
    LEFT JOIN t_materia m ON c.cas_materia_id = m.mat_id
    LEFT JOIN t_document d ON c.cas_id = d.doc_case_id
    WHERE
        -- Filtro por usuario (obligatorio)
        c.cas_user_id = COALESCE(p_user_id, c.cas_user_id)
        -- Filtro por estado
        AND (p_status_id IS NULL OR c.cas_status_id = p_status_id)
        -- Filtro por materia
        AND (p_materia_id IS NULL OR c.cas_materia_id = p_materia_id)
        -- Filtro por prioridad
        AND (p_priority_id IS NULL OR c.cas_priority_id = p_priority_id)
        -- Búsqueda por texto en asunto o descripción
        AND (p_search_text IS NULL OR 
             c.cas_subject ILIKE '%' || p_search_text || '%' OR
             c.cas_description ILIKE '%' || p_search_text || '%')
    GROUP BY c.cas_id, s.sta_name, p.pri_name, m.mat_name
    ORDER BY c.cas_created_at DESC
    LIMIT p_limit
    OFFSET p_offset;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FUNCIÓN: Obtener detalle completo de un caso
-- Incluye documentos y datos relacionados
-- ============================================================
CREATE OR REPLACE FUNCTION fn_get_case_detail(p_case_id INTEGER)
RETURNS TABLE (
    cas_id INTEGER,
    cas_expediente VARCHAR(20),
    cas_subject VARCHAR(250),
    cas_description TEXT,
    cas_declaration TEXT,
    cas_cautionary_measures TEXT,
    cas_location_address TEXT,
    cas_location_zone VARCHAR(100),
    cas_geo_data JSONB,
    cas_institution_response TEXT,
    cas_admin_notes TEXT,
    cas_created_at TIMESTAMP,
    cas_updated_at TIMESTAMP,
    cas_closed_at TIMESTAMP,
    user_full_name VARCHAR(150),
    user_email VARCHAR(100),
    institution_name VARCHAR(200),
    tramite_name VARCHAR(100),
    materia_name VARCHAR(100),
    priority_name VARCHAR(50),
    priority_color VARCHAR(7),
    status_name VARCHAR(50),
    status_color VARCHAR(7)
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        c.cas_id,
        c.cas_expediente,
        c.cas_subject,
        c.cas_description,
        c.cas_declaration,
        c.cas_cautionary_measures,
        c.cas_location_address,
        c.cas_location_zone,
        c.cas_geo_data,
        c.cas_institution_response,
        c.cas_admin_notes,
        c.cas_created_at,
        c.cas_updated_at,
        c.cas_closed_at,
        u.user_full_name,
        u.user_email,
        i.ins_name AS institution_name,
        t.traname AS tramite_name,
        m.mat_name,
        p.pri_name,
        p.pri_color,
        s.sta_name,
        s.sta_color
    FROM t_cases c
    JOIN t_user u ON c.cas_user_id = u.user_id
    JOIN t_institution i ON u.user_institution_id = i.ins_id
    LEFT JOIN t_tramite_type tt ON c.cas_tramite_id = tt.tra_id
    LEFT JOIN t_materia m ON c.cas_materia_id = m.mat_id
    LEFT JOIN t_priority p ON c.cas_priority_id = p.pri_id
    LEFT JOIN t_status s ON c.cas_status_id = s.sta_id
    WHERE c.cas_id = p_case_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FUNCIÓN: Actualizar estado de caso
-- Permite cambiar el estado con validaciones
-- ============================================================
CREATE OR REPLACE FUNCTION fn_update_case_status(
    p_case_id INTEGER,
    p_new_status_id INTEGER,
    p_user_id INTEGER,
    p_notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
    v_current_status INTEGER;
    v_result BOOLEAN := FALSE;
BEGIN
    -- Obtener estado actual del caso
    SELECT cas_status_id INTO v_current_status
    FROM t_cases
    WHERE cas_id = p_case_id;
    
    -- Validar transición de estado
    IF v_current_status = 4 THEN
        -- No permitir cambios si está cerrado
        RAISE EXCEPTION 'No se puede modificar un caso cerrado';
        RETURN FALSE;
    END IF;
    
    -- Actualizar estado
    UPDATE t_cases
    SET 
        cas_status_id = p_new_status_id,
        cas_updated_at = CURRENT_TIMESTAMP,
        cas_closed_at = CASE WHEN p_new_status_id = 4 THEN CURRENT_TIMESTAMP ELSE cas_closed_at END
    WHERE cas_id = p_case_id;
    
    -- Registrar en auditoría
    INSERT INTO t_audit_log (
        aud_user_id,
        aud_action,
        aud_table_name,
        aud_record_id,
        aud_new_values
    ) VALUES (
        p_user_id,
        'STATUS_CHANGE',
        't_cases',
        p_case_id,
        jsonb_build_object(
            'old_status', v_current_status,
            'new_status', p_new_status_id,
            'notes', p_notes
        )
    );
    
    v_result := TRUE;
    RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FUNCIÓN: Hashear contraseña
-- Usa bcrypt para seguridad
-- ============================================================
CREATE OR REPLACE FUNCTION fn_hash_password(p_password VARCHAR)
RETURNS VARCHAR AS $$
BEGIN
    -- Esta función es un wrapper
    -- El hashing real se hace en la aplicación Node.js
    RETURN p_password;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FUNCIÓN: Validar credenciales de usuario
-- Retorna true si las credenciales son válidas
-- ============================================================
CREATE OR REPLACE FUNCTION fn_validate_credentials(
    p_email VARCHAR,
    p_password VARCHAR
)
RETURNS TABLE (
    is_valid BOOLEAN,
    user_id INTEGER,
    user_role VARCHAR(20),
    user_full_name VARCHAR(150),
    institution_name VARCHAR(200)
) AS $$
DECLARE
    v_user RECORD;
BEGIN
    -- Buscar usuario por email
    SELECT * INTO v_user
    FROM t_user
    WHERE user_email = p_email AND user_active = TRUE;
    
    IF NOT FOUND THEN
        RETURN QUERY SELECT FALSE, NULL, NULL, NULL, NULL;
        RETURN;
    END IF;
    
    -- Verificar contraseña (comparación directa por simplicidad)
    -- En producción usar bcrypt.compare() en Node.js
    IF v_user.user_password = p_password THEN
        -- Actualizar último login
        UPDATE t_user
        SET user_last_login = CURRENT_TIMESTAMP
        WHERE user_id = v_user.user_id;
        
        RETURN QUERY 
        SELECT TRUE, v_user.user_id, v_user.user_role, v_user.user_full_name, i.ins_name
        FROM t_user u
        JOIN t_institution i ON u.user_institution_id = i.ins_id
        WHERE u.user_id = v_user.user_id;
    ELSE
        RETURN QUERY SELECT FALSE, NULL, NULL, NULL, NULL;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FUNCIÓN: Crear notificación
-- ============================================================
CREATE OR REPLACE FUNCTION fn_create_notification(
    p_user_id INTEGER,
    p_title VARCHAR(200),
    p_message TEXT,
    p_type VARCHAR(50) DEFAULT 'info',
    p_link VARCHAR(255) DEFAULT NULL
)
RETURNS INTEGER AS $$
DECLARE
    v_notif_id INTEGER;
BEGIN
    INSERT INTO t_notification (not_user_id, not_title, not_message, not_type, not_link)
    VALUES (p_user_id, p_title, p_message, p_type, p_link)
    RETURNING not_id INTO v_notif_id;
    
    RETURN v_notif_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FUNCIÓN: Obtener notificaciones de usuario
-- ============================================================
CREATE OR REPLACE FUNCTION fn_get_user_notifications(p_user_id INTEGER)
RETURNS TABLE (
    not_id INTEGER,
    not_title VARCHAR(200),
    not_message TEXT,
    not_type VARCHAR(50),
    not_read BOOLEAN,
    not_link VARCHAR(255),
    not_created_at TIMESTAMP
) AS $$
BEGIN
    RETURN QUERY
    SELECT n.not_id, n.not_title, n.not_message, n.not_type, n.not_read, n.not_link, n.not_created_at
    FROM t_notification n
    WHERE n.not_user_id = p_user_id
    ORDER BY n.not_created_at DESC
    LIMIT 50;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- FUNCIÓN: Marcar notificación como leída
-- ============================================================
CREATE OR REPLACE FUNCTION fn_mark_notification_read(p_notif_id INTEGER, p_user_id INTEGER)
RETURNS BOOLEAN AS $$
BEGIN
    UPDATE t_notification
    SET not_read = TRUE
    WHERE not_id = p_notif_id AND not_user_id = p_user_id;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;
