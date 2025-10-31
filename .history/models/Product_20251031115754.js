// models/Product.js
const mongoose = require('mongoose');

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
  lastUsed: {
    type: Date,
    default: null
  },
  usageHistory: [usageHistorySchema],
  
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
  
  next();
});

// Indexes
productSchema.index({ name: 1 });
productSchema.index({ primaryCategory: 1 });
productSchema.index({ categories: 1 });
productSchema.index({ lastUsed: -1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ quantity: 1 }); // Added for low stock queries

// Static method to find products by category
productSchema.statics.findByCategory = function(categoryId) {
  return this.find({
    $or: [
      { primaryCategory: categoryId },
      { categories: categoryId }
    ]
  });
};

// Static method to find low stock products
productSchema.statics.findLowStock = function(threshold = 10) {
  return this.find({ quantity: { $lte: threshold } });
};

// Static method to find products by multiple criteria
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
// USAGE FUNCTIONS
// ============================================================================

// 1. Simple function - just returns total usage for current month (number only)
productSchema.methods.getCurrentMonthUsage = function() {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  
  // Calculate first and last day of the month (including the last day)
  const firstDay = new Date(currentYear, currentMonth - 1, 1);
  const lastDay = new Date(currentYear, currentMonth, 0, 23, 59, 59, 999);
  
  // Filter usage history for current month
  const monthlyUsage = this.usageHistory.filter(usage => {
    const usageDate = new Date(usage.date);
    return usageDate >= firstDay && usageDate <= lastDay;
  });
  
  const totalUsed = monthlyUsage.reduce((sum, usage) => sum + usage.quantityUsed, 0);
  
  return totalUsed;
};

// 2. Get detailed usage stats for a specific month
// 2. Get detailed usage stats for a specific month
productSchema.methods.getUsageStats = function(month = null, year = null) {
  // Use current month/year if not specified
  const now = new Date();
  const targetMonth = month !== null ? month : now.getMonth() + 1;
  const targetYear = year !== null ? year : now.getFullYear();
  
  // Calculate first and last day of the month (including the last day)
  const firstDay = new Date(targetYear, targetMonth - 1, 1);
  const lastDay = new Date(targetYear, targetMonth, 0, 23, 59, 59, 999);
  
  // Filter usage history for the specified month
  const monthlyUsageRaw = this.usageHistory.filter(usage => {
    const usageDate = new Date(usage.date);
    return usageDate >= firstDay && usageDate <= lastDay;
  });
  
  // ✅ Return both departmentId and departmentName for consistent controller population
  const monthlyUsage = monthlyUsageRaw.map(usage => ({
    date: usage.date,
    quantityUsed: usage.quantityUsed,
    movementId: usage.movementId,
    notes: usage.notes,
    usedBy: usage.usedBy,
    departmentId: usage.departmentId, // Include departmentId for controller population
    departmentName: usage.departmentName || 
                   (usage.departmentId ? `Department ${usage.departmentId}` : 'Unknown Department')
  }));
  
  // Calculate statistics
  const totalUsed = monthlyUsageRaw.reduce((sum, usage) => sum + usage.quantityUsed, 0);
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
    averageDailyUsage,
    usageCount: monthlyUsage.length,
    estimatedDaysRemaining: averageDailyUsage > 0 ? Math.floor(this.quantity / averageDailyUsage) : Infinity,
    monthlyUsage
  };
};

// 3. Comprehensive function for usage history screen with comparisons
productSchema.methods.getUsageHistoryAnalytics = function(previousMonthsCount = 3) {
  const now = new Date();
  
  // Find the first usage date to handle new products
  let firstUsageDate = null;
  if (this.usageHistory.length > 0) {
    firstUsageDate = this.usageHistory.reduce((earliest, usage) => {
      const usageDate = new Date(usage.date);
      return usageDate < earliest ? usageDate : earliest;
    }, new Date(this.usageHistory[0].date));
  }
  
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  
  // Get current month detailed stats
  const currentMonthStats = this.getUsageStats(currentMonth, currentYear);
  
  // Get previous months detailed stats - only from first usage month onwards
  const previousMonths = [];
  
  if (firstUsageDate) {
    const firstUsageMonth = firstUsageDate.getMonth() + 1;
    const firstUsageYear = firstUsageDate.getFullYear();
    
    for (let i = 1; i <= previousMonthsCount; i++) {
      const prevDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const prevMonth = prevDate.getMonth() + 1;
      const prevYear = prevDate.getFullYear();
      
      // Stop if we go before the first usage month
      if (prevYear < firstUsageYear || (prevYear === firstUsageYear && prevMonth < firstUsageMonth)) {
        break;
      }
      
      const prevMonthStats = this.getUsageStats(prevMonth, prevYear);
      
      // Only include months that have usage data
      if (prevMonthStats.totalUsed > 0) {
        previousMonths.push(prevMonthStats);
      }
    }
  }
  
  // Get latest usage records across all time (for the latest movements section)
  const allUsageHistory = [...this.usageHistory]
    .sort((a, b) => new Date(b.date) - new Date(a.date)) // Sort by date descending (newest first)
    .slice(0, 50) // Limit to 50 most recent records
    .map(usage => ({
      date: usage.date,
      quantityUsed: usage.quantityUsed,
      movementId: usage.movementId,
      notes: usage.notes,
      usedBy: usage.usedBy,
      departmentId: usage.departmentId,
      departmentName: usage.departmentName || `Department ${usage.departmentId}` // Fallback
    }));
  
  // Calculate comparison metrics - only compare with months that have data
  const comparisons = previousMonths.map(prevMonth => {
    const usageChange = prevMonth.totalUsed > 0 
      ? ((currentMonthStats.totalUsed - prevMonth.totalUsed) / prevMonth.totalUsed) * 100 
      : currentMonthStats.totalUsed > 0 ? 100 : 0;
    
    return {
      comparedTo: prevMonth.period,
      usageChange: Math.round(usageChange * 10) / 10,
      trend: usageChange > 10 ? 'significant_increase' : 
             usageChange > 0 ? 'increase' :
             usageChange < -10 ? 'significant_decrease' :
             usageChange < 0 ? 'decrease' : 'stable',
      currentMonthTotal: currentMonthStats.totalUsed,
      comparedMonthTotal: prevMonth.totalUsed,
      absoluteChange: currentMonthStats.totalUsed - prevMonth.totalUsed
    };
  });
  
  // Calculate summary using only months with actual data
  const allMonthsWithData = [currentMonthStats, ...previousMonths].filter(month => month.totalUsed > 0);
  const totalMonthsWithData = allMonthsWithData.length;
  
  // Calculate days of data available for new products
  let daysWithData = 0;
  let firstDataDate = null;
  
  if (this.usageHistory.length > 0) {
    firstDataDate = this.usageHistory.reduce((earliest, usage) => {
      const usageDate = new Date(usage.date);
      return usageDate < earliest ? usageDate : earliest;
    }, new Date(this.usageHistory[0].date));
    
    const today = new Date();
    const timeDiff = today.getTime() - firstDataDate.getTime();
    daysWithData = Math.ceil(timeDiff / (1000 * 3600 * 24));
  }
  
  return {
    currentMonth: currentMonthStats,
    previousMonths: previousMonths,
    comparisons: comparisons,
    latestUsage: allUsageHistory.slice(0, 10), // Top 10 latest records
    
    // Summary for quick overview
    summary: {
      totalMonthsAnalyzed: totalMonthsWithData,
      averageMonthlyUsage: totalMonthsWithData > 0 
        ? allMonthsWithData.reduce((sum, month) => sum + month.totalUsed, 0) / totalMonthsWithData
        : 0,
      highestUsage: totalMonthsWithData > 0 
        ? allMonthsWithData.reduce((max, month) => month.totalUsed > max.totalUsed ? month : max, allMonthsWithData[0])
        : { period: 'No data', totalUsed: 0 },
      lowestUsage: totalMonthsWithData > 0 
        ? allMonthsWithData.reduce((min, month) => month.totalUsed < min.totalUsed ? month : min, allMonthsWithData[0])
        : { period: 'No data', totalUsed: 0 },
      overallTrend: comparisons.length > 0 ? comparisons[0].trend : 'insufficient_data',
      currentStock: this.quantity,
      estimatedMonthsRemaining: totalMonthsWithData > 0 
        ? (allMonthsWithData.reduce((sum, month) => sum + month.totalUsed, 0) / totalMonthsWithData) > 0 
          ? Math.floor(this.quantity / (allMonthsWithData.reduce((sum, month) => sum + month.totalUsed, 0) / totalMonthsWithData))
          : Infinity
        : Infinity,
      // Additional info for new products
      dataAvailability: {
        hasData: this.usageHistory.length > 0,
        totalUsageRecords: this.usageHistory.length,
        firstUsageDate: firstDataDate,
        daysWithData: daysWithData,
        isNewProduct: daysWithData < 30 // Considered new if less than 30 days of data
      }
    }
  };
};

// ============================================================================
// EXISTING METHODS
// ============================================================================

// Instance method to add usage history (FOR DISTRIBUTION)
productSchema.methods.addUsage = function(
  quantityUsed,
  movementId,
  departmentId,
  departmentName, // Make this required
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

  const usageRecord = {
    date: new Date(),
    quantityUsed,
    movementId,
    notes,
    usedBy,
    departmentId,
    departmentName // Ensure this is stored
  };

  this.usageHistory.push(usageRecord);
  this.totalUsed += quantityUsed;
  this.lastUsed = new Date();
  this.quantity = Math.max(0, this.quantity - quantityUsed);

  return this.save();
};

// Instance method to add stock (FOR STOCK-IN)
productSchema.methods.addStock = function(quantityAdded, movementId, notes = '', addedBy = 'System') {
  // Validate inputs
  if (quantityAdded <= 0) {
    throw new Error('Quantity added must be greater than 0');
  }
  
  if (!movementId) {
    throw new Error('Movement ID is required');
  }
  
  // For stock-in, we just update the quantity
  this.quantity += quantityAdded;
  
  // Add a note to the product if provided
  if (notes) {
    this.description = this.description ? `${this.description}\nStock added: ${notes}` : `Stock added: ${notes}`;
  }
  
  return this.save();
};

// Instance method to update stock with adjustment tracking
productSchema.methods.updateStock = function(newQuantity, movementId, notes = '', adjustedBy = 'System') {
  const quantityChange = newQuantity - this.quantity;
  
  if (quantityChange < 0) {
    // Stock is being reduced (usage/adjustment)
    const usageRecord = {
      date: new Date(),
      quantityUsed: Math.abs(quantityChange),
      movementId,
      notes: notes || 'Stock adjustment',
      usedBy: adjustedBy,
      departmentName: 'System Adjustment' // Add department name for adjustments
    };
    
    this.usageHistory.push(usageRecord);
    this.totalUsed += Math.abs(quantityChange);
    this.lastUsed = new Date();
  } else if (quantityChange > 0) {
    // Stock is being increased
    if (notes) {
      this.description = this.description ? `${this.description}\nStock adjustment: ${notes}` : `Stock adjustment: ${notes}`;
    }
  }
  
  this.quantity = newQuantity;
  return this.save();
};

// Instance method to get current stock status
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

// Virtual for low stock status
productSchema.virtual('isLowStock').get(function() {
  return this.quantity <= 10;
});

// Virtual for out of stock status
productSchema.virtual('isOutOfStock').get(function() {
  return this.quantity === 0;
});

// Virtual for stock status with color coding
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