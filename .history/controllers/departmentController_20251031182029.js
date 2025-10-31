// controllers/departmentController.js
const departmentMiddleware = require('../middlewares/departmentMiddleware');

// Get All Departments
exports.getDepartments = async (req, res) => {
  try {
    const filters = req.query;
    console.log('📊 Controller: Fetching departments with filters:', filters);
    
    const result = await departmentMiddleware.getDepartments(filters);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    console.log(`✅ Controller: Found ${result.data.length} departments`);
    
    return res.status(200).json({
      success: true,
      data: result.data,
      count: result.count
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching departments:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching departments'
    });
  }
};

// Get Department by ID
exports.getDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Department ID is required'
      });
    }
    
    console.log(`📋 Controller: Fetching department: ${id}`);
    
    const result = await departmentMiddleware.getDepartmentById(id);
    
    if (!result.success) {
      return res.status(404).json({
        success: false,
        message: result.message
      });
    }
    
    return res.status(200).json({
      success: true,
      data: result.data
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching department:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching department'
    });
  }
};

// Create Department
exports.createDepartment = async (req, res) => {
  try {
    const departmentData = req.body;
    console.log('🔄 Controller: Creating department:', departmentData);
    
    const result = await departmentMiddleware.createDepartment(departmentData);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    console.log('✅ Controller: Department created successfully');
    
    return res.status(201).json({
      success: true,
      message: result.message,
      data: result.data
    });
    
  } catch (error) {
    console.error('❌ Controller error creating department:', error.message);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update Department
exports.updateDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Department ID is required'
      });
    }
    
    console.log('🔄 Controller: Updating department:', id);
    
    const result = await departmentMiddleware.updateDepartment(id, updateData);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    return res.status(200).json({
      success: true,
      message: result.message,
      data: result.data
    });
    
  } catch (error) {
    console.error('❌ Controller error updating department:', error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete Department
exports.deleteDepartment = async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Department ID is required'
      });
    }
    
    console.log('🗑️ Controller: Deleting department:', id);
    
    const result = await departmentMiddleware.deleteDepartmentMiddleware(id);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    return res.status(200).json({
      success: true,
      message: result.message
    });
    
  } catch (error) {
    console.error('❌ Controller error deleting department:', error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get Department Statistics
exports.getDepartmentStats = async (req, res) => {
  try {
    console.log('📈 Controller: Fetching department statistics');
    
    const result = await departmentMiddleware.getDepartmentStats();
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    return res.status(200).json({
      success: true,
      data: result.data
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching department stats:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching department statistics'
    });
  }
};