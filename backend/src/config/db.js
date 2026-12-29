const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

/**
 * Connects to MongoDB.
 * - MONGO_URI set  -> connects to it (local install / Atlas).
 * - MONGO_URI empty (development only) -> starts an embedded MongoDB whose
 *   data is persisted in backend/.data/db, so no installation is needed.
 */
async function connectDB() {
  let uri = env.mongoUri;

  if (!uri) {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const dbPath = path.join(__dirname, '..', '..', '.data', 'db');
    fs.mkdirSync(dbPath, { recursive: true });
    memoryServer = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger', dbName: 'cakeshop', port: 27018 },
    });
    uri = memoryServer.getUri('cakeshop');
    console.log('[db] MONGO_URI not set - using embedded development MongoDB (.data/db)');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  env.resolvedMongoUri = uri;
  console.log('[db] connected');
  return uri;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop({ doCleanup: false });
}

module.exports = { connectDB, disconnectDB };
