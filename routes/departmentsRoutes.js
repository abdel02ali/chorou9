// routes/departmentRoutes.js
const express = require('express');
const router = express.Router();
const departmentController = require('../controllers/departmentController');

// @desc    Get all departments (active only by default)
// @route   GET /api/departments
// @access  Private
router.get('/', departmentController.getDepartments);

// @desc    Get department by ID
// @route   GET /api/departments/:id
// @access  Private
router.get('/:id', departmentController.getDepartment);

// @desc    Create new department
// @route   POST /api/departments
// @access  Private
router.post('/', departmentController.createDepartment);

// @desc    Update department
// @route   PUT /api/departments/:id
// @access  Private
router.put('/:id', departmentController.updateDepartment);

// @desc    Delete department
// @route   DELETE /api/departments/:id
// @access  Private
router.delete('/:id', departmentController.deleteDepartment);

// @desc    Get department statistics
// @route   GET /api/departments/stats/summary
// @access  Private
router.get('/stats/summary', departmentController.getDepartmentStats);

module.exports = router;