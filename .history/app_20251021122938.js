// server.js
const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const mongoose = require('mongoose');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/stock_inventory';
mongoose.connect(MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

// Import Models
const Product = require('./models/Product');
const Movement  = require('./models/Movement');
const Department = require('./models/Department');
const Category = require('./models/Category');

// WebSocket Clients Management
const clients = new Set();

// Generate movement ID
const generateMovementId = async () => {
  const lastMovement = await Movement.findOne().sort({ createdAt: -1 });
  if (!lastMovement) {
    return 'MOV000001';
  }
  
  const lastId = lastMovement.movementId;
  const number = parseInt(lastId.replace('MOV', '')) + 1;
  return `MOV${number.toString().padStart(6, '0')}`;
};

// Initialize default categories
async function initializeDefaultCategories() {
  const defaultCategories = [
    { name: 'Bakery products', type: 'default', color: '#f59e0b', icon: '🍞' },
    { name: 'Dairy', type: 'default', color: '#60a5fa', icon: '🥛' },
    { name: 'Produce', type: 'default', color: '#22c55e', icon: '🥦' },
    { name: 'Meat', type: 'default', color: '#ef4444', icon: '🥩' },
    { name: 'Beverages', type: 'default', color: '#8b5cf6', icon: '🥤' },
    { name: 'Dry Goods', type: 'default', color: '#d946ef', icon: '🫘' },
    { name: 'Frozen', type: 'default', color: '#0ea5e9', icon: '❄️' }
  ];

  for (const categoryData of defaultCategories) {
    const existingCategory = await Category.findOne({ name: categoryData.name });
    if (!existingCategory) {
      const category = new Category(categoryData);
      await category.save();
      console.log(`Created default category: ${categoryData.name}`);
    }
  }
}

// WebSocket Connection Handler
wss.on('connection', (ws) => {
  console.log('New WebSocket client connected');
  clients.add(ws);

  sendInitialData(ws);

  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message);
      await handleWebSocketMessage(ws, data);
    } catch (error) {
      console.error('Error parsing WebSocket message:', error);
      sendError(ws, 'Invalid message format');
    }
  });

  ws.on('close', () => {
    console.log('WebSocket client disconnected');
    clients.delete(ws);
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
    clients.delete(ws);
  });
});

async function sendInitialData(ws) {
  try {
    const [products, movements, categories, departments] = await Promise.all([
      Product.find()
        .populate('department')
        .populate('primaryCategory')
        .populate('categories')
        .sort({ name: 1 }),
      Movement.find()
        .populate('department')
        .populate('products.primaryCategory')
        .populate('products.categories')
        .sort({ timestamp: -1 })
        .limit(50),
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
    console.error('Error sending initial data:', error);
    sendError(ws, 'Failed to load initial data');
  }
}

async function handleWebSocketMessage(ws, data) {
  try {
    switch (data.type) {
      case 'CREATE_CATEGORY':
        await createCategory(data.category);
        break;
      case 'UPDATE_CATEGORY':
        await updateCategory(data.categoryId, data.updates);
        break;
      case 'DELETE_CATEGORY':
        await deleteCategory(data.categoryId);
        break;
      case 'CREATE_DEPARTMENT':
        await createDepartment(data.department);
        break;
      case 'CREATE_MOVEMENT':
        await createMovement(data.movement);
        break;
      case 'ADD_PRODUCT':
        await addProduct(data.product);
        break;
      case 'UPDATE_PRODUCT':
        await updateProduct(data.productId, data.updates);
        break;
      case 'DELETE_PRODUCT':
        await deleteProduct(data.productId);
        break;
      case 'GET_PRODUCTS_BY_CATEGORY':
        const categoryProducts = await Product.findByCategory(data.categoryId);
        ws.send(JSON.stringify({
          type: 'PRODUCTS_DATA',
          data: categoryProducts
        }));
        break;
      case 'GET_CATEGORIES':
        const categories = await Category.findActive();
        ws.send(JSON.stringify({
          type: 'CATEGORIES_DATA',
          data: categories
        }));
        break;
      default:
        console.log('Unknown message type:', data.type);
        sendError(ws, `Unknown message type: ${data.type}`);
    }
  } catch (error) {
    console.error('Error handling WebSocket message:', error);
    sendError(ws, error.message);
  }
}

// Category CRUD Operations
async function createCategory(categoryData) {
  const category = new Category({
    ...categoryData,
    createdAt: new Date(),
    updatedAt: new Date()
  });

  await category.save();

  broadcast({
    type: 'CATEGORY_ADDED',
    data: category
  });

  // Broadcast updated categories list
  const categories = await Category.findActive();
  broadcast({
    type: 'CATEGORIES_UPDATED',
    data: categories
  });
}

async function updateCategory(categoryId, updates) {
  const category = await Category.findByIdAndUpdate(
    categoryId,
    { ...updates, updatedAt: new Date() },
    { new: true }
  );

  if (!category) {
    throw new Error('Category not found');
  }

  broadcast({
    type: 'CATEGORY_UPDATED',
    data: category
  });

  // Broadcast updated categories list
  const categories = await Category.findActive();
  broadcast({
    type: 'CATEGORIES_UPDATED',
    data: categories
  });
}

async function deleteCategory(categoryId) {
  // Check if category is used by any products
  const productsCount = await Product.countDocuments({
    $or: [
      { primaryCategory: categoryId },
      { categories: categoryId }
    ]
  });
  
  if (productsCount > 0) {
    throw new Error('Cannot delete category that is assigned to products');
  }

  const category = await Category.findByIdAndDelete(categoryId);

  if (!category) {
    throw new Error('Category not found');
  }

  broadcast({
    type: 'CATEGORY_DELETED',
    data: { categoryId }
  });

  // Broadcast updated categories list
  const categories = await Category.findActive();
  broadcast({
    type: 'CATEGORIES_UPDATED',
    data: categories
  });
}

// Create product with category references
async function addProduct(productData) {
  // Verify department exists
  const department = await Department.findById(productData.department);
  if (!department) {
    throw new Error('Department not found');
  }

  // Verify primary category exists
  const primaryCategory = await Category.findById(productData.primaryCategory);
  if (!primaryCategory) {
    throw new Error('Primary category not found');
  }

  // Verify all categories exist
  if (productData.categories && productData.categories.length > 0) {
    const categories = await Category.find({ _id: { $in: productData.categories } });
    if (categories.length !== productData.categories.length) {
      throw new Error('One or more categories not found');
    }
  }

  const product = new Product({
    ...productData,
    categories: productData.categories || [productData.primaryCategory],
    createdAt: new Date(),
    updatedAt: new Date()
  });

  await product.save();
  await product.populate('department');
  await product.populate('primaryCategory');
  await product.populate('categories');

  broadcast({
    type: 'PRODUCT_ADDED',
    data: product
  });
}

// Update product with category references
async function updateProduct(productId, updates) {
  if (updates.primaryCategory) {
    // Verify primary category exists
    const primaryCategory = await Category.findById(updates.primaryCategory);
    if (!primaryCategory) {
      throw new Error('Primary category not found');
    }

    if (!updates.categories) {
      updates.categories = [updates.primaryCategory];
    }
  }

  if (updates.categories && updates.categories.length > 0) {
    // Verify all categories exist
    const categories = await Category.find({ _id: { $in: updates.categories } });
    if (categories.length !== updates.categories.length) {
      throw new Error('One or more categories not found');
    }
  }

  const product = await Product.findByIdAndUpdate(
    productId,
    { ...updates, updatedAt: new Date() },
    { new: true }
  )
    .populate('department')
    .populate('primaryCategory')
    .populate('categories');

  if (!product) {
    throw new Error('Product not found');
  }

  broadcast({
    type: 'PRODUCT_UPDATED',
    data: product
  });
}

// Create movement with category references
async function createMovement(movementData) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const movementId = await generateMovementId();
    const timestamp = new Date();
    
    // Verify department exists
    const department = await Department.findById(movementData.department).session(session);
    if (!department) {
      throw new Error('Department not found');
    }

    const productMovements = [];

    for (const productMov of movementData.products) {
      const product = await Product.findById(productMov.productId)
        .populate('department')
        .populate('primaryCategory')
        .populate('categories')
        .session(session);
      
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
          movementData.department,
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
        productId: product._id,
        productName: product.name,
        quantity: productMov.quantity,
        unit: product.unit,
        unitPrice: productMov.unitPrice,
        total: productMov.quantity * productMov.unitPrice,
        previousStock,
        newStock,
        categories: product.categories.map(cat => cat._id),
        primaryCategory: product.primaryCategory._id,
        department: product.department._id
      });
    }

    // Calculate totals
    const totalItems = productMovements.reduce((sum, p) => sum + p.quantity, 0);
    const totalValue = productMovements.reduce((sum, p) => sum + p.total, 0);

    // Create movement
    const movement = new Movement({
      movementId,
      type: movementData.type,
      products: productMovements,
      stockManager: movementData.stockManager,
      department: movementData.department,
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
    await movement.populate('department');
    await movement.populate('products.primaryCategory');
    await movement.populate('products.categories');

    // Broadcast updates
    const updatedProducts = await Product.find()
      .populate('department')
      .populate('primaryCategory')
      .populate('categories');
    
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

// Initialize default data when server starts
async function initializeServer() {
  await initializeDefaultCategories();
  console.log('Server initialization completed');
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

// REST API Routes with category support
app.get('/api/categories', async (req, res) => {
  try {
    const { type } = req.query;
    let categories;
    
    if (type) {
      categories = await Category.findByType(type);
    } else {
      categories = await Category.findActive();
    }
    
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/categories/:id/products', async (req, res) => {
  try {
    const products = await Product.findByCategory(req.params.id);
    res.json(products);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  await initializeServer();
});