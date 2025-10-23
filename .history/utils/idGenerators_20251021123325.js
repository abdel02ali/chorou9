// utils/idGenerators.js
class IDGenerator {
  static async generateDepartmentId() {
    const Department = require('../models/Department');
    const lastDept = await Department.findOne().sort({ createdAt: -1 });
    if (!lastDept) {
      return 'DEPT000001';
    }
    const lastId = lastDept.id;
    const number = parseInt(lastId.replace('DEPT', '')) + 1;
    return `DEPT${number.toString().padStart(6, '0')}`;
  }

  static async generateCategoryId() {
    const Category = require('../models/Category');
    const lastCategory = await Category.findOne().sort({ createdAt: -1 });
    if (!lastCategory) {
      return 'CAT000001';
    }
    const lastId = lastCategory.id;
    const number = parseInt(lastId.replace('CAT', '')) + 1;
    return `CAT${number.toString().padStart(6, '0')}`;
  }

  static async generateProductId() {
    const Product = require('../models/Product');
    const lastProduct = await Product.findOne().sort({ createdAt: -1 });
    if (!lastProduct) {
      return 'PROD000001';
    }
    const lastId = lastProduct.id;
    const number = parseInt(lastId.replace('PROD', '')) + 1;
    return `PROD${number.toString().padStart(6, '0')}`;
  }

  static async generateMovementId() {
    const Movement = require('../models/Movement');
    const lastMovement = await Movement.findOne().sort({ createdAt: -1 });
    if (!lastMovement) {
      return 'MOV000001';
    }
    const lastId = lastMovement.movementId;
    const number = parseInt(lastId.replace('MOV', '')) + 1;
    return `MOV${number.toString().padStart(6, '0')}`;
  }
}

module.exports = IDGenerator;