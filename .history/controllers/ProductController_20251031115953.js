// controllers/productController.js
const productMiddleware = require('../middlewares/productMiddleware');
const Department = require('../models/Department');
const Product = require('../models/Product');
// Create Product
exports.createProduct = async (req, res) => {
  try {
    const productData = req.body;
    console.log('🔄 Controller: Creating product:', { 
      name: productData.name,
      categories: productData.categories,
      primaryCategory: productData.primaryCategory
    });
    
    const result = await productMiddleware.createProduct(productData);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    console.log('✅ Controller: Product created successfully:', result.id);
    
    return res.status(201).json({
      success: true,
      message: result.message,
      data: result.data,
      productId: result.id
    });
    
  } catch (error) {
    console.error('❌ Controller error creating product:', error.message);
    
    const statusCode = error.message.includes('already exists') || 
                      error.message.includes('validation') || 
                      error.message.includes('Missing') ? 400 : 500;
    
    return res.status(statusCode).json({
      success: false,
      message: error.message
    });
  }
};

// Get All Products
exports.getProducts = async (req, res) => {
  try {
    const filters = req.query;
    console.log('📊 Controller: Fetching products with filters:', filters);
    
    const result = await productMiddleware.getAllProducts(filters);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    console.log(`✅ Controller: Found ${result.data.length} products`);
    
    return res.status(200).json({
      success: true,
      data: result.data,
      total: result.total
    });
    
  } catch (error) {
    console.error('❌ Controller error fetching products:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching products'
    });
  }
};

// Get Product by ID
exports.getProduct = async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Product ID is required'
      });
    }
    
    console.log(`📋 Controller: Fetching product: ${id}`);
    
    const result = await productMiddleware.getProductById(id);
    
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
    console.error('❌ Controller error fetching product:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching product'
    });
  }
};

// Update Product
exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Product ID is required'
      });
    }
    
    console.log('🔄 Controller: Updating product:', id);
    
    const result = await productMiddleware.updateProduct(id, updateData);
    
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
    console.error('❌ Controller error updating product:', error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Delete Product
exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Product ID is required'
      });
    }
    
    console.log('🗑️ Controller: Deleting product:', id);
    
    const result = await productMiddleware.deleteProduct(id);
    
    if (!result.success) {
      return res.status(404).json({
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
    console.error('❌ Controller error deleting product:', error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Add Quantities to Products
exports.addProductQuantities = async (req, res) => {
  try {
    const { products } = req.body;
    
    console.log('📦 Controller: Adding quantities to products:', products);
    
    if (!products || !Array.isArray(products) || products.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Products array is required and cannot be empty'
      });
    }

    // Validate each product
    for (const product of products) {
      if (!product.productId || product.quantityToAdd === undefined) {
        return res.status(400).json({
          success: false,
          message: 'Each product must have productId and quantityToAdd'
        });
      }
      if (product.quantityToAdd <= 0) {
        return res.status(400).json({
          success: false,
          message: 'quantityToAdd must be a positive number'
        });
      }
    }

    const result = await productMiddleware.addQuantitiesToProducts(products);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    console.log('✅ Controller: Quantities added successfully');
    
    return res.status(200).json({
      success: true,
      message: result.message,
      results: result.results
    });
    
  } catch (error) {
    console.error('❌ Controller error adding quantities:', error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Remove Quantities from Products
exports.removeProductQuantities = async (req, res) => {
  try {
    const { products } = req.body;
    
    console.log('📤 Controller: Removing quantities from products:', products);
    
    if (!products || !Array.isArray(products) || products.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Products array is required and cannot be empty'
      });
    }

    // Validate each product
    for (const product of products) {
      if (!product.productId || product.quantityToRemove === undefined) {
        return res.status(400).json({
          success: false,
          message: 'Each product must have productId and quantityToRemove'
        });
      }
      if (product.quantityToRemove <= 0) {
        return res.status(400).json({
          success: false,
          message: 'quantityToRemove must be a positive number'
        });
      }
    }

    const result = await productMiddleware.removeQuantitiesFromProducts(products);
    
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.message
      });
    }
    
    console.log('✅ Controller: Quantities removed successfully');
    
    return res.status(200).json({
      success: true,
      message: result.message,
      results: result.results
    });
    
  } catch (error) {
    console.error('❌ Controller error removing quantities:', error);
    return res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
// Import Department model

// Helper function to populate department names
const populateDepartmentNames = async (usageArray) => {
  if (!usageArray || usageArray.length === 0) return usageArray;
  
  try {
    // Get all unique department IDs from the usage array
    const departmentIds = [...new Set(usageArray.map(usage => usage.departmentId).filter(Boolean))];
    
    if (departmentIds.length === 0) return usageArray;
    
    // Fetch all departments
    const departments = await Department.find({ 
      id: { $in: departmentIds } 
    });
    
    // Create a map for quick lookup
    const departmentMap = {};
    departments.forEach(dept => {
      departmentMap[dept.id] = dept.name;
    });
    
    // Update the usage array with department names
    return usageArray.map(usage => ({
      ...usage,
      departmentName: usage.departmentId ? 
        (departmentMap[usage.departmentId] || `Department ${usage.departmentId}`) : 
        'Unknown Department'
    }));
  } catch (error) {
    console.error('Error populating department names:', error);
    return usageArray.map(usage => ({
      ...usage,
      departmentName: usage.departmentId ? `Department ${usage.departmentId}` : 'Unknown Department'
    }));
  }
};

exports.getCurrentMonthUsage = async (req, res) => {
  try {
    const { id } = req.params;
    const product = await Product.findOne({ id });
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }
    
    const currentMonthUsage = product.getCurrentMonthUsage();
    
    res.json({
      success: true,
      data: {
        productId: product.id,
        productName: product.name,
        currentMonthUsage
      }
    });
  } catch (error) {
    console.error('Error getting current month usage:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching usage data'
    });
  }
};

exports.getUsageStats = async (req, res) => {
  try {
    const { id } = req.params;
    const { month, year } = req.query;
    
    const product = await Product.findOne({ id });
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }
    
    const usageStats = product.getUsageStats(
      month ? parseInt(month) : null,
      year ? parseInt(year) : null
    );
    
    // ✅ Populate department names for monthlyUsage
    if (usageStats.monthlyUsage && usageStats.monthlyUsage.length > 0) {
      usageStats.monthlyUsage = await populateDepartmentNames(usageStats.monthlyUsage);
    }
    
    res.json({
      success: true, // Fixed: was false
      data: {
        productId: product.id,
        productName: product.name,
        usageStats
      }
    });
  } catch (error) {
    console.error('Error getting usage stats:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching usage stats'
    });
  }
};

// controllers/ProductController.js

exports.getUsageHistoryAnalytics = async (req, res) => {
  try {
    const { id } = req.params;
    const { previousMonths = 3 } = req.query;
    
    const product = await Product.findOne({ id });
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // ✅ Use the new function name
    const analytics = product.getMovementHistoryAnalytics(parseInt(previousMonths));
    
    // Populate department names for all movement data
    if (analytics.currentMonth && analytics.currentMonth.monthlyMovements) {
      analytics.currentMonth.monthlyMovements = await populateDepartmentNames(analytics.currentMonth.monthlyMovements);
    }
    
    if (analytics.previousMonths && analytics.previousMonths.length > 0) {
      for (let month of analytics.previousMonths) {
        if (month.monthlyMovements) {
          month.monthlyMovements = await populateDepartmentNames(month.monthlyMovements);
        }
      }
    }
    
    if (analytics.latestMovements && analytics.latestMovements.length > 0) {
      analytics.latestMovements = await populateDepartmentNames(analytics.latestMovements);
    }
    
    // Also update summary data if needed
    if (analytics.summary && analytics.summary.highestUsage && analytics.summary.highestUsage.monthlyMovements) {
      analytics.summary.highestUsage.monthlyMovements = await populateDepartmentNames(analytics.summary.highestUsage.monthlyMovements);
    }
    
    if (analytics.summary && analytics.summary.lowestUsage && analytics.summary.lowestUsage.monthlyMovements) {
      analytics.summary.lowestUsage.monthlyMovements = await populateDepartmentNames(analytics.summary.lowestUsage.monthlyMovements);
    }
    
    res.json({
      success: true,
      data: {
        productId: product.id,
        productName: product.name,
        analytics
      }
    });
  } catch (error) {
    console.error('Error getting usage analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching usage analytics'
    });
  }
};