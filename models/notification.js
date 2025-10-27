// models/Notification.js (create this file)
const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    unique: true
  },
  type: {
    type: String,
    required: true,
    enum: ['movement', 'low_stock', 'out_of_stock', 'usage_spike', 'daily_summary', 'weekly_report', 'system']
  },
  title: {
    type: String,
    required: true
  },
  body: {
    type: String,
    required: true
  },
  data: {
    type: Object,
    default: {}
  },
  read: {
    type: Boolean,
    default: false
  },
  readAt: {
    type: Date
  },
  userId: {
    type: String,
    default: 'system' // If you have user auth, change this
  },
  deviceId: {
    type: String
  }
}, {
  timestamps: true
});

// Create index for better performance
notificationSchema.index({ createdAt: -1 });
notificationSchema.index({ read: 1 });

module.exports = mongoose.model('Notification', notificationSchema);