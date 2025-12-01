const express = require('express');
const cors = require('cors');
const path = require('path');
const mysql = require('mysql2/promise');

const app = express();
const PORT = process.env.PORT || 3000;

// Configuración de MySQL MEJORADA
const dbConfig = {
    host: process.env.MYSQLHOST || 'localhost',
    user: process.env.MYSQLUSER || 'root',
    password: process.env.MYSQLPASSWORD || '',
    database: process.env.MYSQLDATABASE || 'railway', // ← IMPORTANTE: 'railway'
    port: process.env.MYSQLPORT || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    acquireTimeout: 60000,
    timeout: 60000,
    reconnect: true
};

let pool;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// Función mejorada para conectar a la base de datos
async function connectDB() {
    try {
        console.log('🔌 Conectando a la base de datos...');
        console.log('📋 Configuración:', {
            host: dbConfig.host,
            user: dbConfig.user,
            database: dbConfig.database,
            port: dbConfig.port
        });
        
        pool = mysql.createPool(dbConfig);
        
        // Probar la conexión
        const connection = await pool.getConnection();
        console.log('✅ Conectado a MySQL correctamente');
        connection.release();
        
    } catch (error) {
        console.error('❌ Error conectando a MySQL:', error.message);
        console.log('🔧 Verifica las variables de entorno en Railway');
        
        // No cerrar la aplicación, intentar continuar
        console.log('🔄 Continuando sin conexión a BD...');
    }
}

// Función para inicializar la base de datos (más robusta)
async function inicializarBaseDeDatos() {
    try {
        if (!pool) {
            console.log('❌ No hay conexión a BD, omitiendo inicialización');
            return;
        }
        
        console.log('🔄 Verificando estructura de base de datos...');
        
        // Crear tabla si no existe
        const createTableSQL = `
            CREATE TABLE IF NOT EXISTS libros (
                id INT AUTO_INCREMENT PRIMARY KEY,
                titulo VARCHAR(255) NOT NULL,
                autor VARCHAR(255) NOT NULL,
                precio DECIMAL(10, 2) NOT NULL,
                stock INT NOT NULL,
                categoria VARCHAR(100) NOT NULL,
                descripcion TEXT,
                fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                fecha_actualizacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            )
        `;
        await pool.execute(createTableSQL);
        console.log('✅ Tabla "libros" verificada/creada');

        // Verificar si hay datos
        const [rows] = await pool.execute('SELECT COUNT(*) as total FROM libros');
        const totalLibros = rows[0].total;

        if (totalLibros === 0) {
            console.log('📚 Insertando datos de ejemplo...');
            
            const librosEjemplo = [
                ['Cien años de soledad', 'Gabriel García Márquez', 25.99, 15, 'Literatura', 'Una obra maestra del realismo mágico'],
                ['El principito', 'Antoine de Saint-Exupéry', 18.50, 20, 'Ficción', 'Un cuento poético con ilustraciones'],
                ['Sapiens: De animales a dioses', 'Yuval Noah Harari', 32.75, 8, 'No Ficción', 'Historia de la humanidad']
            ];

            for (const libro of librosEjemplo) {
                await pool.execute(
                    'INSERT INTO libros (titulo, autor, precio, stock, categoria, descripcion) VALUES (?, ?, ?, ?, ?, ?)',
                    libro
                );
            }
            console.log('✅ ' + librosEjemplo.length + ' libros insertados');
        } else {
            console.log(`✅ La base de datos ya tiene ${totalLibros} libros`);
        }

    } catch (error) {
        console.error('⚠️ Error al inicializar base de datos:', error.message);
        console.log('🔄 Continuando sin datos iniciales...');
    }
}

// Rutas de la API con manejo de errores mejorado
app.get('/api/libros', async (req, res) => {
    try {
        if (!pool) {
            return res.status(503).json({ error: 'Base de datos no disponible' });
        }
        const [rows] = await pool.execute('SELECT * FROM libros ORDER BY fecha_creacion DESC');
        res.json(rows);
    } catch (error) {
        console.error('Error al obtener libros:', error);
        res.status(500).json({ error: 'Error al obtener libros' });
    }
});

app.get('/api/libros/:id', async (req, res) => {
    try {
        if (!pool) {
            return res.status(503).json({ error: 'Base de datos no disponible' });
        }
        const [rows] = await pool.execute('SELECT * FROM libros WHERE id = ?', [req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ error: 'Libro no encontrado' });
        }
        res.json(rows[0]);
    } catch (error) {
        console.error('Error al obtener libro:', error);
        res.status(500).json({ error: 'Error al obtener libro' });
    }
});

app.post('/api/libros', async (req, res) => {
    try {
        if (!pool) {
            return res.status(503).json({ error: 'Base de datos no disponible' });
        }
        const { titulo, autor, precio, stock, categoria, descripcion } = req.body;
        
        if (!titulo || !autor || !precio || !stock || !categoria) {
            return res.status(400).json({ error: 'Faltan campos obligatorios' });
        }

        const [result] = await pool.execute(
            'INSERT INTO libros (titulo, autor, precio, stock, categoria, descripcion) VALUES (?, ?, ?, ?, ?, ?)',
            [titulo, autor, parseFloat(precio), parseInt(stock), categoria, descripcion || null]
        );
        
        const nuevoLibro = {
            id: result.insertId,
            titulo,
            autor,
            precio: parseFloat(precio),
            stock: parseInt(stock),
            categoria,
            descripcion: descripcion || null
        };
        
        res.status(201).json(nuevoLibro);
    } catch (error) {
        console.error('Error al crear libro:', error);
        res.status(500).json({ error: 'Error al crear libro' });
    }
});

app.put('/api/libros/:id', async (req, res) => {
    try {
        if (!pool) {
            return res.status(503).json({ error: 'Base de datos no disponible' });
        }
        const { titulo, autor, precio, stock, categoria, descripcion } = req.body;
        
        if (!titulo || !autor || !precio || !stock || !categoria) {
            return res.status(400).json({ error: 'Faltan campos obligatorios' });
        }

        const [result] = await pool.execute(
            'UPDATE libros SET titulo=?, autor=?, precio=?, stock=?, categoria=?, descripcion=? WHERE id=?',
            [titulo, autor, parseFloat(precio), parseInt(stock), categoria, descripcion || null, req.params.id]
        );
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Libro no encontrado' });
        }
        
        const libroActualizado = {
            id: parseInt(req.params.id),
            titulo,
            autor,
            precio: parseFloat(precio),
            stock: parseInt(stock),
            categoria,
            descripcion: descripcion || null
        };
        
        res.json(libroActualizado);
    } catch (error) {
        console.error('Error al actualizar libro:', error);
        res.status(500).json({ error: 'Error al actualizar libro' });
    }
});

app.delete('/api/libros/:id', async (req, res) => {
    try {
        if (!pool) {
            return res.status(503).json({ error: 'Base de datos no disponible' });
        }
        const [result] = await pool.execute('DELETE FROM libros WHERE id = ?', [req.params.id]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Libro no encontrado' });
        }
        
        res.json({ message: 'Libro eliminado correctamente' });
    } catch (error) {
        console.error('Error al eliminar libro:', error);
        res.status(500).json({ error: 'Error al eliminar libro' });
    }
});

// Ruta de salud
app.get('/health', (req, res) => {
    const dbStatus = pool ? 'connected' : 'disconnected';
    res.json({ 
        status: 'OK', 
        database: dbStatus,
        message: 'Servidor funcionando',
        timestamp: new Date().toISOString()
    });
});

// Servir el frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Ruta de prueba simple
app.get('/test', (req, res) => {
    res.json({ message: '✅ El servidor está funcionando!' });
});

// Iniciar servidor MEJORADO
async function startServer() {
    try {
        await connectDB();
        await inicializarBaseDeDatos();
        
        app.listen(PORT, '0.0.0.0', () => {
            console.log('🚀 Servidor corriendo en puerto:' + PORT);
            console.log('📍 Health check: /health');
            console.log('📍 Test: /test');
            console.log('📚 API Libros: /api/libros');
        });
    } catch (error) {
        console.error('❌ Error crítico:', error);
        // No usar process.exit(), dejar que Railway maneje el error
    }
}

// Iniciar la aplicación
startServer();