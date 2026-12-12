import dns from 'dns';
import mongoose from 'mongoose';
import { env } from './env';

let supportsTransactions = false;

export async function connectDatabase(uri = env.mongodbUri): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }
  mongoose.set('strictQuery', true);
  let conn: typeof mongoose;
  try {
    conn = await mongoose.connect(uri, {
      autoIndex: !env.isProduction,
    });
  } catch (err) {
    const code = (err as { code?: string; syscall?: string })?.code;
    const syscall = (err as { syscall?: string })?.syscall;
    if (uri.startsWith('mongodb+srv://') && syscall === 'querySrv' && (code === 'ECONNREFUSED' || code === 'ETIMEOUT')) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      conn = await mongoose.connect(uri, {
        autoIndex: !env.isProduction,
      });
    } else {
      throw err;
    }
  }

  try {
    const admin = conn.connection.db?.admin();
    const status = await admin?.command({ hello: 1 });
    supportsTransactions = Boolean(status?.setName || status?.msg === 'isdbgrid');
  } catch {
    supportsTransactions = false;
  }

  return conn;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

export function isTransactionSupported(): boolean {
  return supportsTransactions;
}
