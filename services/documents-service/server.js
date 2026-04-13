require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3004;
const JWT_SECRET = process.env.JWT_SECRET || 'amc-secret-key-change-in-production';
const UPLOAD_DIR = process.env.UPLOAD_DIR || '/app/uploads';
const MAX_FILE_SIZE = 50 * 1024 * 1024;

const ALLOWED_MIME_TYPES = [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/gif',
    'video/mp4',
    'video/quicktime',
    'audio/mpeg',
    'audio/wav',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
];

if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    console.log('Directorio de uploads creado:', UPLOAD_DIR);
}

['documents', 'images', 'videos', 'audio'].forEach(subdir => {
    const subdirPath = path.join(UPLOAD_DIR, subdir);
    if (!fs.existsSync(subdirPath)) {
        fs.mkdirSync(subdirPath, { recursive: true });
    }
});

const pool = new Pool({
    host: process.env.DB_HOST || 'postgres',
    port: process.env.DB_PORT || 5432,
    database: process.env.DB_NAME || 'pasarela_amc',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '1234',
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

pool.query('SELECT NOW()')
    .then(() => console.log('Documents Service: Conexion a PostgreSQL exitosa'))
    .catch(err => console.error('Documents Service: Error de conexion:', err));

const generateFilename = (originalname) => {
    const ext = path.extname(originalname);
    const date = new Date().toISOString().split('T')[0].replace(/-/g, '');
    const uniqueId = uuidv4().substring(0, 8);
    return date + '_' + uniqueId + ext;
};

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        let subdir = 'documents';
        if (file.mimetype.startsWith('image/')) subdir = 'images';
        else if (file.mimetype.startsWith('video/')) subdir = 'videos';
        else if (file.mimetype.startsWith('audio/')) subdir = 'audio';
        cb(null, path.join(UPLOAD_DIR, subdir));
    },
    filename: (req, file, cb) => {
        const filename = generateFilename(file.originalname);
        cb(null, filename);
    }
});

const fileFilter = (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Tipo de archivo no permitido: ' + file.mimetype), false);
    }
};

const upload = multer({
    storage: storage,
    limits: { fileSize: MAX_FILE_SIZE },
    fileFilter: fileFilter
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
app.use(morgan('dev'));
app.use('/files', express.static(UPLOAD_DIR));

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

// POST /api/documents
app.post('/api/documents', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No se proporciono archivo' });
        }
        
        const userId = req.user.userId;
        const caseId = req.body.caseId;
        const docType = req.body.type || 'evidence';
        
        if (caseId) {
            const caseCheck = await pool.query(
                'SELECT cas_id, cas_user_id FROM t_cases WHERE cas_id = $1',
                [caseId]
            );
            
            if (caseCheck.rows.length === 0) {
                fs.unlinkSync(req.file.path);
                return res.status(404).json({ error: 'Caso no encontrado' });
            }
            
            if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
                if (caseCheck.rows[0].cas_user_id !== userId) {
                    fs.unlinkSync(req.file.path);
                    return res.status(403).json({ error: 'No tienes permiso para subir a este caso' });
                }
            }
        }
        
        const relativePath = path.relative(UPLOAD_DIR, req.file.path);
        const result = await pool.query(
            `INSERT INTO t_document (
                doc_case_id, doc_user_id, doc_original_name, doc_stored_name,
                doc_mime_type, doc_size, doc_type, doc_path
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING doc_id, doc_original_name, doc_mime_type, doc_size, doc_type`,
            [
                caseId || null,
                userId,
                req.file.originalname,
                req.file.filename,
                req.file.mimetype,
                req.file.size,
                docType,
                relativePath
            ]
        );
        
        res.status(201).json({
            success: true,
            message: 'Documento subido exitosamente',
            data: {
                ...result.rows[0],
                url: `/files/${relativePath}`
            }
        });
    } catch (error) {
        console.error('Error subiendo documento:', error);
        if (req.file && req.file.path) {
            try { fs.unlinkSync(req.file.path); } catch (e) {}
        }
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// POST /api/documents/multiple
app.post('/api/documents/multiple', authMiddleware, upload.array('files', 10), async (req, res) => {
    try {
        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ error: 'No se proporcionaron archivos' });
        }
        
        const userId = req.user.userId;
        const caseId = req.body.caseId;
        const docType = req.body.type || 'evidence';
        
        const uploadedDocs = [];
        
        for (const file of req.files) {
            const relativePath = path.relative(UPLOAD_DIR, file.path);
            
            const result = await pool.query(
                `INSERT INTO t_document (
                    doc_case_id, doc_user_id, doc_original_name, doc_stored_name,
                    doc_mime_type, doc_size, doc_type, doc_path
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                RETURNING doc_id, doc_original_name, doc_mime_type, doc_size, doc_type`,
                [
                    caseId || null,
                    userId,
                    file.originalname,
                    file.filename,
                    file.mimetype,
                    file.size,
                    docType,
                    relativePath
                ]
            );
            
            uploadedDocs.push({
                ...result.rows[0],
                url: `/files/${relativePath}`
            });
        }
        
        res.status(201).json({
            success: true,
            message: `${uploadedDocs.length} documentos subidos exitosamente`,
            data: uploadedDocs
        });
    } catch (error) {
        console.error('Error subiendo documentos:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// GET /api/documents
app.get('/api/documents', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { caseId, type, limit = 50, offset = 0 } = req.query;
        
        let query = `
            SELECT d.doc_id, d.doc_case_id, d.doc_original_name, d.doc_stored_name,
                   d.doc_mime_type, d.doc_size, d.doc_type, d.doc_path, d.doc_created_at,
                   c.cas_expediente
            FROM t_document d
            LEFT JOIN t_cases c ON d.doc_case_id = c.cas_id
            WHERE 1=1
        `;
        
        const params = [];
        let paramCount = 0;
        
        if (caseId) {
            paramCount++;
            query += ` AND d.doc_case_id = $${paramCount}`;
            params.push(caseId);
        }
        
        if (type) {
            paramCount++;
            query += ` AND d.doc_type = $${paramCount}`;
            params.push(type);
        }
        
        if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
            paramCount++;
            query += ` AND d.doc_user_id = $${paramCount}`;
            params.push(userId);
        }
        
        query += ` ORDER BY d.doc_created_at DESC`;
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
            data: result.rows.map(doc => ({
                ...doc,
                url: `/files/${doc.doc_path}`
            }))
        });
    } catch (error) {
        console.error('Error listando documentos:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// GET /api/documents/:id
app.get('/api/documents/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        
        const result = await pool.query(
            `SELECT d.doc_id, d.doc_case_id, d.doc_original_name, d.doc_stored_name,
                    d.doc_mime_type, d.doc_size, d.doc_type, d.doc_path, d.doc_created_at,
                    c.cas_expediente
             FROM t_document d
             LEFT JOIN t_cases c ON d.doc_case_id = c.cas_id
             WHERE d.doc_id = $1`,
            [id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Documento no encontrado' });
        }
        
        const doc = result.rows[0];
        
        if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
            const ownerCheck = await pool.query(
                'SELECT doc_user_id FROM t_document WHERE doc_id = $1',
                [id]
            );
            if (ownerCheck.rows[0].doc_user_id !== req.user.userId) {
                return res.status(403).json({ error: 'No tienes permiso para ver este documento' });
            }
        }
        
        res.json({
            success: true,
            data: {
                ...doc,
                url: `/files/${doc.doc_path}`
            }
        });
    } catch (error) {
        console.error('Error buscando documento:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// GET /api/documents/:id/download
app.get('/api/documents/:id/download', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        
        const result = await pool.query(
            `SELECT d.doc_id, d.doc_original_name, d.doc_stored_name, d.doc_path, 
                    d.doc_mime_type, d.doc_size, d.doc_user_id
             FROM t_document d
             WHERE d.doc_id = $1`,
            [id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Documento no encontrado' });
        }
        
        const doc = result.rows[0];
        
        if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
            if (doc.doc_user_id !== req.user.userId) {
                return res.status(403).json({ error: 'No tienes permiso para descargar este documento' });
            }
        }
        
        const filePath = path.join(UPLOAD_DIR, doc.doc_path);
        
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'Archivo no encontrado en el servidor' });
        }
        
        res.setHeader('Content-Type', doc.doc_mime_type);
        res.setHeader('Content-Disposition', `attachment; filename="${doc.doc_original_name}"`);
        res.setHeader('Content-Length', doc.doc_size);
        
        const fileStream = fs.createReadStream(filePath);
        fileStream.pipe(res);
    } catch (error) {
        console.error('Error descargando documento:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// DELETE /api/documents/:id
app.delete('/api/documents/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        
        const result = await pool.query(
            `SELECT doc_id, doc_stored_name, doc_path, doc_user_id 
             FROM t_document WHERE doc_id = $1`,
            [id]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Documento no encontrado' });
        }
        
        const doc = result.rows[0];
        
        if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
            if (doc.doc_user_id !== req.user.userId) {
                return res.status(403).json({ error: 'No tienes permiso para eliminar este documento' });
            }
        }
        
        const filePath = path.join(UPLOAD_DIR, doc.doc_path);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        
        await pool.query('DELETE FROM t_document WHERE doc_id = $1', [id]);
        
        res.json({
            success: true,
            message: 'Documento eliminado exitosamente'
        });
    } catch (error) {
        console.error('Error eliminando documento:', error);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// Health Check
app.get('/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({
            status: 'healthy',
            service: 'documents-service',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(503).json({ status: 'unhealthy', error: error.message });
    }
});

app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: 'El archivo excede el tamano maximo permitido (50MB)' });
        }
        return res.status(400).json({ error: err.message });
    }
    
    if (err.message && err.message.includes('Tipo de archivo no permitido')) {
        return res.status(400).json({ error: err.message });
    }
    
    console.error('Error no manejado:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
});

app.listen(PORT, () => {
    console.log('========================================');
    console.log('DOCUMENTS SERVICE - Pasarela AMC');
    console.log('Puerto: ' + PORT);
    console.log('Directorio uploads: ' + UPLOAD_DIR);
    console.log('========================================');
});

process.on('SIGTERM', async () => {
    console.log('Cerrando Documents Service...');
    await pool.end();
    process.exit(0);
});
