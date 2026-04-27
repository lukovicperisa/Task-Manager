import dotenv from 'dotenv';
import path from 'path';

// Load .env from server root
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

export const PORT = parseInt(process.env.PORT ?? '3001', 10);

export const NODE_ENV = process.env.NODE_ENV ?? 'development';

export const DB_PATH = process.env.DB_PATH ?? './kanban.db';

const DEV_JWT_SECRET = 'dev_secret_do_not_use_in_production_32chars';

export const JWT_SECRET = (() => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (NODE_ENV === 'production') {
      throw new Error('JWT_SECRET environment variable is required in production');
    }
    console.warn(
      '[WARNING] JWT_SECRET not set. Using insecure development default. Set JWT_SECRET in .env for production.',
    );
    return DEV_JWT_SECRET;
  }
  if (secret.length < 32) {
    console.warn('[WARNING] JWT_SECRET should be at least 32 characters for security.');
  }
  return secret;
})();
