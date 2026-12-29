const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const compression = require('compression');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const flash = require('connect-flash');
const expressLayouts = require('express-ejs-layouts');
const swaggerUi = require('swagger-ui-express');

const env = require('./config/env');
const swaggerSpec = require('./config/swagger');
const apiRoutes = require('./api/routes');
const adminRoutes = require('./admin/routes');
const orderController = require('./api/controllers/order.controller');
const { notFound, errorHandler } = require('./middlewares/error');

const ROOT = path.join(__dirname, '..');
const modules = (...p) => path.join(ROOT, 'node_modules', ...p);

/** Build the Express app. Called after the database is connected (the session store needs it). */
function createApp() {
  const app = express();
  if (env.isProd) app.set('trust proxy', 1);

  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));
  app.use(expressLayouts);
  app.set('layout', 'admin/layout');

  app.use(
    helmet({
      contentSecurityPolicy: false, // admin pages use small inline scripts
      crossOriginResourcePolicy: { policy: 'cross-origin' }, // the storefront (other origin) loads /uploads images
    })
  );
  // Never compress the live notification stream, or events would be buffered.
  app.use(compression({ filter: (req, res) => !req.path.endsWith('/notifications/stream') && compression.filter(req, res) }));
  if (!env.isProd) app.use(morgan('dev', { skip: (req) => /^\/(uploads|seed|admin-assets|vendor)\//.test(req.path) }));

  // ---- Static files --------------------------------------------------------
  app.use('/uploads', express.static(path.join(ROOT, 'public', 'uploads'), { maxAge: '30d' }));
  app.use('/seed', express.static(path.join(ROOT, 'public', 'seed'), { maxAge: '1d' }));
  app.use('/admin-assets', express.static(path.join(ROOT, 'public', 'admin')));
  app.use('/vendor/lucide', express.static(modules('lucide', 'dist', 'umd')));
  app.use('/vendor/chart', express.static(modules('chart.js', 'dist')));
  app.use('/vendor/sortable', express.static(modules('sortablejs')));
  app.use('/vendor/quill', express.static(modules('quill', 'dist')));

  // Razorpay webhook needs the raw body for signature verification, so it is mounted before the JSON parser.
  app.post('/api/v1/payments/webhook', express.raw({ type: '*/*', limit: '1mb' }), orderController.webhook);

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb', parameterLimit: 5000 }));

  // ---- Public API + docs ---------------------------------------------------
  const allowedOrigins = [env.clientUrl, ...(env.isProd ? [] : ['http://localhost:3000', 'http://127.0.0.1:3000'])];
  app.use('/api', cors({ origin: allowedOrigins, allowedHeaders: ['Content-Type', 'Authorization', 'X-Order-Token'] }));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, { customSiteTitle: 'Cake Shop API Docs' }));
  app.get('/api/docs.json', (_req, res) => res.json(swaggerSpec));
  app.use('/api/v1', apiRoutes);

  // ---- Admin panel (session based) ----------------------------------------
  app.use(
    '/admin',
    session({
      name: 'bakery.admin',
      secret: env.sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({ mongoUrl: env.resolvedMongoUri, collectionName: 'admin_sessions', ttl: 60 * 60 * 24 * 7 }),
      cookie: { httpOnly: true, sameSite: 'lax', secure: env.isProd, maxAge: 1000 * 60 * 60 * 24 * 7 },
    }),
    flash(),
    adminRoutes
  );

  app.get('/', (_req, res) => res.json({ name: 'Cake Shop API', docs: '/api/docs', admin: '/admin' }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
