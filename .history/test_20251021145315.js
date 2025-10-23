// test-connection.js
require('dotenv').config();
const mongoose = require('mongoose');

const MONGODB_URI = process.env.MONGODB_URI;

console.log('🔗 Testing MongoDB connection...');
console.log('Connection string:', MONGODB_URI ? '✅ Set' : '❌ Missing');

if (!MONGODB_URI) {
  console.log('❌ MONGODB_URI is not set in .env file');
  process.exit(1);
}

// Test the connection
mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('✅ Successfully connected to MongoDB!');
    console.log('📊 Database:', mongoose.connection.name);
    console.log('🏠 Host:', mongoose.connection.host);
    process.exit(0);
  })
  .catch(error => {
    console.log('❌ Failed to connect to MongoDB:');
    console.log('   Error:', error.message);
    process.exit(1);
  });