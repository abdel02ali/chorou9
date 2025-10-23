// test-connection.js
const mongoose = require('mongoose');

async function testConnection() {
  console.log('🔌 Testing MongoDB Atlas connection...\n');

  // Your Atlas connection string should look like:
  // mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/stock_inventory?retryWrites=true&w=majority
  const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://abdo:Sofra2025@cluster0.4slw4bp.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';

  // Mask the password for security
  const maskedUri = MONGODB_URI.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
  console.log(`📡 Connection URI: ${maskedUri}`);

  try {
    // Set connection options
    const options = {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    };

    console.log('\n🔄 Attempting to connect...');
    
    await mongoose.connect(MONGODB_URI, options);
    
    console.log('✅ Successfully connected to MongoDB Atlas!');
    console.log(`🏠 Host: ${mongoose.connection.host}`);
    console.log(`🗄️ Database: ${mongoose.connection.name}`);

    // Test a simple query
    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log(`📂 Collections found: ${collections.length}`);

    await mongoose.connection.close();
    console.log('\n🎉 Connection test passed! Your MongoDB Atlas is working correctly.');

  } catch (error) {
    console.error('\n❌ Connection failed:', error.message);
    console.log('\n🔧 Troubleshooting steps:');
    console.log('1. Check your Atlas connection string');
    console.log('2. Make sure your IP is whitelisted in Atlas');
    console.log('3. Verify your username and password');
    console.log('4. Check if your cluster is running');
    console.log('5. Ensure network connectivity');
    
    process.exit(1);
  }
}

testConnection();