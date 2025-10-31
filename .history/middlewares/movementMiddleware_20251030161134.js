// middleware/movementMiddleware.js
const Movement = require('../models/Movement');
const Product = require('../models/Product');
const IDGenerator = require('../utils/idGenerators');
const mongoose = require('mongoose');

// Update valid movement types to match frontend
const validMovementTypes = ['stock_in', 'distribution'];

// Validation schemas
const validateMovementData = (data) => {
  const requiredFields = ['type', 'stockManager', 'products'];
  const missingFields = requiredFields.filter(field => !data[field]);
  
  if (missingFields.length > 0) {
    throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
  }
  
  if (!Array.isArray(data.products) || data.products.length === 0) {
    throw new Error('Products must be a non-empty array');
  }
  
  if (typeof data.stockManager !== 'string' || data.stockManager.trim() === '') {
    throw new Error('Stock manager name is required');
  }
  
  if (!validMovementTypes.includes(data.type)) {
    throw new Error(`Invalid movement type. Must be one of: ${validMovementTypes.join(', ')}`);
  }
  
  if (data.type === 'stock_in' && !data.supplier) {
    throw new Error('Supplier is required for stock in movements');
  }
  
  if (data.type === 'distribution' && !data.department) {
    throw new Error('Department is required for distribution movements');
  }
  
  // Validate department - handle both string and object formats
  if (data.type === 'distribution' && data.department) {
    if (typeof data.department === 'object') {
      if (!data.department.id && !data.department.name) {
        throw new Error('Department object must contain id or name property');
      }
    } else if (typeof data.department !== 'string') {
      throw new Error('Department must be a string or object with id/name properties');
    }
  }
  
  // Validate each product
  data.products.forEach((product, index) => {
    if (!product.productId || !product.quantity || product.quantity == null) {
      throw new Error(`Product ${index + 1} is missing required fields: productId or quantity`);
    }
    
    if (typeof product.quantity !== 'number' || product.quantity <= 0) {
      throw new Error(`Product ${index + 1} quantity must be a positive number`);
    }
  });
};

// Create Stock Movement - FIXED
exports.createStockMovement = async (movementData) => {
  const session = await mongoose.startSession();
  
  try {
    console.log("🔄 Starting stock movement creation:", movementData);

    // Validate input data
    validateMovementData(movementData);

    // Extract department data - FIXED: Handle both formats properly
    let departmentId = '';
    let departmentName = '';
    
    if (movementData.department) {
      if (typeof movementData.department === 'object') {
        departmentId = movementData.department.id || movementData.department.name || '';
        departmentName = movementData.department.name || movementData.department.id || '';
      } else {
        departmentId = movementData.department;
        departmentName = movementData.department;
      }
    }

    console.log(`📋 Department data - ID: ${departmentId}, Name: ${departmentName}`);

    // Start transaction
    session.startTransaction();

    // 🧾 Validate products and prepare movement data
    const validationErrors = [];
    const validProducts = [];
    let totalValue = 0;

    for (const productMov of movementData.products) {
      // Validate product movement data
      if (!productMov.productId || !productMov.quantity || productMov.quantity <= 0) {
        validationErrors.push(`Invalid product data: ${JSON.stringify(productMov)}`);
        continue;
      }

      // Find product within transaction
      const product = await Product.findOne({ id: productMov.productId }).session(session);
      if (!product) {
        validationErrors.push(`Product not found: ${productMov.productId}`);
        continue;
      }

      const currentStock = parseInt(product.quantity || 0);
      const movementQuantity = parseInt(productMov.quantity);
      const unitPrice = parseFloat(productMov.unitPrice || product.unitPrice || 0);

      // Prepare product movement data
      const productMovementData = {
        productId: product.id,
        productName: productMov.productName || product.name,
        quantity: movementQuantity,
        unit: productMov.unit || product.unit,
        unitPrice: unitPrice,
        total: unitPrice * movementQuantity,
        previousStock: currentStock,
        categories: product.categories,
        primaryCategory: product.primaryCategory
      };

      // Handle different movement types
      if (movementData.type === "stock_in") {
        // Stock-in: Simply add to current stock
        const newStock = currentStock + movementQuantity;
        productMovementData.newStock = newStock;
        totalValue += unitPrice * movementQuantity;
        
      } else if (movementData.type === "distribution") {
        // Distribution: Validate stock availability
        if (currentStock < movementQuantity) {
          validationErrors.push(`Insufficient stock for ${product.name}. Available: ${currentStock}, Requested: ${movementQuantity}`);
          continue;
        }
        
        const newStock = currentStock - movementQuantity;
        productMovementData.newStock = newStock;
      }

      validProducts.push(productMovementData);
    }

    // Check for validation errors
    if (validationErrors.length > 0) {
      throw new Error(`Validation errors: ${validationErrors.join(", ")}`);
    }

    if (validProducts.length === 0) {
      throw new Error('No valid products found for movement');
    }

    // 🧮 Generate movement ID
    const movementId = await IDGenerator.generateMovementId();
    console.log(`🎯 Generated movement ID: ${movementId}`);

    // 📦 Apply stock updates
    for (const productMov of validProducts) {
      const product = await Product.findOne({ id: productMov.productId }).session(session);
      
      if (movementData.type === "stock_in") {
        // Use the new addStock method for stock-in
        await product.addStock(
          productMov.quantity,
          movementId,
          movementData.notes,
          movementData.stockManager
        );
      } else if (movementData.type === "distribution") {
        // Use addUsage for distribution - FIXED: Pass department name properly
        await product.addUsage(
          productMov.quantity,
          movementId,
          departmentName, // Pass the department name
          departmentId,   // Pass the department ID
          movementData.notes || '',
          movementData.stockManager
        );
      }
    }

    // 🕒 Format date and timestamp
    const timestamp = new Date();
    const formattedDate = `${String(timestamp.getDate()).padStart(2, "0")}/${String(
      timestamp.getMonth() + 1
    ).padStart(2, "0")}/${timestamp.getFullYear()}`;

    // 🧾 Create movement document - FIXED: Store department properly
    const movement = new Movement({
      id: movementId,
      movementId: movementId,
      type: movementData.type,
      department: {
        id: departmentId,
        name: departmentName
      },
      supplier: movementData.supplier || null,
      stockManager: movementData.stockManager.trim(),
      products: validProducts,
      totalValue: totalValue,
      totalItems: validProducts.reduce((sum, p) => sum + parseInt(p.quantity), 0),
      notes: movementData.notes || "",
      date: formattedDate,
      timestamp: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
    });

    // 🗃️ Save movement
    await movement.save({ session });

    // ✅ Commit transaction
    await session.commitTransaction();
    console.log("✅ Stock movement created successfully:", movementId);

    return {
      success: true,
      id: movementId,
      data: movement,
      message: getSuccessMessage(movementData.type),
    };

  } catch (error) {
    // ❌ Abort transaction on error
    await session.abortTransaction();
    console.error("❌ Error creating stock movement:", error);
    
    return {
      success: false,
      message: error.message,
      errors: [error.message]
    };
  } finally {
    session.endSession();
  }
};

// Helper function for success messages
function getSuccessMessage(type) {
  const messages = {
    stock_in: "Stock added successfully",
    distribution: "Stock distributed successfully",
    transfer: "Stock transferred successfully",
    adjustment: "Stock adjusted successfully"
  };
  return messages[type] || "Movement created successfully";
}

// Get All Movements with Filters - FIXED department query
exports.getAllMovements = async (filters = {}) => {
  try {
    console.log('📊 Middleware: Getting all movements with filters:', filters);
    
    let query = Movement.find();
    
    // Apply filters - FIXED: Proper department query
    if (filters.type && filters.type !== 'all') {
      query = query.where('type').equals(filters.type);
    }
    
    if (filters.department && filters.department !== 'all') {
      // Query both department.id and department.name fields
      query = query.or([
        { 'department.id': filters.department },
        { 'department.name': filters.department }
      ]);
    }
    
    // Date filters
    if (filters.startDate) {
      const start = new Date(filters.startDate);
      query = query.where('timestamp').gte(start);
    }

    if (filters.endDate) {
      const end = new Date(filters.endDate);
      end.setHours(23, 59, 59, 999);
      query = query.where('timestamp').lte(end);
    }

    // Pagination
    const limit = parseInt(filters.limit) || 50;
    const page = parseInt(filters.page) || 1;
    const skip = (page - 1) * limit;
    
    // Execute query
    const movements = await query
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit)
      .exec();

    // Get total count for pagination
    let totalQuery = Movement.find();
    
    if (filters.type && filters.type !== 'all') {
      totalQuery = totalQuery.where('type').equals(filters.type);
    }
    
    if (filters.department && filters.department !== 'all') {
      totalQuery = totalQuery.or([
        { 'department.id': filters.department },
        { 'department.name': filters.department }
      ]);
    }
    
    if (filters.startDate) {
      const start = new Date(filters.startDate);
      totalQuery = totalQuery.where('timestamp').gte(start);
    }

    if (filters.endDate) {
      const end = new Date(filters.endDate);
      end.setHours(23, 59, 59, 999);
      totalQuery = totalQuery.where('timestamp').lte(end);
    }
    
    const total = await totalQuery.countDocuments();

    console.log(`✅ Found ${movements.length} movements out of ${total} total`);
    
    return {
      success: true,
      data: movements,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasMore: page * limit < total
      }
    };
    
  } catch (error) {
    console.error('❌ Middleware error in getAllMovements:', error);
    return {
      success: false,
      message: `Failed to fetch movements: ${error.message}`,
      data: [],
      pagination: {
        page: 1,
        limit: 50,
        total: 0,
        pages: 0,
        hasMore: false
      }
    };
  }
};

// Get Movement by ID
exports.getMovementById = async (id) => {
  try {
    const movement = await Movement.findOne({ $or: [{ id: id }, { movementId: id }] });
    
    if (!movement) {
      return {
        success: false,
        message: "Stock movement not found"
      };
    }

    return {
      success: true,
      data: movement
    };
  } catch (error) {
    console.error('❌ Middleware error getting movement by ID:', error);
    return {
      success: false,
      message: error.message
    };
  }
};

// Get Movements by Department - FIXED department query
exports.getMovementsByDepartment = async (departmentId) => {
  try {
    console.log('🔍 Middleware: Getting movements for department:', departmentId);
    
    // FIXED: Query both department.id and department.name
    const movements = await Movement.find({
      $or: [
        { 'department.id': departmentId },
        { 'department.name': departmentId }
      ]
    })
    .sort({ timestamp: -1 })
    .limit(50)
    .exec();
    
    if (!movements || movements.length === 0) {
      return {
        success: true,
        data: {
          department: departmentId,
          totalDistributions: 0,
          totalProductsDistributed: 0,
          productBreakdown: [],
          recentMovements: []
        }
      };
    }
    
    let totalDistributions = 0;
    let totalProductsDistributed = 0;
    const productBreakdownMap = new Map();
    
    movements.forEach(movement => {
      // Count distributions and products (distribution movements)
      if (movement.type === 'distribution') {
        totalDistributions++;
        totalProductsDistributed += movement.totalItems || 0;
        
        // Calculate product breakdown
        if (movement.products && Array.isArray(movement.products)) {
          movement.products.forEach(product => {
            const key = product.productId;
            if (!productBreakdownMap.has(key)) {
              productBreakdownMap.set(key, {
                productId: product.productId,
                productName: product.productName,
                totalQuantity: 0,
                unit: product.unit
              });
            }
            const existing = productBreakdownMap.get(key);
            existing.totalQuantity += product.quantity || 0;
          });
        }
      }
    });
    
    const productBreakdown = Array.from(productBreakdownMap.values());
    
    console.log(`✅ Found ${totalDistributions} distributions for department ${departmentId}`);
    
    return {
      success: true,
      data: {
        department: departmentId,
        totalDistributions,
        totalProductsDistributed,
        productBreakdown,
        recentMovements: movements.slice(0, 10)
      }
    };
    
  } catch (error) {
    console.error('❌ Middleware error in getMovementsByDepartment:', error);
    return {
      success: false,
      message: `Failed to fetch department movements: ${error.message}`
    };
  }
};

// Get Movement Statistics - FIXED department breakdown
exports.getMovementStatistics = async (period = 'month') => {
  try {
    const now = new Date();
    let startDate;

    switch (period) {
      case 'today':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'year':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      default:
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    console.log(`📈 Middleware: Getting statistics for period: ${period}, from: ${startDate}`);
    
    const movements = await Movement.find({
      timestamp: { $gte: startDate }
    }).sort({ timestamp: -1 });

    if (!movements || movements.length === 0) {
      return {
        success: true,
        data: {
          totalMovements: 0,
          stockInCount: 0,
          distributionCount: 0,
          transferCount: 0,
          adjustmentCount: 0,
          totalStockIn: 0,
          totalDistribution: 0,
          totalValue: 0,
          departmentBreakdown: [],
          topProducts: []
        }
      };
    }

    const statistics = {
      totalMovements: movements.length,
      stockInCount: movements.filter(m => m.type === 'stock_in').length,
      distributionCount: movements.filter(m => m.type === 'distribution').length,
      transferCount: movements.filter(m => m.type === 'transfer').length,
      adjustmentCount: movements.filter(m => m.type === 'adjustment').length,
      totalStockIn: movements
        .filter(m => m.type === 'stock_in')
        .reduce((sum, m) => sum + (m.totalItems || 0), 0),
      totalDistribution: movements
        .filter(m => m.type === 'distribution')
        .reduce((sum, m) => sum + (m.totalItems || 0), 0),
      totalValue: movements
        .filter(m => m.type === 'stock_in')
        .reduce((sum, m) => sum + (m.totalValue || 0), 0),
      departmentBreakdown: {},
      topProducts: {}
    };

    // Calculate department breakdown for distribution movements - FIXED
    movements.forEach(movement => {
      if (movement.type === 'distribution' && movement.department) {
        const deptKey = movement.department.name || movement.department.id || 'Unknown';
        if (!statistics.departmentBreakdown[deptKey]) {
          statistics.departmentBreakdown[deptKey] = 0;
        }
        statistics.departmentBreakdown[deptKey] += movement.totalItems || 0;
      }
    });

    // Calculate top products across all movements
    movements.forEach(movement => {
      if (movement.products && Array.isArray(movement.products)) {
        movement.products.forEach(product => {
          if (product.productId) {
            if (!statistics.topProducts[product.productId]) {
              statistics.topProducts[product.productId] = {
                productName: product.productName || 'Unknown Product',
                totalQuantity: 0
              };
            }
            statistics.topProducts[product.productId].totalQuantity += product.quantity || 0;
          }
        });
      }
    });

    // Convert to arrays and sort
    statistics.departmentBreakdown = Object.entries(statistics.departmentBreakdown)
      .map(([department, quantity]) => ({ department, quantity }))
      .sort((a, b) => b.quantity - a.quantity);

    statistics.topProducts = Object.values(statistics.topProducts)
      .sort((a, b) => b.totalQuantity - a.totalQuantity)
      .slice(0, 10);

    console.log(`✅ Generated statistics: ${statistics.totalMovements} movements`);
    
    return {
      success: true,
      data: statistics
    };
    
  } catch (error) {
    console.error('❌ Middleware error getting movement statistics:', error);
    return {
      success: false,
      message: error.message
    };
  }
};

// Delete Movement - NO CHANGES NEEDED
exports.deleteMovement = async (id) => {
  try {
    console.log("🗑️ Middleware: Starting movement deletion for ID:", id);

    const movement = await Movement.findOne({ $or: [{ id: id }, { movementId: id }] });
    
    if (!movement) {
      return {
        success: false,
        message: "Movement not found",
        code: "MOVEMENT_NOT_FOUND"
      };
    }

    // 24-hour check logic
    const movementTimestamp = movement.timestamp || movement.createdAt;
    const now = new Date();
    const timeDiff = now - movementTimestamp;
    const hoursDiff = timeDiff / (1000 * 60 * 60);

    if (hoursDiff > 24) {
      return {
        success: false,
        message: "Cannot delete movement older than 24 hours",
        code: "MOVEMENT_TOO_OLD",
        details: {
          movementAgeHours: hoursDiff.toFixed(2),
          movementTime: movementTimestamp.toISOString(),
          currentTime: now.toISOString()
        }
      };
    }

    // Stock restoration logic
    const session = await Movement.startSession();
    session.startTransaction();

    try {
      // Restore stock levels based on movement type
      for (const productMov of movement.products) {
        const product = await Product.findOne({ id: productMov.productId }).session(session);
        
        if (!product) {
          throw new Error(`Product ${productMov.productId} not found during stock restoration`);
        }

        if (movement.type === "stock_in") {
          product.quantity = Math.max(0, product.quantity - productMov.quantity);
        } else if (movement.type === "distribution") {
          product.quantity = product.quantity + productMov.quantity;
        }
        
        await product.save({ session });
      }

      // Delete the movement
      await Movement.deleteOne({ _id: movement._id }).session(session);
      
      await session.commitTransaction();

      console.log("✅ Movement deleted and stock restored successfully");

      return {
        success: true,
        message: 'Movement deleted successfully and stock levels restored',
        data: {
          movementId: movement.movementId,
          type: movement.type,
          deletedAt: new Date().toISOString(),
          productsAffected: movement.products.length,
          stockRestored: true,
          movementAgeHours: hoursDiff.toFixed(2)
        }
      };

    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }

  } catch (error) {
    console.error('❌ Middleware error in deleteMovement:', error);
    return {
      success: false,
      message: error.message || 'Failed to delete movement',
      code: "INTERNAL_ERROR"
    };
  }
};

// Check if Movement is Deletable
exports.checkMovementDeletable = async (id) => {
  try {
    const movement = await Movement.findOne({ $or: [{ id: id }, { movementId: id }] });
    
    if (!movement) {
      return {
        success: false,
        message: "Movement not found"
      };
    }

    const movementTimestamp = movement.timestamp || movement.createdAt;
    const now = new Date();
    const timeDiff = now - movementTimestamp;
    const hoursDiff = timeDiff / (1000 * 60 * 60);
    const canDelete = hoursDiff <= 24;
    const timeRemaining = canDelete ? (24 - hoursDiff) : 0;

    return {
      success: true,
      data: {
        canDelete,
        movementId: movement.movementId,
        movementTime: movementTimestamp.toISOString(),
        currentTime: now.toISOString(),
        hoursDifference: parseFloat(hoursDiff.toFixed(2)),
        timeRemaining: parseFloat(timeRemaining.toFixed(2)),
        timeRemainingFormatted: `${Math.floor(timeRemaining)}h ${Math.round((timeRemaining % 1) * 60)}m`,
        isExpired: !canDelete
      }
    };

  } catch (error) {
    console.error('❌ Middleware error in checkMovementDeletable:', error);
    return {
      success: false,
      message: error.message || 'Failed to check deletion status'
    };
  }
};

// Get recent movements for dashboard
exports.getRecentMovements = async (limit = 10) => {
  try {
    const movements = await Movement.find()
      .sort({ timestamp: -1 })
      .limit(limit)
      .exec();

    return {
      success: true,
      data: movements
    };
  } catch (error) {
    console.error('❌ Middleware error in getRecentMovements:', error);
    return {
      success: false,
      message: error.message
    };
  }
};