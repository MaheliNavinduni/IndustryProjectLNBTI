import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { jsonReplacer, ok } from './core/http.js';
import { prisma } from './core/prisma.js';
import { PUBLIC_IMAGES } from './core/uploads.js';
import { forbidden } from './core/errors.js';
import { errorHandler, routeNotFound } from './middleware/errors.js';
import { generalLimit } from './middleware/rateLimit.js';
import { loadModules } from './modules/index.js';

const modules = await loadModules();

export const app = express();

app.set('json replacer', jsonReplacer);
app.disable('x-powered-by');
// How many proxies the hosting provider puts in front of the server. Express
// needs this to find the visitor's real address for the request limits.
app.set('trust proxy', env.PROXY_HOPS);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(generalLimit);
// Keep the exact bytes of the request: payment callbacks are signed over them.
app.use(express.json({ limit: '200kb', verify: (req, res, buffer) => { req.rawBody = buffer.toString('utf8'); } }));
app.use(cookieParser());

// The session cookie is sent automatically by browsers, so a changing request
// that comes from another website is refused (protection against CSRF).
app.use((req, res, next) => {
  const origin = req.get('origin');
  const changesData = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  if (changesData && origin && origin !== env.CLIENT_URL) return next(forbidden('This request came from an unknown website.'));
  return next();
});

// Answers can hold personal information, so no browser or proxy keeps a copy.
app.use('/api', (req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });

app.use('/uploads/products', express.static(PUBLIC_IMAGES, { maxAge: '7d', fallthrough: true }));

app.get('/api/health', async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  ok(res, { status: 'ok', modules: modules.map((module) => module.name) });
});

for (const module of modules) await module.register(app);

app.use(routeNotFound);
app.use(errorHandler);

/** Starts scheduled work such as the daily backup. Called by server.js only. */
export const startJobs = () => modules.forEach((module) => module.startJobs?.());
