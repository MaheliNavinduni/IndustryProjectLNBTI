// Reads and checks every environment variable once, when the server starts.
// A missing or weak value stops the server with a clear message.
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  DATABASE_URL: z.string().min(1),
  CLIENT_URL: z.url().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  ENCRYPTION_KEY: z.string().min(32, 'must be at least 32 characters'),
  VINTPAY_WEBHOOK_SECRET: z.string().min(16, 'must be at least 16 characters'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  ML_SERVICE_URL: z.url().default('http://localhost:8000'),
  PG_BIN: z.string().default(''),
});

const result = schema.safeParse(process.env);

if (!result.success) {
  console.error('\nThe server cannot start because .env is not complete:');
  for (const issue of result.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  console.error('\nRun "npm run setup" in the backend folder to create .env.\n');
  process.exit(1);
}

export const env = Object.freeze({
  ...result.data,
  isProduction: result.data.NODE_ENV === 'production',
  isTest: result.data.NODE_ENV === 'test',
});
