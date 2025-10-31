const express = require('express');
const router = express.Router();
const Movement = require('../models/Movement');
const Product = require('../models/Product');
const mongoose = require('mongoose');

// Get comprehensive reports summary
router.get('/summary', async (req, res) => {
  try {
    const { period = 'month', startDate, endDate } = req.query;
    
    // Get all report data in parallel for better performance
    const [
      stockReport,
      usageReport,
      movementReport,
      departmentReport,
      productReport
    ] = await Promise.all([
      getStockLevelsReport(),
      getUsageAnalyticsReport(period, startDate, endDate),
      getMovementStatisticsReport(period, startDate, endDate),
      getDepartmentUsageReport(period, startDate, endDate),
      getProductPerformanceReport(period, startDate, endDate)
    ]);

    const summary = {
      timestamp: new Date(),
      period,
      dateRange: {
        startDate: startDate || getDefaultStartDate(period),
        endDate: endDate || new Date()
      },
      overview: {
        totalProducts: stockReport.totalProducts,
        totalMovements: movementReport.totalMovements,
        totalUsage: usageReport.totalUsage,
        lowStockItems: stockReport.lowStockCount,
        outOfStockItems: stockReport.outOfStockCount,
        totalDepartments: departmentReport.totalDepartments,
        averageDailyUsage: usageReport.averageDailyUsage
      },
      stockLevels: stockReport,
      usageAnalytics: usageReport,
      movementStatistics: movementReport,
      departmentUsage: departmentReport,
      productPerformance: productReport
    };

    res.json({
      success: true,
      data: summary
    });

  } catch (error) {
    console.error('Error generating reports summary:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate reports',
      error: error.message
    });
  }
});

// Stock Levels Report - UPDATED
async function getStockLevelsReport() {
  const products = await Product.find({});
  
  const stockLevels = {
    totalProducts: products.length,
    totalStockValue: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    stockStatus: {
      out_of_stock: 0,
      low_stock: 0,
      medium_stock: 0,
      high_stock: 0
    },
    categoryBreakdown: {},
    lowStockItems: [],
    outOfStockItems: []
  };

  products.forEach(product => {
    // Calculate stock value
    const unitPrice = product.unitPrice || 0;
    const productValue = unitPrice * product.quantity;
    stockLevels.totalStockValue += productValue;

    // Stock status counts
    const status = product.getStockStatus();
    stockLevels.stockStatus[status]++;

    // Category breakdown
    const category = product.primaryCategory;
    if (!stockLevels.categoryBreakdown[category]) {
      stockLevels.categoryBreakdown[category] = {
        count: 0,
        totalQuantity: 0,
        lowStockCount: 0
      };
    }
    stockLevels.categoryBreakdown[category].count++;
    stockLevels.categoryBreakdown[category].totalQuantity += product.quantity;

    // Low stock items
    if (product.quantity === 0) {
      stockLevels.outOfStockCount++;
      stockLevels.outOfStockItems.push({
        id: product.id,
        name: product.name,
        category: product.primaryCategory,
        quantity: product.quantity,
        unit: product.unit
      });
    } else if (product.quantity <= 10) {
      stockLevels.lowStockCount++;
      stockLevels.categoryBreakdown[category].lowStockCount++;
      stockLevels.lowStockItems.push({
        id: product.id,
        name: product.name,
        category: product.primaryCategory,
        quantity: product.quantity,
        unit: product.unit,
        status: 'low_stock'
      });
    }
  });

  // Convert category breakdown to array
  stockLevels.categoryBreakdown = Object.entries(stockLevels.categoryBreakdown)
    .map(([category, data]) => ({
      category,
      ...data,
      averageQuantity: data.totalQuantity / data.count
    }))
    .sort((a, b) => b.count - a.count);

  return stockLevels;
}

// Usage Analytics Report - UPDATED
async function getUsageAnalyticsReport(period, startDate, endDate) {
  const dateFilter = createDateFilter(period, startDate, endDate);
  
  const movements = await Movement.find({
    type: 'distribution',
    timestamp: dateFilter
  });

  const products = await Product.find({});
  
  const usageReport = {
    totalUsage: 0,
    averageDailyUsage: 0,
    peakUsageDay: null,
    usageByDay: {},
    usageByCategory: {},
    topUsedProducts: []
  };

  // Calculate usage from movements
  movements.forEach(movement => {
    const day = movement.timestamp.toISOString().split('T')[0];
    
    if (!usageReport.usageByDay[day]) {
      usageReport.usageByDay[day] = 0;
    }

    movement.products.forEach(productMov => {
      usageReport.totalUsage += productMov.quantity;
      usageReport.usageByDay[day] += productMov.quantity;

      // Category usage
      const category = productMov.primaryCategory || 'Uncategorized';
      if (!usageReport.usageByCategory[category]) {
        usageReport.usageByCategory[category] = 0;
      }
      usageReport.usageByCategory[category] += productMov.quantity;
    });
  });

  // Calculate average daily usage
  const days = Object.keys(usageReport.usageByDay).length;
  usageReport.averageDailyUsage = days > 0 ? usageReport.totalUsage / days : 0;

  // Find peak usage day
  if (Object.keys(usageReport.usageByDay).length > 0) {
    const peakDay = Object.entries(usageReport.usageByDay)
      .reduce((max, [day, usage]) => usage > max.usage ? { day, usage } : max, { day: '', usage: 0 });
    usageReport.peakUsageDay = peakDay;
  }

  // Get top used products with their analytics - FIXED
  usageReport.topUsedProducts = await Promise.all(
    products.map(async product => {
      try {
        const monthlyUsage = product.getCurrentMonthUsage ? product.getCurrentMonthUsage() : 0;
        const usageStats = product.getUsageStats ? product.getUsageStats() : { 
          averageDailyUsage: 0, 
          estimatedDaysRemaining: 0 
        };
        
        return {
          id: product.id,
          name: product.name,
          category: product.primaryCategory,
          currentStock: product.quantity,
          monthlyUsage: monthlyUsage,
          averageDailyUsage: usageStats.averageDailyUsage || 0,
          estimatedDaysRemaining: usageStats.estimatedDaysRemaining || 0,
          usageTrend: 'stable'
        };
      } catch (error) {
        console.error(`Error getting usage stats for product ${product.id}:`, error);
        return {
          id: product.id,
          name: product.name,
          category: product.primaryCategory,
          currentStock: product.quantity,
          monthlyUsage: 0,
          averageDailyUsage: 0,
          estimatedDaysRemaining: 0,
          usageTrend: 'stable'
        };
      }
    })
  );

  // Sort by monthly usage and take top 10
  usageReport.topUsedProducts.sort((a, b) => b.monthlyUsage - a.monthlyUsage);
  usageReport.topUsedProducts = usageReport.topUsedProducts.slice(0, 10);

  // Convert to arrays
  usageReport.usageByDay = Object.entries(usageReport.usageByDay)
    .map(([date, usage]) => ({ date, usage }))
    .sort((a, b) => a.date.localeCompare(b.date));

  usageReport.usageByCategory = Object.entries(usageReport.usageByCategory)
    .map(([category, usage]) => ({ category, usage }))
    .sort((a, b) => b.usage - a.usage);

  return usageReport;
}

// Movement Statistics Report - UPDATED
async function getMovementStatisticsReport(period, startDate, endDate) {
  const dateFilter = createDateFilter(period, startDate, endDate);
  
  const movements = await Movement.find({
    timestamp: dateFilter
  }).sort({ timestamp: -1 });

  const movementReport = {
    totalMovements: movements.length,
    movementTypes: {
      stock_in: 0,
      distribution: 0,
      transfer: 0,
      adjustment: 0,
      stock_out: null // Added to match your API response
    },
    dailyMovements: {},
    monthlyTrend: {},
    busiestDay: null,
    averageMovementsPerDay: 0
  };

  movements.forEach(movement => {
    // Count by type
    if (movementReport.movementTypes.hasOwnProperty(movement.type)) {
      movementReport.movementTypes[movement.type]++;
    }

    // Daily movements
    const day = movement.timestamp.toISOString().split('T')[0];
    if (!movementReport.dailyMovements[day]) {
      movementReport.dailyMovements[day] = 0;
    }
    movementReport.dailyMovements[day]++;

    // Monthly trend
    const monthKey = movement.timestamp.toISOString().substring(0, 7); // YYYY-MM
    if (!movementReport.monthlyTrend[monthKey]) {
      movementReport.monthlyTrend[monthKey] = 0;
    }
    movementReport.monthlyTrend[monthKey]++;
  });

  // Find busiest day
  if (Object.keys(movementReport.dailyMovements).length > 0) {
    const busiest = Object.entries(movementReport.dailyMovements)
      .reduce((max, [day, count]) => count > max.count ? { day, count } : max, { day: '', count: 0 });
    movementReport.busiestDay = busiest;
  }

  // Calculate averages
  const days = Object.keys(movementReport.dailyMovements).length;
  movementReport.averageMovementsPerDay = days > 0 ? movements.length / days : 0;

  // Convert to arrays
  movementReport.dailyMovements = Object.entries(movementReport.dailyMovements)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  movementReport.monthlyTrend = Object.entries(movementReport.monthlyTrend)
    .map(([month, count]) => ({ month, count }))
    .sort((a, b) => a.month.localeCompare(b.month));

  return movementReport;
}

// Department Usage Report - UPDATED
async function getDepartmentUsageReport(period, startDate, endDate) {
  const dateFilter = createDateFilter(period, startDate, endDate);
  
  const movements = await Movement.find({
    type: 'distribution',
    timestamp: dateFilter
  });

  const departmentReport = {
    totalDepartments: 0,
    totalProductsDistributed: 0,
    departmentUsage: {},
    topDepartments: []
  };

  // First pass: collect department data
  movements.forEach(movement => {
    let departmentKey = 'Unknown Department';
    
    // Handle different department formats
    if (movement.department) {
      if (typeof movement.department === 'object') {
        departmentKey = `{ id: '${movement.department.id}', name: '${movement.department.name}' }`;
      } else {
        departmentKey = movement.department;
      }
    }
    
    if (!departmentReport.departmentUsage[departmentKey]) {
      departmentReport.departmentUsage[departmentKey] = {
        totalUsage: 0,
        movementCount: 0,
        products: {}
      };
    }

    const dept = departmentReport.departmentUsage[departmentKey];
    dept.movementCount++;
    
    movement.products.forEach(productMov => {
      dept.totalUsage += productMov.quantity;
      departmentReport.totalProductsDistributed += productMov.quantity;

      // Track product usage by department
      const productKey = productMov.productId;
      if (!dept.products[productKey]) {
        dept.products[productKey] = {
          productId: productMov.productId,
          productName: productMov.productName,
          totalQuantity: 0,
          unit: productMov.unit
        };
      }
      
      dept.products[productKey].totalQuantity += productMov.quantity;
    });
  });

  departmentReport.totalDepartments = Object.keys(departmentReport.departmentUsage).length;

  // Convert to array and calculate top departments
  departmentReport.topDepartments = Object.entries(departmentReport.departmentUsage)
    .map(([department, data]) => {
      const productsArray = Object.values(data.products)
        .sort((a, b) => b.totalQuantity - a.totalQuantity)
        .slice(0, 5);

      return {
        department,
        totalUsage: data.totalUsage,
        movementCount: data.movementCount,
        averagePerMovement: data.movementCount > 0 ? data.totalUsage / data.movementCount : 0,
        topProducts: productsArray
      };
    })
    .sort((a, b) => b.totalUsage - a.totalUsage);

  return departmentReport;
}

// Product Performance Report - UPDATED
async function getProductPerformanceReport(period, startDate, endDate) {
  const products = await Product.find({});
  
  const productReport = {
    totalProducts: products.length,
    performanceMetrics: {
      highTurnover: [],
      lowTurnover: [],
      needsReordering: [],
      seasonalVariation: []
    },
    categoryPerformance: {}
  };

  // Analyze each product's performance
  for (const product of products) {
    let usageAnalytics;
    let monthlyUsage = 0;
    
    try {
      usageAnalytics = product.getUsageHistoryAnalytics ? product.getUsageHistoryAnalytics(3) : {
        currentMonth: { estimatedDaysRemaining: 0 },
        summary: { overallTrend: 'stable' }
      };
      monthlyUsage = product.getCurrentMonthUsage ? product.getCurrentMonthUsage() : 0;
    } catch (error) {
      console.error(`Error getting usage analytics for product ${product.id}:`, error);
      usageAnalytics = {
        currentMonth: { estimatedDaysRemaining: 0 },
        summary: { overallTrend: 'stable' }
      };
      monthlyUsage = 0;
    }
    
    const stockStatus = product.getStockStatus ? product.getStockStatus() : 'medium_stock';
    
    const productMetrics = {
      id: product.id,
      name: product.name,
      category: product.primaryCategory,
      currentStock: product.quantity,
      monthlyUsage: monthlyUsage,
      turnoverRate: product.quantity > 0 ? monthlyUsage / product.quantity : 0,
      estimatedDaysRemaining: usageAnalytics.currentMonth.estimatedDaysRemaining || 0,
      usageTrend: usageAnalytics.summary?.overallTrend || 'stable',
      stockStatus: stockStatus
    };

    // Categorize products based on performance
    if (monthlyUsage > 0 && productMetrics.turnoverRate > 0.5) {
      productReport.performanceMetrics.highTurnover.push(productMetrics);
    } else if (monthlyUsage === 0 && product.quantity > 0) {
      productReport.performanceMetrics.lowTurnover.push(productMetrics);
    }

    if (stockStatus === 'low_stock' || stockStatus === 'out_of_stock') {
      productReport.performanceMetrics.needsReordering.push(productMetrics);
    }

    // Category performance
    if (!productReport.categoryPerformance[product.primaryCategory]) {
      productReport.categoryPerformance[product.primaryCategory] = {
        totalProducts: 0,
        totalUsage: 0,
        averageStock: 0,
        lowStockCount: 0
      };
    }
    
    const category = productReport.categoryPerformance[product.primaryCategory];
    category.totalProducts++;
    category.totalUsage += monthlyUsage;
    category.averageStock += product.quantity;
    
    if (stockStatus === 'low_stock' || stockStatus === 'out_of_stock') {
      category.lowStockCount++;
    }
  }

  // Calculate category averages
  Object.keys(productReport.categoryPerformance).forEach(category => {
    const data = productReport.categoryPerformance[category];
    data.averageStock = data.totalProducts > 0 ? data.averageStock / data.totalProducts : 0;
  });

  // Sort performance metrics
  productReport.performanceMetrics.highTurnover.sort((a, b) => b.turnoverRate - a.turnoverRate);
  productReport.performanceMetrics.needsReordering.sort((a, b) => a.currentStock - b.currentStock);

  return productReport;
}

// Helper functions
function createDateFilter(period, startDate, endDate) {
  if (startDate && endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);
    return { $gte: start, $lte: end };
  }

  const now = new Date();
  let start;
  
  switch (period) {
    case 'today':
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      break;
    case 'week':
      start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case 'month':
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'quarter':
      start = new Date(now.getFullYear(), now.getMonth() - 3, 1);
      break;
    case 'year':
      start = new Date(now.getFullYear(), 0, 1);
      break;
    default:
      start = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  return { $gte: start, $lte: now };
}

function getDefaultStartDate(period) {
  const now = new Date();
  switch (period) {
    case 'today': return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    case 'week': return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case 'month': return new Date(now.getFullYear(), now.getMonth(), 1);
    case 'quarter': return new Date(now.getFullYear(), now.getMonth() - 3, 1);
    case 'year': return new Date(now.getFullYear(), 0, 1);
    default: return new Date(now.getFullYear(), now.getMonth(), 1);
  }
}

module.exports = router;