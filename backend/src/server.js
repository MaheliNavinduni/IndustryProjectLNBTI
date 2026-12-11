import { env } from './config/env.js';
import { app, startJobs } from './app.js';
import { prisma } from './core/prisma.js';

try {
  await prisma.$connect();
} catch (error) {
  console.error('\nCannot connect to PostgreSQL. Check that it is running and that DATABASE_URL in .env is correct.');
  console.error(error.message);
  process.exit(1);
}

const server = app.listen(env.PORT, () => {
  console.log(`VINT Wine API is running on http://localhost:${env.PORT}`);
  startJobs();
});

const stop = () => server.close(() => prisma.$disconnect().then(() => process.exit(0)));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
