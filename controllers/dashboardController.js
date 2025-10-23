// controllers/dashboardController.js
const dashboardMiddleware = require('../middlewares/dashboardMiddleware');

// Get Dashboard Statistics
exports.getDashboardStats = async (req, res) => {
  try {
    const { period = 'daily' } = req.query;
    
    console.log(`📊 Controller: Fetching dashboard stats for period: ${period}`);
    
    const result = await dashboardMiddleware.getDashboardStats(period);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    return res.status(200).json({
      success: true,
      data: result.data
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching dashboard stats:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching dashboard statistics'
    });
  }
};

// Get Recent Movements
exports.getRecentMovements = async (req, res) => {
  try {
    const { limit = 5 } = req.query;
    
    console.log(`📄 Controller: Fetching ${limit} recent movements`);
    
    const result = await dashboardMiddleware.getRecentMovements(parseInt(limit));
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    return res.status(200).json({
      success: true,
      data: result.data
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching recent movements:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching recent movements'
    });
  }
};

// Get Out of Stock Products
exports.getOutOfStockProducts = async (req, res) => {
  try {
    console.log('📦 Controller: Fetching out of stock products');
    
    const result = await dashboardMiddleware.getOutOfStockProducts();
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    return res.status(200).json({
      success: true,
      data: result.data
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching out of stock products:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching out of stock products'
    });
  }
};

// Get Low Stock Products
exports.getLowStockProducts = async (req, res) => {
  try {
    const { threshold = 10 } = req.query;
    
    console.log(`📦 Controller: Fetching low stock products with threshold: ${threshold}`);
    
    const result = await dashboardMiddleware.getLowStockProducts(parseInt(threshold));
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    return res.status(200).json({
      success: true,
      data: result.data
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching low stock products:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching low stock products'
    });
  }
};