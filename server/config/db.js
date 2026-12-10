import mongoose from 'mongoose';
import { env } from './env.js';

function resolveDbName(uri) {
  if (!uri || !uri.includes('://')) return 'meetflow';
  const afterScheme = uri.split('://')[1];
  const afterAt = afterScheme.includes('@') ? afterScheme.split('@')[1] : afterScheme;
  const slashIdx = afterAt.indexOf('/');
  if (slashIdx === -1) return 'meetflow';
  const pathAndQuery = afterAt.slice(slashIdx + 1);
  const dbName = pathAndQuery.split('?')[0].trim();
  return dbName || 'meetflow';
}

export async function connectDB(uri = env.mongodbUri) {
  if (!uri) {
    throw new Error('MONGODB_URI is not configured. Check server/.env.');
  }

  const dbName = resolveDbName(uri);
  const conn = await mongoose.connect(uri, {
    dbName,
    serverSelectionTimeoutMS: 10000,
  });

  console.log(`[MongoDB] Connected to database "${conn.connection.name}"`);
  return conn;
}
