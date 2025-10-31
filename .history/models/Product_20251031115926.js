// models/Product.js
const mongoose = require('mongoose');

// Define a schema for stock movements (both usage and stock-in)
const movementSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  type: {
    type: String,
    required: true,
    enum: ['usage', 'stock_in', 'adjustment']
  },
  quantity: {
    type: Number,
    required: true
  },
  movementId: {
    type: String,
    required: true
  },
  notes: String,
  performedBy: String,
  departmentId: {
    type: String
  },
  departmentName: {
    type: String
  },
  // Additional fields for stock-in
  supplier: String,
  cost: Number,
  expirationDate: Date
});

const usageHistorySchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  quantityUsed: {
    type: Number,
    required: true,
    min: 0
  },
  movementId: {
    type: String,
    required: true
  },
  notes: String,
  usedBy: String,
  departmentId: {
    type: String
  },
  departmentName: {
    type: String
  }
});

const productSchema = new mongoose.Schema({
  // Custom ID field with unique index
  id: {
    type: String,
    required: true,
    unique: true
  },
  // Basic product information
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: ""
  },
  
  // Stock information
  quantity: {
    type: Number,
    required: true,
    default: 0,
    min: 0
  },
  unit: {
    type: String,
    required: true
  },
  
  // Category information
  categories: [{
    type: String
  }],
  primaryCategory: {
    type: String,
    required: true
  },
  
  // Usage tracking
  totalUsed: {
    type: Number,
    default: 0,
    min: 0
  },
  totalStockedIn: {
    type: Number,
    default: 0,
    min: 0
  },
  lastUsed: {
    type: Date,
    default: null
  },
  lastStockedIn: {
    type: Date,
    default: null
  },
  usageHistory: [usageHistorySchema],
  movementHistory: [movementSchema], // New: Combined history for all movements
  
  // Media
  imageUrl: {
    type: String,
    default: null
  },
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update the updatedAt field before saving
productSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  
  // Ensure quantity doesn't go below zero
  if (this.quantity < 0) {
    return next(new Error('Product quantity cannot be negative'));
  }
  
  // Ensure totalUsed doesn't go below zero
  if (this.totalUsed < 0) {
    this.totalUsed = 0;
  }
  
  // Ensure totalStockedIn doesn't go below zero
  if (this.totalStockedIn < 0) {
    this.totalStockedIn = 0;
  }
  
  next();
});

// Indexes
productSchema.index({ name: 1 });
productSchema.index({ primaryCategory: 1 });
productSchema.index({ categories: 1 });
productSchema.index({ lastUsed: -1 });
productSchema.index({ lastStockedIn: -1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ quantity: 1 });

// Static methods (keep your existing ones)
productSchema.statics.findByCategory = function(categoryId) {
  return this.find({
    $or: [
      { primaryCategory: categoryId },
      { categories: categoryId }
    ]
  });
};

productSchema.statics.findLowStock = function(threshold = 10) {
  return this.find({ quantity: { $lte: threshold } });
};

productSchema.statics.findByCriteria = function(criteria = {}) {
  const { category, lowStock, search } = criteria;
  const query = {};
  
  if (category) {
    query.$or = [
      { primaryCategory: category },
      { categories: category }
    ];
  }
  
  if (lowStock) {
    query.quantity = { $lte: 10 };
  }
  
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } }
    ];
  }
  
  return this.find(query);
};

// ============================================================================
// ENHANCED USAGE FUNCTIONS WITH STOCK-IN SUPPORT
// ============================================================================

// 1. Simple function - returns net usage (usage - stock-in) for current month
productSchema.methods.getCurrentMonthNetUsage = function() {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  
  // Calculate first and last day of the month
  const firstDay = new Date(currentYear, currentMonth - 1, 1);
  const lastDay = new Date(currentYear, currentMonth, 0, 23, 59, 59, 999);
  
  // Get all movements for current month
  const monthlyMovements = this.movementHistory.filter(movement => {
    const movementDate = new Date(movement.date);
    return movementDate >= firstDay && movementDate <= lastDay;
  });
  
  const totalUsed = monthlyMovements
    .filter(m => m.type === 'usage')
    .reduce((sum, movement) => sum + Math.abs(movement.quantity), 0);
    
  const totalStockedIn = monthlyMovements
    .filter(m => m.type === 'stock_in')
    .reduce((sum, movement) => sum + Math.abs(movement.quantity), 0);
  
  return {
    totalUsed,
    totalStockedIn,
    netChange: totalStockedIn - totalUsed,
    movementCount: monthlyMovements.length
  };
};

// 2. Get detailed movement stats for a specific month (includes both usage and stock-in)
productSchema.methods.getMovementStats = function(month = null, year = null) {
  const now = new Date();
  const targetMonth = month !== null ? month : now.getMonth() + 1;
  const targetYear = year !== null ? year : now.getFullYear();
  
  // Calculate first and last day of the month
  const firstDay = new Date(targetYear, targetMonth - 1, 1);
  const lastDay = new Date(targetYear, targetMonth, 0, 23, 59, 59, 999);
  
  // Filter movements for the specified month
  const monthlyMovementsRaw = this.movementHistory.filter(movement => {
    const movementDate = new Date(movement.date);
    return movementDate >= firstDay && movementDate <= lastDay;
  });
  
  // Process movements for display
  const monthlyMovements = monthlyMovementsRaw.map(movement => ({
    date: movement.date,
    type: movement.type,
    quantity: movement.quantity,
    movementId: movement.movementId,
    notes: movement.notes,
    performedBy: movement.performedBy,
    departmentId: movement.departmentId,
    departmentName: movement.departmentName || 
                   (movement.departmentId ? `Department ${movement.departmentId}` : 'Unknown Department'),
    // Additional fields for stock-in
    supplier: movement.supplier,
    cost: movement.cost,
    expirationDate: movement.expirationDate
  }));
  
  // Calculate statistics
  const totalUsed = monthlyMovementsRaw
    .filter(m => m.type === 'usage')
    .reduce((sum, movement) => sum + Math.abs(movement.quantity), 0);
    
  const totalStockedIn = monthlyMovementsRaw
    .filter(m => m.type === 'stock_in')
    .reduce((sum, movement) => sum + Math.abs(movement.quantity), 0);
    
  const totalAdjustments = monthlyMovementsRaw
    .filter(m => m.type === 'adjustment')
    .reduce((sum, movement) => sum + movement.quantity, 0);
  
  const netChange = totalStockedIn - totalUsed + totalAdjustments;
  const daysInMonth = lastDay.getDate();
  const averageDailyUsage = totalUsed / daysInMonth;
  
  return {
    period: `${firstDay.toLocaleString('default', { month: 'long' })} ${targetYear}`,
    month: targetMonth,
    year: targetYear,
    firstDay,
    lastDay,
    daysInMonth,
    totalUsed,
    totalStockedIn,
    totalAdjustments,
    netChange,
    averageDailyUsage,
    movementCount: monthlyMovements.length,
    usageCount: monthlyMovementsRaw.filter(m => m.type === 'usage').length,
    stockInCount: monthlyMovementsRaw.filter(m => m.type === 'stock_in').length,
    adjustmentCount: monthlyMovementsRaw.filter(m => m.type === 'adjustment').length,
    estimatedDaysRemaining: averageDailyUsage > 0 ? Math.floor(this.quantity / averageDailyUsage) : Infinity,
    monthlyMovements
  };
};

// 3. Comprehensive function for movement history analytics (includes stock-in)
productSchema.methods.getMovementHistoryAnalytics = function(previousMonthsCount = 3) {
  const now = new Date();
  
  // Find the first movement date
  let firstMovementDate = null;
  const allMovements = [...this.movementHistory, ...this.usageHistory.map(usage => ({
    ...usage,
    type: 'usage',
    quantity: -Math.abs(usage.quantityUsed),
    performedBy: usage.usedBy
  }))];
  
  if (allMovements.length > 0) {
    firstMovementDate = allMovements.reduce((earliest, movement) => {
      const movementDate = new Date(movement.date);
      return movementDate < earliest ? movementDate : earliest;
    }, new Date(allMovements[0].date));
  }
  
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  
  // Get current month detailed stats
  const currentMonthStats = this.getMovementStats(currentMonth, currentYear);
  
  // Get previous months detailed stats
  const previousMonths = [];
  
  if (firstMovementDate) {
    const firstMovementMonth = firstMovementDate.getMonth() + 1;
    const firstMovementYear = firstMovementDate.getFullYear();
    
    for (let i = 1; i <= previousMonthsCount; i++) {
      const prevDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const prevMonth = prevDate.getMonth() + 1;
      const prevYear = prevDate.getFullYear();
      
      // Stop if we go before the first movement month
      if (prevYear < firstMovementYear || (prevYear === firstMovementYear && prevMonth < firstMovementMonth)) {
        break;
      }
      
      const prevMonthStats = this.getMovementStats(prevMonth, prevYear);
      
      // Only include months that have movement data
      if (prevMonthStats.movementCount > 0) {
        previousMonths.push(prevMonthStats);
      }
    }
  }
  
  // Get latest movements across all time (for the latest movements section)
  const allMovementsHistory = allMovements
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 50)
    .map(movement => ({
      date: movement.date,
      type: movement.type,
      quantity: movement.quantity,
      movementId: movement.movementId,
      notes: movement.notes,
      performedBy: movement.performedBy,
      departmentId: movement.departmentId,
      departmentName: movement.departmentName || `Department ${movement.departmentId}`,
      supplier: movement.supplier,
      cost: movement.cost,
      expirationDate: movement.expirationDate
    }));
  
  // Calculate comparison metrics
  const comparisons = previousMonths.map(prevMonth => {
    const usageChange = prevMonth.totalUsed > 0 
      ? ((currentMonthStats.totalUsed - prevMonth.totalUsed) / prevMonth.totalUsed) * 100 
      : currentMonthStats.totalUsed > 0 ? 100 : 0;
    
    const stockInChange = prevMonth.totalStockedIn > 0 
      ? ((currentMonthStats.totalStockedIn - prevMonth.totalStockedIn) / prevMonth.totalStockedIn) * 100 
      : currentMonthStats.totalStockedIn > 0 ? 100 : 0;
    
    return {
      comparedTo: prevMonth.period,
      usageChange: Math.round(usageChange * 10) / 10,
      stockInChange: Math.round(stockInChange * 10) / 10,
      netChange: currentMonthStats.netChange - prevMonth.netChange,
      trend: usageChange > 10 ? 'significant_increase' : 
             usageChange > 0 ? 'increase' :
             usageChange < -10 ? 'significant_decrease' :
             usageChange < 0 ? 'decrease' : 'stable',
      currentMonthUsage: currentMonthStats.totalUsed,
      comparedMonthUsage: prevMonth.totalUsed,
      currentMonthStockIn: currentMonthStats.totalStockedIn,
      comparedMonthStockIn: prevMonth.totalStockedIn
    };
  });
  
  // Calculate summary using only months with actual data
  const allMonthsWithData = [currentMonthStats, ...previousMonths].filter(month => month.movementCount > 0);
  const totalMonthsWithData = allMonthsWithData.length;
  
  // Calculate days of data available
  let daysWithData = 0;
  let firstDataDate = null;
  
  if (allMovements.length > 0) {
    firstDataDate = allMovements.reduce((earliest, movement) => {
      const movementDate = new Date(movement.date);
      return movementDate < earliest ? movementDate : earliest;
    }, new Date(allMovements[0].date));
    
    const today = new Date();
    const timeDiff = today.getTime() - firstDataDate.getTime();
    daysWithData = Math.ceil(timeDiff / (1000 * 3600 * 24));
  }
  
  // Calculate stock turnover rate
  const averageMonthlyUsage = totalMonthsWithData > 0 
    ? allMonthsWithData.reduce((sum, month) => sum + month.totalUsed, 0) / totalMonthsWithData
    : 0;
  
  const stockTurnoverRate = averageMonthlyUsage > 0 && this.quantity > 0 
    ? (averageMonthlyUsage / this.quantity) * 100 
    : 0;
  
  return {
    currentMonth: currentMonthStats,
    previousMonths: previousMonths,
    comparisons: comparisons,
    latestMovements: allMovementsHistory.slice(0, 10),
    
    // Enhanced summary
    summary: {
      totalMonthsAnalyzed: totalMonthsWithData,
      averageMonthlyUsage,
      averageMonthlyStockIn: totalMonthsWithData > 0 
        ? allMonthsWithData.reduce((sum, month) => sum + month.totalStockedIn, 0) / totalMonthsWithData
        : 0,
      netMonthlyChange: totalMonthsWithData > 0 
        ? allMonthsWithData.reduce((sum, month) => sum + month.netChange, 0) / totalMonthsWithData
        : 0,
      highestUsage: totalMonthsWithData > 0 
        ? allMonthsWithData.reduce((max, month) => month.totalUsed > max.totalUsed ? month : max, allMonthsWithData[0])
        : { period: 'No data', totalUsed: 0 },
      lowestUsage: totalMonthsWithData > 0 
        ? allMonthsWithData.reduce((min, month) => month.totalUsed < min.totalUsed ? month : min, allMonthsWithData[0])
        : { period: 'No data', totalUsed: 0 },
      highestStockIn: totalMonthsWithData > 0 
        ? allMonthsWithData.reduce((max, month) => month.totalStockedIn > max.totalStockedIn ? month : max, allMonthsWithData[0])
        : { period: 'No data', totalStockedIn: 0 },
      overallTrend: comparisons.length > 0 ? comparisons[0].trend : 'insufficient_data',
      currentStock: this.quantity,
      stockTurnoverRate: Math.round(stockTurnoverRate * 100) / 100,
      estimatedMonthsRemaining: averageMonthlyUsage > 0 
        ? Math.floor(this.quantity / averageMonthlyUsage)
        : Infinity,
      totalMovements: allMovements.length,
      totalUsage: this.totalUsed,
      totalStockedIn: this.totalStockedIn
    },
    
    // Data availability info
    dataAvailability: {
      hasData: allMovements.length > 0,
      totalMovementRecords: allMovements.length,
      firstMovementDate: firstDataDate,
      daysWithData: daysWithData,
      isNewProduct: daysWithData < 30
    }
  };
};

// ============================================================================
// ENHANCED METHODS FOR STOCK-IN OPERATIONS
// ============================================================================

// Enhanced method to add stock-in with movement tracking
productSchema.methods.addStock = function(
  quantityAdded, 
  movementId, 
  supplier = '',
  cost = null,
  expirationDate = null,
  notes = '', 
  addedBy = 'System'
) {
  if (quantityAdded <= 0) {
    throw new Error('Quantity added must be greater than 0');
  }
  
  if (!movementId) {
    throw new Error('Movement ID is required');
  }
  
  // Create stock-in movement record
  const movementRecord = {
    date: new Date(),
    type: 'stock_in',
    quantity: quantityAdded,
    movementId,
    notes,
    performedBy: addedBy,
    supplier,
    cost,
    expirationDate
  };
  
  // Add to movement history
  this.movementHistory.push(movementRecord);
  
  // Update product quantities
  this.quantity += quantityAdded;
  this.totalStockedIn += quantityAdded;
  this.lastStockedIn = new Date();
  
  // Add a note to the product if provided
  if (notes) {
    this.description = this.description ? `${this.description}\nStock added: ${notes}` : `Stock added: ${notes}`;
  }
  
  return this.save();
};

// Enhanced method to add usage with movement tracking
productSchema.methods.addUsage = function(
  quantityUsed,
  movementId,
  departmentId,
  departmentName,
  notes = '',
  usedBy = 'System'
) {
  if (quantityUsed <= 0) {
    throw new Error('Quantity used must be greater than 0');
  }

  if (this.quantity < quantityUsed) {
    throw new Error(`Insufficient stock for ${this.name}. Available: ${this.quantity}, Requested: ${quantityUsed}`);
  }

  if (!movementId) {
    throw new Error('Movement ID is required');
  }

  if (!departmentName) {
    throw new Error('Department name is required');
  }

  // Create usage record (legacy)
  const usageRecord = {
    date: new Date(),
    quantityUsed,
    movementId,
    notes,
    usedBy,
    departmentId,
    departmentName
  };

  // Create movement record (enhanced)
  const movementRecord = {
    date: new Date(),
    type: 'usage',
    quantity: -Math.abs(quantityUsed), // Negative for usage
    movementId,
    notes,
    performedBy: usedBy,
    departmentId,
    departmentName
  };

  // Add to both histories for backward compatibility
  this.usageHistory.push(usageRecord);
  this.movementHistory.push(movementRecord);
  
  // Update product quantities
  this.totalUsed += quantityUsed;
  this.lastUsed = new Date();
  this.quantity = Math.max(0, this.quantity - quantityUsed);

  return this.save();
};

// Enhanced method to update stock with adjustment tracking
productSchema.methods.updateStock = function(newQuantity, movementId, notes = '', adjustedBy = 'System') {
  const quantityChange = newQuantity - this.quantity;
  
  // Create adjustment movement record
  const movementRecord = {
    date: new Date(),
    type: 'adjustment',
    quantity: quantityChange,
    movementId,
    notes: notes || 'Stock adjustment',
    performedBy: adjustedBy
  };
  
  this.movementHistory.push(movementRecord);
  
  // For backward compatibility, also create usage record if stock is reduced
  if (quantityChange < 0) {
    const usageRecord = {
      date: new Date(),
      quantityUsed: Math.abs(quantityChange),
      movementId,
      notes: notes || 'Stock adjustment',
      usedBy: adjustedBy,
      departmentName: 'System Adjustment'
    };
    
    this.usageHistory.push(usageRecord);
    this.totalUsed += Math.abs(quantityChange);
    this.lastUsed = new Date();
  } else if (quantityChange > 0) {
    // Stock is being increased
    this.totalStockedIn += quantityChange;
    this.lastStockedIn = new Date();
  }
  
  this.quantity = newQuantity;
  return this.save();
};

// Keep your existing virtuals and other methods...
productSchema.methods.getStockStatus = function() {
  if (this.quantity === 0) {
    return 'out_of_stock';
  } else if (this.quantity <= 10) {
    return 'low_stock';
  } else if (this.quantity <= 50) {
    return 'medium_stock';
  } else {
    return 'high_stock';
  }
};

productSchema.virtual('isLowStock').get(function() {
  return this.quantity <= 10;
});

productSchema.virtual('isOutOfStock').get(function() {
  return this.quantity === 0;
});

productSchema.virtual('stockStatus').get(function() {
  if (this.quantity === 0) return { status: 'Out of Stock', color: 'error' };
  if (this.quantity <= 10) return { status: 'Low Stock', color: 'warning' };
  if (this.quantity <= 50) return { status: 'Medium Stock', color: 'info' };
  return { status: 'High Stock', color: 'success' };
});

// Transform for JSON output
productSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Product', productSchema);