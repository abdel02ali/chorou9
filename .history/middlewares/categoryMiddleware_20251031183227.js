// middleware/categoryMiddleware.js
const Category = require('../models/Category');
const IDGenerator = require('../utils/idGenerators');

// Validation schemas
const validateCategoryData = (data) => {
  const requiredFields = ['name'];
  const missingFields = requiredFields.filter(field => !data[field]);
  
  if (missingFields.length > 0) {
    throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
  }
  
  if (typeof data.name !== 'string' || data.name.trim() === '') {
    throw new Error('Category name is required');
  }
};

// Get All Categories
exports.getCategories = async (filters = {}) => {
  try {
    console.log('📊 Middleware: Getting all categories');
    
    let query = Category.find();
    
    // Apply filters
    if (filters.type && filters.type !== 'all') {
      query = query.where('type').equals(filters.type);
    }
    
    if (filters.activeOnly === 'true') {
      query = query.where('isActive').equals(true);
    }

    const categories = await query
      .sort({ name: 1 })
      .exec();

    console.log(`✅ Found ${categories.length} categories`);
    
    return {
      success: true,
      data: categories,
      count: categories.length
    };
    
  } catch (error) {
    console.error('❌ Middleware error in getCategories:', error);
    return {
      success: false,
      message: `Failed to fetch categories: ${error.message}`,
      data: [],
      count: 0
    };
  }
};

// Create Category
exports.createCategory = async (categoryData) => {
  try {
    console.log("🔄 Middleware: Creating category:", categoryData);

    // Validate input data
    validateCategoryData(categoryData);

    // Check if category already exists
    const existingCategory = await Category.findOne({ 
      name: categoryData.name.trim() 
    });

    if (existingCategory) {
      throw new Error('Category already exists');
    }

    // Generate category ID
    const categoryId = await IDGenerator.generateCategoryId();
    
    // Prepare category data
    const category = new Category({
      id: categoryId,
      name: categoryData.name.trim(),
      type: categoryData.type || 'custom',
      description: categoryData.description || "",
      color: categoryData.color || "#6b7280",
      icon: categoryData.icon || "📦",
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Save category
    await category.save();

    console.log("✅ Category created successfully:", categoryId);

    return {
      success: true,
      data: category,
      message: 'Category created successfully'
    };

  } catch (error) {
    console.error("❌ Middleware error creating category:", error);
    return {
      success: false,
      message: error.message,
    };
  }
};

// Update Category
// If you have a getCategoryById method
exports.getCategoryById = async (id) => {
  try {
    // ✅ Only search by custom id field
    const category = await Category.findOne({ id: id });
    
    if (!category) {
      return {
        success: false,
        message: "Category not found"
      };
    }

    return {
      success: true,
      data: category
    };
  } catch (error) {
    console.error('❌ Middleware error getting category by ID:', error);
    return {
      success: false,
      message: error.message
    };
  }
};