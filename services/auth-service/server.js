require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'amc-secret-key-change-in-production';
const JWT_EXPIRES_IN = '24h';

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
    .then(() => console.log('Auth Service: Conexion a PostgreSQL exitosa'))
    .catch(err => console.error('Auth Service: Error de conexion:', err));

// CORS es manejado por nginx, no por Express
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(helmet());
app.use(morgan('dev'));

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: { error: 'Demasiadas solicitudes, intente mas tarde' }
});
app.use('/api/', limiter);

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { error: 'Demasiados intentos de login, intente en 15 minutos' }
});
app.use('/api/auth/login', authLimiter);

function generateToken(user) {
    return jwt.sign(
        {
            userId: user.user_id,
            email: user.user_email,
            role: user.user_role,
            institutionId: user.user_institution_id
        },
        JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
}

function verifyToken(token) {
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch (error) {
        return null;
    }
}

function authMiddleware(req, res, next) {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Token no proporcionado' });
    }
    
    const token = authHeader.split(' ')[1];
    const decoded = verifyToken(token);
    
    if (!decoded) {
        return res.status(401).json({ error: 'Token invalido o expirado' });
    }
    
    req.user = decoded;
    next();
}

function formatValidationErrors(errors) {
    return errors.array().map(err => ({
        field: err.path,
        message: err.msg
    }));
}

// POST /api/auth/register
app.post('/api/auth/register',
    body('email').isEmail().normalizeEmail().withMessage('Email invalido'),
    body('password').isLength({ min: 6 }).withMessage('La contrasena debe tener al menos 6 caracteres'),
    body('fullName').trim().isLength({ min: 3 }).withMessage('El nombre debe tener al menos 3 caracteres'),
    body('username').trim().isLength({ min: 3 }).withMessage('El usuario debe tener al menos 3 caracteres'),
    body('institutionId').isInt({ min: 1 }).withMessage('ID de institucion invalido'),
    
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ 
                    error: 'Datos invalidos',
                    details: formatValidationErrors(errors)
                });
            }
            
            const { email, password, fullName, username, institutionId } = req.body;
            
            const existingUser = await pool.query(
                'SELECT user_id FROM t_user WHERE user_email = $1',
                [email]
            );
            
            if (existingUser.rows.length > 0) {
                return res.status(409).json({ error: 'El email ya esta registrado' });
            }
            
            const existingUsername = await pool.query(
                'SELECT user_id FROM t_user WHERE user_username = $1',
                [username]
            );
            
            if (existingUsername.rows.length > 0) {
                return res.status(409).json({ error: 'El nombre de usuario ya esta en uso' });
            }
            
            const saltRounds = 10;
            const hashedPassword = await bcrypt.hash(password, saltRounds);
            
            const result = await pool.query(
                `INSERT INTO t_user (
                    user_username, user_email, user_password, 
                    user_full_name, user_institution_id, user_role, user_active
                ) VALUES ($1, $2, $3, $4, $5, 'user', true) 
                RETURNING user_id, user_username, user_email, user_full_name, user_role`,
                [username, email, hashedPassword, fullName, institutionId]
            );
            
            const newUser = result.rows[0];
            const token = generateToken(newUser);
            
            res.status(201).json({
                message: 'Usuario registrado exitosamente',
                user: {
                    id: newUser.user_id,
                    username: newUser.user_username,
                    email: newUser.user_email,
                    fullName: newUser.user_full_name,
                    role: newUser.user_role
                },
                token
            });
            
        } catch (error) {
            console.error('Error en registro:', error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
);

// POST /api/auth/login
app.post('/api/auth/login',
    body('email').isEmail().normalizeEmail().withMessage('Email invalido'),
    body('password').notEmpty().withMessage('Contrasena requerida'),
    
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ 
                    error: 'Datos invalidos',
                    details: formatValidationErrors(errors)
                });
            }
            
            const { email, password } = req.body;
            
            const result = await pool.query(
                `SELECT u.user_id, u.user_username, u.user_email, u.user_password, 
                        u.user_full_name, u.user_role, u.user_active, u.user_institution_id,
                        i.ins_name as institution_name
                 FROM t_user u
                 LEFT JOIN t_institution i ON u.user_institution_id = i.ins_id
                 WHERE u.user_email = $1`,
                [email]
            );
            
            if (result.rows.length === 0) {
                return res.status(401).json({ error: 'Credenciales invalidas' });
            }
            
            const user = result.rows[0];
            
            if (!user.user_active) {
                return res.status(403).json({ error: 'Usuario desactivado' });
            }
            
            const isPasswordValid = await bcrypt.compare(password, user.user_password);
            
            if (!isPasswordValid) {
                return res.status(401).json({ error: 'Credenciales invalidas' });
            }
            
            await pool.query(
                'UPDATE t_user SET user_last_login = NOW() WHERE user_id = $1',
                [user.user_id]
            );
            
            const token = generateToken(user);
            
            res.json({
                message: 'Login exitoso',
                user: {
                    id: user.user_id,
                    username: user.user_username,
                    email: user.user_email,
                    fullName: user.user_full_name,
                    role: user.user_role,
                    institution: user.institution_name,
                    institutionId: user.user_institution_id
                },
                token
            });
            
        } catch (error) {
            console.error('Error en login:', error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
);

// GET /api/auth/verify
app.get('/api/auth/verify', authMiddleware, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT u.user_id, u.user_username, u.user_email, 
                    u.user_full_name, u.user_role, u.user_institution_id,
                    i.ins_name as institution_name
             FROM t_user u
             LEFT JOIN t_institution i ON u.user_institution_id = i.ins_id
             WHERE u.user_id = $1`,
            [req.user.userId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Usuario no encontrado' });
        }
        
        const user = result.rows[0];
        
        res.json({
            valid: true,
            user: {
                id: user.user_id,
                username: user.user_username,
                email: user.user_email,
                fullName: user.user_full_name,
                role: user.user_role,
                institution: user.institution_name,
                institutionId: user.user_institution_id
            }
        });
        
    } catch (error) {
        console.error('Error verificando token:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// POST /api/auth/change-password
app.post('/api/auth/change-password',
    authMiddleware,
    body('currentPassword').notEmpty().withMessage('Contrasena actual requerida'),
    body('newPassword').isLength({ min: 6 }).withMessage('Nueva contrasena debe tener al menos 6 caracteres'),
    
    async (req, res) => {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({ 
                    error: 'Datos invalidos',
                    details: formatValidationErrors(errors)
                });
            }
            
            const { currentPassword, newPassword } = req.body;
            const userId = req.user.userId;
            
            const result = await pool.query(
                'SELECT user_password FROM t_user WHERE user_id = $1',
                [userId]
            );
            
            if (result.rows.length === 0) {
                return res.status(404).json({ error: 'Usuario no encontrado' });
            }
            
            const isValid = await bcrypt.compare(currentPassword, result.rows[0].user_password);
            if (!isValid) {
                return res.status(401).json({ error: 'Contrasena actual incorrecta' });
            }
            
            const hashedPassword = await bcrypt.hash(newPassword, 10);
            
            await pool.query(
                'UPDATE t_user SET user_password = $1, user_updated_at = NOW() WHERE user_id = $2',
                [hashedPassword, userId]
            );
            
            res.json({ message: 'Contrasena actualizada exitosamente' });
            
        } catch (error) {
            console.error('Error cambiando contrasena:', error);
            res.status(500).json({ error: 'Error interno del servidor' });
        }
    }
);

// Health Check
app.get('/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({
            status: 'healthy',
            service: 'auth-service',
            timestamp: new Date().toISOString(),
            uptime: process.uptime()
        });
    } catch (error) {
        res.status(503).json({
            status: 'unhealthy',
            service: 'auth-service',
            error: error.message
        });
    }
});

app.use((req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada' });
});

app.use((err, req, res, next) => {
    console.error('Error no manejado:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(PORT, () => {
    console.log('========================================');
    console.log('AUTH SERVICE - Pasarela AMC');
    console.log('Puerto: ' + PORT);
    console.log('========================================');
});

process.on('SIGTERM', async () => {
    console.log('Cerrando Auth Service...');
    await pool.end();
    process.exit(0);
});
