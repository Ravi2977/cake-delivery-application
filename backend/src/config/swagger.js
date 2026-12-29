const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');
const env = require('./env');

/** OpenAPI spec assembled from the YAML files in src/docs. Served at /api/docs. */
const spec = swaggerJsdoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Cake Shop API',
      version: '1.0.0',
      description:
        'REST API for the bakery storefront (Next.js).\n\n' +
        '**Response envelope** - success: `{ success: true, data, meta? }`, error: `{ success: false, message, details? }`.\n\n' +
        '**Customer auth** - send `Authorization: Bearer <token>` from `/auth/login`.\n\n' +
        '**Guest orders** - endpoints under `/orders/{orderNo}` also accept the `accessToken` returned when the order was created, as `X-Order-Token` header or `?t=` query.',
    },
    servers: [{ url: `${env.appUrl}/api/v1`, description: 'Current server' }],
    tags: [
      { name: 'Content', description: 'Settings, landing page, blog, pages' },
      { name: 'Catalogue', description: 'Categories, products, reviews, delivery check' },
      { name: 'Account', description: 'Customer registration, login and profile' },
      { name: 'Cake Builder', description: 'Build your own cake' },
      { name: 'Orders', description: 'Quote, checkout, payment and tracking' },
    ],
  },
  // swagger-jsdoc globs need forward slashes, also on Windows
  apis: [path.join(__dirname, '..', 'docs', '*.yaml').split(path.sep).join('/')],
});

module.exports = spec;
