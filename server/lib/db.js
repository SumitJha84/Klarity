const mongoose = require('mongoose');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/kdg';

/** Options tuned for MongoDB Atlas from Vercel (serverless, TLS). */
const CONNECT_OPTS = {
  serverSelectionTimeoutMS: 12_000,
  connectTimeoutMS: 10_000,
  socketTimeoutMS: 45_000,
  retryWrites: true,
  w: 'majority',
};

/** Reuse connection across Vercel serverless invocations (warm). */
async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (mongoose.connection.readyState === 2) {
    await new Promise((resolve, reject) => {
      mongoose.connection.once('connected', resolve);
      mongoose.connection.once('error', reject);
    });
    return mongoose.connection;
  }
  await mongoose.connect(MONGODB_URI, CONNECT_OPTS);
  return mongoose.connection;
}

module.exports = { connectDB, MONGODB_URI };
