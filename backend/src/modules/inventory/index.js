// Inventory Manager module - owner: K. A. Samindi Tharinsa (LS04-233016)
import { inventoryRoutes } from './routes/inventory.routes.js';

export default {
  register(app) {
    app.use('/api/inventory', inventoryRoutes);
  },
};
