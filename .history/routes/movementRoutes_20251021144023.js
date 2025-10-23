// routes/movementRoutes.js
const express = require('express');
const router = express.Router();
const movementController = require('../controllers/movementController');

// @desc    Get all stock movements with filters
// @route   GET /api/movements
// @access  Public
router.get('/', movementController.getStockHistory);

// @desc    Get recent movements
// @route   GET /api/movements/recent
// @access  Public
router.get('/recent', movementController.getRecentMovements);

// @desc    Get movement by ID
// @route   GET /api/movements/:movementId
// @access  Public
router.get('/:movementId', movementController.getStockMovementById);

// @desc    Create new stock movement
// @route   POST /api/movements
// @access  Private
router.post('/', movementController.createStockMovement);

// @desc    Update stock movement
// @route   PUT /api/movements/:movementId
// @access  Private
router.put('/:movementId', movementController.updateStockMovement);

// @desc    Delete stock movement
// @route   DELETE /api/movements/:id
// @access  Private
router.delete('/:id', movementController.deleteMovementController);

// @desc    Get movements by department
// @route   GET /api/movements/department/:departmentId
// @access  Public
router.get('/department/:departmentId', movementController.getDepartmentStock);

// @desc    Get movements by product
// @route   GET /api/movements/product/:productId
// @access  Public
router.get('/product/:productId', movementController.getMovementsByProduct);

// @desc    Get movement statistics
// @route   GET /api/movements/stats/overview
// @access  Public
router.get('/stats/overview', movementController.getMovementStatistics);

// @desc    Check if movement can be deleted
// @route   GET /api/movements/:id/can-delete
// @access  Private
router.get('/:id/can-delete', movementController.canDeleteMovement);

module.exports = router;