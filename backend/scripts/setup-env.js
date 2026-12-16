// Creates .env from .env.example and fills in random secrets.
// Run with: npm run setup
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

if (existsSync('.env')) {
  console.log('.env already exists, so nothing was changed.');
} else {
  copyFileSync('.env.example', '.env');
  let text = readFileSync('.env', 'utf8');
  for (const name of ['JWT_SECRET', 'ENCRYPTION_KEY', 'VINTPAY_WEBHOOK_SECRET']) {
    text = text.replace(`${name}=`, `${name}=${randomBytes(48).toString('hex')}`);
  }
  writeFileSync('.env', text);
  console.log('Created .env with new random secrets.');
  console.log('Next: open .env and replace YOUR_POSTGRES_PASSWORD with your PostgreSQL password.');
}
