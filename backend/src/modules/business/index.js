// Business Manager module - owner: I. D. Movindi Disalma (LS04-233018)
import { businessRoutes } from './routes/business.routes.js';
import { historyRoutes } from './routes/history.routes.js';

export default {
  register(app) {
    app.use('/api/business', businessRoutes);
    app.use('/api/business', historyRoutes);
  },
};
