// System Administrator module - owner: Yasali Edirimanna (LS04-233057)
import cron from 'node-cron';
import { attachUser } from './middleware/auth.js';
import { authRoutes } from './routes/auth.routes.js';
import { adminRoutes } from './routes/admin.routes.js';
import { backupIfOlderThanADay, createBackup } from './services/backup.service.js';

export default {
  register(app) {
    // Runs before every route in every module, so req.user is always ready.
    app.use(attachUser);
    app.use('/api/auth', authRoutes);
    app.use('/api/admin', adminRoutes);
  },

  startJobs() {
    const run = (task) => task().catch((error) => console.error('Scheduled backup failed:', error.message));
    cron.schedule('0 2 * * *', () => run(() => createBackup('daily')), { timezone: 'Asia/Colombo' });
    // A laptop is usually off at 2 a.m., so catch up when the server starts.
    run(backupIfOlderThanADay);
  },
};
