// Sales / Order Staff module - owner: W. A. Rashandi Tharushika (LS04-233046)
import { salesRoutes } from './routes/sales.routes.js';

export default {
  register(app) {
    app.use('/api/sales', salesRoutes);
  },
};
