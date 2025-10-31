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
// middleware/categoryMiddleware.js

exports.updateCategory = async (id, updateData) => {
  try {
    console.log("🔄 Middleware: Updating category:", id);

    // ✅ FIX: Only search by custom id field, not _id
    const category = await Category.findOne({ id: id });
    
    if (!category) {
      return {
        success: false,
        message: "Category not found"
      };
    }

    // Check for duplicate name if name is being updated
    if (updateData.name && updateData.name !== category.name) {
      const existingCategory = await Category.findOne({ 
        name: updateData.name.trim(),
        id: { $ne: id } // ✅ FIX: Exclude current category by custom id
      });

      if (existingCategory) {
        throw new Error('Category name already exists');
      }
    }

    // Allowed fields to update
    const allowedFields = ['name', 'description', 'color', 'icon', 'type', 'isActive'];
    
    allowedFields.forEach(field => {
      if (updateData[field] !== undefined) {
        if (field === 'name') {
          category.name = updateData.name.trim();
        } else {
          category[field] = updateData[field];
        }
      }
    });

    category.updatedAt = new Date();
    await category.save();

    console.log("✅ Category updated successfully:", id);

    return {
      success: true,
      data: category,
      message: 'Category updated successfully'
    };

  } catch (error) {
    console.error("❌ Middleware error updating category:", error);
    return {
      success: false,
      message: error.message,
    };
  }
};

// Delete Category
exports.deleteCategory = async (id) => {
  try {
    console.log("🗑️ Middleware: Deleting category:", id);

    // Check if category is used by any products
    const Product = require('../models/Product');
    const productsCount = await Product.countDocuments({
      $or: [
        { primaryCategory: id },
        { categories: id }
      ]
    });
    
    if (productsCount > 0) {
      throw new Error('Cannot delete category that is assigned to products');
    }

    // ✅ FIX: Only search by custom id field, not _id
    const category = await Category.findOneAndDelete({ id: id });
    
    if (!category) {
      return {
        success: false,
        message: "Category not found"
      };
    }

    console.log("✅ Category deleted successfully:", category.name);

    return {
      success: true,
      message: `Category "${category.name}" deleted successfully`
    };

  } catch (error) {
    console.error("❌ Middleware error deleting category:", error);
    return {
      success: false,
      message: error.message,
    };
  }
};