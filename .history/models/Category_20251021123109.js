// models/Category.js
const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  // Custom ID field
  id: {
    type: String,
    required: true,
    unique: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['custom', 'system', 'default'],
    default: 'custom'
  },
  description: {
    type: String,
    default: ""
  },
  color: {
    type: String,
    default: "#6b7280"
  },
  icon: {
    type: String,
    default: "📦"
  },
  isActive: {
    type: Boolean,
    default: true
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

// Update the updatedAt field before saving
categorySchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Indexes for better query performance
categorySchema.index({ id: 1 });
categorySchema.index({ name: 1 });
categorySchema.index({ type: 1 });
categorySchema.index({ isActive: 1 });
categorySchema.index({ createdAt: -1 });

// Static method to find active categories
categorySchema.statics.findActive = function() {
  return this.find({ isActive: true }).sort({ name: 1 });
};

// Static method to find categories by type
categorySchema.statics.findByType = function(type) {
  return this.find({ type, isActive: true }).sort({ name: 1 });
};

// Don't transform _id since we're using custom id
categorySchema.set('toJSON', {
  transform: function(doc, ret) {
    delete ret._id;
    delete ret.__v;
    return ret;
  }
});

module.exports = mongoose.model('Category', categorySchema);