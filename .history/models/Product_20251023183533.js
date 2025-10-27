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

// Instance method to add usage history (FOR DISTRIBUTION)
productSchema.methods.addUsage = function(quantityUsed, movementId, departmentId, notes = '', usedBy = 'System') {
  // Validate inputs
  if (quantityUsed <= 0) {
    throw new Error('Quantity used must be greater than 0');
  }
  
  if (this.quantity < quantityUsed) {
    throw new Error(`Insufficient stock for ${this.name}. Available: ${this.quantity}, Requested: ${quantityUsed}`);
  }
  
  if (!movementId) {
    throw new Error('Movement ID is required');
  }
  
  const usageRecord = {
    date: new Date(),
    quantityUsed,
    movementId,
    notes,
    usedBy,
    departmentId: departmentId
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
      usedBy: adjustedBy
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

// Instance method to get usage statistics
productSchema.methods.getUsageStats = function(months = 1) {
  const now = new Date();
  const results = [];
  
  for (let i = 0; i < months; i++) {
    // Calculate month and year for each iteration (0 = current, 1 = previous, etc.)
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const month = date.getMonth() + 1;
    const year = date.getFullYear();
    
    // Calculate first and last day of the month
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    
    // Filter usage history for this specific month
    const monthlyUsage = this.usageHistory.filter(usage => {
      const usageDate = new Date(usage.date);
      return usageDate >= firstDay && usageDate <= lastDay;
    });
    
    // Calculate statistics for this month
    const totalUsed = monthlyUsage.reduce((sum, usage) => sum + usage.quantityUsed, 0);
    const daysInMonth = lastDay.getDate();
    const averageDailyUsage = totalUsed / daysInMonth;
    
    results.push({
      period: `${firstDay.toLocaleString('default', { month: 'long' })} ${year}`,
      month,
      year,
      totalUsed,
      averageDailyUsage,
      usageCount: monthlyUsage.length,
      daysInMonth,
      isCurrentMonth: i === 0
    });
  }
  
  // If we have multiple months, add comparison data
  if (results.length > 1) {
    const currentMonth = results[0];
    const previousMonth = results[1];
    
    const usageChange = previousMonth.totalUsed > 0 
      ? ((currentMonth.totalUsed - previousMonth.totalUsed) / previousMonth.totalUsed) * 100 
      : currentMonth.totalUsed > 0 ? 100 : 0;
    
    const dailyUsageChange = previousMonth.averageDailyUsage > 0 
      ? ((currentMonth.averageDailyUsage - previousMonth.averageDailyUsage) / previousMonth.averageDailyUsage) * 100 
      : currentMonth.averageDailyUsage > 0 ? 100 : 0;
    
    return {
      months: results,
      comparison: {
        usageChange: Math.round(usageChange * 10) / 10,
        dailyUsageChange: Math.round(dailyUsageChange * 10) / 10,
        trend: usageChange > 0 ? 'increasing' : usageChange < 0 ? 'decreasing' : 'stable',
        currentStock: this.quantity,
        estimatedDaysRemaining: currentMonth.averageDailyUsage > 0 ? Math.floor(this.quantity / currentMonth.averageDailyUsage) : Infinity
      }
    };
  }
  
  // If only one month, return it with estimated days
  return {
    ...results[0],
    estimatedDaysRemaining: results[0].averageDailyUsage > 0 ? Math.floor(this.quantity / results[0].averageDailyUsage) : Infinity
  };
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