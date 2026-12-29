import { runMigrations } from './db/migrate.js';
import { seedIfEmpty } from './db/seed.js';
import { closePool } from './db/database.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT ?? 4000);

async function start() {
  const applied = await runMigrations();
  if (applied.length > 0) {
    console.log(`Applied migrations: ${applied.join(', ')}`);
  }

  await seedIfEmpty();

  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`CPPOMS API listening on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

start().catch(async (err) => {
  console.error('Failed to start CPPOMS API:', err);
  await closePool();
  process.exit(1);
});
