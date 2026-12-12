import { createApp } from '../src/app';
import { connectDatabase } from '../src/config/database';

const app = createApp();
let connectPromise: Promise<unknown> | null = null;

export default async function handler(req: unknown, res: unknown) {
  if (!connectPromise) {
    connectPromise = connectDatabase().catch((err) => {
      connectPromise = null;
      throw err;
    });
  }
  await connectPromise;
  return (app as unknown as (request: unknown, response: unknown) => unknown)(req, res);
}
