// Creates the tables of the test database: npm run test:db
import { execSync } from 'node:child_process';

if (!/test/.test(new URL(process.env.DATABASE_URL).pathname)) {
  console.error('The test database must have "test" in its name.');
  process.exit(1);
}
execSync('npx prisma migrate deploy', { stdio: 'inherit' });
