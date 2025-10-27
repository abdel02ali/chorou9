// routes/notifications.js (create this file)
const express = require('express');
const router = express.Router();
const Notification = require('../models/notification');
const { v4: uuidv4 } = require('uuid');
const { Expo } = require('expo-server-sdk');

const expo = new Expo();

// Store device tokens in your database
const deviceTokens = new Set();
// 1. Create a new notification
router.post('/', async (req, res) => {
  try {
    console.log('📨 Creating notification:', req.body);
    
    const notificationData = {
      id: uuidv4(),
      type: req.body.type,
      title: req.body.title,
      body: req.body.body,
      data: req.body.data || {},
      read: false,
      userId: req.body.userId || 'system',
      deviceId: req.body.deviceId
    };

    const notification = new Notification(notificationData);
    await notification.save();

    console.log('✅ Notification created:', notification.id);
    
    res.status(201).json({
      success: true,
      data: notification,
      message: 'Notification created successfully'
    });
  } catch (error) {
    console.error('❌ Error creating notification:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create notification',
      error: error.message
    });
  }
});

// 2. Get all notifications (with pagination)
router.get('/', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip = (page - 1) * limit;

    const notifications = await Notification.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean();

    const total = await Notification.countDocuments();

    console.log(`📂 Fetched ${notifications.length} notifications`);

    res.json({
      success: true,
      data: notifications,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('❌ Error fetching notifications:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch notifications',
      error: error.message
    });
  }
});

// 3. Get unread notifications count
router.get('/unread-count', async (req, res) => {
  try {
    const count = await Notification.countDocuments({ read: false });
    
    res.json({
      success: true,
      data: { count }
    });
  } catch (error) {
    console.error('❌ Error fetching unread count:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch unread count',
      error: error.message
    });
  }
});

// 4. Mark notification as read
router.patch('/:id/read', async (req, res) => {
  try {
    const notification = await Notification.findOne({ id: req.params.id });
    
    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }

    notification.read = true;
    notification.readAt = new Date();
    await notification.save();

    console.log('✅ Notification marked as read:', req.params.id);

    res.json({
      success: true,
      data: notification,
      message: 'Notification marked as read'
    });
  } catch (error) {
    console.error('❌ Error marking notification as read:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark notification as read',
      error: error.message
    });
  }
});

// 5. Mark all notifications as read
router.patch('/mark-all-read', async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { read: false },
      { 
        $set: { 
          read: true, 
          readAt: new Date() 
        } 
      }
    );

    console.log(`✅ Marked ${result.modifiedCount} notifications as read`);

    res.json({
      success: true,
      data: { modifiedCount: result.modifiedCount },
      message: `Marked ${result.modifiedCount} notifications as read`
    });
  } catch (error) {
    console.error('❌ Error marking all notifications as read:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark all notifications as read',
      error: error.message
    });
  }
});
app.post('/api/register-device', async (req, res) => {
  const { token } = req.body;
  
  if (!Expo.isExpoPushToken(token)) {
    return res.status(400).json({ 
      success: false, 
      error: 'Invalid Expo push token' 
    });
  }

  // Store token in database
  deviceTokens.add(token);
  
  res.json({ success: true, message: 'Device registered' });
});


module.exports = router;