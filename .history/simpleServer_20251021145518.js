// simple-server.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const MONGODB_URI = process.env.MONGODB_URI;

console.log('🚀 Starting simple server...');

if (!MONGODB_URI) {
  console.log('❌ MONGODB_URI is missing from .env file');
  process.exit(1);
}

console.log('📡 Connecting to MongoDB...');

mongoose.connect(MONGODB_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB!');
    console.log('📊 Database:', mongoose.connection.name);
    
    // Simple health endpoint
    app.get('/health', (req, res) => {
      res.json({
        status: 'OK',
        database: 'connected',
        message: 'Server is running!',
        timestamp: new Date().toISOString()
      });
    });
    
    // Test endpoint
    app.get('/api/test', (req, res) => {
      res.json({ message: 'API is working!' });
    });
    
    const PORT = 3001;
    app.listen(PORT, () => {
      console.log(`🎉 Server running on http://localhost:${PORT}`);
      console.log('📍 Health check: http://localhost:3001/health');
      console.log('📍 Test API: http://localhost:3001/api/test');
    });
  })
  .catch(error => {
    console.log('❌ Failed to connect to MongoDB:');
    console.log('   Error:', error.message);
    console.log('\n💡 Troubleshooting tips:');
    console.log('1. Check your password in .env file');
    console.log('2. Make sure your IP is whitelisted in MongoDB Atlas');
    console.log('3. Check if your cluster is running');
    process.exit(1);
  });