-- TRIGGERS PARA AUTOMATIZACION
-- Sistema Pasarela AMC - Microservicios

\c pasarela_amc;

-- TRIGGER: Generar expediente automatico al crear caso
CREATE OR REPLACE TRIGGER trg_generate_expediente
    BEFORE INSERT ON t_cases
    FOR EACH ROW
    WHEN (NEW.cas_expediente IS NULL)
    EXECUTE FUNCTION fn_generate_expediente();

-- Funcion para estado por defecto
CREATE OR REPLACE FUNCTION fn_set_default_status()
RETURNS TRIGGER AS $$
BEGIN
    NEW.cas_status_id := COALESCE(NEW.cas_status_id, 1);
    NEW.cas_created_at := COALESCE(NEW.cas_created_at, CURRENT_TIMESTAMP);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- TRIGGER: Asignar estado inicial
CREATE OR REPLACE TRIGGER trg_set_default_status
    BEFORE INSERT ON t_cases
    FOR EACH ROW
    WHEN (NEW.cas_status_id IS NULL)
    EXECUTE FUNCTION fn_set_default_status();

-- Funcion para auditar casos
CREATE OR REPLACE FUNCTION fn_audit_cases()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO t_audit_log (aud_action, aud_table_name, aud_record_id, aud_new_values)
        VALUES ('INSERT', 't_cases', NEW.cas_id,
                jsonb_build_object('expediente', NEW.cas_expediente, 'subject', NEW.cas_subject));
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO t_audit_log (aud_action, aud_table_name, aud_record_id, aud_old_values, aud_new_values)
        VALUES ('UPDATE', 't_cases', NEW.cas_id,
                jsonb_build_object('status_id', OLD.cas_status_id),
                jsonb_build_object('status_id', NEW.cas_status_id));
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO t_audit_log (aud_action, aud_table_name, aud_record_id, aud_old_values)
        VALUES ('DELETE', 't_cases', OLD.cas_id,
                jsonb_build_object('expediente', OLD.cas_expediente));
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- TRIGGER: Auditar casos
CREATE OR REPLACE TRIGGER trg_audit_cases
    AFTER INSERT OR UPDATE OR DELETE ON t_cases
    FOR EACH ROW
    EXECUTE FUNCTION fn_audit_cases();

-- Funcion para auditar usuarios
CREATE OR REPLACE FUNCTION fn_audit_users()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO t_audit_log (aud_action, aud_table_name, aud_record_id, aud_new_values)
        VALUES ('INSERT', 't_user', NEW.user_id,
                jsonb_build_object('username', NEW.user_username));
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        INSERT INTO t_audit_log (aud_action, aud_table_name, aud_record_id, aud_old_values, aud_new_values)
        VALUES ('UPDATE', 't_user', NEW.user_id,
                jsonb_build_object('active', OLD.user_active),
                jsonb_build_object('active', NEW.user_active));
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        INSERT INTO t_audit_log (aud_action, aud_table_name, aud_record_id, aud_old_values)
        VALUES ('DELETE', 't_user', OLD.user_id,
                jsonb_build_object('username', OLD.user_username));
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- TRIGGER: Auditar usuarios
CREATE OR REPLACE TRIGGER trg_audit_users
    AFTER INSERT OR UPDATE OR DELETE ON t_user
    FOR EACH ROW
    EXECUTE FUNCTION fn_audit_users();

-- Funcion para auditar documentos
CREATE OR REPLACE FUNCTION fn_audit_documents()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO t_audit_log (aud_action, aud_table_name, aud_record_id, aud_new_values)
    VALUES ('INSERT', 't_document', NEW.doc_id,
            jsonb_build_object('original_name', NEW.doc_original_name));
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- TRIGGER: Auditar documentos
CREATE OR REPLACE TRIGGER trg_audit_documents
    AFTER INSERT ON t_document
    FOR EACH ROW
    EXECUTE FUNCTION fn_audit_documents();

-- Cleanup de notificaciones antiguas
CREATE OR REPLACE FUNCTION fn_cleanup_old_notifications()
RETURNS INTEGER AS $$
DECLARE
    v_deleted INTEGER;
BEGIN
    DELETE FROM t_notification
    WHERE not_read = TRUE
    AND not_created_at < CURRENT_TIMESTAMP - INTERVAL '30 days';
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
    RETURN v_deleted;
END;
$$ LANGUAGE plpgsql;

-- Health check
CREATE OR REPLACE FUNCTION fn_health_check()
RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
    v_user_count INTEGER;
    v_case_count INTEGER;
    v_doc_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_user_count FROM t_user;
    SELECT COUNT(*) INTO v_case_count FROM t_cases;
    SELECT COUNT(*) INTO v_doc_count FROM t_document;
    v_result := jsonb_build_object(
        'status', 'healthy',
        'timestamp', CURRENT_TIMESTAMP,
        'database', 'pasarela_amc',
        'version', '1.0.0',
        'stats', jsonb_build_object(
            'users', v_user_count,
            'cases', v_case_count,
            'documents', v_doc_count
        )
    );
    RETURN v_result;
END;
$$ LANGUAGE plpgsql;
