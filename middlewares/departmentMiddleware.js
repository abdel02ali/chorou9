// middleware/departmentMiddleware.js
const Department = require('../models/Department');
const IDGenerator = require('../utils/idGenerators');
const Product = require('../models/Product');
const Movement = require('../models/Movement');

// Validation schemas
const validateDepartmentData = (data) => {
  const requiredFields = ['name', 'icon', 'color'];
  const missingFields = requiredFields.filter(field => !data[field]);
  
  if (missingFields.length > 0) {
    throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
  }
  
  if (typeof data.name !== 'string' || data.name.trim() === '') {
    throw new Error('Department name is required');
  }
};

// Get All Departments
exports.getDepartments = async (filters = {}) => {
  try {
    console.log('📊 Middleware: Getting all departments with filters:', filters);
    
    let query = Department.find();
    
    // Apply filters
    if (filters.activeOnly === 'true') {
      query = query.where('isActive').equals(true);
    }

    const departments = await query
      .sort({ name: 1 })
      .exec();

    console.log(`✅ Found ${departments.length} departments`);
    
    return {
      success: true,
      data: departments,
      count: departments.length
    };
    
  } catch (error) {
    console.error('❌ Middleware error in getDepartments:', error);
    return {
      success: false,
      message: `Failed to fetch departments: ${error.message}`,
      data: [],
      count: 0
    };
  }
};

// Get Department by ID
exports.getDepartmentById = async (id) => {
  try {
    // ✅ FIX: Only search by custom id field, not _id
    const department = await Department.findOne({ id: id });
    
    if (!department) {
      return {
        success: false,
        message: "Department not found"
      };
    }

    return {
      success: true,
      data: department
    };
  } catch (error) {
    console.error('❌ Middleware error getting department by ID:', error);
    return {
      success: false,
      message: error.message
    };
  }
};

// Create Department
exports.createDepartment = async (departmentData) => {
  try {
    console.log("🔄 Middleware: Creating department:", departmentData);

    // Validate input data
    validateDepartmentData(departmentData);

    // Check if department already exists
    const existingDepartment = await Department.findOne({ 
      name: departmentData.name.trim() 
    });

    if (existingDepartment) {
      throw new Error('Department with this name already exists');
    }

    // Generate department ID
    const departmentId = await IDGenerator.generateDepartmentId();
    
    // Prepare department data
    const department = new Department({
      id: departmentId,
      name: departmentData.name.trim(),
      description: departmentData.description || "",
      icon: departmentData.icon,
      color: departmentData.color,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Save department
    await department.save();

    console.log("✅ Department created successfully:", departmentId);

    return {
      success: true,
      data: department,
      message: 'Department created successfully'
    };

  } catch (error) {
    console.error("❌ Middleware error creating department:", error);
    return {
      success: false,
      message: error.message,
    };
  }
};

// Update Department
exports.updateDepartment = async (id, updateData) => {
  try {
    console.log("🔄 Middleware: Updating department:", id);

    // ✅ FIX: Only search by custom id field, not _id
    const department = await Department.findOne({ id: id });
    
    if (!department) {
      return {
        success: false,
        message: "Department not found"
      };
    }

    // Check for duplicate name if name is being updated
    if (updateData.name && updateData.name !== department.name) {
      const existingDepartment = await Department.findOne({ 
        name: updateData.name.trim(),
        id: { $ne: id } // Exclude current department by custom id
      });

      if (existingDepartment) {
        throw new Error('Department with this name already exists');
      }
    }

    // Allowed fields to update
    const allowedFields = ['name', 'description', 'icon', 'color', 'isActive'];
    
    allowedFields.forEach(field => {
      if (updateData[field] !== undefined) {
        if (field === 'name') {
          department.name = updateData.name.trim();
        } else {
          department[field] = updateData[field];
        }
      }
    });

    department.updatedAt = new Date();
    await department.save();

    console.log("✅ Department updated successfully:", id);

    return {
      success: true,
      data: department,
      message: 'Department updated successfully'
    };

  } catch (error) {
    console.error("❌ Middleware error updating department:", error);
    return {
      success: false,
      message: error.message,
    };
  }
};

// Delete Department
exports.deleteDepartment = async (id) => {
  try {
    console.log("🗑️ Middleware: Deleting department:", id);

    // Check if department is used by any products
    const productsCount = await Product.countDocuments({
      departmentId: id
    });
    
    if (productsCount > 0) {
      throw new Error('Cannot delete department. It is being used by products.');
    }

    // Check if department is used by any movements
    const movementsCount = await Movement.countDocuments({
      departmentId: id
    });
    
    if (movementsCount > 0) {
      throw new Error('Cannot delete department. It is being used in stock movements.');
    }

    // ✅ FIX: Only search by custom id field, not _id
    const department = await Department.findOneAndDelete({ id: id });
    
    if (!department) {
      return {
        success: false,
        message: "Department not found"
      };
    }

    console.log("✅ Department deleted successfully:", department.name);

    return {
      success: true,
      message: `Department "${department.name}" deleted successfully`
    };

  } catch (error) {
    console.error("❌ Middleware error deleting department:", error);
    return {
      success: false,
      message: error.message,
    };
  }
};

// Get Department Statistics
exports.getDepartmentStats = async () => {
  try {
    console.log('📈 Middleware: Getting department statistics');
    
    const totalDepartments = await Department.countDocuments();
    const activeDepartments = await Department.countDocuments({ isActive: true });
    
    // Get department usage from movements
    const movements = await Movement.find({ type: 'stock_out' });
    
    const departmentUsage = {};
    movements.forEach(movement => {
      if (movement.departmentId) {
        departmentUsage[movement.departmentId] = (departmentUsage[movement.departmentId] || 0) + 1;
      }
    });

    return {
      success: true,
      data: {
        totalDepartments,
        activeDepartments,
        inactiveDepartments: totalDepartments - activeDepartments,
        departmentUsage
      }
    };
    
  } catch (error) {
    console.error('❌ Middleware error getting department stats:', error);
    return {
      success: false,
      message: error.message
    };
  }
};