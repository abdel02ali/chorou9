// routes/categoryRoutes.js
const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');

// @desc    Get all categories
// @route   GET /api/categories
// @access  Public
router.get('/', categoryController.getCategories);

// @desc    Create new category
// @route   POST /api/categories
// @access  Private
router.post('/', categoryController.createCategory);

// @desc    Update category
// @route   PUT /api/categories/:id
// @access  Private
router.put('/:id', categoryController.updateCategory);

// @desc    Delete category
// @route   DELETE /api/categories/:id
// @access  Private
router.delete('/:id', categoryController.deleteCategory);

module.exports = router;