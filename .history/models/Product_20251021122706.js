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
    required: true
  },
  movementId: {
    type: String,
    required: true
  },
  notes: String,
  usedBy: String,
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department'
  }
});

const productSchema = new mongoose.Schema({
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
  
  // Category information (updated to use Category model references)
  categories: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category'
  }],
  primaryCategory: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true
  },
  
  // Department information
  department: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Department',
    required: true
  },
  
  // Usage tracking
  totalUsed: {
    type: Number,
    default: 0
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
  next();
});

// Indexes for better query performance
productSchema.index({ name: 1 });
productSchema.index({ primaryCategory: 1 });
productSchema.index({ categories: 1 });
productSchema.index({ department: 1 });
productSchema.index({ lastUsed: -1 });
productSchema.index({ createdAt: -1 });

// Static method to find products by category
productSchema.statics.findByCategory = function(categoryId) {
  return this.find({
    $or: [
      { primaryCategory: categoryId },
      { categories: categoryId }
    ]
  }).populate('department').populate('primaryCategory').populate('categories');
};

// Static method to find products by department
productSchema.statics.findByDepartment = function(departmentId) {
  return this.find({ department: departmentId })
    .populate('department')
    .populate('primaryCategory')
    .populate('categories');
};

// Static method to find low stock products
productSchema.statics.findLowStock = function(threshold = 10) {
  return this.find({ quantity: { $lte: threshold } })
    .populate('department')
    .populate('primaryCategory')
    .populate('categories');
};

// Instance method to add usage history with department
productSchema.methods.addUsage = function(quantityUsed, movementId, departmentId, notes = '', usedBy = 'System') {
  const usageRecord = {
    date: new Date(),
    quantityUsed,
    movementId,
    notes,
    usedBy,
    department: departmentId
  };
  
  this.usageHistory.push(usageRecord);
  this.totalUsed += quantityUsed;
  this.lastUsed = new Date();
  this.quantity = Math.max(0, this.quantity - quantityUsed);
  
  return this.save();
};

// Instance method to update stock
productSchema.methods.updateStock = function(newQuantity, movementId, notes = '') {
  const quantityChange = newQuantity - this.quantity;
  
  if (quantityChange < 0) {
    // Stock is being used/removed
    const usageRecord = {
      date: new Date(),
      quantityUsed: Math.abs(quantityChange),
      movementId,
      notes: notes || 'Stock adjustment',
      usedBy: 'System',
      department: this.department
    };
    
    this.usageHistory.push(usageRecord);
    this.totalUsed += Math.abs(quantityChange);
    this.lastUsed = new Date();
  }
  
  this.quantity = newQuantity;
  return this.save();
};

// Virtual for low stock status
productSchema.virtual('isLowStock').get(function() {
  return this.quantity <= 10;
});

// Transform to JSON to include virtuals and populate references
productSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Product', productSchema);