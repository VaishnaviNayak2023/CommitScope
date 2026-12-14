import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

mongoose.set('strictQuery', true);

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => logger.info('MongoDB connected'));
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
  mongoose.connection.on('error', (error) => logger.error({ err: error }, 'MongoDB connection error'));
}

/**
 * Connects to MongoDB when MONGODB_URI is configured.
 * Public GitHub analysis stays available if the database is down; account
 * features respond with 503 SERVICE_UNAVAILABLE instead of crashing the API.
 */
export async function connectDatabase(): Promise<boolean> {
  if (!env.databaseConfigured) {
    logger.warn('MONGODB_URI is not set - account features are disabled (public analysis still works).');
    return false;
  }

  registerConnectionListeners();

  try {
    await mongoose.connect(env.MONGODB_URI as string, {
      serverSelectionTimeoutMS: 8_000,
      maxPoolSize: 10,
      autoIndex: !env.isProduction,
    });
    return true;
  } catch (error) {
    logger.error({ err: error }, 'Unable to connect to MongoDB');
    if (env.isProduction) throw error;
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}
