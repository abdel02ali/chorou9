// server.js
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection with better error handling
// server.js (updated connection part)
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('❌ MONGODB_URI environment variable is required');
  process.exit(1);
}

// Mask the password for logging
const maskedUri = MONGODB_URI.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
console.log(`📡 Connecting to: ${maskedUri}`);

// Connect to MongoDB
mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB Atlas successfully');
    console.log(`🏠 Database: ${mongoose.connection.name}`);
  })
  .catch((error) => {
    console.error('❌ MongoDB connection error:', error.message);
    process.exit(1);
  });

// Connection options
const connectionOptions = {
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  maxPoolSize: 10,
};

// Mask the password for logging
const maskedUri = MONGODB_URI.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
console.log(`📡 Connecting to: ${maskedUri}`);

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
    console.log('2. IP whitelisting in Atlas');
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

// Import Models (only after successful connection)
const Product = require('./models/Product');
const Movement = require('./models/Movement');
const Department = require('./models/Department');
const Category = require('./models/Category');
const IDGenerator = require('./utils/idGenerators');

// WebSocket Clients Management
const clients = new Set();

// Initialize default data only after successful connection
async function initializeDefaultData() {
  try {
    console.log('🔄 Initializing default data...');
    
    await initializeDefaultDepartment();
    await initializeDefaultCategories();
    
    console.log('✅ Default data initialized successfully');
  } catch (error) {
    console.error('❌ Error initializing default data:', error.message);
  }
}

async function initializeDefaultCategories() {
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

async function initializeDefaultDepartment() {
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

// WebSocket Connection Handler
wss.on('connection', (ws) => {
  // Only allow WebSocket connections if MongoDB is connected
  if (mongoose.connection.readyState !== 1) {
    ws.send(JSON.stringify({
      type: 'ERROR',
      message: 'Database not connected'
    }));
    ws.close();
    return;
  }

  console.log('🔌 New WebSocket client connected');
  clients.add(ws);

  sendInitialData(ws);

  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message);
      await handleWebSocketMessage(ws, data);
    } catch (error) {
      console.error('❌ Error parsing WebSocket message:', error);
      sendError(ws, 'Invalid message format');
    }
  });

  ws.on('close', () => {
    console.log('🔌 WebSocket client disconnected');
    clients.delete(ws);
  });

  ws.on('error', (error) => {
    console.error('❌ WebSocket error:', error);
    clients.delete(ws);
  });
});

async function sendInitialData(ws) {
  try {
    const [products, movements, categories, departments] = await Promise.all([
      Product.find().sort({ name: 1 }),
      Movement.find().sort({ timestamp: -1 }).limit(50),
      Category.findActive(),
      Department.findActive()
    ]);

    ws.send(JSON.stringify({
      type: 'INITIAL_DATA',
      data: {
        products,
        movements,
        categories,
        departments
      }
    }));
  } catch (error) {
    console.error('❌ Error sending initial data:', error);
    sendError(ws, 'Failed to load initial data');
  }
}

// ... rest of your WebSocket message handlers remain the same ...

// Simple health check endpoint
app.get('/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({
    status: 'OK',
    database: dbStatus,
    timestamp: new Date().toISOString()
  });
});

// Only start the server after MongoDB connection is established
mongoose.connection.once('connected', async () => {
  await initializeDefaultData();
  
  const PORT = process.env.PORT || 3001;
  server.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log('📍 Health check available at: http://localhost:' + PORT + '/health');
  });
});

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n👋 Shutting down gracefully...');
  
  // Close WebSocket connections
  clients.forEach(client => client.close());
  
  // Close MongoDB connection
  await mongoose.connection.close();
  
  console.log('✅ Server shut down gracefully');
  process.exit(0);
});