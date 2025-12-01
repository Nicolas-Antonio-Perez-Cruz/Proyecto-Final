const express = require('express');
const cors = require('cors');
const path = require('path');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 3000;

// Configuración de MySQL
const dbConfig = {
    host: process.env.MYSQLHOST || 'localhost',
    user: process.env.MYSQLUSER || 'root',
    password: process.env.MYSQLPASSWORD || '',
    database: process.env.MYSQLDATABASE || 'libreria',
    port: process.env.MYSQLPORT || 3306
};

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// Conexión a MySQL
let pool;

async function connectDB() {
    try {
        pool = mysql.createPool(dbConfig);
        console.log('✅ Conectado a MySQL');
    } catch (error) {
        console.error('❌ Error conectando a MySQL:', error);
        process.exit(1);
    }
}

// Rutas de la API
app.get('/api/libros', async (req, res) => {
    try {
        const [rows] = await pool.execute('SELECT * FROM libros ORDER BY fecha_creacion DESC');
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener libros' });
    }
});

app.get('/api/libros/:id', async (req, res) => {
    try {
        const [rows] = await pool.execute('SELECT * FROM libros WHERE id = ?', [req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ error: 'Libro no encontrado' });
        }
        res.json(rows[0]);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener libro' });
    }
});

app.post('/api/libros', async (req, res) => {
    try {
        const { titulo, autor, precio, stock, categoria, descripcion } = req.body;
        const [result] = await pool.execute(
            'INSERT INTO libros (titulo, autor, precio, stock, categoria, descripcion) VALUES (?, ?, ?, ?, ?, ?)',
            [titulo, autor, precio, stock, categoria, descripcion]
        );
        res.status(201).json({ id: result.insertId, ...req.body });
    } catch (error) {
        res.status(500).json({ error: 'Error al crear libro' });
    }
});

app.put('/api/libros/:id', async (req, res) => {
    try {
        const { titulo, autor, precio, stock, categoria, descripcion } = req.body;
        const [result] = await pool.execute(
            'UPDATE libros SET titulo=?, autor=?, precio=?, stock=?, categoria=?, descripcion=? WHERE id=?',
            [titulo, autor, precio, stock, categoria, descripcion, req.params.id]
        );
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Libro no encontrado' });
        }
        
        res.json({ id: req.params.id, ...req.body });
    } catch (error) {
        res.status(500).json({ error: 'Error al actualizar libro' });
    }
});

app.delete('/api/libros/:id', async (req, res) => {
    try {
        const [result] = await pool.execute('DELETE FROM libros WHERE id = ?', [req.params.id]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Libro no encontrado' });
        }
        
        res.json({ message: 'Libro eliminado' });
    } catch (error) {
        res.status(500).json({ error: 'Error al eliminar libro' });
    }
});

// Servir el frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Iniciar servidor
async function startServer() {
    await connectDB();
    app.listen(PORT, () => {
        console.log('🚀 Servidor corriendo en http://localhost:' + PORT);
    });
}

startServer();