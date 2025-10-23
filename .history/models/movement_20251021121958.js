// models/Movement.js
const mongoose = require('mongoose');

const productMovementSchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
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
  primaryCategory: String
});

const movementSchema = new mongoose.Schema({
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
movementSchema.index({ movementId: 1 });
movementSchema.index({ timestamp: -1 });
movementSchema.index({ type: 1 });

module.exports = mongoose.model('Movement', movementSchema);