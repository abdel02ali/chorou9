// server.js
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const mongoose = require('mongoose');
const cors = require('cors');
const IDGenerator = require('./utils/idGenerators');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection - FIXED: Remove deprecated options
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/stock_inventory';
mongoose.connect(MONGODB_URI).then(() => {
  console.log('✅ Connected to MongoDB');
}).catch(err => {
  console.error('❌ MongoDB connection error:', err);
});

// Import Models
const Product = require('./models/Product');
const Movement = require('./models/Movement');
const Department = require('./models/Department');
const Category = require('./models/Category');

// WebSocket Clients Management
const clients = new Set();

// Initialize default categories with custom IDs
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
    const existingCategory = await Category.findOne({ id: categoryData.id });
    if (!existingCategory) {
      const category = new Category(categoryData);
      await category.save();
      console.log(`✅ Created default category: ${categoryData.name} (${categoryData.id})`);
    }
  }
}

// Initialize default department
async function initializeDefaultDepartment() {
  const defaultDept = {
    id: 'DEPT000001',
    name: 'Main Department',
    description: 'Default main department',
    icon: '🏢',
    color: '#2563eb'
  };

  const existingDept = await Department.findOne({ id: defaultDept.id });
  if (!existingDept) {
    const department = new Department(defaultDept);
    await department.save();
    console.log(`✅ Created default department: ${defaultDept.name} (${defaultDept.id})`);
  }
}

// WebSocket Connection Handler
wss.on('connection', (ws) => {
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

async function handleWebSocketMessage(ws, data) {
  try {
    switch (data.type) {
      case 'CREATE_DEPARTMENT':
        await createDepartment(data.department);
        break;
      case 'CREATE_CATEGORY':
        await createCategory(data.category);
        break;
      case 'CREATE_PRODUCT':
        await createProduct(data.product);
        break;
      case 'CREATE_MOVEMENT':
        await createMovement(data.movement);
        break;
      case 'UPDATE_PRODUCT':
        await updateProduct(data.productId, data.updates);
        break;
      case 'DELETE_PRODUCT':
        await deleteProduct(data.productId);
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

// Create department with generated ID
async function createDepartment(departmentData) {
  const id = await IDGenerator.generateDepartmentId();
  const department = new Department({
    id,
    ...departmentData,
    createdAt: new Date(),
    updatedAt: new Date()
  });

  await department.save();

  broadcast({
    type: 'DEPARTMENT_ADDED',
    data: department
  });

  const departments = await Department.findActive();
  broadcast({
    type: 'DEPARTMENTS_UPDATED',
    data: departments
  });
}

// Create category with generated ID
async function createCategory(categoryData) {
  const id = await IDGenerator.generateCategoryId();
  const category = new Category({
    id,
    ...categoryData,
    createdAt: new Date(),
    updatedAt: new Date()
  });

  await category.save();

  broadcast({
    type: 'CATEGORY_ADDED',
    data: category
  });

  const categories = await Category.findActive();
  broadcast({
    type: 'CATEGORIES_UPDATED',
    data: categories
  });
}

// Create product with generated ID
async function createProduct(productData) {
  const id = await IDGenerator.generateProductId();
  const product = new Product({
    id,
    ...productData,
    categories: productData.categories || [productData.primaryCategory],
    createdAt: new Date(),
    updatedAt: new Date()
  });

  await product.save();

  broadcast({
    type: 'PRODUCT_ADDED',
    data: product
  });
}

// Create movement with generated ID
async function createMovement(movementData) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const movementId = await IDGenerator.generateMovementId();
    const id = movementId; // Use movementId as both id and movementId
    const timestamp = new Date();

    const productMovements = [];

    for (const productMov of movementData.products) {
      const product = await Product.findOne({ id: productMov.productId }).session(session);
      if (!product) {
        throw new Error(`Product not found: ${productMov.productId}`);
      }

      const previousStock = product.quantity;
      let newStock;

      if (movementData.type === 'stock_in') {
        newStock = previousStock + productMov.quantity;
      } else if (movementData.type === 'stock_out') {
        newStock = previousStock - productMov.quantity;
        if (newStock < 0) {
          throw new Error(`Insufficient stock for ${product.name}`);
        }

        // Add to usage history for stock_out movements
        await product.addUsage(
          productMov.quantity,
          movementId,
          movementData.departmentId,
          movementData.notes,
          movementData.stockManager
        );
      } else {
        newStock = productMov.quantity;
      }

      // Update product stock for non-stock_out movements
      if (movementData.type !== 'stock_out') {
        product.quantity = newStock;
        await product.save({ session });
      }

      productMovements.push({
        productId: product.id,
        productName: product.name,
        quantity: productMov.quantity,
        unit: product.unit,
        unitPrice: productMov.unitPrice,
        total: productMov.quantity * productMov.unitPrice,
        previousStock,
        newStock,
        categories: product.categories,
        primaryCategory: product.primaryCategory,
        departmentId: product.departmentId
      });
    }

    // Calculate totals
    const totalItems = productMovements.reduce((sum, p) => sum + p.quantity, 0);
    const totalValue = productMovements.reduce((sum, p) => sum + p.total, 0);

    // Create movement
    const movement = new Movement({
      id,
      movementId,
      type: movementData.type,
      products: productMovements,
      stockManager: movementData.stockManager,
      departmentId: movementData.departmentId,
      supplier: movementData.supplier,
      notes: movementData.notes,
      totalItems,
      totalValue,
      date: movementData.date || timestamp.toLocaleDateString('en-GB'),
      timestamp,
      createdAt: timestamp,
      updatedAt: timestamp
    });

    await movement.save({ session });
    await session.commitTransaction();

    // Broadcast updates
    const updatedProducts = await Product.find();
    const categories = await Category.findActive();
    const departments = await Department.findActive();

    broadcast({
      type: 'MOVEMENT_CREATED',
      data: movement
    });

    broadcast({
      type: 'PRODUCTS_UPDATED',
      data: updatedProducts
    });

    broadcast({
      type: 'CATEGORIES_UPDATED',
      data: categories
    });

    broadcast({
      type: 'DEPARTMENTS_UPDATED',
      data: departments
    });

  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}

// Update product
async function updateProduct(productId, updates) {
  const product = await Product.findOneAndUpdate(
    { id: productId },
    { ...updates, updatedAt: new Date() },
    { new: true }
  );

  if (!product) {
    throw new Error('Product not found');
  }

  broadcast({
    type: 'PRODUCT_UPDATED',
    data: product
  });
}

// Delete product
async function deleteProduct(productId) {
  const product = await Product.findOneAndDelete({ id: productId });

  if (!product) {
    throw new Error('Product not found');
  }

  broadcast({
    type: 'PRODUCT_DELETED',
    data: { productId }
  });
}

// Broadcast to all clients
function broadcast(message) {
  const messageString = JSON.stringify(message);
  clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(messageString);
    }
  });
}

function sendError(ws, message) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({
      type: 'ERROR',
      message
    }));
  }
}

// REST API Routes
app.get('/api/products', async (req, res) => {
  try {
    const products = await Product.find().sort({ name: 1 });
    res.json(products);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/departments', async (req, res) => {
  try {
    const departments = await Department.findActive();
    res.json(departments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/categories', async (req, res) => {
  try {
    const categories = await Category.findActive();
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);
  await initializeDefaultDepartment();
  await initializeDefaultCategories();
  console.log('✅ Default data initialized');
});