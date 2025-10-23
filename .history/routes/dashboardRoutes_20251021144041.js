// routes/dashboardRoutes.js
const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');

// @desc    Get dashboard statistics
// @route   GET /api/dashboard/stats
// @access  Private
router.get('/stats', dashboardController.getDashboardStats);

// @desc    Get recent movements
// @route   GET /api/dashboard/recent-movements
// @access  Private
router.get('/recent-movements', dashboardController.getRecentMovements);

// @desc    Get out of stock products
// @route   GET /api/dashboard/out-of-stock
// @access  Private
router.get('/out-of-stock', dashboardController.getOutOfStockProducts);

// @desc    Get low stock products
// @route   GET /api/dashboard/low-stock
// @access  Private
router.get('/low-stock', dashboardController.getLowStockProducts);

module.exports = router;