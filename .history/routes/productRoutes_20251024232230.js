// routes/productRoutes.js
const express = require('express');
const router = express.Router();
const productController = require('../controllers/ProductController');

// @desc    Get all products
// @route   GET /api/products
// @access  Public
router.get('/', productController.getProducts);

// @desc    Get product by ID
// @route   GET /api/products/:id
// @access  Public
router.get('/:id', productController.getProduct);

// @desc    Create new product
// @route   POST /api/products
// @access  Private
router.post('/', productController.createProduct);

// @desc    Update product
// @route   PUT /api/products/:id
// @access  Private
router.put('/:id', productController.updateProduct);

// @desc    Delete product
// @route   DELETE /api/products/:id
// @access  Private
router.delete('/:id', productController.deleteProduct);

// @desc    Add quantities to products
// @route   POST /api/products/add-quantities
// @access  Private
router.post('/add-quantities', productController.addProductQuantities);

// @desc    Remove quantities from products
// @route   POST /api/products/remove-quantities
// @access  Private
router.post('/remove-quantities', productController.removeProductQuantities);


router.get('/:id/current-month-usage', productController.getCurrentMonthUsage);

// GET /api/products/:id/usage-stats
router.get('/:id/usage-stats', productController.getUsageStats);

// GET /api/products/:id/usage-analytics
router.get('/:id/usage-analytics', productController.getUsageHistoryAnalytics);


module.exports = router;