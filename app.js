require('dotenv').config();

// Fix MaxListeners warning
require('events').EventEmitter.defaultMaxListeners = 20;
process.setMaxListeners(20);

const express = require('express');
const mongoose = require('mongoose');


const app = express();

// Middleware

app.use(express.json());
const cors = require('cors');

// Middleware CORS plus permissif
app.use(cors({
  origin: ['http://localhost:8081', 'http://192.168.0.178:8081', 'exp://192.168.0.178:8081'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Ou encore plus simple pour le développement :
app.use(cors());

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('❌ MONGODB_URI environment variable is required');
  console.log('💡 Please create a .env file with:');
  console.log('   MONGODB_URI="mongodb+srv://username:password@cluster.xxx.mongodb.net/stock_inventory?retryWrites=true&w=majority&appName=Cluster0"');
  process.exit(1);
}

// Mask the password for logging
const maskedUri = MONGODB_URI.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
console.log(`📡 Connecting to: ${maskedUri}`);

// Connection options
const connectionOptions = {
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  maxPoolSize: 10,
};

// Connect to MongoDB
mongoose.connect(MONGODB_URI, connectionOptions)
  .then(() => {
    console.log('✅ Connected to MongoDB Atlas successfully');
    console.log(`🏠 Database: ${mongoose.connection.name}`);
  })
  .catch((error) => {
    console.error('❌ MongoDB connection error:', error.message);
    console.log('\n🔧 Please check:');
    console.log('1. Your Atlas connection string');
    console.log('2. IP whitelisted in Atlas');
    console.log('3. Database user credentials');
    console.log('4. Network connectivity');
    process.exit(1);
  });

// Handle connection events
mongoose.connection.on('connected', () => {
  console.log('🔗 MongoDB event: connected');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB event: error -', err.message);
});

mongoose.connection.on('disconnected', () => {
  console.log('🔌 MongoDB event: disconnected');
});

// Import Routes
const categoryRoutes = require('./routes/categoryRoutes');
const departmentRoutes = require('./routes/departmentsRoutes');
const productRoutes = require('./routes/productRoutes');
const movementRoutes = require('./routes/movementRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

// Add routes
app.use('/api/categories', categoryRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/products', productRoutes);
app.use('/api/movements', movementRoutes);
app.use('/api/dashboard', require('./routes/dashboardRoutes')); 
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports/', require('./routes/report'));
// Initialize default data (models required here after connection)
async function initializeDefaultData() {
  try {
    // Require models inside function to avoid circular dependencies
    const Department = require('./models/Department');
    const Category = require('./models/Category');
    
    console.log('🔄 Initializing default data...');
    
    await initializeDefaultDepartment(Department);
    await initializeDefaultCategories(Category);
    
    console.log('✅ Default data initialized successfully');
  } catch (error) {
    console.error('❌ Error initializing default data:', error.message);
  }
}

async function initializeDefaultCategories(Category) {
  const defaultCategories = [
    { id: 'CAT000001', name: 'Bakery products', type: 'default', color: '#f59e0b', icon: '🍞' },
    { id: 'CAT000002', name: 'Dairy', type: 'default', color: '#60a5fa', icon: '🥛' },
    { id: 'CAT000003', name: 'Produce', type: 'default', color: '#22c55e', icon: '🥦' },
    { id: 'CAT000004', name: 'Meat', type: 'default', color: '#ef4444', icon: '🥩' },
    { id: 'CAT000005', name: 'Beverages', type: 'default', color: '#8b5cf6', icon: '🥤' },
    { id: 'CAT000006', name: 'Dry Goods', type: 'default', color: '#d946ef', icon: '🫘' },
    { id: 'CAT000007', name: 'Frozen', type: 'default', color: '#0ea5e9', icon: '❄️' }
  ];

  for (const categoryData of defaultCategories) {
    try {
      const existingCategory = await Category.findOne({ id: categoryData.id });
      if (!existingCategory) {
        const category = new Category(categoryData);
        await category.save();
        console.log(`✅ Created default category: ${categoryData.name}`);
      }
    } catch (error) {
      console.error(`❌ Error creating category ${categoryData.name}:`, error.message);
    }
  }
}

async function initializeDefaultDepartment(Department) {
  const defaultDept = {
    id: 'DEPT000001',
    name: 'Main Department',
    description: 'Default main department',
    icon: '🏢',
    color: '#2563eb'
  };

  try {
    const existingDept = await Department.findOne({ id: defaultDept.id });
    if (!existingDept) {
      const department = new Department(defaultDept);
      await department.save();
      console.log(`✅ Created default department: ${defaultDept.name}`);
    }
  } catch (error) {
    console.error('❌ Error creating default department:', error.message);
  }
}

// Health check endpoint
app.get('/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({
    status: 'OK',
    database: dbStatus,
    databaseName: mongoose.connection.name,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// API Info endpoint
app.get('/api', (req, res) => {
  res.json({
    name: 'Stock Inventory API',
    version: '1.0.0',
    description: 'REST API for Stock Inventory Management',
    endpoints: {
      categories: '/api/categories',
      departments: '/api/departments',
      products: '/api/products',
      movements: '/api/movements',
      health: '/health'
    },
    documentation: 'Available endpoints for frontend integration'
  });
});

// Test endpoint for frontend development
app.get('/api/test', (req, res) => {
  res.json({
    success: true,
    message: 'API is working correctly!',
    data: {
      server: 'Express.js',
      database: 'MongoDB',
      status: 'operational',
      timestamp: new Date().toISOString()
    }
  });
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('❌ Unhandled Error:', error);
  res.status(500).json({
    success: false,
    message: 'Internal Server Error',
    error: process.env.NODE_ENV === 'production' ? {} : error.message
  });
});

// 404 handler for all routes - APPROCHE SIMPLIFIÉE
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    // Pour les routes API non trouvées
    return res.status(404).json({
      success: false,
      message: 'API endpoint not found',
      path: req.originalUrl,
      availableEndpoints: [
        'GET  /api/categories',
        'GET  /api/departments', 
        'GET  /api/products',
        'POST /api/products',
        'GET  /api/movements',
        'POST /api/movements',
        'GET  /api/test',
        'GET  /health'
      ]
    });
  } else {
    // Pour toutes les autres routes
    return res.status(404).json({
      success: false,
      message: 'Route not found',
      path: req.originalUrl,
      suggestion: 'Try /api for available endpoints'
    });
  }
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Stock Inventory API Server',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString(),
    endpoints: {
      api: '/api',
      health: '/health',
      categories: '/api/categories',
      departments: '/api/departments',
      products: '/api/products',
      movements: '/api/movements'
    }
  });
});

// Start server only after MongoDB connection
mongoose.connection.once('connected', async () => {
  await initializeDefaultData();
  
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log('📍 Health check: http://localhost:' + PORT + '/health');
    console.log('📍 API Info: http://localhost:' + PORT + '/api');
    console.log('📍 Test endpoint: http://localhost:' + PORT + '/api/test');
    console.log('\n📋 Available endpoints:');
    console.log('   GET  /api/categories     - Get all categories');
    console.log('   GET  /api/departments    - Get all departments');
    console.log('   GET  /api/products       - Get all products');
    console.log('   POST /api/products       - Create a product');
    console.log('   GET  /api/movements      - Get all movements');
    console.log('   POST /api/movements      - Create a movement');
    console.log('   GET  /health            - Health check');
  });
});

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n👋 Shutting down gracefully...');
  await mongoose.connection.close();
  console.log('✅ Server shut down gracefully');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n👋 SIGTERM received, shutting down gracefully...');
  await mongoose.connection.close();
  console.log('✅ Server shut down gracefully');
  process.exit(0);
});

module.exports = app;