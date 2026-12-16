// Payments shared by the Customer and Sales modules, with the VINT Pay sandbox.
//
//   vintpay/   the fictional gateway. It imitates an outside company, so it
//              keeps its own table and talks to the shop only by signed callback.
//   services/  the shop's side: payment attempts, callbacks and verification.
//
// To use a real gateway one day, replace the vintpay folder. The shop's side
// needs only createSession, queryTransaction and cancelSession.
import * as gateway from './vintpay/gateway.service.js';
import { gatewayRoutes } from './vintpay/gateway.routes.js';
import { paymentRoutes } from './routes/payment.routes.js';
import { receiveCallback } from './services/callback.service.js';

export default {
  register(app) {
    gateway.onCallback(receiveCallback);
    app.use('/api/vintpay', gatewayRoutes);
    app.use('/api', paymentRoutes);
  },
};
