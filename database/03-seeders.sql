-- ============================================================
-- DATOS INICIALES (SEEDERS)
-- Sistema Pasarela AMC - Microservicios
-- ============================================================

\c pasarela_amc;

-- ============================================================
-- 1. INSTITUCIONES EXTERNAS
-- Instituciones que pueden presentar requerimientos
-- ============================================================
INSERT INTO t_institution (ins_name, ins_code, ins_description, ins_contact_name, ins_contact_email, ins_active) VALUES
('Universidad Bicentenaria del Azuay', 'UBA-001', 'Universidad privada ubicada en Cuenca', 'Dr. Carlos Mendoza', 'carlos.mendoza@uba.edu.ec', TRUE),
('Cuerpo de Bomberos de Quito', 'CBQ-001', 'Servicio de bomberos de la ciudad', 'Cmdte. Juan Pérez', 'juan.perez@bomberos.gob.ec', TRUE),
('Secretaría de Ambiente del DMQ', 'SADMQ-001', 'Secretaría de ambiente del Distrito Metropolitano', 'Lcda. María García', 'maria.garcia@ambiente.quito', TRUE),
('Agencia de Regulación y Control de la Energía', 'ARCE-001', 'Regulación y control de energía eléctrica', 'Ing. Roberto Silva', 'roberto.silva@arce.gob.ec', TRUE),
('Intendencia de Policía de Pichincha', 'IPP-001', 'Intendencia de Policía provincial', 'Sr. Luis Torres', 'luis.torres@policia.gob.ec', TRUE),
('Municipio del Distrito Metropolitano', 'MDMQ-001', 'Gobierno local de Quito', 'Arq. Ana Martínez', 'ana.martinez@quito.gob.ec', TRUE),
('Ministerio de Salud Pública', 'MSP-001', 'Ministerio de Salud', 'Dr. Pedro López', 'pedro.lopez@msp.gob.ec', TRUE),
('Ministerio de Educación', 'MEDU-001', 'Ministerio de Educación', 'Lcda. Carmen Ruiz', 'carmen.ruiz@educacion.gob.ec', TRUE),
('Servicio Nacional de Aduanas del Ecuador', 'SENA-001', 'Aduanas del Ecuador', 'Ing. Jorge Castro', 'jorge.castro@senae.gob.ec', TRUE),
('Comisión de Tránsito del Ecuador', 'CTE-001', 'Control de tránsito terrestre', 'Tnlg. Miguel Hernández', 'miguel.hernandez@cte.gob.ec', TRUE);

-- ============================================================
-- 2. TIPOS DE TRÁMITE
-- Tipos de trámite disponibles en el sistema
-- ============================================================
INSERT INTO t_tramite_type (tra_name, tra_code, tra_description, tra_active) VALUES
('Denuncia', 'DENUNCIA', 'Reporte de una infracción o hecho contrario a la normativa', TRUE),
('Requerimiento', 'REQUERIMIENTO', 'Solicitud formal de intervención o acción', TRUE),
('Consulta', 'CONSULTA', 'Solicitud de información sobre normativa o procedimientos', TRUE),
('Sugerencia', 'SUGERENCIA', 'Propuesta de mejora para la gestión municipal', TRUE),
('Queja', 'QUEJA', 'Expresión de malestar por un servicio deficiente', TRUE),
('Denuncia Anónima', 'DENUNCIA-ANON', 'Denuncia sin identificación del denunciante', TRUE),
('Solicitud de Información', 'SOL-INFO', 'Petición formal de acceso a información pública', TRUE),
('Recurso de Apelación', 'REC-APEL', 'Apelación a una decisión administrativa', TRUE),
('Solicitud de Medida Cautelar', 'SOL-MEDIDA', 'Petición de medida preventiva urgente', TRUE),
('Reporte de Emergencia', 'REP-EMERG', 'Reporte de situación de emergencia', TRUE),
('Solicitud de Inspección', 'SOL-INSPEC', 'Petición de inspección técnica', TRUE);

-- ============================================================
-- 3. MATERIAS
-- Áreas de competencia sobre las cuales se hacen denuncias
-- ============================================================
INSERT INTO t_materia (mat_name, mat_code, mat_description, mat_department, mat_active) VALUES
('Construcción Ilegal', 'CONST-ILEG', 'Denuncias sobre edificaciones sin permiso', 'Dirección de Control Urbanístico', TRUE),
('Ruidos Molestos', 'RUIDOS', 'Denuncias por niveles de ruido excesivos', 'Dirección de Ambiente', TRUE),
('Areas Verdes', 'AREAS-VERDES', 'Denuncias sobre espacios públicos y áreas verdes', 'Secretaría de Ambiente', TRUE),
('Residuos y Aseo', 'RESIDUOS', 'Denuncias sobre manejo de basura y limpieza', 'EMASEO', TRUE),
('Tránsito y Movilidad', 'TRANSITO', 'Denuncias sobre交通 y movilidad urbana', 'Secretaría de Movilidad', TRUE),
('Agua y Saneamiento', 'AGUA', 'Denuncias sobre agua potable y alcantarillado', 'EMAAP', TRUE),
('Uso de Suelo', 'USO-SUELO', 'Denuncias sobre uso indebido de suelos', 'Dirección de Planificación', TRUE),
('Contaminación Ambiental', 'CONT-AMBI', 'Denuncias de contaminación del aire, agua, suelo', 'Secretaría de Ambiente', TRUE),
('Publicidad Visual', 'PUB-VISUAL', 'Denuncias sobre publicidad en espacios públicos', 'Dirección de Control', TRUE),
('Higiene de Alimentos', 'ALIMENTOS', 'Denuncias sobre alimentos en mal estado', 'Ministerio de Salud', TRUE),
('Seguridad Ciudadana', 'SEGURIDAD', 'Denuncias sobre inseguridad y orden público', 'Intendencia de Policía', TRUE),
('Especies Protegidas', 'ESP-PROTEG', 'Denuncias sobre caza/trafico de especies', 'Ministerio del Ambiente', TRUE),
('Incendios Forestales', 'INC-FOREST', 'Reportes de incendios en áreas verdes', 'Cuerpo de Bomberos', TRUE);

-- ============================================================
-- 4. PRIORIDADES
-- Niveles de prioridad para casos
-- ============================================================
INSERT INTO t_priority (pri_name, pri_code, pri_level, pri_color, pri_active) VALUES
('Muy Alta', 'MUY-ALTA', 1, '#DC2626', TRUE),      -- Rojo
('Alta', 'ALTA', 2, '#F97316', TRUE),             -- Naranja
('Media', 'MEDIA', 3, '#EAB308', TRUE),           -- Amarillo
('Baja', 'BAJA', 4, '#22C55E', TRUE),             -- Verde
('Muy Baja', 'MUY-BAJA', 5, '#3B82F6', TRUE);     -- Azul

-- ============================================================
-- 5. ESTADOS DE CASOS
-- Estados por los que pasa un caso
-- ============================================================
INSERT INTO t_status (sta_name, sta_code, sta_color, sta_order, sta_active) VALUES
('Pendiente', 'PENDIENTE', '#F59E0B', 1, TRUE),           -- Amarillo/naranja
('En Proceso', 'EN-PROCESO', '#3B82F6', 2, TRUE),        -- Azul
('Enviado a AMC', 'ENVIADO-AMC', '#8B5CF6', 3, TRUE),    -- Púrpura
('Revisión AMC', 'REVISION-AMC', '#EC4899', 4, TRUE),    -- Rosa
('Resuelto', 'RESUELTO', '#10B981', 5, TRUE),            -- Verde
('Cerrado', 'CERRADO', '#6B7280', 6, TRUE);              -- Gris

-- ============================================================
-- 6. ZONAS DEL DMQ
-- Zonas geográficas del Distrito Metropolitano de Quito
-- ============================================================
INSERT INTO t_zona (zon_name, zon_code, zon_description, zon_active) VALUES
('Centro Histórico', 'ZONA-1', 'Zona urbana central, patrimonio cultural', TRUE),
('Mariscal Sucre', 'ZONA-2', 'Zona comercial y turística', TRUE),
('Norte', 'ZONA-3', 'Zona residencial y comercial norte', TRUE),
('Sur', 'ZONA-4', 'Zona residencial sur de Quito', TRUE),
('Valles', 'ZONA-5', 'Zona de los valles circundantes', TRUE),
('Noroccidente', 'ZONA-6', 'Zona noroccidental del DMQ', TRUE),
('Los Chillos', 'ZONA-7', 'Zona del valle de Los Chillos', TRUE),
('Tumbaco', 'ZONA-8', 'Zona de Tumbaco y alrededores', TRUE),
('Mitad del Mundo', 'ZONA-9', 'Zona de la Mitad del Mundo', TRUE),
('Llano Alto', 'ZONA-10', 'Zona de Llano Chico y Alto', TRUE);

-- ============================================================
-- 7. USUARIO ADMINISTRADOR
-- Usuario administrador del sistema
-- Contraseña: password (en texto plano para demo)
-- En producción usar bcrypt hash
-- ============================================================
INSERT INTO t_user (
    user_username, 
    user_email, 
    user_password, 
    user_full_name, 
    user_institution_id, 
    user_role, 
    user_active
) VALUES (
    'admin_amc', 
    'admin@amc.gob.ec', 
    'password', 
    'Administrador del Sistema AMC', 
    6,  -- Municipio del DMQ
    'superadmin', 
    TRUE
);

-- ============================================================
-- 8. ACTUALIZAR SECUENCIA DE EXPEDIENTES
-- Inicializar secuencia para el año actual
-- ============================================================
INSERT INTO t_sequences (seq_name, seq_value) 
VALUES ('expediente_' || EXTRACT(YEAR FROM CURRENT_DATE)::TEXT, 0)
ON CONFLICT (seq_name) DO NOTHING;

-- ============================================================
-- 9. NOTIFICACIONES DE BIENVENIDA
-- Mensajes iniciales para el admin
-- ============================================================
INSERT INTO t_notification (not_user_id, not_title, not_message, not_type, not_link)
VALUES (
    1,
    'Bienvenido al Sistema',
    'Sistema de Pasarela de Requerimientos AMC activo y funcionando.',
    'success',
    '/dashboard'
);
