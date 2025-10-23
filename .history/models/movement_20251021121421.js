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
  }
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

module.exports = mongoose.model('Movement', movementSchema);