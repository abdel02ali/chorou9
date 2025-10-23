// controllers/movementController.js
const movementMiddleware = require('../middlewares/movementMiddleware');

// Create Stock Movement
exports.createStockMovement = async (req, res) => {
  try {
    const movementData = req.body;
    
    // Log the incoming data for debugging
    console.log('🔄 Controller: Creating stock movement:', { 
      type: movementData.type,
      productsCount: movementData.products?.length,
      department: movementData.department // Log the department object
    });
    
    // Transform department data if needed for backward compatibility
    let processedData = { ...movementData };
    
    // Handle department transformation if it's an object
    if (movementData.department && typeof movementData.department === 'object') {
      console.log('📋 Processing department object:', movementData.department);
      
      // Extract department info for logging
      const departmentId = movementData.department.id;
      const departmentName = movementData.department.name;
      
      console.log(`📋 Extracted - ID: ${departmentId}, Name: ${departmentName}`);
      
      // Keep the department as object for the middleware
      // The middleware will handle both formats
      processedData.department = movementData.department;
    } else if (movementData.departmentId) {
      // Handle legacy departmentId field for backward compatibility
      console.log('📋 Using legacy departmentId:', movementData.departmentId);
      processedData.department = movementData.departmentId;
    }
    
    const result = await movementMiddleware.createStockMovement(processedData);
    
    if (!result.success) {
      console.error('❌ Middleware returned error:', result.message);
      return res.status(400).json({
        success: false,
        message: result.message,
        errors: result.errors || []
      });
    }
    
    console.log('✅ Controller: Stock movement created successfully:', {
      movementId: result.id,
      type: movementData.type,
      department: movementData.department
    });
    
    return res.status(201).json({
      success: true,
      message: result.message,
      data: result.data,
      movementId: result.id
    });
    
  } catch (error) {
    console.error('❌ Controller error creating stock movement:', error.message);
    
    const statusCode = error.message.includes('validation') || 
                      error.message.includes('Missing') || 
                      error.message.includes('Invalid') ? 400 : 500;
    
    return res.status(statusCode).json({
      success: false,
      message: error.message,
      errors: [error.message]
    });
  }
};
// Get All Stock Movements with Filters
exports.getStockHistory = async (req, res) => {
  try {
    const filters = req.query;
    console.log('📊 Controller: Fetching stock history with filters:', filters);
    
    const result = await movementMiddleware.getAllMovements(filters);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    console.log(`✅ Controller: Found ${result.data.length} stock movements`);
    
    return res.status(200).json({
      success: true,
      data: result.data,
      pagination: result.pagination
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching stock history:', error.message);
    
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching stock history'
    });
  }
};

// Get Movements by Department
exports.getDepartmentStock = async (req, res) => {
  try {
    const { departmentId } = req.params;
    
    if (!departmentId) {
      return res.status(400).json({
        success: false,
        message: 'Department ID parameter is required'
      });
    }
    
    console.log(`📊 Controller: Fetching stock history for department: ${departmentId}`);
    
    const result = await movementMiddleware.getMovementsByDepartment(departmentId);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    console.log(`✅ Controller: Found ${result.data.totalDistributions} distributions for ${departmentId}`);
    
    return res.status(200).json({
      success: true,
      data: result.data,
      department: departmentId
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching department stock:', error.message);
    
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching department stock'
    });
  }
};

// Get Movement Statistics
exports.getMovementStatistics = async (req, res) => {
  try {
    const { period = 'month' } = req.query;
    
    // Validate period parameter
    const validPeriods = ['today', 'week', 'month', 'year'];
    if (!validPeriods.includes(period)) {
      return res.status(400).json({
        success: false,
        message: `Invalid period. Must be one of: ${validPeriods.join(', ')}`
      });
    }
    
    console.log(`📈 Controller: Fetching movement statistics for period: ${period}`);
    
    const result = await movementMiddleware.getMovementStatistics(period);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    return res.status(200).json({
      success: true,
      data: result.data,
      period: period
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching movement statistics:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while generating statistics'
    });
  }
};

// Get Stock Movement by ID
exports.getStockMovementById = async (req, res) => {
  try {
    const { movementId } = req.params;
    
    if (!movementId) {
      return res.status(400).json({
        success: false,
        message: 'Movement ID is required'
      });
    }
    
    console.log(`📋 Controller: Fetching stock movement: ${movementId}`);
    
    const result = await movementMiddleware.getMovementById(movementId);
    
    if (!result.success) {
      return res.status(404).json({
        success: false,
        message: result.message
      });
    }
    
    return res.status(200).json({
      success: true,
      data: result.data
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching stock movement:', error);
    
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching stock movement'
    });
  }
};

// Delete Movement
exports.deleteMovementController = async (req, res) => {
  try {
    const { id } = req.params;
    
    console.log("🗑️ Controller: Starting movement deletion for ID:", id);

    // Validate movement ID
    if (!id || typeof id !== 'string') {
      return res.status(400).json({
        success: false,
        message: "Valid movement ID is required",
        errors: ["Movement ID is missing or invalid"]
      });
    }

    const result = await movementMiddleware.deleteMovement(id);

    // If successful, return success response
    if (result.success) {
      return res.status(200).json({
        success: true,
        message: result.message,
        data: result.data
      });
    }

    // Handle different error cases
    if (result.code === "MOVEMENT_TOO_OLD") {
      return res.status(400).json({
        success: false,
        message: result.message,
        code: result.code,
        errors: result.errors || [result.message]
      });
    }

    if (result.code === "MOVEMENT_NOT_FOUND") {
      return res.status(404).json({
        success: false,
        message: result.message,
        code: result.code,
        errors: result.errors || [result.message]
      });
    }

    // Generic error response
    return res.status(500).json({
      success: false,
      message: result.message || 'Failed to delete movement',
      code: result.code || "INTERNAL_ERROR",
      errors: result.errors || [result.message]
    });

  } catch (error) {
    console.error('❌ Controller error in deleteMovement:', error);
    
    return res.status(500).json({
      success: false,
      message: error.message || 'Internal server error while deleting movement',
      code: "INTERNAL_ERROR",
      errors: [error.message || 'An unexpected error occurred']
    });
  }
};

// Check if Movement can be Deleted
exports.canDeleteMovement = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || typeof id !== 'string') {
      return res.status(400).json({
        success: false,
        message: "Valid movement ID is required"
      });
    }

    const result = await movementMiddleware.checkMovementDeletable(id);
    
    if (!result.success) {
      return res.status(404).json({
        success: false,
        message: result.message
      });
    }

    return res.status(200).json({
      success: true,
      data: result.data
    });

  } catch (error) {
    console.error('❌ Controller error in canDeleteMovement:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Internal server error'
    });
  }
};
// Add these methods to your existing movementController.js file

// @desc    Get recent movements
// @route   GET /api/movements/recent
// @access  Public
exports.getRecentMovements = async (req, res) => {
  try {
    console.log('📋 Controller: Fetching recent movements');
    
    const result = await movementMiddleware.getAllMovements({
      limit: 20,
      page: 1
    });
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    console.log(`✅ Controller: Found ${result.data.length} recent movements`);
    
    return res.status(200).json({
      success: true,
      data: result.data,
      count: result.data.length
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching recent movements:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching recent movements'
    });
  }
};

// @desc    Update stock movement
// @route   PUT /api/movements/:movementId
// @access  Private
exports.updateStockMovement = async (req, res) => {
  try {
    const { movementId } = req.params;
    const updateData = req.body;
    
    console.log('🔄 Controller: Updating stock movement:', { movementId, updateData });
    
    // Since your middleware doesn't have update functionality yet,
    // we'll implement a basic update here
    const movement = await Movement.findOne({ $or: [{ id: movementId }, { movementId: movementId }] });
    
    if (!movement) {
      return res.status(404).json({
        success: false,
        message: 'Movement not found'
      });
    }
    
    // Check if movement is too old to update (same as delete logic)
    const movementTimestamp = movement.timestamp || movement.createdAt;
    const now = new Date();
    const timeDiff = now - movementTimestamp;
    const hoursDiff = timeDiff / (1000 * 60 * 60);
    
    if (hoursDiff > 24) {
      return res.status(400).json({
        success: false,
        message: 'Cannot update movement older than 24 hours',
        code: "MOVEMENT_TOO_OLD"
      });
    }
    
    // Update allowed fields
    const allowedUpdates = ['notes', 'stockManager', 'supplier'];
    const updates = {};
    
    allowedUpdates.forEach(field => {
      if (updateData[field] !== undefined) {
        updates[field] = updateData[field];
      }
    });
    
    // Apply updates
    Object.assign(movement, updates);
    movement.updatedAt = new Date();
    
    await movement.save();
    
    console.log(`✅ Controller: Movement ${movementId} updated successfully`);
    
    return res.status(200).json({
      success: true,
      message: 'Movement updated successfully',
      data: movement
    });
    
  } catch (error) {
    console.error('❌ Controller error updating stock movement:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while updating stock movement'
    });
  }
};

// @desc    Get movements by product
// @route   GET /api/movements/product/:productId
// @access  Public
exports.getMovementsByProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    const { type, days = 30, page = 1, limit = 50 } = req.query;
    
    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'Product ID parameter is required'
      });
    }
    
    console.log(`📊 Controller: Fetching movements for product: ${productId}`);
    
    // Build query for movements containing this product
    let query = {
      'products.productId': productId
    };
    
    // Add type filter if provided
    if (type && type !== 'all') {
      query.type = type;
    }
    
    // Add date filter if days provided
    if (days) {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - parseInt(days));
      query.timestamp = { $gte: startDate };
    }
    
    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    // Execute query
    const movements = await Movement.find(query)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .exec();
    
    // Get total count
    const total = await Movement.countDocuments(query);
    
    // Filter products to only include the requested product for clarity
    const filteredMovements = movements.map(movement => {
      const movementObj = movement.toObject();
      movementObj.products = movementObj.products.filter(
        product => product.productId === productId
      );
      return movementObj;
    });
    
    console.log(`✅ Controller: Found ${movements.length} movements for product ${productId}`);
    
    return res.status(200).json({
      success: true,
      data: filteredMovements,
      productId: productId,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit)),
        hasMore: (parseInt(page) * parseInt(limit)) < total
      }
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching product movements:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching product movements'
    });
  }
};