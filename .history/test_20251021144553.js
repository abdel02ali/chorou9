// test-api.js
const axios = require('axios');

// Configuration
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
  if (data) console.log('   Data:', JSON.stringify(data, null, 2));
};

const logError = (message, error = null) => {
  console.log(`❌ ${message}`);
  if (error) console.log('   Error:', error.response?.data || error.message);
};

const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Test functions
class APITester {
  // Health Check
  async testHealth() {
    try {
      console.log('\n🏥 Testing Health Check...');
      const response = await API.get('/health');
      logSuccess('Health check passed', response.data);
      return true;
    } catch (error) {
      logError('Health check failed', error);
      return false;
    }
  }

  // Department Tests
  async testDepartments() {
    try {
      console.log('\n🏢 Testing Departments API...');

      // Create department
      console.log('   Creating department...');
      const deptData = {
        name: 'Test Department',
        description: 'Test department for API testing',
        icon: '🏢',
        color: '#3b82f6'
      };
      const createResponse = await API.post('/departments', deptData);
      testData.departmentId = createResponse.data.data.id;
      logSuccess('Department created', createResponse.data.data);

      // Get all departments
      console.log('   Getting all departments...');
      const getAllResponse = await API.get('/departments');
      logSuccess(`Found ${getAllResponse.data.data.length} departments`);

      // Get department by ID
      console.log('   Getting department by ID...');
      const getResponse = await API.get(`/departments/${testData.departmentId}`);
      logSuccess('Department retrieved', getResponse.data.data);

      // Update department
      console.log('   Updating department...');
      const updateResponse = await API.put(`/departments/${testData.departmentId}`, {
        name: 'Updated Test Department',
        color: '#ef4444'
      });
      logSuccess('Department updated', updateResponse.data.data);

      // Get department stats
      console.log('   Getting department statistics...');
      const statsResponse = await API.get('/departments/stats/summary');
      logSuccess('Department stats retrieved', statsResponse.data.data);

      return true;
    } catch (error) {
      logError('Department tests failed', error);
      return false;
    }
  }

  // Category Tests
  async testCategories() {
    try {
      console.log('\n📂 Testing Categories API...');

      // Create category
      console.log('   Creating category...');
      const categoryData = {
        name: 'Test Category',
        type: 'custom',
        description: 'Test category for API testing',
        color: '#10b981',
        icon: '📦'
      };
      const createResponse = await API.post('/categories', categoryData);
      testData.categoryId = createResponse.data.data.id;
      logSuccess('Category created', createResponse.data.data);

      // Get all categories
      console.log('   Getting all categories...');
      const getAllResponse = await API.get('/categories');
      logSuccess(`Found ${getAllResponse.data.data.length} categories`);

      // Update category
      console.log('   Updating category...');
      const updateResponse = await API.put(`/categories/${testData.categoryId}`, {
        name: 'Updated Test Category',
        color: '#f59e0b'
      });
      logSuccess('Category updated', updateResponse.data.data);

      return true;
    } catch (error) {
      logError('Category tests failed', error);
      return false;
    }
  }

  // Product Tests
  async testProducts() {
    try {
      console.log('\n📦 Testing Products API...');

      // Create product
      console.log('   Creating product...');
      const productData = {
        name: 'Test Product',
        description: 'Test product for API testing',
        quantity: 100,
        unit: 'pcs',
        primaryCategory: testData.categoryId,
        categories: [testData.categoryId],
        departmentId: testData.departmentId
      };
      const createResponse = await API.post('/products', productData);
      testData.productId = createResponse.data.data.id;
      logSuccess('Product created', createResponse.data.data);

      // Get all products
      console.log('   Getting all products...');
      const getAllResponse = await API.get('/products');
      logSuccess(`Found ${getAllResponse.data.data.length} products`);

      // Get product by ID
      console.log('   Getting product by ID...');
      const getResponse = await API.get(`/products/${testData.productId}`);
      logSuccess('Product retrieved', getResponse.data.data);

      // Update product
      console.log('   Updating product...');
      const updateResponse = await API.put(`/products/${testData.productId}`, {
        name: 'Updated Test Product',
        description: 'Updated description'
      });
      logSuccess('Product updated', updateResponse.data.data);

      // Add quantities
      console.log('   Adding quantities to product...');
      const addQuantitiesResponse = await API.post('/products/add-quantities', {
        products: [{
          productId: testData.productId,
          quantityToAdd: 50
        }]
      });
      logSuccess('Quantities added', addQuantitiesResponse.data);

      // Remove quantities
      console.log('   Removing quantities from product...');
      const removeQuantitiesResponse = await API.post('/products/remove-quantities', {
        products: [{
          productId: testData.productId,
          quantityToRemove: 25
        }]
      });
      logSuccess('Quantities removed', removeQuantitiesResponse.data);

      return true;
    } catch (error) {
      logError('Product tests failed', error);
      return false;
    }
  }

  // Movement Tests
  async testMovements() {
    try {
      console.log('\n🔄 Testing Movements API...');

      // Create stock_in movement
      console.log('   Creating stock_in movement...');
      const movementData = {
        type: 'stock_in',
        stockManager: 'Test Manager',
        departmentId: testData.departmentId,
        supplier: 'Test Supplier',
        notes: 'Test stock in movement',
        products: [{
          productId: testData.productId,
          quantity: 20,
          unitPrice: 10.5
        }]
      };
      const createResponse = await API.post('/movements', movementData);
      testData.movementId = createResponse.data.movementId;
      logSuccess('Movement created', createResponse.data.data);

      // Get all movements
      console.log('   Getting all movements...');
      const getAllResponse = await API.get('/movements');
      logSuccess(`Found ${getAllResponse.data.data.length} movements`);

      // Get movement by ID
      console.log('   Getting movement by ID...');
      const getResponse = await API.get(`/movements/${testData.movementId}`);
      logSuccess('Movement retrieved', getResponse.data.data);

      // Get recent movements
      console.log('   Getting recent movements...');
      const recentResponse = await API.get('/movements/recent?limit=3');
      logSuccess(`Found ${recentResponse.data.data.length} recent movements`);

      // Get movements by department
      console.log('   Getting movements by department...');
      const deptResponse = await API.get(`/movements/department/${testData.departmentId}`);
      logSuccess('Department movements retrieved', deptResponse.data.data);

      // Get movement statistics
      console.log('   Getting movement statistics...');
      const statsResponse = await API.get('/movements/stats/overview?period=month');
      logSuccess('Movement stats retrieved', statsResponse.data.data);

      // Check if movement can be deleted
      console.log('   Checking if movement can be deleted...');
      const canDeleteResponse = await API.get(`/movements/${testData.movementId}/can-delete`);
      logSuccess('Deletion check completed', canDeleteResponse.data.data);

      return true;
    } catch (error) {
      logError('Movement tests failed', error);
      return false;
    }
  }

  // Dashboard Tests
  async testDashboard() {
    try {
      console.log('\n📊 Testing Dashboard API...');

      // Get dashboard stats
      console.log('   Getting dashboard statistics...');
      const statsResponse = await API.get('/dashboard/stats?period=daily');
      logSuccess('Dashboard stats retrieved', statsResponse.data.data);

      // Get recent movements
      console.log('   Getting dashboard recent movements...');
      const recentResponse = await API.get('/dashboard/recent-movements?limit=5');
      logSuccess(`Found ${recentResponse.data.data.length} recent movements`);

      // Get out of stock products
      console.log('   Getting out of stock products...');
      const outOfStockResponse = await API.get('/dashboard/out-of-stock');
      logSuccess(`Found ${outOfStockResponse.data.data.length} out of stock products`);

      // Get low stock products
      console.log('   Getting low stock products...');
      const lowStockResponse = await API.get('/dashboard/low-stock?threshold=10');
      logSuccess(`Found ${lowStockResponse.data.data.length} low stock products`);

      return true;
    } catch (error) {
      logError('Dashboard tests failed', error);
      return false;
    }
  }

  // Cleanup (delete test data)
  async cleanup() {
    try {
      console.log('\n🧹 Cleaning up test data...');

      // Delete movement
      if (testData.movementId) {
        console.log('   Deleting movement...');
        await API.delete(`/movements/${testData.movementId}`);
        logSuccess('Movement deleted');
      }

      // Delete product
      if (testData.productId) {
        console.log('   Deleting product...');
        await API.delete(`/products/${testData.productId}`);
        logSuccess('Product deleted');
      }

      // Delete category
      if (testData.categoryId) {
        console.log('   Deleting category...');
        await API.delete(`/categories/${testData.categoryId}`);
        logSuccess('Category deleted');
      }

      // Delete department
      if (testData.departmentId) {
        console.log('   Deleting department...');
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
async function runTests() {
  console.log('🚀 Starting API Tests...');
  console.log('📍 Base URL:', BASE_URL);
  console.log('⏳ Please ensure the server is running on port 3001\n');

  const tester = new APITester();
  const results = {
    health: false,
    departments: false,
    categories: false,
    products: false,
    movements: false,
    dashboard: false,
    cleanup: false
  };

  try {
    // Test health check first
    results.health = await tester.testHealth();
    if (!results.health) {
      console.log('\n💥 Server is not responding. Please start the server first.');
      process.exit(1);
    }

    await wait(1000);

    // Run tests in sequence
    results.departments = await tester.testDepartments();
    await wait(500);

    results.categories = await tester.testCategories();
    await wait(500);

    results.products = await tester.testProducts();
    await wait(500);

    results.movements = await tester.testMovements();
    await wait(500);

    results.dashboard = await tester.testDashboard();
    await wait(500);

    // Cleanup
    results.cleanup = await tester.cleanup();

    // Print summary
    console.log('\n📋 TEST SUMMARY');
    console.log('===============');
    Object.entries(results).forEach(([test, passed]) => {
      console.log(`${passed ? '✅' : '❌'} ${test}: ${passed ? 'PASSED' : 'FAILED'}`);
    });

    const allPassed = Object.values(results).every(result => result);
    if (allPassed) {
      console.log('\n🎉 ALL TESTS PASSED! Your API is working correctly.');
    } else {
      console.log('\n⚠️  Some tests failed. Check the logs above for details.');
    }

  } catch (error) {
    console.error('\n💥 Test runner error:', error);
  }
}

// Run tests
runTests();