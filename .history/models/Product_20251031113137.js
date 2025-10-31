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
  // ... (keep all your existing schema fields exactly as they are)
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
// NEW: SEPARATED USAGE FUNCTIONS
// ============================================================================

// 1. Simple function - just returns total usage for current month (number only)
productSchema.methods.getCurrentMonthUsage = function() {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  
  // Calculate first and last day of the month
  const firstDay = new Date(currentYear, currentMonth - 1, 1);
  const lastDay = new Date(currentYear, currentMonth, 0);
  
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
  
  // Calculate first and last day of the month
  const firstDay = new Date(targetYear, targetMonth - 1, 1);
  const lastDay = new Date(targetYear, targetMonth, 0);
  
  // Filter usage history for the specified month
  const monthlyUsageRaw = this.usageHistory.filter(usage => {
    const usageDate = new Date(usage.date);
    return usageDate >= firstDay && usageDate <= lastDay;
  });
  
  // ✅ Clean up output — prioritize departmentName, fallback to departmentId
  const monthlyUsage = monthlyUsageRaw.map(usage => ({
    date: usage.date,
    quantityUsed: usage.quantityUsed,
    movementId: usage.movementId,
    notes: usage.notes,
    usedBy: usage.usedBy,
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
    monthlyUsage // ✅ Now properly includes departmentName with fallback
  };
};
// 3. Comprehensive function for usage history screen with comparisons
// 3. Comprehensive function for usage history screen with comparisons
// 3. Comprehensive function for usage history screen with comparisons
// 3. Comprehensive function for usage history screen with comparisons
const moment = require('moment');

// 2. Get detailed usage stats for a specific month (using moment.js)
productSchema.methods.getUsageStats = function(month = null, year = null) {
  const now = moment();
  const targetMonth = month !== null ? month : now.month() + 1;
  const targetYear = year !== null ? year : now.year();
  
  // ✅ Using moment.js for precise date ranges
  const firstDay = moment([targetYear, targetMonth - 1, 1]).startOf('month');
  const lastDay = moment([targetYear, targetMonth - 1, 1]).endOf('month');
  
  console.log(`Date range for ${targetMonth}/${targetYear}:`, {
    firstDay: firstDay.toISOString(),
    lastDay: lastDay.toISOString()
  });
  
  // Filter usage history for the specified month
  const monthlyUsageRaw = this.usageHistory.filter(usage => {
    const usageDate = moment(usage.date);
    return usageDate.isBetween(firstDay, lastDay, null, '[]'); // Inclusive
  });
  
  console.log(`Found ${monthlyUsageRaw.length} records in this month`);
  
  // ... rest of the function remains the same
  const monthlyUsage = monthlyUsageRaw.map(usage => {
    let finalDepartmentName = 'Unknown Department';
    
    if (usage.departmentName && !usage.departmentName.startsWith('Department DEPT')) {
      finalDepartmentName = usage.departmentName;
    } else if (usage.departmentId) {
      finalDepartmentName = `Department ${usage.departmentId}`;
    }
    
    return {
      date: usage.date,
      quantityUsed: usage.quantityUsed,
      movementId: usage.movementId,
      notes: usage.notes,
      usedBy: usage.usedBy,
      departmentName: finalDepartmentName
    };
  });
  
  const totalUsed = monthlyUsageRaw.reduce((sum, usage) => sum + usage.quantityUsed, 0);
  const daysInMonth = lastDay.daysInMonth();
  const averageDailyUsage = totalUsed / daysInMonth;
  
  return {
    period: `${firstDay.format('MMMM')} ${targetYear}`,
    month: targetMonth,
    year: targetYear,
    firstDay: firstDay.toDate(),
    lastDay: lastDay.toDate(),
    daysInMonth,
    totalUsed,
    averageDailyUsage,
    usageCount: monthlyUsage.length,
    estimatedDaysRemaining: averageDailyUsage > 0 ? Math.floor(this.quantity / averageDailyUsage) : Infinity,
    monthlyUsage
  };
};
// ============================================================================
// KEEP ALL YOUR EXISTING METHODS (unchanged)
// ============================================================================

// Instance method to add usage history (FOR DISTRIBUTION)
// Instance method to add usage history (FOR DISTRIBUTION)
// In your Product model - update addUsage method
productSchema.methods.addUsage = function(
  quantityUsed,
  movementId,
  departmentId,
  departmentName, // Make sure this is passed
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

  if (!departmentId) {
    throw new Error('Department ID is required');
  }

  // If departmentName is not provided, try to fetch it
  if (!departmentName) {
    // You might want to fetch it from Department model here
    // For now, we'll use a fallback
    departmentName = `Department ${departmentId}`;
  }

  const usageRecord = {
    date: new Date(),
    quantityUsed,
    movementId,
    notes,
    usedBy,
    departmentId,
    departmentName // Store the actual name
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