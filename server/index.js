/**
 * Default module for this package on Vercel: must export the serverless handler.
 * Local dev: run `node listen.js` or `npm start` (see package.json).
 */
const { loadEnvFiles } = require('./lib/loadEnvFiles');
loadEnvFiles();

// Satisfies Vercel "Express" static analysis and keeps a single entry shape.
require('express');

module.exports = require('./api/index');
