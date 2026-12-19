import { once } from 'node:events';
import { createApp } from './app.js';
import { connectTickets } from './repository.js';

const { MONGODB_URI, MONGODB_DATABASE = 'fixlog', HOST = '127.0.0.1', PORT = '3002' } = process.env;
if (!MONGODB_URI || !/^\d+$/.test(PORT) || +PORT < 1 || +PORT > 65535) {
  console.error('Configure MONGODB_URI and a valid PORT in .env.');
  process.exit(1);
}
let repository;
try {
  repository = await connectTickets(MONGODB_URI, MONGODB_DATABASE);
  const server = createApp(repository).listen(+PORT, HOST);
  await once(server, 'listening');
  console.log(`FixLog listening at http://${HOST}:${PORT}`);
  let stopping = false;
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    server.close(async () => { try { await repository.close(); } catch { process.exitCode = 1; } });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
} catch (error) {
  await repository?.close();
  console.error(`Startup failed: ${error.name}${error.code === 'EADDRINUSE' ? ' (port already in use)' : ''}.`);
  process.exitCode = 1;
}
