import { app } from './app.js';
import { env } from './config/env.js';

const server = app.listen(env.PORT, () => {
  console.log(`[TGL LMS] Backend REST API running on port ${env.PORT} in ${env.NODE_ENV} mode`);
  console.log(`[TGL LMS] Health check: http://localhost:${env.PORT}/api/v1/health`);
});

// Graceful shutdown handling
const shutdown = () => {
  console.log('[TGL LMS] Shutting down HTTP server gracefully...');
  server.close(() => {
    console.log('[TGL LMS] HTTP server closed cleanly.');
    process.exit(0);
  });
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
