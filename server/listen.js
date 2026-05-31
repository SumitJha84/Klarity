/**
 * Local / long-running server entry. Use: `node listen.js` or `npm run start`.
 * (Vercel uses api/index.js via server/index.js re-export — do not listen there.)
 */
const { loadEnvFiles } = require('./lib/loadEnvFiles');
loadEnvFiles();

require('express');

const createApp = require('./createApp');
const { connectDB } = require('./lib/db');

const { server } = createApp();

connectDB()
  .then(() => {
    console.log('✅ MongoDB connected');
    const PORT = process.env.PORT || 5001;
    server.listen(PORT, () => {
      console.log(`🚀 KDG Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err.message);
    const PORT = process.env.PORT || 5001;
    server.listen(PORT, () => {
      console.log(`🚀 KDG Server running on port ${PORT} (without DB)`);
    });
  });
