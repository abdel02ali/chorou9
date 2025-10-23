// controllers/categoryController.js
const categoryMiddleware = require("../middlewares/categoryMiddleware");

// Get All Categories
exports.getCategories = async (req, res) => {
  try {
    const filters = req.query;
    console.log('📊 Controller: Fetching categories with filters:', filters);
    
    const result = await categoryMiddleware.getCategories(filters);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    console.log(`✅ Controller: Found ${result.data.length} categories`);
    
    return res.status(200).json({
      success: true,
      data: result.data,
      count: result.count
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching categories:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching categories'
    });
  }
};

// Create Category
exports.createCategory = async (req, res) => {
  try {
    const categoryData = req.body;
    console.log('🔄 Controller: Creating category:', categoryData);
    
    const result = await categoryMiddleware.createCategory(categoryData);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    console.log('✅ Controller: Category created successfully');
    
    return res.status(201).json({
      success: true,
      message: result.message,
      data: result.data
    });
    
  } catch (error) {
    console.error('❌ Controller error creating category:', error.message);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Update Category
exports.updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Category ID is required'
      });
    }
    
    console.log('🔄 Controller: Updating category:', id);
    
    const result = await categoryMiddleware.updateCategory(id, updateData);
    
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
    console.error('❌ Controller error updating category:', error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete Category
exports.deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Category ID is required'
      });
    }
    
    console.log('🗑️ Controller: Deleting category:', id);
    
    const result = await categoryMiddleware.deleteCategory(id);
    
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
    console.error('❌ Controller error deleting category:', error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};