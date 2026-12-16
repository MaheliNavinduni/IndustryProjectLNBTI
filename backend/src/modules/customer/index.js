// Customer module - owner: P. G. M. Navinduni (LS04-233024)
import { catalogueRoutes } from './routes/catalogue.routes.js';
import { shopRoutes } from './routes/shop.routes.js';
import { accountRoutes } from './routes/account.routes.js';

export default {
  register(app) {
    app.use('/api/catalogue', catalogueRoutes);
    app.use('/api', shopRoutes);
    app.use('/api/account', accountRoutes);
  },
};
