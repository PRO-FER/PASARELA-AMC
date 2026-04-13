require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3003;
const JWT_SECRET = process.env.JWT_SECRET || 'amc-secret-key-change-in-production';

const pool = new Pool({
    host: process.env.DB_HOST || 'postgres',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'pasarela_amc',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '1234',
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

pool.query('SELECT NOW()')
    .then(() => console.log('Cases Service: Conexion a PostgreSQL exitosa'))
    .catch(err => console.error('Cases Service: Error de conexion:', err));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(helmet());
app.use(morgan('dev'));

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10000
});
app.use('/api/', limiter);

function authMiddleware(req, res, next) {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Token no proporcionado' });
    }
    
    const token = authHeader.split(' ')[1];
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Token invalido o expirado' });
    }
}

// Catalogos
app.get('/api/catalogs/tramites', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT tra_id, tra_name, tra_code, tra_description
             FROM t_tramite_type
             WHERE tra_active = TRUE
             ORDER BY tra_name ASC`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error listando tramites:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

app.get('/api/catalogs/materias', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT mat_id, mat_name, mat_code, mat_description, mat_department
             FROM t_materia
             WHERE mat_active = TRUE
             ORDER BY mat_name ASC`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error listando materias:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

app.get('/api/catalogs/priorities', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT pri_id, pri_name, pri_code, pri_level, pri_color
             FROM t_priority
             WHERE pri_active = TRUE
             ORDER BY pri_level ASC`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error listando prioridades:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

app.get('/api/catalogs/status', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT sta_id, sta_name, sta_code, sta_color, sta_order
             FROM t_status
             WHERE sta_active = TRUE
             ORDER BY sta_order ASC`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error listando estados:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

app.get('/api/catalogs/zonas', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT zon_id, zon_name, zon_code, zon_description
             FROM t_zona
             WHERE zon_active = TRUE
             ORDER BY zon_name ASC`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error('Error listando zonas:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// GET /api/cases
app.get('/api/cases', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        const userRole = req.user.role;
        const { statusId, materiaId, priorityId, search, limit = 50, offset = 0 } = req.query;
        
        let query = `
            SELECT c.cas_id, c.cas_expediente, c.cas_subject, c.cas_description,
                   c.cas_location_zone, c.cas_created_at, c.cas_updated_at,
                   s.sta_name as status_name, s.sta_color as status_color,
                   p.pri_name as priority_name, p.pri_color as priority_color,
                   m.mat_name as materia_name,
                   COUNT(d.doc_id) as document_count
            FROM t_cases c
            LEFT JOIN t_status s ON c.cas_status_id = s.sta_id
            LEFT JOIN t_priority p ON c.cas_priority_id = p.pri_id
            LEFT JOIN t_materia m ON c.cas_materia_id = m.mat_id
            LEFT JOIN t_document d ON c.cas_id = d.doc_case_id
            WHERE 1=1
        `;
        
        const params = [];
        let paramCount = 0;
        
        if (userRole !== 'admin' && userRole !== 'superadmin') {
            paramCount++;
            query += ` AND c.cas_user_id = $${paramCount}`;
            params.push(userId);
        }
        
        if (statusId) {
            paramCount++;
            query += ` AND c.cas_status_id = $${paramCount}`;
            params.push(statusId);
        }
        
        if (materiaId) {
            paramCount++;
            query += ` AND c.cas_materia_id = $${paramCount}`;
            params.push(materiaId);
        }
        
        if (priorityId) {
            paramCount++;
            query += ` AND c.cas_priority_id = $${paramCount}`;
            params.push(priorityId);
        }
        
        if (search) {
            paramCount++;
            query += ` AND (c.cas_subject ILIKE '%' || $${paramCount} || '%' OR c.cas_description ILIKE '%' || $${paramCount} || '%')`;
            params.push(search);
        }
        
        query += ` GROUP BY c.cas_id, s.sta_name, s.sta_color, p.pri_name, p.pri_color, m.mat_name`;
        query += ` ORDER BY c.cas_created_at DESC`;
        
        paramCount++;
        query += ` LIMIT $${paramCount}`;
        params.push(parseInt(limit));
        paramCount++;
        query += ` OFFSET $${paramCount}`;
        params.push(parseInt(offset));
        
        const result = await pool.query(query, params);
        
        res.json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error listando casos:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// POST /api/cases
app.post('/api/cases', authMiddleware, async (req, res) => {
    const client = await pool.connect();
    
    try {
        await client.query('BEGIN');
        
        const userId = req.user.userId;
        
        const {
            tramiteId, materiaId, priorityId,
            subject, description, declaration, cautionaryMeasures,
            locationAddress, locationZone, geoData
        } = req.body;
        
        const result = await client.query(
            `INSERT INTO t_cases (
                cas_user_id, cas_tramite_id, cas_materia_id, cas_priority_id,
                cas_subject, cas_description, cas_declaration, cas_cautionary_measures,
                cas_location_address, cas_location_zone, cas_geo_data,
                cas_status_id, cas_created_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 1, NOW())
            RETURNING cas_id, cas_expediente, cas_subject, cas_status_id, cas_created_at`,
            [
                userId, tramiteId, materiaId, priorityId,
                subject, description, declaration, cautionaryMeasures,
                locationAddress, locationZone, geoData ? JSON.stringify(geoData) : null
            ]
        );
        
        const newCase = result.rows[0];
        
        await client.query(
            `INSERT INTO t_notification (not_user_id, not_title, not_message, not_type, not_link)
             VALUES ($1, $2, $3, 'success', $4)`,
            [userId, 'Caso creado exitosamente', `Se ha creado el caso ${newCase.cas_expediente}`, `/cases/${newCase.cas_id}`]
        );
        
        await client.query('COMMIT');
        
        res.status(201).json({
            success: true,
            message: 'Caso creado exitosamente',
            data: newCase
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error creando caso:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    } finally {
        client.release();
    }
});

// GET /api/cases/stats
app.get('/api/cases/stats', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        const userRole = req.user.role;
        
        let whereClause = '';
        let params = [];
        
        if (userRole !== 'admin' && userRole !== 'superadmin') {
            whereClause = 'WHERE cas_user_id = $1';
            params = [userId];
        }
        
        const statsQuery = `
            SELECT 
                COUNT(*) as total_cases,
                COUNT(*) FILTER (WHERE cas_status_id = 1) as pending_cases,
                COUNT(*) FILTER (WHERE cas_status_id = 2) as in_progress_cases,
                COUNT(*) FILTER (WHERE cas_status_id = 3) as sent_cases,
                COUNT(*) FILTER (WHERE cas_status_id = 4) as review_cases,
                COUNT(*) FILTER (WHERE cas_status_id = 5) as resolved_cases,
                COUNT(*) FILTER (WHERE cas_status_id = 6) as closed_cases,
                COUNT(*) FILTER (WHERE cas_created_at >= DATE_TRUNC('month', CURRENT_DATE)) as cases_this_month
            FROM t_cases
            ${whereClause}
        `;
        
        const stats = await pool.query(statsQuery, params);
        
        const priorityStats = await pool.query(`
            SELECT p.pri_name, p.pri_color, COUNT(c.cas_id) as count
            FROM t_priority p
            LEFT JOIN t_cases c ON p.pri_id = c.cas_priority_id
            ${userRole === 'admin' || userRole === 'superadmin' ? '' : 'AND c.cas_user_id = $1'}
            GROUP BY p.pri_id, p.pri_name, p.pri_color
            ORDER BY p.pri_level
        `, params);
        
        const lastCaseQuery = `
            SELECT cas_id, cas_expediente, cas_subject, cas_created_at, s.sta_name, s.sta_color
            FROM t_cases c
            LEFT JOIN t_status s ON c.cas_status_id = s.sta_id
            ${whereClause}
            ORDER BY c.cas_created_at DESC
            LIMIT 1
        `;
        
        const lastCase = await pool.query(lastCaseQuery, params);
        
        res.json({
            success: true,
            data: {
                totals: stats.rows[0],
                byPriority: priorityStats.rows,
                lastCase: lastCase.rows[0] || null
            }
        });
    } catch (error) {
        console.error('Error obteniendo estadisticas:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// GET /api/cases/:id
app.get('/api/cases/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.userId;
        const userRole = req.user.role;
        
        let query = `
            SELECT c.cas_id, c.cas_expediente, c.cas_subject, c.cas_description,
                   c.cas_declaration, c.cas_cautionary_measures,
                   c.cas_location_address, c.cas_location_zone, c.cas_geo_data,
                   c.cas_institution_response, c.cas_admin_notes,
                   c.cas_created_at, c.cas_updated_at, c.cas_closed_at,
                   u.user_full_name, u.user_email,
                   i.ins_name as institution_name,
                   t.tra_name as tramite_name,
                   m.mat_name as materia_name,
                   p.pri_name as priority_name, p.pri_color as priority_color,
                   s.sta_name as status_name, s.sta_color as status_color
            FROM t_cases c
            JOIN t_user u ON c.cas_user_id = u.user_id
            JOIN t_institution i ON u.user_institution_id = i.ins_id
            LEFT JOIN t_tramite_type t ON c.cas_tramite_id = t.tra_id
            LEFT JOIN t_materia m ON c.cas_materia_id = m.mat_id
            LEFT JOIN t_priority p ON c.cas_priority_id = p.pri_id
            LEFT JOIN t_status s ON c.cas_status_id = s.sta_id
            WHERE c.cas_id = $1
        `;
        
        let params = [id];
        
        if (userRole !== 'admin' && userRole !== 'superadmin') {
            query += ` AND c.cas_user_id = $2`;
            params = [id, userId];
        }
        
        const result = await pool.query(query, params);
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Caso no encontrado' });
        }
        
        const docsResult = await pool.query(
            `SELECT doc_id, doc_original_name, doc_mime_type, doc_size, doc_type, doc_created_at
             FROM t_document
             WHERE doc_case_id = $1
             ORDER BY doc_created_at ASC`,
            [id]
        );
        
        const caseData = result.rows[0];
        caseData.documents = docsResult.rows;
        
        res.json({ success: true, data: caseData });
    } catch (error) {
        console.error('Error obteniendo caso:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// PUT /api/cases/:id
app.put('/api/cases/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.userId;
        const userRole = req.user.role;
        
        let checkQuery = userRole === 'admin' || userRole === 'superadmin'
            ? 'SELECT cas_id FROM t_cases WHERE cas_id = $1'
            : 'SELECT cas_id FROM t_cases WHERE cas_id = $1 AND cas_user_id = $2';
        
        let checkParams = userRole === 'admin' || userRole === 'superadmin'
            ? [id]
            : [id, userId];
        
        const check = await pool.query(checkQuery, checkParams);
        
        if (check.rows.length === 0) {
            return res.status(404).json({ error: 'Caso no encontrado o sin permiso' });
        }
        
        const {
            subject, description, declaration, cautionaryMeasures,
            locationAddress, locationZone, geoData, priorityId, statusId
        } = req.body;
        
        const result = await pool.query(
            `UPDATE t_cases SET
                cas_subject = COALESCE($1, cas_subject),
                cas_description = COALESCE($2, cas_description),
                cas_declaration = COALESCE($3, cas_declaration),
                cas_cautionary_measures = COALESCE($4, cas_cautionary_measures),
                cas_location_address = COALESCE($5, cas_location_address),
                cas_location_zone = COALESCE($6, cas_location_zone),
                cas_geo_data = COALESCE($7, cas_geo_data),
                cas_priority_id = COALESCE($8, cas_priority_id),
                cas_status_id = COALESCE($9, cas_status_id),
                cas_updated_at = NOW()
             WHERE cas_id = $10
             RETURNING cas_id, cas_expediente, cas_subject, cas_updated_at`,
            [
                subject, description, declaration, cautionaryMeasures,
                locationAddress, locationZone, geoData ? JSON.stringify(geoData) : null,
                priorityId, statusId, id
            ]
        );
        
        res.json({
            success: true,
            message: 'Caso actualizado exitosamente',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error actualizando caso:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// Notifications
app.get('/api/notifications', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { unreadOnly } = req.query;
        
        let query = `
            SELECT not_id, not_title, not_message, not_type, not_read, not_link, not_created_at
            FROM t_notification
            WHERE not_user_id = $1
        `;
        
        if (unreadOnly === 'true') {
            query += ' AND not_read = FALSE';
        }
        
        query += ' ORDER BY not_created_at DESC LIMIT 50';
        
        const result = await pool.query(query, [userId]);
        
        const unreadCount = await pool.query(
            'SELECT COUNT(*) FROM t_notification WHERE not_user_id = $1 AND not_read = FALSE',
            [userId]
        );
        
        res.json({
            success: true,
            unreadCount: parseInt(unreadCount.rows[0].count),
            data: result.rows
        });
    } catch (error) {
        console.error('Error listando notificaciones:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

app.put('/api/notifications/:id/read', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.userId;
        
        await pool.query(
            'UPDATE t_notification SET not_read = TRUE WHERE not_id = $1 AND not_user_id = $2',
            [id, userId]
        );
        
        res.json({ success: true, message: 'Notificacion marcada como leida' });
    } catch (error) {
        console.error('Error marcando notificacion:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

app.put('/api/notifications/read-all', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        
        await pool.query(
            'UPDATE t_notification SET not_read = TRUE WHERE not_user_id = $1',
            [userId]
        );
        
        res.json({ success: true, message: 'Todas las notificaciones marcadas como leidas' });
    } catch (error) {
        console.error('Error marcando notificaciones:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// Health Check
app.get('/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({
            status: 'healthy',
            service: 'cases-service',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(503).json({ status: 'unhealthy', error: error.message });
    }
});

app.listen(PORT, () => {
    console.log('========================================');
    console.log('CASES SERVICE - Pasarela AMC');
    console.log('Puerto: ' + PORT);
    console.log('========================================');
});

process.on('SIGTERM', async () => {
    console.log('Cerrando Cases Service...');
    await pool.end();
    process.exit(0);
});
