// middleware/movementMiddleware.js
const Movement = require('../models/movement');
const Product = require('../models/Product');
const IDGenerator = require('../utils/idGenerators');

// Validation schemas
const validateMovementData = (data) => {
  const requiredFields = ['type', 'stockManager', 'products', 'departmentId'];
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
  
  const validMovementTypes = ['stock_in', 'stock_out', 'transfer', 'adjustment'];
  if (!validMovementTypes.includes(data.type)) {
    throw new Error(`Invalid movement type. Must be one of: ${validMovementTypes.join(', ')}`);
  }
  
  if (data.type === 'stock_in' && !data.supplier) {
    throw new Error('Supplier is required for stock in movements');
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

// Create Stock Movement
exports.createStockMovement = async (movementData) => {
  try {
    console.log("🔄 Middleware: Starting stock movement creation:", movementData);

    // Validate input data
    validateMovementData(movementData);

    // 🧾 Validate products and get current stock levels
    const validationErrors = [];
    const validProducts = [];
    let totalValue = 0;

    for (const productMov of movementData.products) {
      if (!productMov.productId || !productMov.quantity || productMov.quantity <= 0) {
        validationErrors.push(`Invalid product or quantity: ${JSON.stringify(productMov)}`);
        continue;
      }

      const product = await Product.findOne({ id: productMov.productId });
      if (!product) {
        validationErrors.push(`Product not found: ${productMov.productId}`);
        continue;
      }

      const currentStock = parseInt(product.quantity || 0);
      const unitPrice = parseFloat(productMov.unitPrice || product.unitPrice || 0);
      
      // Calculate new stock based on movement type
      let newStock;
      if (movementData.type === "stock_in") {
        newStock = currentStock + parseInt(productMov.quantity);
        totalValue += unitPrice * productMov.quantity;
      } else if (movementData.type === "stock_out") {
        newStock = currentStock - parseInt(productMov.quantity);
        // Validate stock availability for stock out
        if (newStock < 0) {
          validationErrors.push(`Insufficient stock for ${product.name}. Available: ${currentStock}, Requested: ${productMov.quantity}`);
          continue;
        }
      } else {
        newStock = productMov.quantity; // For adjustments and transfers
      }

      validProducts.push({
        productId: product.id,
        productName: product.name,
        quantity: productMov.quantity,
        unit: product.unit,
        unitPrice: unitPrice,
        total: unitPrice * productMov.quantity,
        previousStock: currentStock,
        newStock: newStock,
        categories: product.categories,
        primaryCategory: product.primaryCategory
      });
    }

    if (validationErrors.length > 0) {
      throw new Error(`Validation errors: ${validationErrors.join(", ")}`);
    }

    // 🧮 Generate movement ID
    const movementId = await IDGenerator.generateMovementId();
    console.log(`🎯 Generated movement ID: ${movementId}`);

    // 📦 Apply stock updates
    const session = await Movement.startSession();
    session.startTransaction();

    try {
      // Update product quantities
      for (const productMov of validProducts) {
        const product = await Product.findOne({ id: productMov.productId }).session(session);
        
        if (movementData.type === "stock_in") {
          product.quantity = productMov.newStock;
        } else if (movementData.type === "stock_out") {
          product.quantity = productMov.newStock;
          // Add to usage history for stock out movements
          await product.addUsage(
            productMov.quantity,
            movementId,
            movementData.departmentId,
            movementData.notes,
            movementData.stockManager
          );
        } else {
          product.quantity = productMov.newStock;
        }
        
        await product.save({ session });
      }

      // 🕒 Format date and timestamp
      const timestamp = new Date();
      const formattedDate = `${String(timestamp.getDate()).padStart(2, "0")}/${String(
        timestamp.getMonth() + 1
      ).padStart(2, "0")}/${timestamp.getFullYear()}`;

      // 🧾 Prepare movement document
      const movement = new Movement({
        id: movementId,
        movementId: movementId,
        type: movementData.type,
        departmentId: movementData.departmentId,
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
      await session.commitTransaction();

      console.log("✅ Stock movement created successfully:", movementId);

      return {
        success: true,
        id: movementId,
        data: movement,
        message: getSuccessMessage(movementData.type),
      };

    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }

  } catch (error) {
    console.error("❌ Middleware error creating stock movement:", error);
    return {
      success: false,
      message: error.message,
    };
  }
};

// Helper function for success messages
function getSuccessMessage(type) {
  const messages = {
    stock_in: "Stock added successfully",
    stock_out: "Stock distributed successfully",
    transfer: "Stock transferred successfully",
    adjustment: "Stock adjusted successfully"
  };
  return messages[type] || "Movement created successfully";
}

// Get All Movements with Filters
exports.getAllMovements = async (filters = {}) => {
  try {
    console.log('📊 Middleware: Getting all movements with filters:', filters);
    
    let query = Movement.find();
    
    // Apply filters
    if (filters.type && filters.type !== 'all') {
      query = query.where('type').equals(filters.type);
    }
    
    if (filters.departmentId && filters.departmentId !== 'all') {
      query = query.where('departmentId').equals(filters.departmentId);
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
    const totalQuery = Movement.find();
    
    if (filters.type && filters.type !== 'all') {
      totalQuery.where('type').equals(filters.type);
    }
    
    if (filters.departmentId && filters.departmentId !== 'all') {
      totalQuery.where('departmentId').equals(filters.departmentId);
    }
    
    if (filters.startDate) {
      const start = new Date(filters.startDate);
      totalQuery.where('timestamp').gte(start);
    }

    if (filters.endDate) {
      const end = new Date(filters.endDate);
      end.setHours(23, 59, 59, 999);
      totalQuery.where('timestamp').lte(end);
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

// Get Movements by Department
exports.getMovementsByDepartment = async (departmentId) => {
  try {
    console.log('🔍 Middleware: Getting movements for department:', departmentId);
    
    const movements = await Movement.find({ departmentId: departmentId })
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
      // Count distributions and products (stock_out movements)
      if (movement.type === 'stock_out') {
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
        recentMovements: movements.slice(0, 10) // Last 10 movements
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

// Get Movement Statistics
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
          stockOutCount: 0,
          transferCount: 0,
          adjustmentCount: 0,
          totalStockIn: 0,
          totalStockOut: 0,
          totalValue: 0,
          departmentBreakdown: [],
          topProducts: []
        }
      };
    }

    const statistics = {
      totalMovements: movements.length,
      stockInCount: movements.filter(m => m.type === 'stock_in').length,
      stockOutCount: movements.filter(m => m.type === 'stock_out').length,
      transferCount: movements.filter(m => m.type === 'transfer').length,
      adjustmentCount: movements.filter(m => m.type === 'adjustment').length,
      totalStockIn: movements
        .filter(m => m.type === 'stock_in')
        .reduce((sum, m) => sum + (m.totalItems || 0), 0),
      totalStockOut: movements
        .filter(m => m.type === 'stock_out')
        .reduce((sum, m) => sum + (m.totalItems || 0), 0),
      totalValue: movements
        .filter(m => m.type === 'stock_in')
        .reduce((sum, m) => sum + (m.totalValue || 0), 0),
      departmentBreakdown: {},
      topProducts: {}
    };

    // Calculate department breakdown for stock out movements
    movements.forEach(movement => {
      if (movement.type === 'stock_out' && movement.departmentId) {
        if (!statistics.departmentBreakdown[movement.departmentId]) {
          statistics.departmentBreakdown[movement.departmentId] = 0;
        }
        statistics.departmentBreakdown[movement.departmentId] += movement.totalItems || 0;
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
      .map(([departmentId, quantity]) => ({ departmentId, quantity }))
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

// Delete Movement
exports.deleteMovement = async (id) => {
  try {
    console.log("🗑️ Middleware: Starting movement deletion for ID:", id);

    // Get the movement document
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
          // For stock_in reversal: subtract the added quantity
          product.quantity = Math.max(0, product.quantity - productMov.quantity);
        } else if (movement.type === "stock_out") {
          // For stock_out reversal: add back the distributed quantity
          product.quantity = product.quantity + productMov.quantity;
        }
        // Note: For transfers and adjustments, you might need different logic
        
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