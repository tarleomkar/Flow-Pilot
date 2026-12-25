import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './db/connect.js';
import { startAuditJobs, stopAuditJobs } from './jobs/runner.js';
import { seedAdminUser } from './seed/admin-seed.js';

/**
 * Boots the HTTP server after MongoDB is connected.
 */
const startServer = async (): Promise<void> => {
  await connectDatabase();
  await seedAdminUser();
  startAuditJobs();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`FlowPilot API listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`Received ${signal}, shutting down`);
    stopAuditJobs();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
};

startServer().catch((error: unknown) => {
  console.error('Failed to start FlowPilot API', error);
  process.exit(1);
});
