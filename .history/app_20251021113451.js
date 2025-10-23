// app.js
const mongoose = require('mongoose');

// MongoDB connection URI
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/stock_inventory';

// Connection options
const connectionOptions = {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  serverSelectionTimeoutMS: 5000, // Timeout after 5 seconds
  socketTimeoutMS: 45000, // Close sockets after 45 seconds of inactivity
};

// Function to test MongoDB connection
async function testMongoDBConnection() {
  console.log('🔌 Attempting to connect to MongoDB...');
  console.log(`📡 Connection URI: ${MONGODB_URI}`);
  
  try {
    // Attempt connection
    await mongoose.connect(MONGODB_URI, connectionOptions);
    
    console.log('✅ MongoDB connected successfully!');
    console.log(`🏠 Host: ${mongoose.connection.host}`);
    console.log(`🗄️  Database: ${mongoose.connection.name}`);
    console.log(`📊 Ready State: ${getReadyStateDescription(mongoose.connection.readyState)}`);
    
    // Test basic database operations
    await testDatabaseOperations();
    
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    console.log('\n🔧 Troubleshooting tips:');
    console.log('1. Make sure MongoDB is running locally or the Atlas connection string is correct');
    console.log('2. Check if the database name is correct');
    console.log('3. Verify network connectivity');
    console.log('4. Check authentication credentials if required');
    
    process.exit(1);
  }
}

// Function to test basic database operations
async function testDatabaseOperations() {
  try {
    console.log('\n🧪 Testing database operations...');
    
    // Get database stats
    const db = mongoose.connection.db;
    const stats = await db.admin().serverStatus();
    console.log(`📈 MongoDB version: ${stats.version}`);
    
    // List collections
    const collections = await db.listCollections().toArray();
    console.log(`📂 Collections in database: ${collections.length}`);
    
    if (collections.length > 0) {
      console.log('📋 Collection names:');
      collections.forEach(collection => {
        console.log(`   - ${collection.name}`);
      });
    } else {
      console.log('📝 No collections found (this is normal for a new database)');
    }
    
    // Test a simple ping
    const pingResult = await db.admin().ping();
    console.log(`🏓 Database ping: ${pingResult.ok === 1 ? 'SUCCESS' : 'FAILED'}`);
    
  } catch (error) {
    console.log('⚠️  Some database operations failed (this might be normal for a new database):', error.message);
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
mongoose.connection.on('connected', () => {
  console.log('🔗 MongoDB event: connected');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB event: error -', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('🔌 MongoDB event: disconnected');
});

mongoose.connection.on('reconnected', () => {
  console.log('🔄 MongoDB event: reconnected');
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
  console.log('🚀 Starting MongoDB Connection Test\n');
  
  await testMongoDBConnection();
  
  // Keep the connection open for a while to observe events
  console.log('\n⏰ Keeping connection open for 10 seconds to observe events...');
  console.log('💡 Press Ctrl+C to exit early\n');
  
  setTimeout(async () => {
    console.log('\n⏰ Time\'s up! Closing connection...');
    await mongoose.connection.close();
    console.log('✅ Test completed successfully!');
    process.exit(0);
  }, 10000);
}

// Run the main function
main().catch(error => {
  console.error('💥 Unhandled error:', error);
  process.exit(1);
});