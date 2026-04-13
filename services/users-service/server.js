require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3002;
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
    .then(() => console.log('Users Service: Conexion a PostgreSQL exitosa'))
    .catch(err => console.error('Users Service: Error de conexion:', err));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(helmet());
app.use(morgan('dev'));

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100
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

// GET /api/institutions
app.get('/api/institutions', async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT ins_id, ins_name, ins_code, ins_description, 
                    ins_contact_name, ins_contact_email, ins_contact_phone,
                    ins_address, ins_created_at
             FROM t_institution
             WHERE ins_active = TRUE
             ORDER BY ins_name ASC`
        );
        
        res.json({
            success: true,
            count: result.rows.length,
            data: result.rows
        });
    } catch (error) {
        console.error('Error listando instituciones:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// GET /api/institutions/:id
app.get('/api/institutions/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        const result = await pool.query(
            `SELECT ins_id, ins_name, ins_code, ins_description, 
                    ins_contact_name, ins_contact_email, ins_contact_phone,
                    ins_address, ins_active, ins_created_at, ins_updated_at
             FROM t_institution
             WHERE ins_id = $1`,
            [id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Institucion no encontrada' });
        }
        
        res.json({
            success: true,
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error buscando institucion:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// GET /api/users/profile
app.get('/api/users/profile', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        
        const result = await pool.query(
            `SELECT u.user_id, u.user_username, u.user_email, 
                    u.user_full_name, u.user_role, u.user_active,
                    u.user_last_login, u.user_created_at, u.user_updated_at,
                    i.ins_id, i.ins_name as institution_name, i.ins_code
             FROM t_user u
             LEFT JOIN t_institution i ON u.user_institution_id = i.ins_id
             WHERE u.user_id = $1`,
            [userId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        
        res.json({
            success: true,
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error obteniendo perfil:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// PUT /api/users/profile
app.put('/api/users/profile', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { fullName } = req.body;
        
        const result = await pool.query(
            `UPDATE t_user 
             SET user_full_name = COALESCE($1, user_full_name),
                 user_updated_at = NOW()
             WHERE user_id = $2
             RETURNING user_id, user_username, user_email, user_full_name, user_role`,
            [fullName, userId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        
        res.json({
            success: true,
            message: 'Perfil actualizado exitosamente',
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error actualizando perfil:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// GET /api/users
app.get('/api/users', authMiddleware, async (req, res) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
            return res.status(403).json({ error: 'Acceso denegado' });
        }
        
        const { institutionId, active, limit = 50, offset = 0 } = req.query;
        
        let query = `
            SELECT u.user_id, u.user_username, u.user_email, 
                   u.user_full_name, u.user_role, u.user_active,
                   u.user_last_login, u.user_created_at,
                   i.ins_name as institution_name
            FROM t_user u
            LEFT JOIN t_institution i ON u.user_institution_id = i.ins_id
            WHERE 1=1
        `;
        
        const params = [];
        let paramCount = 0;
        
        if (institutionId) {
            paramCount++;
            query += ` AND u.user_institution_id = $${paramCount}`;
            params.push(institutionId);
        }
        
        if (active !== undefined) {
            paramCount++;
            query += ` AND u.user_active = $${paramCount}`;
            params.push(active === 'true');
        }
        
        query += ` ORDER BY u.user_created_at DESC`;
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
        console.error('Error listando usuarios:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// GET /api/users/:id
app.get('/api/users/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        
        if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
            if (req.user.userId !== parseInt(id)) {
                return res.status(403).json({ error: 'No tienes permiso para ver este usuario' });
            }
        }
        
        const result = await pool.query(
            `SELECT u.user_id, u.user_username, u.user_email, 
                    u.user_full_name, u.user_role, u.user_active,
                    u.user_last_login, u.user_created_at, u.user_updated_at,
                    i.ins_id, i.ins_name as institution_name, i.ins_code
             FROM t_user u
             LEFT JOIN t_institution i ON u.user_institution_id = i.ins_id
             WHERE u.user_id = $1`,
            [id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        
        res.json({
            success: true,
            data: result.rows[0]
        });
    } catch (error) {
        console.error('Error buscando usuario:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// Health Check
app.get('/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({
            status: 'healthy',
            service: 'users-service',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(503).json({ status: 'unhealthy', error: error.message });
    }
});

app.listen(PORT, () => {
    console.log('========================================');
    console.log('USERS SERVICE - Pasarela AMC');
    console.log('Puerto: ' + PORT);
    console.log('========================================');
});

process.on('SIGTERM', async () => {
    console.log('Cerrando Users Service...');
    await pool.end();
    process.exit(0);
});
