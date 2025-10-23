// middleware/productMiddleware.js
const Product = require('../models/Product');
const IDGenerator = require('../utils/idGenerators');

// Validation schemas
const validateProductData = (data) => {
  const requiredFields = ['name', 'unit', 'primaryCategory'];
  const missingFields = requiredFields.filter(field => !data[field]);
  
  if (missingFields.length > 0) {
    throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
  }
  
  if (typeof data.name !== 'string' || data.name.trim() === '') {
    throw new Error('Product name is required');
  }
  
  if (typeof data.unit !== 'string' || data.unit.trim() === '') {
    throw new Error('Product unit is required');
  }
  
  if (typeof data.quantity !== 'number' || data.quantity < 0) {
    throw new Error('Quantity must be a non-negative number');
  }
};

// Create Product
exports.createProduct = async (productData) => {
  try {
    console.log("🔄 Middleware: Creating product:", productData);

    // Validate input data
    validateProductData(productData);

    // Check for duplicate product name (sans departmentId)
    const existingProduct = await Product.findOne({ 
      name: productData.name.trim()
    });

    if (existingProduct) {
      throw new Error(`Product "${productData.name}" already exists`);
    }

    // Generate product ID
    const productId = await IDGenerator.generateProductId();
    
    // Prepare product data (sans departmentId)
    const product = new Product({
      id: productId,
      name: productData.name.trim(),
      description: productData.description || "",
      quantity: productData.quantity || 0,
      unit: productData.unit,
      categories: productData.categories || [productData.primaryCategory],
      primaryCategory: productData.primaryCategory,
      imageUrl: productData.imageUrl || null, // Ajouté si nécessaire
      unitPrice: productData.unitPrice || 0, // Ajouté si nécessaire
      totalUsed: 0,
      lastUsed: null,
      usageHistory: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Save product
    await product.save();

    console.log("✅ Product created successfully:", productId);

    return {
      success: true,
      id: productId,
      data: product,
      message: 'Product created successfully'
    };

  } catch (error) {
    console.error("❌ Middleware error creating product:", error);
    return {
      success: false,
      message: error.message,
    };
  }
};
// Get All Products
exports.getAllProducts = async (filters = {}) => {
  try {
    console.log('📊 Middleware: Getting all products with filters:', filters);
    
    let query = Product.find();
    
    // Apply filters
    if (filters.departmentId && filters.departmentId !== 'all') {
      query = query.where('departmentId').equals(filters.departmentId);
    }
    
    if (filters.category && filters.category !== 'all') {
      query = query.where('primaryCategory').equals(filters.category);
    }
    
    if (filters.lowStock === 'true') {
      query = query.where('quantity').lte(10); // Assuming low stock threshold is 10
    }
    
    if (filters.search) {
      query = query.where('name').regex(new RegExp(filters.search, 'i'));
    }

    // Execute query
    const products = await query
      .sort({ name: 1 })
      .exec();

    console.log(`✅ Found ${products.length} products`);
    
    return {
      success: true,
      data: products,
      total: products.length
    };
    
  } catch (error) {
    console.error('❌ Middleware error in getAllProducts:', error);
    return {
      success: false,
      message: `Failed to fetch products: ${error.message}`,
      data: [],
      total: 0
    };
  }
};

// Get Product by ID
exports.getProductById = async (id) => {
  try {
    const product = await Product.findOne({ $or: [{ id: id }, { _id: id }] });
    
    if (!product) {
      return {
        success: false,
        message: "Product not found"
      };
    }

    return {
      success: true,
      data: product
    };
  } catch (error) {
    console.error('❌ Middleware error getting product by ID:', error);
    return {
      success: false,
      message: error.message
    };
  }
};

// Update Product
exports.updateProduct = async (id, updateData) => {
  try {
    console.log("🔄 Middleware: Updating product:", id);

    const product = await Product.findOne({ $or: [{ id: id }, { _id: id }] });
    
    if (!product) {
      return {
        success: false,
        message: "Product not found"
      };
    }

    // Check for duplicate name if name is being updated
    if (updateData.name && updateData.name !== product.name) {
      const existingProduct = await Product.findOne({ 
        name: updateData.name.trim(),
        departmentId: product.departmentId,
        _id: { $ne: product._id } // Exclude current product
      });

      if (existingProduct) {
        throw new Error(`Product name "${updateData.name}" is already in use in this department`);
      }
    }

    // Allowed fields to update
    const allowedFields = ['name', 'description', 'unit', 'categories', 'primaryCategory', 'imageUrl'];
    
    allowedFields.forEach(field => {
      if (updateData[field] !== undefined) {
        if (field === 'name') {
          product.name = updateData.name.trim();
        } else if (field === 'categories') {
          product.categories = updateData.categories;
          // Ensure primary category is in categories
          if (!updateData.categories.includes(product.primaryCategory)) {
            product.primaryCategory = updateData.categories[0];
          }
        } else {
          product[field] = updateData[field];
        }
      }
    });

    product.updatedAt = new Date();
    await product.save();

    console.log("✅ Product updated successfully:", id);

    return {
      success: true,
      data: product,
      message: 'Product updated successfully'
    };

  } catch (error) {
    console.error("❌ Middleware error updating product:", error);
    return {
      success: false,
      message: error.message,
    };
  }
};

// Delete Product
// In your product controller
exports.deleteProduct = async (productId) => {
  try {
    console.log("🗑️ Controller: Deleting product:", productId);
    
    // Use findOneAndDelete with the custom id field
    const deletedProduct = await Product.findOneAndDelete({ id: productId });
    
    if (!deletedProduct) {
      throw new Error(`Product with ID ${productId} not found`);
    }
    
    console.log("✅ Product deleted successfully:", productId);
    return {
      success: true,
      message: 'Product deleted successfully',
      data: deletedProduct
    };
    
  } catch (error) {
    console.error("❌ Controller error deleting product:", error);
    return {
      success: false,
      message: error.message
    };
  }
};

// Add Quantities to Products
exports.addQuantitiesToProducts = async (productsData) => {
  try {
    console.log("📦 Middleware: Adding quantities to products:", productsData);

    const results = [];
    const session = await Product.startSession();
    session.startTransaction();

    try {
      for (const productData of productsData) {
        try {
          const product = await Product.findOne({ id: productData.productId }).session(session);
          
          if (!product) {
            results.push({
              productId: productData.productId,
              success: false,
              error: 'Product not found'
            });
            continue;
          }

          const quantityToAdd = parseInt(productData.quantityToAdd) || 0;
          
          if (quantityToAdd <= 0) {
            results.push({
              productId: productData.productId,
              success: false,
              error: 'Quantity to add must be positive'
            });
            continue;
          }

          const newQuantity = product.quantity + quantityToAdd;
          product.quantity = newQuantity;
          product.updatedAt = new Date();
          
          await product.save({ session });

          results.push({
            productId: productData.productId,
            productName: product.name,
            oldQuantity: product.quantity - quantityToAdd,
            quantityAdded: quantityToAdd,
            newQuantity: newQuantity,
            success: true
          });

        } catch (error) {
          results.push({
            productId: productData.productId,
            success: false,
            error: error.message
          });
        }
      }

      await session.commitTransaction();

      console.log("✅ Quantities added successfully");

      return {
        success: true,
        results: results,
        message: `Processed ${results.length} products`
      };

    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }

  } catch (error) {
    console.error("❌ Middleware error adding quantities:", error);
    return {
      success: false,
      message: error.message,
      results: []
    };
  }
};

// Remove Quantities from Products
exports.removeQuantitiesFromProducts = async (productsData) => {
  try {
    console.log("📤 Middleware: Removing quantities from products:", productsData);

    const results = [];
    const session = await Product.startSession();
    session.startTransaction();

    try {
      for (const productData of productsData) {
        try {
          const product = await Product.findOne({ id: productData.productId }).session(session);
          
          if (!product) {
            results.push({
              productId: productData.productId,
              success: false,
              error: 'Product not found'
            });
            continue;
          }

          const quantityToRemove = parseInt(productData.quantityToRemove) || 0;
          
          if (quantityToRemove <= 0) {
            results.push({
              productId: productData.productId,
              success: false,
              error: 'Quantity to remove must be positive'
            });
            continue;
          }

          // Check stock availability
          if (product.quantity < quantityToRemove) {
            results.push({
              productId: productData.productId,
              productName: product.name,
              success: false,
              error: `Insufficient stock. Available: ${product.quantity}, Requested: ${quantityToRemove}`
            });
            continue;
          }

          const newQuantity = product.quantity - quantityToRemove;
          product.quantity = newQuantity;
          product.updatedAt = new Date();
          
          // Add to usage history
          await product.addUsage(
            quantityToRemove,
            'manual-removal',
            product.departmentId,
            'Stock removal',
            'System'
          );

          await product.save({ session });

          results.push({
            productId: productData.productId,
            productName: product.name,
            oldQuantity: product.quantity + quantityToRemove,
            quantityRemoved: quantityToRemove,
            newQuantity: newQuantity,
            success: true
          });

        } catch (error) {
          results.push({
            productId: productData.productId,
            success: false,
            error: error.message
          });
        }
      }

      await session.commitTransaction();

      console.log("✅ Quantities removed successfully");

      return {
        success: true,
        results: results,
        message: `Processed ${results.length} products`
      };

    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }

  } catch (error) {
    console.error("❌ Middleware error removing quantities:", error);
    return {
      success: false,
      message: error.message,
      results: []
    };
  }
};