// quick-test.js
require('dotenv').config();
const axios = require('axios');

const BASE_URL = 'http://localhost:3001';

async function quickTest() {
  console.log('🧪 Quick API Test\n');
  
  try {
    // Test health endpoint
    console.log('1. Testing health endpoint...');
    const health = await axios.get(`${BASE_URL}/health`);
    console.log('✅ Health:', health.data);
    
    // Test if we can connect to database
    if (health.data.database === 'connected') {
      console.log('🎉 Server is running and connected to database!');
    } else {
      console.log('⚠️ Server running but database not connected');
    }
    
  } catch (error) {
    console.error('❌ Server is not running or not accessible');
    console.error('   Error:', error.message);
  }
}

quickTest();