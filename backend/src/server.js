const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const createApp = require('./app');
const { seedIfEmpty } = require('./seed/seed');

async function start() {
  await connectDB();
  await seedIfEmpty(); // first run only: creates the admin user and sample content

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`\n  API        ${env.appUrl}/api/v1`);
    console.log(`  API docs   ${env.appUrl}/api/docs`);
    console.log(`  Admin      ${env.appUrl}/admin\n`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
