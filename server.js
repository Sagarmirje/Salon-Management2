const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs').promises;
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production';

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(__dirname));

// Database file paths
const DB_DIR = path.join(__dirname, 'database');
const QUEUE_DB = path.join(DB_DIR, 'queue.json');
const COMPLETED_DB = path.join(DB_DIR, 'completed.json');
const ADMIN_DB = path.join(DB_DIR, 'admins.json');
const SERVICES_DB = path.join(DB_DIR, 'services.json');

// Initialize database
async function initDatabase() {
    try {
        await fs.mkdir(DB_DIR, { recursive: true });
        
        // Initialize queue
        try {
            await fs.access(QUEUE_DB);
        } catch {
            await fs.writeFile(QUEUE_DB, JSON.stringify([]));
        }
        
        // Initialize completed
        try {
            await fs.access(COMPLETED_DB);
        } catch {
            await fs.writeFile(COMPLETED_DB, JSON.stringify([]));
        }
        
        // Initialize admins
        try {
            await fs.access(ADMIN_DB);
        } catch {
            const hashedPassword = await bcrypt.hash('admin123', 10);
            const admins = [{
                id: 1,
                username: 'admin',
                password: hashedPassword,
                name: 'Administrator',
                email: 'admin@salon.com'
            }];
            await fs.writeFile(ADMIN_DB, JSON.stringify(admins, null, 2));
        }
        
        // Initialize services
        try {
            await fs.access(SERVICES_DB);
        } catch {
            const services = [
                {
                    id: 1,
                    name: 'Hair Cutting',
                    price: 45,
                    duration: '45 min',
                    icon: 'fa-scissors',
                    description: 'Professional haircut with styling'
                },
                {
                    id: 2,
                    name: 'Hair Coloring',
                    price: 85,
                    duration: '90 min',
                    icon: 'fa-palette',
                    description: 'Full hair coloring service'
                },
                {
                    id: 3,
                    name: 'Shaving',
                    price: 25,
                    duration: '30 min',
                    icon: 'fa-person',
                    description: 'Classic shaving experience'
                },
                {
                    id: 4,
                    name: 'Hair Treatment',
                    price: 65,
                    duration: '60 min',
                    icon: 'fa-spa',
                    description: 'Deep conditioning treatment'
                },
                {
                    id: 5,
                    name: 'Styling',
                    price: 55,
                    duration: '45 min',
                    icon: 'fa-wand-magic-sparkles',
                    description: 'Special event styling'
                },
                {
                    id: 6,
                    name: 'Beard Trim',
                    price: 30,
                    duration: '30 min',
                    icon: 'fa-cut',
                    description: 'Professional beard grooming'
                }
            ];
            await fs.writeFile(SERVICES_DB, JSON.stringify(services, null, 2));
        }
        
        console.log('Database initialized successfully');
    } catch (error) {
        console.error('Error initializing database:', error);
    }
}

// Helper functions to read/write database
async function readDB(filePath) {
    try {
        const data = await fs.readFile(filePath, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error(`Error reading ${filePath}:`, error);
        return [];
    }
}

async function writeDB(filePath, data) {
    try {
        await fs.writeFile(filePath, JSON.stringify(data, null, 2));
        return true;
    } catch (error) {
        console.error(`Error writing ${filePath}:`, error);
        return false;
    }
}

// Middleware to verify JWT token
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Invalid token' });
        }
        req.user = user;
        next();
    });
}

// ========== API Routes ==========

// Get all services
app.get('/api/services', async (req, res) => {
    const services = await readDB(SERVICES_DB);
    res.json(services);
});

// Get queue
app.get('/api/queue', async (req, res) => {
    const queue = await readDB(QUEUE_DB);
    const activeQueue = queue.filter(booking => booking.status !== 'completed');
    res.json(activeQueue);
});

// Create booking
app.post('/api/bookings', async (req, res) => {
    try {
        const { customerName, customerPhone, appointmentTime, services, totalAmount } = req.body;
        
        // Validation
        if (!customerName || !customerPhone || !appointmentTime || !services || services.length === 0) {
            return res.status(400).json({ error: 'All fields are required' });
        }
        
        const queue = await readDB(QUEUE_DB);
        
        const newBooking = {
            id: Date.now(),
            customerName,
            customerPhone,
            appointmentTime,
            services,
            totalAmount,
            status: 'waiting',
            bookedAt: new Date().toISOString(),
            queueNumber: queue.filter(b => b.status !== 'completed').length + 1
        };
        
        queue.push(newBooking);
        await writeDB(QUEUE_DB, queue);
        
        res.status(201).json({
            message: 'Booking created successfully',
            booking: newBooking
        });
    } catch (error) {
        console.error('Error creating booking:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Admin login
app.post('/api/admin/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        const admins = await readDB(ADMIN_DB);
        const admin = admins.find(a => a.username === username);
        
        if (!admin) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const validPassword = await bcrypt.compare(password, admin.password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const token = jwt.sign(
            { id: admin.id, username: admin.username },
            JWT_SECRET,
            { expiresIn: '8h' }
        );
        
        res.json({
            token,
            admin: {
                id: admin.id,
                username: admin.username,
                name: admin.name,
                email: admin.email
            }
        });
    } catch (error) {
        console.error('Error during login:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get admin queue (protected route)
app.get('/api/admin/queue', authenticateToken, async (req, res) => {
    const queue = await readDB(QUEUE_DB);
    res.json(queue);
});

// Update booking status (protected route)
app.put('/api/admin/bookings/:id/status', authenticateToken, async (req, res) => {
    try {
        const bookingId = parseInt(req.params.id);
        const { status } = req.body;
        
        if (!['waiting', 'in-progress', 'completed'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status' });
        }
        
        let queue = await readDB(QUEUE_DB);
        const bookingIndex = queue.findIndex(b => b.id === bookingId);
        
        if (bookingIndex === -1) {
            return res.status(404).json({ error: 'Booking not found' });
        }
        
        queue[bookingIndex].status = status;
        
        // If completed, move to completed database
        if (status === 'completed') {
            const completedBooking = {
                ...queue[bookingIndex],
                completedAt: new Date().toISOString()
            };
            
            const completed = await readDB(COMPLETED_DB);
            completed.push(completedBooking);
            await writeDB(COMPLETED_DB, completed);
        }
        
        await writeDB(QUEUE_DB, queue);
        
        res.json({
            message: 'Booking status updated successfully',
            booking: queue[bookingIndex]
        });
    } catch (error) {
        console.error('Error updating booking:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete booking (protected route)
app.delete('/api/admin/bookings/:id', authenticateToken, async (req, res) => {
    try {
        const bookingId = parseInt(req.params.id);
        
        let queue = await readDB(QUEUE_DB);
        const filteredQueue = queue.filter(b => b.id !== bookingId);
        
        if (queue.length === filteredQueue.length) {
            return res.status(404).json({ error: 'Booking not found' });
        }
        
        await writeDB(QUEUE_DB, filteredQueue);
        
        res.json({ message: 'Booking deleted successfully' });
    } catch (error) {
        console.error('Error deleting booking:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get completed bookings (protected route)
app.get('/api/admin/completed', authenticateToken, async (req, res) => {
    const completed = await readDB(COMPLETED_DB);
    const today = new Date().toDateString();
    const completedToday = completed.filter(
        item => new Date(item.completedAt).toDateString() === today
    );
    res.json(completedToday);
});

// Get statistics (protected route)
app.get('/api/admin/statistics', authenticateToken, async (req, res) => {
    try {
        const queue = await readDB(QUEUE_DB);
        const completed = await readDB(COMPLETED_DB);
        const today = new Date().toDateString();
        
        const stats = {
            totalQueue: queue.filter(b => b.status === 'waiting').length,
            inProgress: queue.filter(b => b.status === 'in-progress').length,
            completedToday: completed.filter(
                item => new Date(item.completedAt).toDateString() === today
            ).length,
            totalRevenue: completed
                .filter(item => new Date(item.completedAt).toDateString() === today)
                .reduce((sum, item) => sum + item.totalAmount, 0)
        };
        
        res.json(stats);
    } catch (error) {
        console.error('Error getting statistics:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Serve HTML files
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
});

// Initialize and start server
initDatabase().then(() => {
    app.listen(PORT, () => {
        console.log(`
╔════════════════════════════════════════════════════════╗
║                                                        ║
║     🎨 Salon Management System Server Running         ║
║                                                        ║
║     Server: http://localhost:${PORT}                       ║
║     Admin:  http://localhost:${PORT}/admin.html            ║
║                                                        ║
║     Admin Credentials:                                 ║
║     Username: admin                                    ║
║     Password: admin123                                 ║
║                                                        ║
╚════════════════════════════════════════════════════════╝
        `);
    });
});

// Error handling
process.on('unhandledRejection', (error) => {
    console.error('Unhandled Rejection:', error);
});

module.exports = app;