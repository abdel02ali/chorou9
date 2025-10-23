// middleware/dashboardMiddleware.js
const Product = require('../models/Product');
const Movement = require('../models/movement');

// Get Dashboard Statistics
exports.getDashboardStats = async (period = 'daily') => {
  try {
    console.log(`📊 Middleware: Calculating dashboard stats for period: ${period}`);

    // Get date range
    const { startDate, endDate } = getDateRange(period);
    
    // Get all data
    const [products, movements] = await Promise.all([
      Product.find(),
      Movement.find({
        timestamp: { $gte: startDate, $lte: endDate }
      })
    ]);

    // Calculate basic stats
    const totalProducts = products.length;
    const outOfStockCount = products.filter(p => p.quantity <= 0).length;
    const lowStockCount = products.filter(p => p.quantity > 0 && p.quantity <= 10).length;

    // Calculate movement stats
    const stockInMovements = movements.filter(m => m.type === 'stock_in');
    const stockOutMovements = movements.filter(m => m.type === 'stock_out');
    
    const totalStockIn = stockInMovements.reduce((sum, m) => sum + (m.totalItems || 0), 0);
    const totalStockOut = stockOutMovements.reduce((sum, m) => sum + (m.totalItems || 0), 0);
    const totalValue = stockInMovements.reduce((sum, m) => sum + (m.totalValue || 0), 0);

    const stats = {
      totalProducts,
      outOfStock: outOfStockCount,
      lowStock: lowStockCount,
      totalMovements: movements.length,
      stockInMovements: stockInMovements.length,
      stockOutMovements: stockOutMovements.length,
      totalStockIn,
      totalStockOut,
      totalValue,
      period
    };

    console.log('✅ Dashboard stats calculated:', stats);
    return {
      success: true,
      data: stats
    };

  } catch (error) {
    console.error('❌ Middleware error calculating dashboard stats:', error);
    return {
      success: false,
      message: error.message
    };
  }
};

// Get Recent Movements
exports.getRecentMovements = async (limit = 5) => {
  try {
    console.log(`📄 Middleware: Fetching ${limit} recent movements`);
    
    const movements = await Movement.find()
      .sort({ timestamp: -1 })
      .limit(limit)
      .exec();

    console.log(`✅ Found ${movements.length} recent movements`);
    
    return {
      success: true,
      data: movements
    };

  } catch (error) {
    console.error('❌ Middleware error fetching recent movements:', error);
    return {
      success: false,
      message: error.message,
      data: []
    };
  }
};

// Get Out of Stock Products
exports.getOutOfStockProducts = async () => {
  try {
    console.log('📦 Middleware: Fetching out of stock products');
    
    const products = await Product.find({ quantity: { $lte: 0 } })
      .sort({ name: 1 })
      .exec();

    const outOfStockProducts = products.map(product => ({
      id: product.id,
      name: product.name,
      currentStock: product.quantity,
      unit: product.unit,
      alertLevel: 'Out of Stock'
    }));

    console.log(`✅ Found ${outOfStockProducts.length} out of stock products`);
    
    return {
      success: true,
      data: outOfStockProducts
    };

  } catch (error) {
    console.error('❌ Middleware error fetching out of stock products:', error);
    return {
      success: false,
      message: error.message,
      data: []
    };
  }
};

// Get Low Stock Products
exports.getLowStockProducts = async (threshold = 10) => {
  try {
    console.log(`📦 Middleware: Fetching low stock products (threshold: ${threshold})`);
    
    const products = await Product.find({ 
      quantity: { $gt: 0, $lte: threshold } 
    })
    .sort({ quantity: 1 })
    .exec();

    const lowStockProducts = products.map(product => ({
      id: product.id,
      name: product.name,
      currentStock: product.quantity,
      unit: product.unit,
      threshold: product.lowStockThreshold || threshold,
      alertLevel: 'Low Stock'
    }));

    console.log(`✅ Found ${lowStockProducts.length} low stock products`);
    
    return {
      success: true,
      data: lowStockProducts
    };

  } catch (error) {
    console.error('❌ Middleware error fetching low stock products:', error);
    return {
      success: false,
      message: error.message,
      data: []
    };
  }
};

// Helper function for date ranges
const getDateRange = (period) => {
  const endDate = new Date();
  const startDate = new Date();

  switch (period) {
    case 'daily':
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
      break;
    case 'weekly':
      startDate.setDate(endDate.getDate() - 7);
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
      break;
    case 'monthly':
      startDate.setMonth(endDate.getMonth() - 1);
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
      break;
    case 'yearly':
      startDate.setFullYear(endDate.getFullYear() - 1);
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
      break;
    default:
      startDate.setDate(endDate.getDate() - 1);
  }

  return { startDate, endDate };
};