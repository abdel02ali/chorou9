// app.js
const mongoose = require('mongoose');

// MongoDB Atlas connection URI
// Replace with your actual Atlas connection string
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://abdo:Sofra2025@cluster0.4slw4bp.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';

// Connection options for MongoDB Atlas
const connectionOptions = {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  serverSelectionTimeoutMS: 10000, // Increased timeout for Atlas
  socketTimeoutMS: 45000,
  maxPoolSize: 10, // Maximum number of sockets in the connection pool
};

// Function to test MongoDB Atlas connection
async function testMongoDBConnection() {
  console.log('🌐 Attempting to connect to MongoDB Atlas...');
  console.log('📡 This might take a few seconds...\n');
  
  // Mask the password in the log for security
  const maskedUri = MONGODB_URI.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@');
  console.log(`🔗 Connection URI: ${maskedUri}`);
  
  try {
    // Attempt connection
    const startTime = Date.now();
    await mongoose.connect(MONGODB_URI, connectionOptions);
    const connectionTime = Date.now() - startTime;
    
    console.log('\n✅ MongoDB Atlas connected successfully!');
    console.log(`⏱️  Connection established in ${connectionTime}ms`);
    console.log(`🏠 Cluster: ${mongoose.connection.client.s.options.srvHost}`);
    console.log(`🗄️  Database: ${mongoose.connection.name}`);
    console.log(`📊 Ready State: ${getReadyStateDescription(mongoose.connection.readyState)}`);
    
    // Test basic database operations
    await testDatabaseOperations();
    
  } catch (error) {
    console.error('\n❌ MongoDB Atlas connection failed:', error.message);
    console.log('\n🔧 MongoDB Atlas Troubleshooting tips:');
    console.log('1. ✅ Check your internet connection');
    console.log('2. ✅ Verify your Atlas connection string is correct');
    console.log('3. ✅ Make sure your IP is whitelisted in Atlas');
    console.log('4. ✅ Check if your Atlas cluster is running');
    console.log('5. ✅ Verify your username and password');
    console.log('6. ✅ Ensure the database name is correct');
    console.log('\n📝 How to get your Atlas connection string:');
    console.log('   - Go to MongoDB Atlas dashboard');
    console.log('   - Click on "Connect" for your cluster');
    console.log('   - Choose "Connect your application"');
    console.log('   - Copy the connection string');
    console.log('\n💡 Example connection string format:');
    console.log('   mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/databaseName?retryWrites=true&w=majority');
    
    process.exit(1);
  }
}

// Function to test basic database operations
async function testDatabaseOperations() {
  try {
    console.log('\n🧪 Testing database operations...');
    
    const db = mongoose.connection.db;
    
    // Get server info
    const serverStatus = await db.admin().serverStatus();
    console.log(`📈 MongoDB version: ${serverStatus.version}`);
    console.log(`🔧 Storage engine: ${serverStatus.storageEngine?.name}`);
    
    // List all collections
    const collections = await db.listCollections().toArray();
    console.log(`\n📂 Collections found: ${collections.length}`);
    
    if (collections.length > 0) {
      console.log('📋 Collection names:');
      collections.forEach((collection, index) => {
        console.log(`   ${index + 1}. ${collection.name} (Type: ${collection.type})`);
      });
    } else {
      console.log('💡 No collections found - this is normal for a new database');
      console.log('   Your database is ready to use!');
    }
    
    // Test ping command
    const pingResult = await db.admin().ping();
    console.log(`\n🏓 Database ping: ${pingResult.ok === 1 ? 'SUCCESS ✅' : 'FAILED ❌'}`);
    
    // Get database stats
    const stats = await db.stats();
    console.log(`\n📊 Database stats:`);
    console.log(`   - Collections: ${stats.collections}`);
    console.log(`   - Documents: ${stats.objects}`);
    console.log(`   - Data size: ${(stats.dataSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`   - Storage size: ${(stats.storageSize / 1024 / 1024).toFixed(2)} MB`);
    
    console.log('\n🎉 All tests passed! Your MongoDB Atlas connection is working perfectly!');
    
  } catch (error) {
    console.log('⚠️  Some database operations failed:', error.message);
    console.log('💡 This might be normal due to permissions or empty database');
  }
}

// Helper function to get ready state description
function getReadyStateDescription(readyState) {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  return states[readyState] || 'unknown';
}

// Handle connection events
mongoose.connection.on('connecting', () => {
  console.log('🔄 MongoDB event: connecting to Atlas...');
});

mongoose.connection.on('connected', () => {
  console.log('🔗 MongoDB event: connected to Atlas');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB event: error -', err.message);
});

mongoose.connection.on('disconnected', () => {
  console.log('🔌 MongoDB event: disconnected from Atlas');
});

mongoose.connection.on('reconnected', () => {
  console.log('🔄 MongoDB event: reconnected to Atlas');
});

// Handle application termination
process.on('SIGINT', async () => {
  console.log('\n👋 Received SIGINT, closing MongoDB connection...');
  await mongoose.connection.close();
  console.log('✅ MongoDB connection closed gracefully');
  process.exit(0);
});

// Main execution
async function main() {
  console.log('🚀 Starting MongoDB Atlas Connection Test\n');
  console.log('📍 Testing remote MongoDB Atlas connection\n');
  
  await testMongoDBConnection();
  
  // Keep the connection open to observe
  console.log('\n⏰ Keeping connection open for 15 seconds...');
  console.log('💡 Press Ctrl+C to exit early');
  console.log('🔍 Observe the connection events above\n');
  
  setTimeout(async () => {
    console.log('\n⏰ Test completed! Closing connection...');
    await mongoose.connection.close();
    console.log('✅ Connection closed. Your Atlas setup is ready!');
    process.exit(0);
  }, 15000);
}

// Run the main function
main().catch(error => {
  console.error('💥 Unhandled error:', error);
  process.exit(1);
});