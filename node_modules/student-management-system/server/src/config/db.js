import mongoose from 'mongoose';
import { env } from './env.js';

export const DEFAULT_DB_NAME = 'management';

/**
 * Checks whether a MongoDB URI already specifies a database name.
 * Supports both mongodb:// (including multi-host replica sets) and mongodb+srv:// URIs.
 */
export function extractDbNameFromUri(uri) {
  const withoutScheme = uri.trim().replace(/^mongodb(\+srv)?:\/\//i, '');
  const withoutQuery = withoutScheme.split('?')[0];
  const slashIndex = withoutQuery.indexOf('/');
  if (slashIndex === -1) return '';
  return withoutQuery.slice(slashIndex + 1).trim();
}

export async function connectDB(uri = env.MONGODB_URI, fallbackDbName = DEFAULT_DB_NAME) {
  if (!uri || !uri.trim()) {
    throw new Error(
      'MONGODB_URI environment variable is required. Set it in server/.env before starting or seeding.'
    );
  }

  const trimmedUri = uri.trim();
  const explicitDbName = extractDbNameFromUri(trimmedUri);
  const options = explicitDbName ? {} : { dbName: fallbackDbName };

  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(trimmedUri, options);
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
