/**
 * Entry point dell'applicazione
 * Avvia il server Express
 */

import { createApp } from './index';
import { validateEnv } from './config/env';
import { env } from './config/env';
import { logger } from './utils/logger';
import { initializeDatabase } from './config/database';

/**
 * Main function - Orchestrazione avvio
 */
async function main(): Promise<void> {
  try {
    // 1. Validate environment variables
    logger.info('🔍 Validating environment variables...');
    validateEnv();

    // 2. Initialize database connection
    logger.info('🔗 Initializing database connection...');
    await initializeDatabase();
    logger.info('✅ Database connection established');

    // 3. Create Express app
    logger.info('⚙️  Creating Express application...');
    const app = createApp();

    // 4. Start server
    app.listen(env.port, env.host, () => {
      logger.info(
        `✅ Server started on http://${env.host}:${env.port} (${env.nodeEnv} mode)`
      );
    });

    // 5. Graceful shutdown handlers
    process.on('SIGTERM', () => {
      logger.info('📴 SIGTERM signal received: closing HTTP server');
      process.exit(0);
    });

    process.on('SIGINT', () => {
      logger.info('📴 SIGINT signal received: closing HTTP server');
      process.exit(0);
    });
  } catch (error) {
    logger.error('❌ Failed to start server', error);
    process.exit(1);
  }
}

// Start the application
main();