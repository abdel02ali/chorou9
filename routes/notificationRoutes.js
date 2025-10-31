// routes/notifications.js
const express = require('express');
const router = express.Router();
const Notification = require('../models/notification');
const crypto = require('crypto');
const { Expo } = require('expo-server-sdk');

const expo = new Expo();

// Store device tokens in your database (consider moving to a proper database)
const deviceTokens = new Set();

// Use crypto instead of uuid
function uuidv4() {
  return crypto.randomUUID();
}

// Helper function to send push notifications to all devices
const sendPushToAllDevices = async (notificationData) => {
  try {
    const messages = [];
    
    // Create messages for all registered devices
    for (const token of deviceTokens) {
      if (!Expo.isExpoPushToken(token)) {
        console.error(`Invalid token: ${token}`);
        continue;
      }

      messages.push({
        to: token,
        sound: 'default',
        title: notificationData.title,
        body: notificationData.body,
        data: notificationData.data || {},
        channelId: 'default', // For Android
        priority: 'high',
      });
    }

    if (messages.length === 0) {
      console.log('📱 No devices registered for push notifications');
      return;
    }

    // Send notifications in chunks (Expo limit is 100 per request)
    const chunks = expo.chunkPushNotifications(messages);
    const tickets = [];

    for (const chunk of chunks) {
      try {
        const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
        tickets.push(...ticketChunk);
        console.log(`✅ Sent ${chunk.length} push notifications`);
      } catch (error) {
        console.error('Error sending push notification chunk:', error);
      }
    }

    // Check receipt later for errors
    await checkPushReceipts(tickets);
    
  } catch (error) {
    console.error('Error in sendPushToAllDevices:', error);
  }
};

// Check push notification receipts
const checkPushReceipts = async (tickets) => {
  try {
    const receiptIds = tickets
      .filter(ticket => ticket.id)
      .map(ticket => ticket.id);

    if (receiptIds.length === 0) return;

    const receiptIdChunks = expo.chunkPushNotificationReceiptIds(receiptIds);
    
    for (const chunk of receiptIdChunks) {
      try {
        const receipts = await expo.getPushNotificationReceiptsAsync(chunk);
        
        for (const receiptId in receipts) {
          const receipt = receipts[receiptId];
          if (receipt.status === 'error') {
            console.error(`Push notification error:`, receipt);
            
            // Remove invalid tokens
            if (receipt.details && receipt.details.error === 'DeviceNotRegistered') {
              deviceTokens.delete(receipt.details.expoPushToken);
              console.log('Removed invalid device token');
            }
          }
        }
      } catch (error) {
        console.error('Error checking receipts:', error);
      }
    }
  } catch (error) {
    console.error('Error in checkPushReceipts:', error);
  }
};

// 1. Create a new notification AND send push to all devices
router.post('/', async (req, res) => {
  try {
    console.log('📨 Creating notification:', req.body);
    
    const notificationData = {
      id: uuidv4(), // Using crypto instead of uuid
      type: req.body.type,
      title: req.body.title,
      body: req.body.body,
      data: req.body.data || {},
      read: false,
      userId: req.body.userId || 'system',
      deviceId: req.body.deviceId,
      createdAt: new Date()
    };

    const notification = new Notification(notificationData);
    await notification.save();

    console.log('✅ Notification created:', notification.id);
    
    // Send push notification to all devices
    await sendPushToAllDevices({
      title: notificationData.title,
      body: notificationData.body,
      data: notificationData.data
    });

    res.status(201).json({
      success: true,
      data: notification,
      message: 'Notification created and sent to all devices'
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

// 6. Register device for push notifications
router.post('/register-device', async (req, res) => {
  try {
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({ 
        success: false, 
        error: 'Token is required' 
      });
    }

    if (!Expo.isExpoPushToken(token)) {
      return res.status(400).json({ 
        success: false, 
        error: 'Invalid Expo push token' 
      });
    }

    // Store token in database (currently using Set, consider moving to DB)
    deviceTokens.add(token);
    
    console.log(`📱 Device registered for push notifications: ${token.substring(0, 20)}...`);
    
    res.json({ 
      success: true, 
      message: 'Device registered for push notifications',
      deviceCount: deviceTokens.size
    });
  } catch (error) {
    console.error('❌ Error registering device:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to register device',
      error: error.message
    });
  }
});

// 7. Get registered devices count (for debugging)
router.get('/devices', async (req, res) => {
  res.json({
    success: true,
    data: {
      deviceCount: deviceTokens.size,
      devices: Array.from(deviceTokens).map(token => token.substring(0, 20) + '...')
    }
  });
});

// 8. Send test push notification
router.post('/test-push', async (req, res) => {
  try {
    const { title, body } = req.body;
    
    await sendPushToAllDevices({
      title: title || 'Test Notification',
      body: body || 'This is a test push notification!',
      data: { type: 'test', timestamp: new Date().toISOString() }
    });

    res.json({
      success: true,
      message: `Test push sent to ${deviceTokens.size} devices`
    });
  } catch (error) {
    console.error('❌ Error sending test push:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send test push',
      error: error.message
    });
  }
});

module.exports = router;