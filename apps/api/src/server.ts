import { createApp } from './app';
import { connectDatabase } from './config/database';
import { env } from './config/env';

async function bootstrap() {
  try {
    await connectDatabase();
    const app = createApp();
    app.listen(env.port, () => {
      // eslint-disable-next-line no-console
      console.log(`Holstein Enterprise API running on http://localhost:${env.port}/api/v1`);
      // eslint-disable-next-line no-console
      console.log(`Swagger docs available at http://localhost:${env.port}/api/docs`);
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Failed to start Holstein Enterprise API:', err);
    process.exit(1);
  }
}

bootstrap();
