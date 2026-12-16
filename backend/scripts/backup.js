// Makes one backup from the command line: npm run db:backup
import { createBackup } from '../src/modules/admin/services/backup.service.js';
import { prisma } from '../src/core/prisma.js';

try {
  const backup = await createBackup('manual');
  console.log(`Saved storage/backups/${backup.name} (${Math.round(backup.size / 1024)} KB)`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
