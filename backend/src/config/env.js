require('dotenv').config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT) || 5000,
  // Empty in development => an embedded MongoDB is started automatically (see config/db.js)
  mongoUri: process.env.MONGO_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-jwt-secret-change-me',
  jwtExpires: process.env.JWT_EXPIRES || '30d',
  sessionSecret: process.env.SESSION_SECRET || 'dev-session-secret-change-me',
  appUrl: (process.env.APP_URL || 'http://localhost:5000').replace(/\/$/, ''),
  clientUrl: (process.env.CLIENT_URL || 'http://localhost:3000').replace(/\/$/, ''),
};

if (env.isProd) {
  for (const key of ['MONGO_URI', 'JWT_SECRET', 'SESSION_SECRET']) {
    if (!process.env[key]) throw new Error(`Missing required env variable in production: ${key}`);
  }
}

module.exports = env;
