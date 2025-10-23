// controllers/movementController.js
const movementMiddleware = require('../middlewares/movementMiddleware');

// Create Stock Movement
exports.createStockMovement = async (req, res) => {
  try {
    const movementData = req.body;
    console.log('🔄 Controller: Creating stock movement:', { 
      type: movementData.type,
      productsCount: movementData.products?.length,
      departmentId: movementData.departmentId
    });
    
    const result = await movementMiddleware.createStockMovement(movementData);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    console.log('✅ Controller: Stock movement created successfully:', {
      movementId: result.id,
      type: movementData.type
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
      message: error.message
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