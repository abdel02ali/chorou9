const express = require('express');
const router = express.Router();
const movementController = require('../controllers/movementController');

// @desc    Get all stock movements with filters
// @route   GET /api/movements
// @access  Public
router.get('/', movementController.getStockHistory);

// @desc    Get movements by department
// @route   GET /api/movements/department/:departmentId
// @access  Public
router.get('/department/:departmentId', movementController.getDepartmentStock);

// @desc    Get movement statistics
// @route   GET /api/movements/stats/overview
// @access  Public
router.get('/stats/overview', movementController.getMovementStatistics);

// @desc    Get movement by ID
// @route   GET /api/movements/:movementId
// @access  Public
router.get('/:movementId', movementController.getStockMovementById);

// @desc    Create new stock movement
// @route   POST /api/movements
// @access  Private
router.post('/', movementController.createStockMovement);

// @desc    Delete stock movement
// @route   DELETE /api/movements/:id
// @access  Private
router.delete('/:id', movementController.deleteMovementController);

// @desc    Check if movement can be deleted
// @route   GET /api/movements/:id/can-delete
// @access  Private
router.get('/:id/can-delete', movementController.canDeleteMovement);

module.exports = router;