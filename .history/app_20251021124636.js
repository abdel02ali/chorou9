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

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('❌ MONGODB_URI environment variable is required');
  console.log('💡 Please set your MongoDB Atlas connection string in .env file:');
  console.log('   MONGODB_URI="mongodb+srv://abdo:password@cluster0.4slw4bp.mongodb.net/stock_inventory?retryWrites=true&w=majority&appName=Cluster0"');
  process.exit(1);
}

// Mask the password for logging
const maskedUri = MONGODB_URI.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
console.log(`📡 Connecting to: ${maskedUri}`);

// Connection options
const connectionOptions = {
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
};

// Connect to MongoDB
mongoose.connect(MONGODB_URI, connectionOptions)
  .then(() => {
    console.log('✅ Connected to MongoDB Atlas successfully');
    console.log(`🏠 Database: ${mongoose.connection.name}`);
    console.log(`🔗 Connection state: ${getConnectionState(mongoose.connection.readyState)}`);
  })
  .catch((error) => {
    console.error('❌ MongoDB connection error:', error.message);
    console.log('\n💡 Make sure your connection string includes the database name:');
    console.log('   mongodb+srv://username:password@cluster.xxx.mongodb.net/stock_inventory?retryWrites=true...');
    process.exit(1);
  });

function getConnectionState(state) {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  return states[state] || 'unknown';
}

// Import Models
const Product = require('./models/Product');
const Movement = require('./models/Movement');
const Department = require('./models/Department');
const Category = require('./models/Category');
const IDGenerator = require('./utils/idGenerators');

// WebSocket Clients Management
const clients = new Set();

// Initialize default data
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

  let createdCount = 0;
  for (const categoryData of defaultCategories) {
    try {
      const existingCategory = await Category.findOne({ id: categoryData.id });
      if (!existingCategory) {
        const category = new Category(categoryData);
        await category.save();
        createdCount++;
        console.log(`✅ Created category: ${categoryData.name}`);
      }
    } catch (error) {
      console.error(`❌ Error creating category ${categoryData.name}:`, error.message);
    }
  }
  console.log(`📊 Categories: ${createdCount} new, ${defaultCategories.length - createdCount} existing`);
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
      console.log(`✅ Created department: ${defaultDept.name}`);
    } else {
      console.log(`✅ Department already exists: ${defaultDept.name}`);
    }
  } catch (error) {
    console.error('❌ Error creating default department:', error.message);
  }
}

// WebSocket Connection Handler
wss.on('connection', (ws) => {
  if (mongoose.connection.readyState !== 1) {
    sendError(ws, 'Database not connected. Please try again.');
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
      Product.find().sort({ name: 1 }).limit(100),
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
        departments,
        serverStatus: 'connected'
      }
    }));
    
    console.log(`📊 Sent initial data: ${products.length} products, ${movements.length} movements, ${categories.length} categories, ${departments.length} departments`);
  } catch (error) {
    console.error('❌ Error sending initial data:', error);
    sendError(ws, 'Failed to load initial data');
  }
}

// Add this basic message handler
async function handleWebSocketMessage(ws, data) {
  try {
    switch (data.type) {
      case 'PING':
        ws.send(JSON.stringify({ type: 'PONG', timestamp: new Date().toISOString() }));
        break;
      default:
        console.log('⚠️ Unknown message type:', data.type);
        sendError(ws, `Unknown message type: ${data.type}`);
    }
  } catch (error) {
    console.error('❌ Error handling WebSocket message:', error);
    sendError(ws, error.message);
  }
}

function sendError(ws, message) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({
      type: 'ERROR',
      message,
      timestamp: new Date().toISOString()
    }));
  }
}

// Health check endpoint
app.get('/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({
    status: 'OK',
    database: dbStatus,
    databaseName: mongoose.connection.name,
    timestamp: new Date().toISOString()
  });
});

// Database info endpoint
app.get('/api/db-info', async (req, res) => {
  try {
    const collections = await mongoose.connection.db.listCollections().toArray();
    const collectionNames = collections.map(col => col.name);
    
    res.json({
      database: mongoose.connection.name,
      collections: collectionNames,
      connectionState: getConnectionState(mongoose.connection.readyState)
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start server only after MongoDB connection
mongoose.connection.once('connected', async () => {
  await initializeDefaultData();
  
  const PORT = process.env.PORT || 3001;
  server.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log('📍 Health check: http://localhost:' + PORT + '/health');
    console.log('📍 DB Info: http://localhost:' + PORT + '/api/db-info');
    console.log('🔌 WebSocket ready for connections');
  });
});

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n👋 Shutting down gracefully...');
  clients.forEach(client => client.close());
  await mongoose.connection.close();
  console.log('✅ Server shut down gracefully');
  process.exit(0);
});