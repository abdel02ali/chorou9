// models/Movement.js
const mongoose = require('mongoose');

const productMovementSchema = new mongoose.Schema({
  productId: {
    type: String,
    required: true
  },
  productName: {
    type: String,
    required: true
  },
  quantity: {
    type: Number,
    required: true
  },
  unit: {
    type: String,
    required: true
  },
  unitPrice: {
    type: Number,
    required: true
  },
  total: {
    type: Number,
    required: true
  },
  previousStock: {
    type: Number,
    required: true
  },
  newStock: {
    type: Number,
    required: true
  },
  categories: [String],
  primaryCategory: String,
  departmentId: String
});

const movementSchema = new mongoose.Schema({
  // Custom ID field (movementId as primary ID)
  id: {
    type: String,
    required: true,
    unique: true
  },
  movementId: {
    type: String,
    required: true,
    unique: true
  },
  type: {
    type: String,
    enum: ['stock_in', 'stock_out', 'transfer', 'adjustment'],
    required: true
  },
  products: [productMovementSchema],
  stockManager: {
    type: String,
    required: true
  },
  departmentId: {
    type: String,
    required: true
  },
  supplier: String,
  notes: String,
  totalItems: {
    type: Number,
    required: true
  },
  totalValue: {
    type: Number,
    required: true
  },
  date: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

movementSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Index for better query performance
movementSchema.index({ id: 1 });
movementSchema.index({ movementId: 1 });
movementSchema.index({ timestamp: -1 });
movementSchema.index({ type: 1 });
movementSchema.index({ departmentId: 1 });

// Don't transform _id since we're using custom id
movementSchema.set('toJSON', {
  transform: function(doc, ret) {
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Movement', movementSchema);