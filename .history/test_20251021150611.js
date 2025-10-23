// test-crud-apis.js
require('dotenv').config();
const axios = require('axios');

const BASE_URL = 'http://localhost:3001/api';
const API = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
});

// Test data storage
let testData = {
  departmentId: null,
  categoryId: null,
  productId: null,
  movementId: null,
};

// Utility functions
const logSuccess = (message, data = null) => {
  console.log(`✅ ${message}`);
  if (data) console.log('   📊 Data:', JSON.stringify(data, null, 2));
};

const logError = (message, error = null) => {
  console.log(`❌ ${message}`);
  if (error) {
    console.log('   💥 Error:', error.response?.data || error.message);
    if (error.response?.data?.errors) {
      console.log('   📋 Errors:', error.response.data.errors);
    }
  }
};

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

class CRUDTester {
  // Test Health First
  async testHealth() {
    try {
      console.log('🏥 Testing Server Health...');
      const response = await axios.get('http://localhost:3001/health');
      logSuccess('Server is running', response.data);
      return true;
    } catch (error) {
      logError('Server is not running', error);
      return false;
    }
  }

  // Test Add Category
  async testAddCategory() {
    try {
      console.log('\n📂 Testing Add Category API...');
      
      const categoryData = {
        name: 'Test Electronics',
        type: 'custom',
        description: 'Electronic products for testing',
        color: '#3b82f6',
        icon: '📱'
      };

      console.log('   📤 Sending POST /categories');
      const response = await API.post('/categories', categoryData);
      
      testData.categoryId = response.data.data.id;
      logSuccess('Category created successfully', response.data.data);
      
      return true;
    } catch (error) {
      logError('Failed to create category', error);
      return false;
    }
  }

  // Test Add Department
  async testAddDepartment() {
    try {
      console.log('\n🏢 Testing Add Department API...');
      
      const departmentData = {
        name: 'Test Warehouse',
        description: 'Warehouse department for testing',
        icon: '🏭',
        color: '#ef4444'
      };

      console.log('   📤 Sending POST /departments');
      const response = await API.post('/departments', departmentData);
      
      testData.departmentId = response.data.data.id;
      logSuccess('Department created successfully', response.data.data);
      
      return true;
    } catch (error) {
      logError('Failed to create department', error);
      return false;
    }
  }

  // Test Add Product
  async testAddProduct() {
    try {
      console.log('\n📦 Testing Add Product API...');
      
      const productData = {
        name: 'Test Laptop',
        description: 'High-performance laptop for testing',
        quantity: 50,
        unit: 'pcs',
        primaryCategory: testData.categoryId,
        categories: [testData.categoryId],
        departmentId: testData.departmentId,
        unitPrice: 999.99
      };

      console.log('   📤 Sending POST /products');
      const response = await API.post('/products', productData);
      
      testData.productId = response.data.data.id;
      logSuccess('Product created successfully', response.data.data);
      
      return true;
    } catch (error) {
      logError('Failed to create product', error);
      return false;
    }
  }

  // Test Add Stock Movement (Stock In)
  async testAddStockInMovement() {
    try {
      console.log('\n🔄 Testing Add Stock In Movement API...');
      
      const movementData = {
        type: 'stock_in',
        stockManager: 'John Doe',
        departmentId: testData.departmentId,
        supplier: 'Tech Supplier Inc.',
        notes: 'Initial stock for new product',
        products: [{
          productId: testData.productId,
          quantity: 25,
          unitPrice: 899.99
        }]
      };

      console.log('   📤 Sending POST /movements');
      const response = await API.post('/movements', movementData);
      
      testData.movementId = response.data.movementId;
      logSuccess('Stock In movement created successfully', {
        movementId: response.data.movementId,
        type: response.data.data.type,
        totalItems: response.data.data.totalItems,
        totalValue: response.data.data.totalValue
      });
      
      return true;
    } catch (error) {
      logError('Failed to create stock in movement', error);
      return false;
    }
  }

  // Test Add Stock Movement (Stock Out)
  async testAddStockOutMovement() {
    try {
      console.log('\n📤 Testing Add Stock Out Movement API...');
      
      const movementData = {
        type: 'stock_out',
        stockManager: 'Jane Smith',
        departmentId: testData.departmentId,
        notes: 'Distribution to sales department',
        products: [{
          productId: testData.productId,
          quantity: 5,
          unitPrice: 899.99
        }]
      };

      console.log('   📤 Sending POST /movements');
      const response = await API.post('/movements', movementData);
      
      logSuccess('Stock Out movement created successfully', {
        movementId: response.data.movementId,
        type: response.data.data.type,
        totalItems: response.data.data.totalItems
      });
      
      return true;
    } catch (error) {
      logError('Failed to create stock out movement', error);
      return false;
    }
  }

  // Test Get All Data
  async testGetAllData() {
    try {
      console.log('\n📊 Testing Get All Data APIs...');

      // Get all categories
      console.log('   📥 Getting all categories...');
      const categoriesResponse = await API.get('/categories');
      logSuccess(`Found ${categoriesResponse.data.data.length} categories`);

      // Get all departments
      console.log('   📥 Getting all departments...');
      const departmentsResponse = await API.get('/departments');
      logSuccess(`Found ${departmentsResponse.data.data.length} departments`);

      // Get all products
      console.log('   📥 Getting all products...');
      const productsResponse = await API.get('/products');
      logSuccess(`Found ${productsResponse.data.data.length} products`);

      // Get all movements
      console.log('   📥 Getting all movements...');
      const movementsResponse = await API.get('/movements');
      logSuccess(`Found ${movementsResponse.data.data.length} movements`);

      return true;
    } catch (error) {
      logError('Failed to get data', error);
      return false;
    }
  }

  // Test Product Quantity Updates
  async testProductQuantityUpdates() {
    try {
      console.log('\n🔄 Testing Product Quantity Updates...');

      // Add quantities
      console.log('   ➕ Adding quantities to product...');
      const addResponse = await API.post('/products/add-quantities', {
        products: [{
          productId: testData.productId,
          quantityToAdd: 10
        }]
      });
      logSuccess('Quantities added', addResponse.data.results[0]);

      // Remove quantities
      console.log('   ➖ Removing quantities from product...');
      const removeResponse = await API.post('/products/remove-quantities', {
        products: [{
          productId: testData.productId,
          quantityToRemove: 3
        }]
      });
      logSuccess('Quantities removed', removeResponse.data.results[0]);

      return true;
    } catch (error) {
      logError('Failed to update product quantities', error);
      return false;
    }
  }

  // Cleanup Test Data
  async cleanup() {
    try {
      console.log('\n🧹 Cleaning up test data...');

      // Delete movements (if any)
      if (testData.movementId) {
        console.log('   🗑️ Deleting movement...');
        try {
          await API.delete(`/movements/${testData.movementId}`);
          logSuccess('Movement deleted');
        } catch (error) {
          console.log('   ℹ️ Could not delete movement (might be older than 24 hours)');
        }
      }

      // Delete product
      if (testData.productId) {
        console.log('   🗑️ Deleting product...');
        await API.delete(`/products/${testData.productId}`);
        logSuccess('Product deleted');
      }

      // Delete category
      if (testData.categoryId) {
        console.log('   🗑️ Deleting category...');
        await API.delete(`/categories/${testData.categoryId}`);
        logSuccess('Category deleted');
      }

      // Delete department
      if (testData.departmentId) {
        console.log('   🗑️ Deleting department...');
        await API.delete(`/departments/${testData.departmentId}`);
        logSuccess('Department deleted');
      }

      return true;
    } catch (error) {
      logError('Cleanup failed', error);
      return false;
    }
  }
}

// Main test runner
async function runCRUDTests() {
  console.log('🚀 Starting CRUD API Tests...');
  console.log('📍 Base URL:', BASE_URL);
  console.log('⏳ Please ensure the server is running on port 3001\n');

  const tester = new CRUDTester();
  const results = {};

  try {
    // Test health first
    results.health = await tester.testHealth();
    if (!results.health) {
      console.log('\n💥 Server is not responding. Please start the server first.');
      process.exit(1);
    }

    await wait(1000);

    // Run CRUD tests
    results.category = await tester.testAddCategory();
    await wait(500);

    results.department = await tester.testAddDepartment();
    await wait(500);

    results.product = await tester.testAddProduct();
    await wait(500);

    results.stockIn = await tester.testAddStockInMovement();
    await wait(500);

    results.stockOut = await tester.testAddStockOutMovement();
    await wait(500);

    results.quantityUpdates = await tester.testProductQuantityUpdates();
    await wait(500);

    results.getAllData = await tester.testGetAllData();
    await wait(500);

    // Cleanup
    results.cleanup = await tester.cleanup();

    // Print summary
    console.log('\n📋 CRUD TEST SUMMARY');
    console.log('===================');
    Object.entries(results).forEach(([test, passed]) => {
      const testName = test.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
      console.log(`${passed ? '✅' : '❌'} ${testName}: ${passed ? 'PASSED' : 'FAILED'}`);
    });

    const allPassed = Object.values(results).every(result => result);
    if (allPassed) {
      console.log('\n🎉 ALL CRUD TESTS PASSED! Your APIs are working correctly.');
    } else {
      console.log('\n⚠️  Some tests failed. Check the logs above for details.');
    }

  } catch (error) {
    console.error('\n💥 Test runner error:', error);
  }
}

// Run tests
runCRUDTests();