import mongoose, { ClientSession } from 'mongoose';
import { isTransactionSupported } from '../config/database';

/**
 * Runs an operation inside a MongoDB transaction when connected to a replica set / Atlas.
 * Falls back cleanly on standalone MongoDB instances used in local development without replica sets.
 */
export async function withTransaction<T>(fn: (session: ClientSession | null) => Promise<T>): Promise<T> {
  if (!isTransactionSupported()) {
    return fn(null);
  }
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}
