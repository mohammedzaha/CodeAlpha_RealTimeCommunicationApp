/**
 * Entry point of the realtime server: reads the configuration and starts
 * listening. All behaviour lives in app.js so it can be tested.
 */
import 'dotenv/config';
import { createRealtimeServer } from './app.js';
import { createLaravelClient } from './laravel.js';

const { FRONTEND_URL, LARAVEL_URL, PORT = 3001 } = process.env;

if (!FRONTEND_URL || !LARAVEL_URL) {
  console.error('FRONTEND_URL and LARAVEL_URL must be set (see .env.example).');
  process.exit(1);
}

const { httpServer } = createRealtimeServer({
  laravel: createLaravelClient(LARAVEL_URL),
  frontendUrl: FRONTEND_URL,
});

httpServer.listen(PORT, () => console.log(`Realtime server on port ${PORT}`));